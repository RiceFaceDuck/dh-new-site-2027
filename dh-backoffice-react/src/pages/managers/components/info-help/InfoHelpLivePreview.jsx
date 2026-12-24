import React, { useState } from 'react';
import {
  Store,
  Megaphone,
  Wrench,
  FileText,
  HelpCircle,
  Building2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ArrowUpRight,
  Monitor,
  Smartphone,
  Globe
} from 'lucide-react';

const ICON_MAP = {
  Store,
  Megaphone,
  Wrench,
  FileText,
  HelpCircle,
  Building2
};

const HERO_THEME = {
  emerald: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBox: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500'
  },
  indigo: {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconBox: 'bg-indigo-600 text-white',
    dot: 'bg-indigo-500'
  },
  amber: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBox: 'bg-amber-500 text-white',
    dot: 'bg-amber-500'
  },
  slate: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    iconBox: 'bg-slate-800 text-white',
    dot: 'bg-slate-600'
  },
  sky: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    iconBox: 'bg-sky-600 text-white',
    dot: 'bg-sky-500'
  },
  violet: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    iconBox: 'bg-violet-600 text-white',
    dot: 'bg-violet-500'
  }
};

const NOTICE_THEME = {
  amber: 'bg-amber-50/90 border-amber-200 text-amber-950',
  sky: 'bg-sky-50/90 border-sky-200 text-sky-950',
  emerald: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
  slate: 'bg-slate-100/90 border-slate-200 text-slate-800'
};

export default function InfoHelpLivePreview({ page, device = 'desktop', onDeviceChange }) {
  const [openFaqId, setOpenFaqId] = useState(null);

  if (!page) return null;

  const Icon = ICON_MAP[page.icon] || FileText;
  const theme = HERO_THEME[page.accentColor] || HERO_THEME.sky;
  const noticeClass = NOTICE_THEME[page.noticeBox?.tone] || NOTICE_THEME.amber;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden flex flex-col">
      {/* Browser-like top chrome */}
      <div className="px-4 py-2.5 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="ml-2 flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 rounded-lg text-[11px] text-slate-500 font-mono truncate">
            <Globe size={12} className="text-slate-400 shrink-0" />
            <span className="truncate">/info/{page.slug}</span>
          </div>
        </div>

        {onDeviceChange && (
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onDeviceChange('desktop')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                device === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="มุมมองคอมพิวเตอร์"
            >
              <Monitor size={13} />
            </button>
            <button
              type="button"
              onClick={() => onDeviceChange('mobile')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                device === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="มุมมองมือถือ"
            >
              <Smartphone size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Preview Canvas */}
      <div className="p-4 sm:p-6 bg-slate-50/80 overflow-y-auto max-h-[75vh]">
        <div
          className={`mx-auto transition-all duration-300 ${
            device === 'mobile' ? 'max-w-[390px] border border-slate-300 rounded-2xl bg-slate-50 p-3.5 shadow-sm' : 'max-w-4xl'
          }`}
        >
          {page.enabled === false && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-semibold flex items-center justify-between">
              <span>หน้านี้ถูกตั้งค่าเป็น “ซ่อนไว้” จะไม่แสดงในฟุตเตอร์หน้าบ้าน</span>
              <span className="px-2 py-0.5 rounded bg-white/15 text-[10px]">HIDDEN</span>
            </div>
          )}

          {/* Hero Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 shadow-xs">
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${theme.iconBox}`}>
                <Icon size={24} />
              </div>
              <div className="min-w-0 flex-1">
                {page.badge && (
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border mb-2 ${theme.badge}`}>
                    {page.badge}
                  </span>
                )}
                <h1 className="text-lg sm:text-2xl font-black text-slate-900 leading-snug">
                  {page.title || 'ยังไม่ได้ระบุหัวข้อหน้า'}
                </h1>
                {page.subtitle && (
                  <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                    {page.subtitle}
                  </p>
                )}
                {page.updatedAtLabel && (
                  <p className="text-[11px] text-slate-400 mt-3">{page.updatedAtLabel}</p>
                )}
              </div>
            </div>

            {/* Notice Box */}
            {page.noticeBox?.enabled && (page.noticeBox.title || page.noticeBox.content) && (
              <div className={`mt-5 p-4 rounded-xl border flex items-start gap-3 ${noticeClass}`}>
                <AlertCircle size={18} className="shrink-0 mt-0.5 opacity-80" />
                <div className="text-xs sm:text-[13px] leading-relaxed">
                  {page.noticeBox.title && <p className="font-bold mb-1">{page.noticeBox.title}</p>}
                  {page.noticeBox.content && <p className="opacity-90">{page.noticeBox.content}</p>}
                </div>
              </div>
            )}

            {/* Highlights Grid */}
            {page.highlights?.length > 0 && (
              <div className={`mt-6 grid gap-3 ${device === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
                {page.highlights.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`} />
                      <h3 className="text-xs sm:text-[13px] font-bold text-slate-800">{item.title}</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Content Sections */}
            {page.sections?.length > 0 && (
              <div className="mt-7 space-y-6">
                {page.sections.map((sec) => (
                  <div key={sec.id} className="pt-5 border-t border-slate-100 first:border-t-0 first:pt-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mb-2">
                      {sec.heading}
                    </h2>
                    {sec.body && (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {sec.body}
                      </p>
                    )}
                    {sec.bullets?.filter(Boolean).length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {sec.bullets.filter(Boolean).map((bullet, bIdx) => (
                          <li key={bIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                            <CheckCircle2 size={15} className="text-blue-600 shrink-0 mt-0.5" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* FAQs */}
            {page.faqs?.length > 0 && (
              <div className="mt-7 pt-6 border-t border-slate-200/80">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mb-3">
                  คำถามที่พบบ่อย (FAQ)
                </h2>
                <div className="space-y-2">
                  {page.faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                        <button
                          type="button"
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-100/70 transition-colors cursor-pointer"
                        >
                          <span>{faq.question}</span>
                          <ChevronDown
                            size={16}
                            className={`text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-200/60 pt-2.5 bg-white">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CTA Banner */}
            {page.cta?.enabled && (page.cta.title || page.cta.primaryLabel) && (
              <div className="mt-7 p-5 rounded-xl bg-[#0F1D33] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">{page.cta.title}</h3>
                  {page.cta.description && (
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{page.cta.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {page.cta.primaryLabel && (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 text-white text-xs font-bold">
                      {page.cta.primaryLabel}
                      <ArrowUpRight size={14} />
                    </span>
                  )}
                  {page.cta.secondaryLabel && (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-xs font-semibold">
                      {page.cta.secondaryLabel}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
