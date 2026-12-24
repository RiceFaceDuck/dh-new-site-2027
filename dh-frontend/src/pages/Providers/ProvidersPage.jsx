import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { HelpCircle, X, MapPin, Search } from 'lucide-react';
import { useProvidersList, PROVIDER_SERVICE_FILTERS } from './hooks/useProvidersList';
import { normalizeProvinceParam, normalizeDistrictParam } from '../../utils/thaiProvinces';
import ProvidersPreviewFilterBar from '../ProvidersPreview/components/ProvidersPreviewFilterBar';
import ProvidersPreviewList from '../ProvidersPreview/components/ProvidersPreviewList';
import {
  DEFAULT_OG_IMAGE,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildProvidersFaqJsonLd,
  buildProvidersItemListJsonLd
} from '../../utils/seoConfig';

const PROVIDERS_TITLE = 'รวมร้านซ่อมคอม ร้านซ่อมโน๊ตบุ๊คใกล้ฉัน ทั่วไทย | DH-Servicehub';
const PROVIDERS_DESC =
  'ค้นหาร้านซ่อมคอมพิวเตอร์ ร้านซ่อมโน๊ตบุ๊คใกล้บ้านด้วย GPS กรองตามอาการ ซ่อมบอร์ด เปลี่ยนจอ MacBook ปริ้นเตอร์ อัปเกรด SSD/RAM ติดต่อช่างได้โดยตรง';

const ProvidersPage = () => {
  const { province: rawProvinceParam, district: rawDistrictParam } = useParams();
  const activeProvince = rawProvinceParam ? normalizeProvinceParam(rawProvinceParam) : null;
  const activeDistrict = rawDistrictParam ? normalizeDistrictParam(rawDistrictParam) : null;

  const {
    loading,
    visiblePartners,
    seoPartners,
    availableProvinces,
    availableDistricts,
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    goToPage,
    nextPage,
    prevPage,
    searchTerm,
    setSearchTerm,
    selectedService,
    setSelectedService,
    serviceCounts,
    resetFilters,
    userLocation,
    locationError,
    requestLocation,
    totalCount,
    allPartnersCount
  } = useProvidersList(activeProvince, activeDistrict);

  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  const activeServiceObj = PROVIDER_SERVICE_FILTERS.find((f) => f.id === selectedService);
  const hasActiveFilter = Boolean(searchTerm.trim() || selectedService !== 'all');

  const pageTitle = activeProvince && activeDistrict
    ? `ร้านซ่อมคอม โน๊ตบุ๊ค ${activeDistrict} จ.${activeProvince} (${totalCount} ร้าน) | DH-Servicehub`
    : activeProvince
    ? `รวมร้านซ่อมคอม ร้านซ่อมโน๊ตบุ๊ค จ.${activeProvince} (${totalCount} ร้าน) | DH-Servicehub`
    : PROVIDERS_TITLE;
  const pageDesc = activeProvince && activeDistrict
    ? `รวมร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คย่าน${activeDistrict} จังหวัด${activeProvince} ซ่อมบอร์ด เปลี่ยนจอ MacBook อัปเกรด SSD/RAM พร้อมเบอร์โทรและพิกัด Google Maps`
    : activeProvince
    ? `รวมร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คในจังหวัด${activeProvince} ซ่อมบอร์ด เปลี่ยนจอ MacBook อัปเกรด SSD/RAM พร้อมเบอร์โทรและพิกัด Google Maps`
    : PROVIDERS_DESC;
  const canonicalUrl = buildCanonicalUrl(
    activeProvince && activeDistrict
      ? `/providers/province/${encodeURIComponent(activeProvince)}/${encodeURIComponent(activeDistrict)}`
      : activeProvince
      ? `/providers/province/${encodeURIComponent(activeProvince)}`
      : '/providers'
  );
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'ค้นหาช่างและร้านซ่อมคอม', path: '/providers' },
    ...(activeProvince
      ? [{ name: `จ.${activeProvince}`, path: `/providers/province/${encodeURIComponent(activeProvince)}` }]
      : []),
    ...(activeProvince && activeDistrict
      ? [{ name: activeDistrict, path: `/providers/province/${encodeURIComponent(activeProvince)}/${encodeURIComponent(activeDistrict)}` }]
      : [])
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

      <div className="relative z-10 w-full min-h-screen pb-28 md:pb-16">
        <Helmet>
          <title>{pageTitle}</title>
          <meta name="description" content={pageDesc} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={pageDesc} />
          <meta property="og:image" content={DEFAULT_OG_IMAGE} />
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
          <script type="application/ld+json">{JSON.stringify(buildProvidersItemListJsonLd(seoPartners))}</script>
          <script type="application/ld+json">{JSON.stringify(buildProvidersFaqJsonLd())}</script>
        </Helmet>

        {/* Directory Header */}
        <header className="mb-4 sm:mb-5 pb-4 border-b border-[#D8D2C8]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <nav aria-label="เส้นทางหน้าเว็บ" className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5">
                <Link to="/" className="hover:text-[#C2410C] transition-colors">
                  หน้าหลัก
                </Link>
                <span className="text-stone-400">/</span>
                {activeProvince && activeDistrict ? (
                  <>
                    <Link to="/providers" className="hover:text-[#C2410C] transition-colors">
                      ค้นหาช่างและผู้ให้บริการ
                    </Link>
                    <span className="text-stone-400">/</span>
                    <Link
                      to={`/providers/province/${encodeURIComponent(activeProvince)}`}
                      className="hover:text-[#C2410C] transition-colors"
                    >
                      จ.{activeProvince}
                    </Link>
                    <span className="text-stone-400">/</span>
                    <span className="text-[#9A3412] font-medium">{activeDistrict}</span>
                  </>
                ) : activeProvince ? (
                  <>
                    <Link to="/providers" className="hover:text-[#C2410C] transition-colors">
                      ค้นหาช่างและผู้ให้บริการ
                    </Link>
                    <span className="text-stone-400">/</span>
                    <span className="text-[#9A3412] font-medium">จ.{activeProvince}</span>
                  </>
                ) : (
                  <span className="text-[#9A3412] font-medium">ค้นหาช่างและผู้ให้บริการ</span>
                )}
              </nav>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight">
                {activeProvince && activeDistrict
                  ? `ร้านซ่อมคอมและโน๊ตบุ๊ค ${activeDistrict} จ.${activeProvince}`
                  : activeProvince
                  ? `ร้านซ่อมคอมและโน๊ตบุ๊ค จ.${activeProvince}`
                  : 'ค้นหาช่างและร้านซ่อมใกล้คุณ'}
              </h1>

              <p className="text-stone-600 font-light mt-1 text-xs md:text-[13.5px] leading-relaxed">
                {activeProvince && activeDistrict
                  ? `รวมร้านซ่อมโน๊ตบุ๊คและคอมพิวเตอร์พาร์ทเนอร์ย่าน${activeDistrict} จังหวัด${activeProvince} ติดต่อช่างได้โดยตรงหรือเปิด GPS เทียบระยะทาง`
                  : activeProvince
                  ? `รวมร้านซ่อมโน๊ตบุ๊คและคอมพิวเตอร์พาร์ทเนอร์ในจังหวัด${activeProvince} ติดต่อช่างได้โดยตรงหรือเปิด GPS เทียบระยะทาง`
                  : 'รวมร้านซ่อมโน้ตบุ๊คและพาร์ทเนอร์ที่เปิดรับงานจริง กดเลือกอาการซ่อมหรือเปิด GPS เพื่อเรียงร้านใกล้ตัวที่สุด'}
              </p>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
              {!loading && (
                <div
                  aria-label="จำนวนผู้ให้บริการที่เปิดรับงาน"
                  className="inline-flex items-center gap-2 bg-[#FAF9F7] text-[#1C1917] border border-[#D8D2C8] rounded-md px-3 py-1.5 font-heading text-xs md:text-[12.5px] font-semibold shadow-2xs"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                  <span>
                    {activeProvince && activeDistrict
                      ? `พบ ${totalCount} ร้านใน${activeDistrict}`
                      : activeProvince
                      ? `พบ ${totalCount} ร้านใน จ.${activeProvince}`
                      : `พร้อมให้บริการ ${allPartnersCount} ร้าน`}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 bg-white text-[#1C1917] border border-[#D8D2C8] rounded-md font-heading text-xs md:text-[12.5px] font-medium hover:border-[#EA580C] hover:text-[#C2410C] hover:bg-[#FFF4ED] transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 shrink-0 text-[#EA580C]" />
                <span>วิธีใช้งาน</span>
              </button>
            </div>
          </div>
        </header>

        <ProvidersPreviewFilterBar
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          selectedService={selectedService}
          setSelectedService={setSelectedService}
          serviceFilters={PROVIDER_SERVICE_FILTERS}
          serviceCounts={serviceCounts}
          requestLocation={requestLocation}
          userLocation={userLocation}
          locationError={locationError}
        />

        <ProvidersPreviewList
          loading={loading}
          visiblePartners={visiblePartners}
          currentPage={currentPage}
          totalPages={totalPages}
          startIndex={startIndex}
          endIndex={endIndex}
          goToPage={goToPage}
          nextPage={nextPage}
          prevPage={prevPage}
          totalCount={totalCount}
          userLocation={userLocation}
          hasActiveFilter={hasActiveFilter}
          activeServiceLabel={selectedService !== 'all' ? activeServiceObj?.label : null}
          onResetFilters={resetFilters}
        />

        {/* District Internal Linking Navigation (High-Density Only) */}
        {!loading && activeProvince && availableDistricts.length > 0 && (
          <nav
            aria-label={`เลือกดูร้านซ่อมตามเขต/อำเภอใน จ.${activeProvince}`}
            className="mt-8 bg-white border border-[#D8D2C8] rounded-[10px] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="font-heading text-sm sm:text-base font-bold text-[#1C1917]">
                เลือกดูร้านซ่อมตามเขต/อำเภอ ใน จ.{activeProvince}
              </h2>
              {activeDistrict && (
                <Link
                  to={`/providers/province/${encodeURIComponent(activeProvince)}`}
                  className="text-xs font-semibold text-[#C2410C] hover:underline"
                >
                  ดูทุกร้านใน จ.{activeProvince}
                </Link>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {availableDistricts.map(({ district, count }) => {
                const isSelected = activeDistrict === district;
                return (
                  <Link
                    key={district}
                    to={`/providers/province/${encodeURIComponent(activeProvince)}/${encodeURIComponent(district)}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      isSelected
                        ? 'bg-[#23272E] text-white border-[#23272E]'
                        : 'bg-[#FAF9F7] text-[#1C1917] border-[#D8D2C8] hover:border-[#EA580C] hover:text-[#C2410C]'
                    }`}
                  >
                    <span>{district}</span>
                    <span className={isSelected ? 'text-stone-300' : 'text-stone-500'}>({count})</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* Province Internal Linking Navigation (Local SEO) */}
        {!loading && availableProvinces.length > 0 && (
          <nav
            aria-label="เลือกดูร้านซ่อมตามจังหวัด"
            className="mt-8 bg-white border border-[#D8D2C8] rounded-[10px] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="font-heading text-sm sm:text-base font-bold text-[#1C1917]">
                เลือกดูร้านซ่อมคอมและโน๊ตบุ๊คตามจังหวัด
              </h2>
              {activeProvince && (
                <Link
                  to="/providers"
                  className="text-xs font-semibold text-[#C2410C] hover:underline"
                >
                  ดูร้านทั้งหมดทุกจังหวัด ({allPartnersCount})
                </Link>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {availableProvinces.map(({ province, count }) => {
                const isSelected = activeProvince === province;
                return (
                  <Link
                    key={province}
                    to={`/providers/province/${encodeURIComponent(province)}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      isSelected
                        ? 'bg-[#23272E] text-white border-[#23272E]'
                        : 'bg-[#FAF9F7] text-[#1C1917] border-[#D8D2C8] hover:border-[#EA580C] hover:text-[#C2410C]'
                    }`}
                  >
                    <span>จ.{province}</span>
                    <span className={isSelected ? 'text-stone-300' : 'text-stone-500'}>({count})</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* Guide Modal */}
        {showGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="วิธีใช้งานหน้าค้นหาช่าง"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-[2px]"
          >
            <div className="bg-white rounded-lg border border-[#D8D2C8] shadow-xl w-full max-w-md overflow-hidden relative">
              <div className="px-4 py-3.5 border-b border-[#E5E0D8] flex items-center justify-between">
                <h3 className="font-heading text-base font-bold text-[#1C1917]">วิธีใช้งานหน้าค้นหาช่าง</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="ปิดหน้าต่าง"
                  className="w-9 h-9 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-stone-600 hover:text-[#1C1917] hover:bg-[#F4F1EB] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#F4F1EB] p-4 space-y-3">
                <div className="flex items-start gap-3 bg-white p-3 rounded-md border border-[#E5E0D8]">
                  <div className="w-9 h-9 rounded-md bg-[#FFF4ED] text-[#EA580C] border border-[#FDBA74]/60 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-heading font-semibold text-[#1C1917] text-sm">1. หาร้านใกล้บ้านด้วย GPS</h4>
                    <p className="text-xs text-stone-600 font-light mt-0.5 leading-relaxed">
                      กดปุ่ม &ldquo;เรียงตามร้านใกล้ฉัน (GPS)&rdquo; และอนุญาตพิกัด ระบบจะคำนวณระยะทางจริงและนำร้านใกล้ที่สุดขึ้นมาให้ทันที
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-white p-3 rounded-md border border-[#E5E0D8]">
                  <div className="w-9 h-9 rounded-md bg-[#FFF4ED] text-[#EA580C] border border-[#FDBA74]/60 flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-heading font-semibold text-[#1C1917] text-sm">2. กดเลือกอาการซ่อมหรือพิมพ์ค้นหา</h4>
                    <p className="text-xs text-stone-600 font-light mt-0.5 leading-relaxed">
                      แตะปุ่มกรองอาการ เช่น &ldquo;ซ่อมบอร์ด&rdquo;, &ldquo;เปลี่ยนจอ&rdquo;, &ldquo;MacBook&rdquo; หรือพิมพ์ชื่อร้านและพื้นที่ในช่องค้นหา
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-white border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="w-full h-11 bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  เข้าใจแล้ว
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default ProvidersPage;
