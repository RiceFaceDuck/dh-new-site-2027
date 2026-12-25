import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Calendar,
  ChevronDown,
  Cpu,
  MapPin,
  ShoppingBag,
  MessageCircle,
  BookOpen,
  Video
} from 'lucide-react';
import { extractYouTubeVideoId } from '../../utils/seoGuidesCatalog';
import { useOfficialGuides } from '../../hooks/useOfficialGuides';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../../utils/seoConfig';
import { trackGenerateLead } from '../../firebase/productAnalyticsService';

const GuideDetailPage = ({ isPreview = false }) => {
  const { slug } = useParams();
  const basePath = isPreview ? '/dev-preview/guides' : '/guides';
  const { getGuideBySlug, getRelatedGuides } = useOfficialGuides({ isPreview });
  const guide = getGuideBySlug(slug);
  const relatedGuides = getRelatedGuides(slug, 3);

  if (!guide) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-8 text-center space-y-4">
          <h1 className="font-heading text-xl font-bold text-[#1C1917]">ไม่พบคู่มือที่คุณต้องการ</h1>
          <p className="text-sm text-stone-600">
            ลองเลือกดูคู่มือเช็กอาการเสียและวิธีเทียบอะไหล่ทั้งหมดในศูนย์ความรู้
          </p>
          <Link
            to={basePath}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold bg-[#1C1917] text-white hover:bg-stone-800 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>กลับหน้าศูนย์คู่มือ</span>
          </Link>
        </div>
      </div>
    );
  }

  const canonicalUrl = buildCanonicalUrl(`/guides/${encodeURIComponent(guide.slug)}`);
  const pageTitle = `${guide.title} | DH-Servicehub`;
  const ogImage = guide.coverImage || DEFAULT_OG_IMAGE;
  const youtubeId = extractYouTubeVideoId(guide.youtubeUrl);
  const diagnosticRows = Array.isArray(guide.diagnosticTable) ? guide.diagnosticTable : [];
  const stepsList = Array.isArray(guide.steps) ? guide.steps : [];
  const faqsList = Array.isArray(guide.faqs) ? guide.faqs : [];
  const relatedProductIds = Array.isArray(guide.relatedProductIds) ? guide.relatedProductIds : [];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'คู่มือเช็กอาการ & อะไหล่', path: '/guides' },
    { name: guide.shortTitle || guide.title, path: `/guides/${guide.slug}` }
  ]);

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    image: ogImage,
    dateModified: guide.updatedAt,
    author: { '@type': 'Organization', name: 'DH Notebook (DH-Servicehub)' },
    publisher: { '@type': 'Organization', name: 'DH Notebook (DH-Servicehub)', logo: DEFAULT_OG_IMAGE },
    mainEntityOfPage: canonicalUrl
  };

  const howToJsonLd = stepsList.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: guide.title,
    description: guide.description,
    step: stepsList.map((s, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: s.title,
      text: s.detail
    }))
  } : null;

  const faqJsonLd = faqsList.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqsList.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer }
    }))
  } : null;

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
          <title>{pageTitle}</title>
          <meta name="description" content={guide.description} />
          {isPreview && <meta name="robots" content="noindex" />}
          {!isPreview && <link rel="canonical" href={canonicalUrl} />}
          <meta property="og:type" content="article" />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={guide.description} />
          <meta property="og:image" content={ogImage} />
          {!isPreview && (
            <script type="application/ld+json">{JSON.stringify(articleJsonLd)}</script>
          )}
          {!isPreview && howToJsonLd && (
            <script type="application/ld+json">{JSON.stringify(howToJsonLd)}</script>
          )}
          {!isPreview && faqJsonLd && (
            <script type="application/ld+json">{JSON.stringify(faqJsonLd)}</script>
          )}
          {!isPreview && (
            <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
          )}
        </Helmet>

        {isPreview && (
          <div className="mb-4 px-3.5 py-2 rounded-md bg-[#1C1917] text-[#FAF9F7] border border-[#3F3A34] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold">
              โหมดทดลองหน้าจอ (Sandbox Preview — ข้อมูลคงที่ 0 Reads)
            </span>
            <Link to={basePath} className="underline text-orange-300 hover:text-orange-200">
              กลับหน้ารวมคู่มือ Preview
            </Link>
          </div>
        )}

        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Main Article Column */}
          <article className="space-y-5">
            {/* Article Header Card */}
            <header className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-5 sm:p-6 space-y-3 shadow-2xs">
              <nav aria-label="เส้นทางหน้าเว็บ" className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                <Link to="/" className="hover:text-[#C2410C] transition-colors">หน้าหลัก</Link>
                <span className="text-stone-400">/</span>
                <Link to={basePath} className="hover:text-[#C2410C] transition-colors">คู่มือเช็กอาการ &amp; อะไหล่</Link>
                <span className="text-stone-400">/</span>
                <span className="text-[#9A3412] font-medium">{guide.shortTitle}</span>
              </nav>

              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="px-2.5 py-0.5 rounded-md bg-orange-50 text-[#9A3412] border border-orange-200 font-semibold">
                  {guide.categoryLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-stone-500">
                  <Clock size={13} />
                  <span>อ่าน {guide.readTimeMinutes} นาที</span>
                </span>
                <span className="inline-flex items-center gap-1 text-stone-500">
                  <Calendar size={13} />
                  <span>อัปเดต {guide.updatedAt}</span>
                </span>
              </div>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-snug">
                {guide.title}
              </h1>

              {/* Direct Answer Box (AI Overviews / Busy Reader Ready) */}
              <div className="mt-2 bg-white border border-[#D8D2C8] border-l-4 border-l-[#C2410C] rounded-md p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wide text-[#9A3412]">
                  คำตอบสรุปใน 30 วินาที
                </div>
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                  {guide.directAnswer}
                </p>
              </div>

              {guide.coverImage && (
                <div className="pt-2">
                  <img
                    src={guide.coverImage}
                    alt={guide.title}
                    className="w-full max-h-80 object-cover rounded-md border border-[#D8D2C8]"
                  />
                </div>
              )}
            </header>

            {/* Privacy-Enhanced YouTube Video Embed */}
            {youtubeId && (
              <section className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-5 sm:p-6 space-y-3 shadow-2xs">
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] flex items-center gap-2">
                  <Video size={18} className="text-[#C2410C]" />
                  <span>วิดีโอสาธิตและแนวทางตรวจสอบ</span>
                </h2>
                <div className="aspect-video w-full overflow-hidden rounded-md border border-[#D8D2C8] bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                    title={guide.title}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
              </section>
            )}

            {/* Quick Diagnostic Table */}
            {diagnosticRows.length > 0 && (
              <section className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-5 sm:p-6 space-y-3 shadow-2xs">
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917]">
                  ตารางเทียบอาการเบื้องต้น
                </h2>
                <div className="overflow-x-auto border border-[#D8D2C8] rounded-md bg-white">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-stone-100 border-b border-[#D8D2C8] text-[#1C1917]">
                        <th className="py-2.5 px-3 font-bold">อาการที่พบ</th>
                        <th className="py-2.5 px-3 font-bold">สาเหตุที่เป็นไปได้</th>
                        <th className="py-2.5 px-3 font-bold">แนวทางแก้ไข</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-stone-700">
                      {diagnosticRows.map((row, idx) => (
                        <tr key={idx} className="align-top">
                          <td className="py-2.5 px-3 font-medium text-[#1C1917]">{row.symptom}</td>
                          <td className="py-2.5 px-3">{row.likelyCause}</td>
                          <td className="py-2.5 px-3">{row.recommendedAction}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Step-by-step HowTo */}
            {stepsList.length > 0 && (
              <section className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-5 sm:p-6 space-y-4 shadow-2xs">
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917]">
                  ขั้นตอนตรวจสอบและเทียบอะไหล่
                </h2>
                <ol className="space-y-3">
                  {stepsList.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 bg-white border border-[#D8D2C8] rounded-md p-3.5"
                    >
                      <span className="w-6 h-6 rounded-md bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-heading text-sm font-bold text-[#1C1917]">
                          {step.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* FAQ Accordion */}
            {faqsList.length > 0 && (
              <section className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-5 sm:p-6 space-y-3 shadow-2xs">
                <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917]">
                  คำถามที่พบบ่อย
                </h2>
                <div className="divide-y divide-[#D8D2C8] bg-white border border-[#D8D2C8] rounded-md px-4">
                  {faqsList.map((faq, idx) => (
                    <details key={idx} className="group py-3">
                      <summary className="flex items-center justify-between gap-2 cursor-pointer list-none text-xs sm:text-sm font-bold text-[#1C1917] hover:text-[#C2410C]">
                        <span>{faq.question}</span>
                        <ChevronDown
                          size={16}
                          className="text-stone-400 shrink-0 transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <p className="mt-2 text-xs sm:text-sm text-stone-600 leading-relaxed">
                        {faq.answer}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* Right Action Sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-20">
            {/* Two-Track CTA Card */}
            <div className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-4 space-y-3 shadow-2xs">
              <h2 className="font-heading text-sm font-bold text-[#1C1917]">
                ขั้นตอนถัดไปสำหรับคุณ
              </h2>

              <Link
                to={guide.relatedCategoryPath}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-md text-xs sm:text-sm font-bold bg-[#C2410C] hover:bg-[#9A3412] text-white transition-colors"
              >
                <ShoppingBag size={15} />
                <span>{guide.relatedCategoryLabel}</span>
              </Link>

              {Array.isArray(guide.relatedBrandLinks) && guide.relatedBrandLinks.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {guide.relatedBrandLinks.map((b) => (
                    <Link
                      key={b.path}
                      to={b.path}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white text-stone-700 border border-[#D8D2C8] hover:border-[#C2410C] hover:text-[#9A3412] transition-colors"
                    >
                      {b.label}
                    </Link>
                  ))}
                </div>
              )}

              {relatedProductIds.length > 0 && (
                <div className="pt-2 border-t border-[#E6E1D8] space-y-1.5">
                  <div className="text-[11px] font-bold text-stone-500">อะไหล่แนะนำที่เกี่ยวข้อง</div>
                  <div className="flex flex-wrap gap-1.5">
                    {relatedProductIds.map((sku) => (
                      <Link
                        key={sku}
                        to={`/product/${encodeURIComponent(sku)}`}
                        className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-white text-[#9A3412] border border-[#D8D2C8] hover:border-[#C2410C] transition-colors"
                      >
                        {sku}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[#E6E1D8] space-y-2">
                <Link
                  to="/hardware-scanner"
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold bg-[#1C1917] text-white hover:bg-stone-800 transition-colors"
                >
                  <Cpu size={14} />
                  <span>สแกนเช็กรุ่นเครื่องฟรี</span>
                </Link>
                <Link
                  to="/providers"
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold bg-white text-[#1C1917] border border-[#D8D2C8] hover:border-[#C2410C] transition-colors"
                >
                  <MapPin size={14} className="text-[#C2410C]" />
                  <span>ค้นหาร้านซ่อมใกล้ฉัน</span>
                </Link>
                <a
                  href="https://line.me/R/ti/p/@dhnotebook"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackGenerateLead({ leadSource: 'line_oa_click', label: guide.slug })}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold bg-[#06C755] hover:opacity-95 text-white transition-opacity"
                >
                  <MessageCircle size={14} />
                  <span>ทัก LINE ช่างช่วยเทียบ</span>
                </a>
              </div>
            </div>

            {/* Related Guides Card */}
            {relatedGuides.length > 0 && (
              <div className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-4 space-y-3 shadow-2xs">
                <h2 className="font-heading text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                  <BookOpen size={15} className="text-[#C2410C]" />
                  <span>คู่มืออื่นที่น่าสนใจ</span>
                </h2>
                <ul className="space-y-2">
                  {relatedGuides.map((g) => (
                    <li key={g.slug} className="border-b border-[#E6E1D8] last:border-b-0 pb-2 last:pb-0">
                      <Link
                        to={`${basePath}/${encodeURIComponent(g.slug)}`}
                        className="text-xs font-semibold text-stone-700 hover:text-[#C2410C] leading-snug block transition-colors"
                      >
                        {g.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
};

export default GuideDetailPage;
