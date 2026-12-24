import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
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
  ChevronRight,
  ArrowUpRight,
  Home as HomeIcon,
  Loader2
} from 'lucide-react';
import { INFO_HELP_SLUGS, isSafeUrl } from 'dh-shared';
import { infoHelpClientService } from '../../firebase/infoHelpClientService';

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
  amber: 'bg-amber-50 border-amber-200 text-amber-950',
  sky: 'bg-sky-50 border-sky-200 text-sky-950',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-950',
  slate: 'bg-slate-100 border-slate-200 text-slate-800'
};

function ActionLink({ url, label, primary = false }) {
  if (!label || !url || !isSafeUrl(url)) return null;

  const className = primary
    ? 'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-white text-xs sm:text-sm font-bold transition-colors'
    : 'inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-semibold transition-colors';

  if (url.startsWith('/')) {
    return (
      <Link to={url} className={className}>
        <span>{label}</span>
        <ArrowUpRight size={15} />
      </Link>
    );
  }

  const isExternal = url.startsWith('http://') || url.startsWith('https://');
  return (
    <a
      href={url}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      className={className}
    >
      <span>{label}</span>
      <ArrowUpRight size={15} />
    </a>
  );
}

export default function InfoHelpPage() {
  const { slug } = useParams();
  const [config, setConfig] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [openFaqId, setOpenFaqId] = useState(null);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    infoHelpClientService.getInfoHelpConfig().then((data) => {
      if (mounted) {
        setConfig(data);
        setIsLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setOpenFaqId(null);
  }, [slug]);

  const enabledPages = useMemo(() => {
    if (!config?.pages) return [];
    return INFO_HELP_SLUGS.map((key) => config.pages[key]).filter(
      (p) => p && p.enabled !== false
    );
  }, [config]);

  const page = config?.pages?.[slug];

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 flex flex-col items-center justify-center text-slate-500">
        <Loader2 size={28} className="animate-spin text-sky-600 mb-3" />
        <span className="text-sm font-medium">กำลังโหลดข้อมูล...</span>
      </div>
    );
  }

  if (!page || page.enabled === false) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-md p-8 text-center shadow-xs">
          <HelpCircle size={40} className="mx-auto text-slate-400 mb-3" />
          <h1 className="text-xl font-bold text-slate-800">ไม่พบหน้าที่คุณต้องการ</h1>
          <p className="text-sm text-slate-500 mt-2">
            หน้านี้อาจถูกปิดการแสดงผลชั่วคราว หรือลิงก์อาจมีการเปลี่ยนแปลง
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              กลับหน้าแรก
            </Link>
            {enabledPages[0] && (
              <Link
                to={`/info/${enabledPages[0].slug}`}
                className="px-4 py-2 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold transition-colors"
              >
                ดูหัวข้อช่วยเหลืออื่นๆ
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const Icon = ICON_MAP[page.icon] || FileText;
  const theme = HERO_THEME[page.accentColor] || HERO_THEME.sky;
  const noticeClass = NOTICE_THEME[page.noticeBox?.tone] || NOTICE_THEME.amber;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <Helmet>
        <title>{page.title} | DH-Servicehub</title>
        {page.subtitle && <meta name="description" content={page.subtitle} />}
      </Helmet>

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-5 flex-wrap">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-sky-600 transition-colors">
          <HomeIcon size={13} />
          <span>หน้าแรก</span>
        </Link>
        <ChevronRight size={13} className="text-slate-400" />
        <span>ช่วยเหลือ &amp; นโยบาย</span>
        <ChevronRight size={13} className="text-slate-400" />
        <span className="font-semibold text-slate-800">{page.footerLabel}</span>
      </nav>

      {/* Mobile horizontal menu */}
      <div className="lg:hidden mb-5 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 min-w-max">
          {enabledPages.map((item) => {
            const active = item.slug === slug;
            return (
              <Link
                key={item.slug}
                to={`/info/${item.slug}`}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {item.footerLabel}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row items-start gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 sticky top-24">
          <div className="bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                ช่วยเหลือ &amp; นโยบาย
              </h2>
            </div>
            <nav className="p-2 space-y-1">
              {enabledPages.map((item) => {
                const ItemIcon = ICON_MAP[item.icon] || FileText;
                const active = item.slug === slug;
                return (
                  <Link
                    key={item.slug}
                    to={`/info/${item.slug}`}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-[13px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#1B365D] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ItemIcon size={15} className={active ? 'text-sky-300 shrink-0' : 'text-slate-400 shrink-0'} />
                    <span className="truncate">{item.footerLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Content Card */}
        <article className="flex-1 min-w-0 w-full bg-white border border-slate-200 rounded-md p-6 sm:p-8 lg:p-10 shadow-xs">
          {/* Hero */}
          <header className="flex flex-col sm:flex-row items-start gap-4 pb-6 border-b border-slate-200">
            <div className={`w-14 h-14 rounded-md flex items-center justify-center shrink-0 shadow-xs ${theme.iconBox}`}>
              <Icon size={28} />
            </div>
            <div className="min-w-0 flex-1">
              {page.badge && (
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-bold border mb-2 ${theme.badge}`}>
                  {page.badge}
                </span>
              )}
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                {page.title}
              </h1>
              {page.subtitle && (
                <p className="text-sm sm:text-base text-slate-600 mt-2.5 leading-relaxed">
                  {page.subtitle}
                </p>
              )}
              {page.updatedAtLabel && (
                <p className="text-xs text-slate-400 mt-3">{page.updatedAtLabel}</p>
              )}
            </div>
          </header>

          {/* Notice Box */}
          {page.noticeBox?.enabled && (page.noticeBox.title || page.noticeBox.content) && (
            <div className={`mt-6 p-4 sm:p-5 rounded-md border flex items-start gap-3 ${noticeClass}`}>
              <AlertCircle size={20} className="shrink-0 mt-0.5 opacity-85" />
              <div className="text-sm leading-relaxed">
                {page.noticeBox.title && <p className="font-bold mb-1">{page.noticeBox.title}</p>}
                {page.noticeBox.content && <p className="opacity-95">{page.noticeBox.content}</p>}
              </div>
            </div>
          )}

          {/* Highlights */}
          {page.highlights?.length > 0 && (
            <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4">
              {page.highlights.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-md bg-slate-50 border border-slate-200"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`} />
                    <h2 className="text-sm font-bold text-slate-800">{item.title}</h2>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Content Sections */}
          {page.sections?.length > 0 && (
            <div className="mt-8 space-y-7">
              {page.sections.map((sec) => (
                <section key={sec.id} className="pt-6 border-t border-slate-100 first:border-t-0 first:pt-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mb-2">
                    {sec.heading}
                  </h2>
                  {sec.body && (
                    <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line">
                      {sec.body}
                    </p>
                  )}
                  {sec.bullets?.filter(Boolean).length > 0 && (
                    <ul className="mt-3.5 space-y-2.5">
                      {sec.bullets.filter(Boolean).map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                          <CheckCircle2 size={16} className="text-sky-600 shrink-0 mt-0.5" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          )}

          {/* FAQs */}
          {page.faqs?.length > 0 && (
            <section className="mt-8 pt-7 border-t border-slate-200">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mb-3.5">
                คำถามที่พบบ่อย (FAQ)
              </h2>
              <div className="space-y-2.5">
                {page.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id} className="border border-slate-200 rounded-md overflow-hidden bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-bold text-slate-800 hover:bg-slate-100/80 transition-colors cursor-pointer"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          size={17}
                          className={`text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-4 py-3.5 text-sm text-slate-600 leading-relaxed border-t border-slate-200 bg-white">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* CTA Banner */}
          {page.cta?.enabled && (page.cta.title || page.cta.primaryLabel) && (
            <section className="mt-8 p-6 rounded-md bg-[#0F1D33] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold">{page.cta.title}</h2>
                {page.cta.description && (
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                    {page.cta.description}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <ActionLink url={page.cta.primaryUrl} label={page.cta.primaryLabel} primary />
                <ActionLink url={page.cta.secondaryUrl} label={page.cta.secondaryLabel} />
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
