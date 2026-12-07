import { CheckCircle2, XCircle, ExternalLink } from 'lucide-react';

const MARKETPLACE_PLATFORMS = [
  {
    key: 'shopee',
    label: 'Shopee',
    logo: '/images/shopee_logo.png',
    placeholder: 'https://s.shopee.co.th/...',
    hint: 'ตรวจสอบรูปแบบลิงก์ Shopee อีกครั้ง',
    barColor: 'bg-[#ee4d2d]',
    connectedBg: 'bg-orange-50/60 dark:bg-orange-950/25 ring-1 ring-[#ee4d2d]/30',
    accentRing: 'focus-within:ring-2 focus-within:ring-[#ee4d2d]/40'
  },
  {
    key: 'lazada',
    label: 'Lazada',
    logo: '/images/lazada_logo.png',
    placeholder: 'https://s.lazada.co.th/...',
    hint: 'ตรวจสอบรูปแบบลิงก์ Lazada อีกครั้ง',
    barColor: 'bg-[#1e3a8a]',
    connectedBg: 'bg-indigo-50/60 dark:bg-indigo-950/25 ring-1 ring-indigo-500/30',
    accentRing: 'focus-within:ring-2 focus-within:ring-indigo-500/40'
  },
  {
    key: 'tiktok',
    label: 'TikTok Shop',
    logo: '/images/tiktok_logo.png',
    placeholder: 'https://shop.tiktok.com/...',
    hint: 'ตรวจสอบรูปแบบลิงก์ TikTok อีกครั้ง',
    barColor: 'bg-[#0f172a] dark:bg-slate-200',
    connectedBg: 'bg-white dark:bg-slate-900 ring-1 ring-slate-900/20 dark:ring-white/25',
    accentRing: 'focus-within:ring-2 focus-within:ring-slate-900/30 dark:focus-within:ring-white/30'
  },
  {
    key: 'facebook',
    label: 'Facebook',
    logo: '/images/facebook_logo.png',
    placeholder: 'https://facebook.com/...',
    hint: 'ตรวจสอบรูปแบบลิงก์ Facebook อีกครั้ง',
    barColor: 'bg-[#0866ff]',
    connectedBg: 'bg-blue-50/60 dark:bg-blue-950/25 ring-1 ring-[#0866ff]/30',
    accentRing: 'focus-within:ring-2 focus-within:ring-[#0866ff]/40'
  }
];

export default function ProductLinks({
  form,
  handleLinkChange,
  linkValidation
}) {
  const connectedCount = MARKETPLACE_PLATFORMS.filter(pf => {
    const val = (form.externalLinks?.[pf.key] || '').trim();
    return val.length > 0 && linkValidation?.[pf.key] !== false;
  }).length;

  return (
    <section id="zone-marketplace" className="bg-white dark:bg-slate-900 rounded-xl p-5 shadow-[0_4px_16px_-4px_rgba(15,23,42,0.1)] space-y-4 scroll-mt-16">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
            ลิงก์สินค้าภายนอก (Marketplace)
          </h3>
        </div>
        <span className={`px-2.5 py-1 rounded-md text-xs font-bold tabular-nums ${
          connectedCount > 0
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
        }`}>
          เชื่อมต่อแล้ว {connectedCount} / 4 ช่องทาง
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {MARKETPLACE_PLATFORMS.map(pf => {
          const val = form.externalLinks?.[pf.key] || '';
          const isFilled = val.trim().length > 0;
          const isValid = linkValidation?.[pf.key];

          return (
            <div
              key={pf.key}
              className={`rounded-xl overflow-hidden transition-all ${pf.accentRing} ${
                isFilled
                  ? pf.connectedBg
                  : 'bg-slate-100/80 dark:bg-slate-800/50 opacity-85 hover:opacity-100'
              }`}
            >
              {/* 3px Brand Color Accent Strip */}
              <div className={`h-1 w-full ${pf.barColor} ${!isFilled ? 'opacity-40' : ''}`} />

              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white shadow-xs p-1.5 flex items-center justify-center shrink-0">
                      <img src={pf.logo} alt={pf.label} className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {pf.label}
                      </div>
                      <div className={`text-[10px] font-bold ${
                        isValid === false ? 'text-rose-600 dark:text-rose-400' :
                        isFilled ? 'text-emerald-600 dark:text-emerald-400' :
                        'text-slate-400'
                      }`}>
                        {isValid === false ? 'ลิงก์ไม่ถูกต้อง' : isFilled ? 'เชื่อมต่อแล้ว' : 'ยังไม่ใส่ลิงก์'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isValid === true && <CheckCircle2 size={15} className="text-emerald-600" />}
                    {isValid === false && <XCircle size={15} className="text-rose-600" />}
                    {isFilled && (
                      <a
                        href={val}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 shadow-2xs transition-colors"
                        title={`เปิดลิงก์ ${pf.label}`}
                      >
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>

                <input
                  type="url"
                  value={val}
                  onChange={e => handleLinkChange(pf.key, e.target.value)}
                  placeholder={pf.placeholder}
                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none shadow-2xs"
                />
                {isValid === false && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {pf.hint}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
