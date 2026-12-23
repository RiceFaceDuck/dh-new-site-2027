import { useState, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { Layers, RotateCcw, Search } from 'lucide-react';
import { useCategories } from './hooks/useCategories';
import { CATEGORY_GROUPS, getCategoryMeta } from './utils/categoryIcons';
import CategoriesPreviewToolbar from '../CategoriesPreview/components/CategoriesPreviewToolbar';
import CategoriesPreviewCard from '../CategoriesPreview/components/CategoriesPreviewCard';
import CategoriesPreviewModal from '../CategoriesPreview/components/CategoriesPreviewModal';
import CategoriesPreviewFeatured from '../CategoriesPreview/components/CategoriesPreviewFeatured';
import {
  DEFAULT_OG_IMAGE,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl
} from '../../utils/seoConfig';

const CATEGORIES_TITLE = 'หมวดหมู่อะไหล่โน๊ตบุ๊คทั้งหมด จอ คีย์บอร์ด สายชาร์จ พัดลม | DH-Servicehub';
const CATEGORIES_DESC =
  'เลือกดูหมวดหมู่อะไหล่โน๊ตบุ๊คครบวงจร หน้าจอโน๊ตบุ๊ค คีย์บอร์ด สายชาร์จ พัดลม บานพับ สายแพร ลำโพง จัดส่งทั่วประเทศไทย';

const MOBILE_INITIAL_LIMIT = 6;

const CategoriesMain = () => {
  const navigate = useNavigate();
  const { categories, loading, error } = useCategories();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Client-side group counts (0 Extra Firestore Reads)
  const groupCounts = useMemo(() => {
    const list = Array.isArray(categories) ? categories : [];
    const counts = { all: list.length };
    CATEGORY_GROUPS.forEach((g) => {
      if (g.id !== 'all') counts[g.id] = 0;
    });
    list.forEach((cat) => {
      const { group } = getCategoryMeta(cat);
      if (typeof counts[group] === 'number') {
        counts[group] += 1;
      }
    });
    return counts;
  }, [categories]);

  // Client-side filter by group + quick category search
  const filteredCategories = useMemo(() => {
    const list = Array.isArray(categories) ? categories : [];
    const q = searchTerm.trim().toLowerCase();

    return list.filter((cat) => {
      const matchesGroup =
        activeGroup === 'all' || getCategoryMeta(cat).group === activeGroup;
      if (!matchesGroup) return false;
      if (!q) return true;
      return (
        (cat.name || '').toLowerCase().includes(q) ||
        (cat.type || '').toLowerCase().includes(q)
      );
    });
  }, [categories, activeGroup, searchTerm]);

  const hasLocalFilter = activeGroup !== 'all' || Boolean(searchTerm.trim());
  const shouldTruncateMobile =
    !hasLocalFilter && filteredCategories.length > MOBILE_INITIAL_LIMIT;
  const mobileVisibleCategories = shouldTruncateMobile
    ? filteredCategories.slice(0, MOBILE_INITIAL_LIMIT)
    : filteredCategories;

  const handleSearchSubmit = (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (!q) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const resetFilters = () => {
    setActiveGroup('all');
    setSearchTerm('');
  };

  const canonicalUrl = buildCanonicalUrl('/categories');
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: CATEGORIES_TITLE,
    description: CATEGORIES_DESC,
    url: canonicalUrl
  };
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'หมวดหมู่อะไหล่โน๊ตบุ๊ค', path: '/categories' }
  ]);

  return (
    <>
      {/* Warm Matte Stone Studio Canvas */}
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

      <div className="relative z-10 w-full min-h-screen pb-28 md:pb-16">
        <Helmet>
          <title>{CATEGORIES_TITLE}</title>
          <meta name="description" content={CATEGORIES_DESC} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={CATEGORIES_TITLE} />
          <meta property="og:description" content={CATEGORIES_DESC} />
          <meta property="og:image" content={DEFAULT_OG_IMAGE} />
          <script type="application/ld+json">{JSON.stringify(collectionJsonLd)}</script>
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        {/* Directory Header */}
        <header className="mb-4 sm:mb-5 pb-4 border-b border-[#D8D2C8]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <nav
                aria-label="เส้นทางหน้าเว็บ"
                className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5"
              >
                <Link to="/" className="hover:text-[#C2410C] transition-colors">
                  หน้าหลัก
                </Link>
                <span className="text-stone-400">/</span>
                <span className="text-[#9A3412] font-medium">หมวดหมู่อะไหล่</span>
              </nav>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight">
                หมวดหมู่อะไหล่โน้ตบุ๊ก
              </h1>

              <p className="text-stone-600 font-light mt-1 text-xs md:text-[13.5px] leading-relaxed">
                เลือกตามประเภทชิ้นส่วน หรือค้นหาด้วย Part Number (PN) และรุ่นเครื่องเพื่อหาอะไหล่ตรงรุ่นได้ทันที
              </p>
            </div>

            {!loading && categories.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <div
                  aria-label="จำนวนหมวดหมู่อะไหล่ที่เปิดใช้งาน"
                  className="inline-flex items-center gap-2 bg-[#FAF9F7] text-[#1C1917] border border-[#D8D2C8] rounded-md px-3 py-1.5 font-heading text-xs md:text-[12.5px] font-semibold shadow-2xs"
                >
                  <Layers className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                  <span>ทั้งหมด {categories.length} หมวดหมู่</span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Unified Parts Finder & Group Filter Bar */}
        <CategoriesPreviewToolbar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onSearchSubmit={handleSearchSubmit}
          activeGroup={activeGroup}
          setActiveGroup={setActiveGroup}
          groups={CATEGORY_GROUPS}
          groupCounts={groupCounts}
        />

        {/* Category Grid Section */}
        <section aria-label="รายการหมวดหมู่อะไหล่">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 md:gap-3.5">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="animate-pulse flex items-center gap-3 p-3 bg-white rounded-[10px] border border-[#D8D2C8] shadow-xs"
                >
                  <div className="w-12 h-12 md:w-14 md:h-14 bg-[#F4F1EB] rounded-[8px] shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="h-2.5 bg-stone-200 rounded-sm w-1/2" />
                    <div className="h-4 bg-stone-200 rounded-sm w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-5 bg-red-50 text-red-700 rounded-[10px] border border-red-200 text-center text-sm">
              {error}
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="p-8 md:p-10 text-center bg-white rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] flex flex-col items-center gap-3">
              <p className="font-heading text-sm md:text-base font-bold text-[#1C1917]">
                ไม่พบหมวดหมู่ที่ตรงกับ &ldquo;{searchTerm}&rdquo;
              </p>
              <p className="text-xs md:text-sm text-stone-500 font-light max-w-md">
                หากต้องการค้นหาด้วยรหัส Part Number (PN) หรือชื่อรุ่นโน้ตบุ๊ก กดปุ่มค้นหาอะไหล่ทั้งร้านได้เลยค่ะ
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                {searchTerm.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSearchSubmit(searchTerm)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-md bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-xs md:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>ค้นหา &ldquo;{searchTerm.trim()}&rdquo; ในสินค้าทั้งร้าน</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-md bg-[#FAF9F7] hover:bg-[#F4F1EB] text-[#1C1917] border border-[#D8D2C8] font-heading text-xs md:text-sm font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#EA580C]" />
                  <span>ล้างตัวกรอง</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Compact 2-Column Grid + Single Modal Trigger */}
              <div className="block md:hidden">
                <div className="grid grid-cols-2 gap-2.5">
                  {mobileVisibleCategories.map((cat) => (
                    <CategoriesPreviewCard
                      key={cat.id || cat.type}
                      category={cat}
                      compact
                    />
                  ))}
                </div>

                {shouldTruncateMobile && (
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="mt-3 w-full min-h-[44px] bg-white hover:bg-[#FAF9F7] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] rounded-[10px] flex items-center justify-center gap-1.5 font-heading text-[13px] font-semibold text-[#1C1917] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span>+ ดูครบทั้งหมด {categories.length} หมวดหมู่</span>
                  </button>
                )}
              </div>

              {/* Tablet & Desktop Grid (3 Cols Tablet / 4 Cols PC) */}
              <div className="hidden md:grid md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {filteredCategories.map((cat) => (
                  <CategoriesPreviewCard key={cat.id || cat.type} category={cat} />
                ))}
              </div>
            </>
          )}
        </section>

        {/* All Categories Modal (createPortal z-[9999] above BottomNav & Chat Widget) */}
        <CategoriesPreviewModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          categories={categories || []}
        />

        {/* Lazy Featured Products (0 Extra Reads until scrolled into view) */}
        <CategoriesPreviewFeatured />
      </div>
    </>
  );
};

export default CategoriesMain;
