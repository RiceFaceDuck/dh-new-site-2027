import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Files, Palette, Printer, X } from 'lucide-react';

const PRINT_MODE_OPTIONS = [
  {
    mode: 'color',
    title: 'สี',
    subtitle: 'ต้นฉบับสีปกติ 1 ชุด',
    icon: Palette,
    iconWrapClass: 'bg-blue-50 text-blue-600 border-blue-200',
    hoverClass: 'hover:border-blue-400 hover:bg-blue-50/40'
  },
  {
    mode: 'copy',
    title: 'สำเนา',
    subtitle: 'ขาว-ดำ + ลายน้ำสำเนา 1 ชุด',
    icon: Copy,
    iconWrapClass: 'bg-slate-100 text-slate-700 border-slate-300',
    hoverClass: 'hover:border-slate-500 hover:bg-slate-50'
  },
  {
    mode: 'both',
    title: 'ทั้งสี และ สำเนา',
    subtitle: 'ต้นฉบับสี + สำเนาขาว-ดำ (ครบ 2 ชุด)',
    icon: Files,
    iconWrapClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    hoverClass: 'hover:border-emerald-400 hover:bg-emerald-50/40'
  }
];

export default function PrintReceiptModePopup({ isOpen, orderId, onSelectMode, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[10050] bg-slate-900/45 backdrop-blur-[1.5px] flex items-center justify-center p-4 cursor-pointer"
      style={{ fontFamily: "'IBM Plex Sans Thai', 'Sarabun', sans-serif" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="เลือกรูปแบบการพิมพ์ใบเสร็จ"
        className="w-full max-w-[340px] bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Printer size={14} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[14px] font-bold text-slate-900 leading-tight">
                เลือกรูปแบบพิมพ์บิล A5
              </h3>
              {orderId && (
                <p className="text-[11.5px] font-medium text-slate-500 leading-tight mt-0.5 tabular-nums truncate">
                  {orderId}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Easy-Click Choices */}
        <div className="p-3 flex flex-col gap-2">
          {PRINT_MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onSelectMode?.(opt.mode)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-left transition-all cursor-pointer active:scale-[0.99] ${opt.hoverClass}`}
              >
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${opt.iconWrapClass}`}
                >
                  <Icon size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-slate-900 leading-snug">
                    {opt.title}
                  </div>
                  <div className="text-[11.5px] text-slate-500 leading-snug">
                    {opt.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
