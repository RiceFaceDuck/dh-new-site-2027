import React from 'react';
import {
  Store,
  Megaphone,
  Wrench,
  FileText,
  HelpCircle,
  Building2,
  Eye,
  EyeOff,
  AlertTriangle,
  Link2
} from 'lucide-react';
import { INFO_HELP_SLUGS } from 'dh-shared';

const ICON_MAP = {
  Store,
  Megaphone,
  Wrench,
  FileText,
  HelpCircle,
  Building2
};

const ACCENT_STYLES = {
  emerald: { activeBg: 'bg-emerald-50 border-emerald-200', icon: 'bg-emerald-100 text-emerald-700' },
  indigo: { activeBg: 'bg-indigo-50 border-indigo-200', icon: 'bg-indigo-100 text-indigo-700' },
  amber: { activeBg: 'bg-amber-50 border-amber-200', icon: 'bg-amber-100 text-amber-700' },
  slate: { activeBg: 'bg-slate-100 border-slate-300', icon: 'bg-slate-200 text-slate-700' },
  sky: { activeBg: 'bg-sky-50 border-sky-200', icon: 'bg-sky-100 text-sky-700' },
  violet: { activeBg: 'bg-violet-50 border-violet-200', icon: 'bg-violet-100 text-violet-700' }
};

export default function InfoHelpSidebar({
  pages,
  selectedSlug,
  onSelectSlug,
  onToggleEnabled,
  dirtySlugs,
  forbiddenWarningsBySlug,
  syncToFooter,
  onToggleSyncToFooter
}) {
  const activeCount = INFO_HELP_SLUGS.filter((slug) => pages[slug]?.enabled !== false).length;

  return (
    <aside className="w-full lg:w-[300px] xl:w-[320px] shrink-0 flex flex-col gap-4">
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-800">เมนูฟุตเตอร์ทั้ง 6 หน้า</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              เปิดแสดงผล {activeCount} จาก {INFO_HELP_SLUGS.length} หน้า
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">
            ช่วยเหลือ &amp; นโยบาย
          </span>
        </div>

        <div className="p-2.5 space-y-1.5">
          {INFO_HELP_SLUGS.map((slug, idx) => {
            const page = pages[slug];
            if (!page) return null;
            const Icon = ICON_MAP[page.icon] || FileText;
            const accent = ACCENT_STYLES[page.accentColor] || ACCENT_STYLES.sky;
            const isSelected = selectedSlug === slug;
            const isDirty = dirtySlugs?.has(slug);
            const hasWarning = Boolean(forbiddenWarningsBySlug?.[slug]?.length);
            const isEnabled = page.enabled !== false;

            return (
              <div
                key={slug}
                onClick={() => onSelectSlug(slug)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSlug(slug);
                  }
                }}
                className={`group flex items-center gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? `${accent.activeBg} shadow-xs`
                    : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/80'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform ${
                    isEnabled ? accent.icon : 'bg-slate-100 text-slate-400'
                  } ${isSelected ? 'scale-105' : ''}`}
                >
                  <Icon size={18} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400">{idx + 1}.</span>
                    <span
                      className={`text-xs font-bold truncate ${
                        isEnabled ? 'text-slate-800' : 'text-slate-400 line-through'
                      }`}
                    >
                      {page.footerLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10.5px] text-slate-400 font-mono truncate">/info/{slug}</span>
                    {isDirty && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" title="มีการแก้ไขที่ยังไม่บันทึก" />
                    )}
                    {hasWarning && (
                      <AlertTriangle size={12} className="text-amber-500 shrink-0" title="พบคำที่ควรเลี่ยง" />
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleEnabled(slug);
                  }}
                  title={isEnabled ? 'เปิดแสดงผลอยู่ (คลิกเพื่อซ่อน)' : 'ซ่อนอยู่ (คลิกเพื่อเปิดแสดงผล)'}
                  className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                    isEnabled
                      ? 'bg-white border-slate-200 text-emerald-600 hover:bg-emerald-50'
                      : 'bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {isEnabled ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto-sync footer card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
              <Link2 size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800">ซิงก์เข้าฟุตเตอร์อัตโนมัติ</p>
              <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                อัปเดตชื่อเมนูและลิงก์ <code className="text-[10px] bg-slate-100 px-1 rounded">/info/...</code> ในส่วนท้ายเว็บทันทีเมื่อกดบันทึก
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={syncToFooter}
            onClick={onToggleSyncToFooter}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              syncToFooter ? 'bg-blue-600' : 'bg-slate-200'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                syncToFooter ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </aside>
  );
}
