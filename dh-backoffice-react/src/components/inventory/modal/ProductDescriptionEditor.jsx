import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Bold, Italic, Heading, List, ListOrdered, Quote, Minus,
  Eye, Edit3, Maximize2, Minimize2, CornerDownLeft
} from 'lucide-react';

function renderPreviewInline(text) {
  if (!text) return null;
  const tokens = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`|<br\s*\/?>)/g);

  return tokens.map((token, index) => {
    if (!token) return null;
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return <strong key={index} className="font-bold text-slate-900 dark:text-white">{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      return <em key={index} className="italic text-slate-800 dark:text-slate-200">{token.slice(1, -1)}</em>;
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code key={index} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 font-mono text-xs">
          {token.slice(1, -1)}
        </code>
      );
    }
    if (/^<br\s*\/?>$/i.test(token)) {
      return <br key={index} />;
    }
    return token;
  });
}

function DescriptionPreview({ text }) {
  const blocks = useMemo(() => {
    if (!text || typeof text !== 'string') return null;
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rawChunks = normalized.split(/\n{2,}/);

    return rawChunks.map((chunk, chunkIdx) => {
      const trimmed = chunk.trim();
      if (!trimmed) return null;

      if (/^[-*_]{3,}$/.test(trimmed)) {
        return <hr key={chunkIdx} className="my-4 border-slate-200 dark:border-slate-700" />;
      }

      const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = headingMatch[2];
        if (level === 1) {
          return (
            <h2 key={chunkIdx} className="text-base md:text-lg font-bold text-slate-900 dark:text-white mt-4 mb-2 pb-1 border-b border-slate-200 dark:border-slate-700">
              {renderPreviewInline(headingText)}
            </h2>
          );
        }
        if (level === 2) {
          return (
            <h3 key={chunkIdx} className="text-sm md:text-base font-bold text-slate-800 dark:text-slate-100 mt-3 mb-1.5">
              {renderPreviewInline(headingText)}
            </h3>
          );
        }
        return (
          <h4 key={chunkIdx} className="text-xs md:text-sm font-bold text-slate-800 dark:text-slate-200 mt-2 mb-1">
            {renderPreviewInline(headingText)}
          </h4>
        );
      }

      if (trimmed.startsWith('>')) {
        const quoteLines = trimmed.split('\n').map(l => l.replace(/^>\s?/, '')).join('\n');
        return (
          <blockquote key={chunkIdx} className="border-l-4 border-cyan-500 pl-3.5 py-1.5 my-2.5 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 italic rounded-r text-xs md:text-sm">
            {quoteLines.split('\n').map((line, lIdx, arr) => (
              <React.Fragment key={lIdx}>
                {renderPreviewInline(line)}
                {lIdx < arr.length - 1 && <br />}
              </React.Fragment>
            ))}
          </blockquote>
        );
      }

      const lines = trimmed.split('\n');
      if (lines.every(l => /^[-*•]\s+/.test(l.trim()))) {
        return (
          <ul key={chunkIdx} className="my-2.5 space-y-1 pl-5 list-disc text-slate-700 dark:text-slate-300 text-xs md:text-sm">
            {lines.map((line, lIdx) => (
              <li key={lIdx} className="leading-relaxed marker:text-cyan-500">
                {renderPreviewInline(line.trim().replace(/^[-*•]\s+/, ''))}
              </li>
            ))}
          </ul>
        );
      }

      if (lines.every(l => /^\d+\.\s+/.test(l.trim()))) {
        return (
          <ol key={chunkIdx} className="my-2.5 space-y-1 pl-5 list-decimal text-slate-700 dark:text-slate-300 text-xs md:text-sm">
            {lines.map((line, lIdx) => (
              <li key={lIdx} className="leading-relaxed marker:text-cyan-600 font-medium">
                {renderPreviewInline(line.trim().replace(/^\d+\.\s+/, ''))}
              </li>
            ))}
          </ol>
        );
      }

      return (
        <p key={chunkIdx} className="mb-2.5 last:mb-0 leading-relaxed text-slate-700 dark:text-slate-300 text-xs md:text-sm">
          {lines.map((line, lIdx) => (
            <React.Fragment key={lIdx}>
              {renderPreviewInline(line)}
              {lIdx < lines.length - 1 && <br />}
            </React.Fragment>
          ))}
        </p>
      );
    });
  }, [text]);

  if (!text?.trim()) {
    return (
      <div className="h-full flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs italic p-6">
        ยังไม่มีเนื้อหาที่จะแสดงตัวอย่าง...
      </div>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}

const TOOLBAR_BUTTONS = [
  { title: 'ตัวหนา (Bold)', icon: Bold, prefix: '**', suffix: '**', defaultText: 'ข้อความตัวหนา' },
  { title: 'ตัวเอียง (Italic)', icon: Italic, prefix: '*', suffix: '*', defaultText: 'ข้อความตัวเอียง' },
  { title: 'หัวข้อ (Heading 3)', icon: Heading, prefix: '### ', suffix: '', defaultText: 'หัวข้อย่อย' },
  { title: 'รายการจุด (Bullet List)', icon: List, prefix: '- ', suffix: '', defaultText: 'รายการ' },
  { title: 'รายการลำดับ (Numbered List)', icon: ListOrdered, prefix: '1. ', suffix: '', defaultText: 'ขั้นตอนที่ 1' },
  { title: 'ข้อความเน้น (Quote)', icon: Quote, prefix: '> ', suffix: '', defaultText: 'ข้อความเน้น' },
  { title: 'เส้นคั่น (Divider)', icon: Minus, prefix: '\n---\n', suffix: '', defaultText: '' },
  { title: 'ขึ้นย่อหน้าใหม่ (Paragraph Break)', icon: CornerDownLeft, prefix: '\n\n', suffix: '', defaultText: '' }
];

export default function ProductDescriptionEditor({ value = '', onChange }) {
  const [activeTab, setActiveTab] = useState('edit'); // 'edit' | 'preview'
  const [isMaximized, setIsMaximized] = useState(false);
  const textareaRef = useRef(null);

  const handleInsert = (prefix, suffix = '', defaultText = '') => {
    const textarea = textareaRef.current;
    const currentVal = value || '';

    if (!textarea) {
      onChange(currentVal + prefix + defaultText + suffix);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = currentVal.substring(start, end);
    const content = selected || defaultText;

    const before = currentVal.substring(0, start);
    const after = currentVal.substring(end);
    onChange(`${before}${prefix}${content}${suffix}${after}`);

    setTimeout(() => {
      textarea.focus();
      const newCursorPos = start + prefix.length + content.length + suffix.length;
      textarea.setSelectionRange(
        selected ? newCursorPos : start + prefix.length,
        selected ? newCursorPos : start + prefix.length + content.length
      );
    }, 10);
  };

  return (
    <div className="flex flex-col space-y-2.5">
      {/* Sub-header controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          รองรับ ขึ้นบรรทัดใหม่ / ตัวหนา <code className="text-[11px]">**คำ**</code> / หัวข้อ <code className="text-[11px]">###</code> / รายการ <code className="text-[11px]">-</code>
        </span>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('edit')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'edit'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Edit3 size={12} /> เขียน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Eye size={12} /> ดูตัวอย่าง
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsMaximized(true)}
            className="px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            title="ขยายเต็มตาเพื่อจัดหน้าง่ายขึ้น"
          >
            <Maximize2 size={12} /> <span className="hidden sm:inline">ขยายดูกว้างขึ้น</span>
          </button>
        </div>
      </div>

      {/* Editor Box */}
      <div className="rounded-lg overflow-hidden bg-slate-100/90 dark:bg-slate-800">
        <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 bg-slate-200/60 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          {TOOLBAR_BUTTONS.map((btn, idx) => {
            const IconComp = btn.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleInsert(btn.prefix, btn.suffix, btn.defaultText)}
                className="p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center justify-center active:scale-95"
                title={btn.title}
              >
                <IconComp size={13} strokeWidth={2.5} />
              </button>
            );
          })}
        </div>

        {activeTab === 'edit' ? (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder="ลงรายละเอียดเชิงลึก คุณสมบัติ จุดเด่น วิธีการใช้งาน... (ลากมุมขวาล่างเพื่อขยายความสูงได้)"
            className="w-full p-3.5 bg-transparent outline-none resize-y min-h-[140px] text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-all custom-scrollbar"
          />
        ) : (
          <div className="p-4 min-h-[140px] max-h-[300px] overflow-y-auto bg-white/60 dark:bg-slate-900/50 custom-scrollbar">
            <DescriptionPreview text={value} />
          </div>
        )}
      </div>

      {/* Portal-Safe Maximized Split-View (Never trapped by parent CSS transform) */}
      {isMaximized && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs p-4 flex items-center justify-center">
          <div className="w-full max-w-6xl h-[88vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  โหมดขยายพื้นที่: จัดระเบียบเนื้อหานำเสนอสินค้า (Full Description)
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                  (ฝั่งซ้าย: พิมพ์จัดรูปแบบ / ฝั่งขวา: แสดงตัวอย่างทันที)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMaximized(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Minimize2 size={14} /> ย่อลง
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 overflow-hidden">
              <div className="flex flex-col h-full">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  ช่องพิมพ์ข้อความ
                </div>
                <textarea
                  value={value}
                  onChange={e => onChange(e.target.value)}
                  placeholder="ลงรายละเอียดเชิงลึก คุณสมบัติ จุดเด่น วิธีการใช้งาน การรับประกัน ฯลฯ..."
                  className="w-full flex-1 p-4 rounded-xl bg-slate-100/80 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none resize-none custom-scrollbar"
                />
              </div>
              <div className="flex flex-col h-full rounded-xl bg-slate-50 dark:bg-slate-950 p-4 overflow-y-auto custom-scrollbar">
                <div className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 mb-2 border-b border-slate-200 dark:border-slate-800 pb-1">
                  ตัวอย่างการแสดงผลหน้าเว็บจริง (Live Preview)
                </div>
                <DescriptionPreview text={value} />
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
