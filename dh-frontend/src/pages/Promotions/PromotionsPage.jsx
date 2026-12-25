import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  Tag,
  Copy,
  ShoppingBag,
  MessageCircle,
  Clock
} from 'lucide-react';
import { usePromotionsCoupons } from '../../hooks/usePromotionsCoupons';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../../utils/seoConfig';

const PROMO_TITLE = 'โปรโมชันและคูปองส่วนลด | DH-Servicehub';
const PROMO_DESC =
  'ติดตามแคมเปญส่วนลดอะไหล่โน๊ตบุ๊คและสิทธิพิเศษสำหรับลูกค้าทั่วไปและร้านช่างพาร์ทเนอร์จาก DH-Servicehub';

const PromotionsPage = () => {
  const { showToast } = useToast();
  const { promotions, loading } = usePromotionsCoupons();

  const canonicalUrl = buildCanonicalUrl('/promotions');
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'โปรโมชัน / คูปอง', path: '/promotions' }
  ]);

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`คัดลอกโค้ด "${code}" เรียบร้อยแล้ว`, 'success');
    } catch {
      showToast('ไม่สามารถคัดลอกโค้ดได้', 'error');
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundColor: '#F1EFEA',
          backgroundImage: [
            'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(255, 255, 255, 0.72) 0%, rgba(241, 239, 234, 0) 72%)',
            'linear-gradient(180deg, #F5F3EF 0%, #ECE9E2 100%)'
          ].join(', ')
        }}
      />

      <div className="relative z-10 w-full min-h-screen pb-24 md:pb-16">
        <Helmet>
          <title>{PROMO_TITLE}</title>
          <meta name="description" content={PROMO_DESC} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={PROMO_TITLE} />
          <meta property="og:description" content={PROMO_DESC} />
          <meta property="og:image" content={DEFAULT_OG_IMAGE} />
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        {/* Header */}
        <header className="mb-6 pb-4 border-b border-[#D8D2C8]">
          <nav aria-label="เส้นทางหน้าเว็บ" className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5">
            <Link to="/" className="hover:text-[#C2410C] transition-colors">
              หน้าหลัก
            </Link>
            <span className="text-stone-400">/</span>
            <span className="text-[#9A3412] font-medium">โปรโมชัน / คูปอง</span>
          </nav>

          <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight flex items-center gap-2">
            <Tag size={22} className="text-[#C2410C] shrink-0" />
            <span>โปรโมชันและคูปองส่วนลด</span>
          </h1>
          <p className="text-stone-600 font-light mt-1 text-xs md:text-[13.5px] leading-relaxed max-w-2xl">
            {PROMO_DESC}
          </p>
        </header>

        {/* Content: Loading / Empty State / Active Campaign Grid */}
        {loading ? (
          <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-md p-8 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-md bg-slate-200" />
            <div className="h-5 bg-slate-200 rounded-sm w-2/3 mx-auto" />
            <div className="h-4 bg-slate-100 rounded-sm w-1/2 mx-auto" />
          </div>
        ) : promotions.length === 0 ? (
          <section
            aria-label="สถานะโปรโมชันปัจจุบัน"
            className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-md p-8 sm:p-10 text-center space-y-5 shadow-2xs"
          >
            <div className="w-14 h-14 mx-auto rounded-md bg-[#FAF9F7] border border-[#D8D2C8] flex items-center justify-center text-[#C2410C]">
              <Tag size={26} />
            </div>

            <div className="space-y-2">
              <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917]">
                ยังไม่มีโปรโมชันหรือคูปองส่วนลดในขณะนี้
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
                ขณะนี้ยังไม่มีแคมเปญคูปองส่วนลดที่เปิดใช้งาน ท่านสามารถเลือกดูอะไหล่โน๊ตบุ๊คในคลัง หรือทักสอบถามราคาส่งสำหรับร้านช่างได้โดยตรงผ่าน LINE
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/categories"
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-md bg-[#1C1917] hover:bg-stone-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag size={16} />
                <span>ดูคลังอะไหล่ทั้งหมด</span>
              </Link>

              <a
                href="https://line.me/R/ti/p/@dhnotebook"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-md bg-[#06C755] hover:opacity-95 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-opacity"
              >
                <MessageCircle size={16} />
                <span>ทัก LINE @dhnotebook สอบถามราคาส่งร้านช่าง</span>
              </a>
            </div>
          </section>
        ) : (
          <section aria-label="รายการโปรโมชันที่เปิดใช้งาน" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promotions.map((promo) => (
              <article
                key={promo.id}
                className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4 shadow-2xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    {promo.badgeText && (
                      <span className="px-2.5 py-0.5 rounded-md bg-orange-50 text-[#9A3412] border border-orange-200 text-xs font-bold">
                        {promo.badgeText}
                      </span>
                    )}
                    {promo.validUntil && (
                      <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                        <Clock size={12} />
                        <span>ถึง {promo.validUntil}</span>
                      </span>
                    )}
                  </div>

                  <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                    {promo.title}
                  </h2>

                  {promo.description && (
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {promo.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-stone-500">{promo.minSpendText || ''}</div>

                  {promo.code && (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(promo.code)}
                      className="h-9 px-3.5 rounded-md bg-[#FAF9F7] hover:bg-orange-50 border border-[#D8D2C8] hover:border-[#C2410C] text-xs font-mono font-bold text-[#1C1917] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>{promo.code}</span>
                      <Copy size={13} className="text-[#C2410C]" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </>
  );
};

export default PromotionsPage;
