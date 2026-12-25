import { useState, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, ArrowRight, Cpu, MapPin, Wrench, Video } from 'lucide-react';
import { GUIDE_CATEGORIES, extractYouTubeVideoId } from '../../utils/seoGuidesCatalog';
import { useOfficialGuides } from '../../hooks/useOfficialGuides';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../../utils/seoConfig';

const GUIDES_TITLE = 'คู่มือเช็กอาการเสีย & วิธีเทียบอะไหล่โน๊ตบุ๊ค | DH-Servicehub';
const GUIDES_DESC =
  'รวมคู่มือเช็กอาการเสียโน๊ตบุ๊ค วิธีดูรหัสหน้าจอ 30/40 Pin สายชาร์จ คีย์บอร์ด พัดลม และบานพับ เพื่อเทียบอะไหล่ที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้';

const GuidesIndexPage = ({ isPreview = false }) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const { guides } = useOfficialGuides({ isPreview });
  const basePath = isPreview ? '/dev-preview/guides' : '/guides';
  const canonicalUrl = buildCanonicalUrl('/guides');

  const filteredGuides = useMemo(() => {
    if (selectedCategory === 'all') return guides;
    return guides.filter((g) => g.categoryId === selectedCategory);
  }, [guides, selectedCategory]);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'คู่มือเช็กอาการ & อะไหล่', path: '/guides' }
  ]);

  return (
    <>
      {/* Warm Matte Stone / Alabaster Studio Canvas */}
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
          <title>{GUIDES_TITLE}</title>
          <meta name="description" content={GUIDES_DESC} />
          {isPreview && <meta name="robots" content="noindex" />}
          {!isPreview && <link rel="canonical" href={canonicalUrl} />}
          <meta property="og:type" content="website" />
          <meta property="og:title" content={GUIDES_TITLE} />
          <meta property="og:description" content={GUIDES_DESC} />
          <meta property="og:image" content={DEFAULT_OG_IMAGE} />
          {!isPreview && (
            <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
          )}
        </Helmet>

        {isPreview && (
          <div className="mb-4 px-3.5 py-2 rounded-md bg-[#1C1917] text-[#FAF9F7] border border-[#3F3A34] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold">
              โหมดทดลองหน้าจอ (Sandbox Preview — ข้อมูลคงที่ 0 Reads)
            </span>
            <span className="text-stone-300">
              ยังไม่เปิดใช้งาน Route จริง `/guides` จนกว่าพี่จะอนุมัติ
            </span>
          </div>
        )}

        {/* Header */}
        <header className="mb-5 pb-4 border-b border-[#D8D2C8]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <nav aria-label="เส้นทางหน้าเว็บ" className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5">
                <Link to="/" className="hover:text-[#C2410C] transition-colors">
                  หน้าหลัก
                </Link>
                <span className="text-stone-400">/</span>
                <span className="text-[#9A3412] font-medium">คู่มือเช็กอาการ &amp; อะไหล่</span>
              </nav>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight flex items-center gap-2">
                <BookOpen size={22} className="text-[#C2410C] shrink-0" />
                <span>คู่มือเช็กอาการเสีย &amp; วิธีเทียบอะไหล่โน๊ตบุ๊ค</span>
              </h1>

              <p className="text-stone-600 font-light mt-1 text-xs md:text-[13.5px] leading-relaxed max-w-3xl">
                {GUIDES_DESC}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/hardware-scanner"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-[#1C1917] text-white hover:bg-stone-800 transition-colors"
              >
                <Cpu size={14} />
                <span>สแกนเช็กรุ่นฟรี</span>
              </Link>
              <Link
                to="/providers"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-[#FAF9F7] text-[#1C1917] border border-[#D8D2C8] hover:border-[#C2410C] transition-colors"
              >
                <MapPin size={14} className="text-[#C2410C]" />
                <span>ค้นหาร้านซ่อมใกล้ฉัน</span>
              </Link>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 mt-4">
            {GUIDE_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-[#FAF9F7] text-stone-700 border-[#D8D2C8] hover:border-[#C2410C] hover:text-[#9A3412]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Guides Grid */}
        <section aria-label="รายการคู่มือแก้ปัญหาโน๊ตบุ๊ค" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGuides.map((guide) => {
            const hasVideo = Boolean(extractYouTubeVideoId(guide.youtubeUrl));
            return (
              <article
                key={guide.slug}
                className="bg-[#FAF9F7] border border-[#D8D2C8] hover:border-[#C2410C] rounded-md p-5 flex flex-col justify-between gap-4 shadow-2xs transition-colors"
              >
                <div className="space-y-2.5">
                  {guide.coverImage && (
                    <Link to={`${basePath}/${encodeURIComponent(guide.slug)}`} className="block overflow-hidden rounded-md border border-[#D8D2C8]">
                      <img
                        src={guide.coverImage}
                        alt={guide.title}
                        loading="lazy"
                        className="w-full h-40 object-cover"
                      />
                    </Link>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 text-[#9A3412] border border-orange-200 font-semibold">
                      <Wrench size={12} />
                      <span>{guide.categoryLabel}</span>
                    </span>
                    <div className="flex items-center gap-2 text-stone-500">
                      {hasVideo && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-100 border border-[#D8D2C8] text-[11px] font-medium text-stone-700">
                          <Video size={11} className="text-[#C2410C]" />
                          <span>วิดีโอ</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        <span>อ่าน {guide.readTimeMinutes} นาที</span>
                      </span>
                    </div>
                  </div>

                  <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                    <Link
                      to={`${basePath}/${encodeURIComponent(guide.slug)}`}
                      className="hover:text-[#C2410C] transition-colors"
                    >
                      {guide.title}
                    </Link>
                  </h2>

                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-3">
                    {guide.directAnswer}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6E1D8] flex items-center justify-between gap-3">
                  <Link
                    to={`${basePath}/${encodeURIComponent(guide.slug)}`}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#C2410C] hover:text-[#9A3412] transition-colors"
                  >
                    <span>อ่านคู่มือ</span>
                    <ArrowRight size={15} />
                  </Link>

                  <Link
                    to={guide.relatedCategoryPath || '/categories'}
                    className="text-xs font-medium text-stone-500 hover:text-[#1C1917] transition-colors truncate"
                  >
                    {guide.relatedCategoryLabel || 'ดูอะไหล่'}
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </>
  );
};

export default GuidesIndexPage;
