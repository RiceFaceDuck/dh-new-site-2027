import { useRef, useState, useEffect, useCallback } from 'react';
import { Search, MapPin, Navigation, X, ChevronLeft, ChevronRight, Info } from 'lucide-react';

const ProvidersPreviewFilterBar = ({
  searchTerm,
  setSearchTerm,
  selectedService = 'all',
  setSelectedService,
  serviceFilters = [],
  serviceCounts = {},
  requestLocation,
  userLocation,
  locationError
}) => {
  const chipsScrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncScrollCue = useCallback(() => {
    const el = chipsScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(maxScroll > 6 && el.scrollLeft < maxScroll - 6);
  }, []);

  useEffect(() => {
    syncScrollCue();
    window.addEventListener('resize', syncScrollCue);
    return () => window.removeEventListener('resize', syncScrollCue);
  }, [syncScrollCue, serviceFilters.length]);

  const scrollChipsBy = (delta) => {
    const el = chipsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="ค้นหาและกรองร้านซ่อม"
      className="w-full bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.05)] p-3 sm:p-4 mb-4 sm:mb-5 flex flex-col gap-3"
    >
      {/* Row 1: Search Input + GPS Sort Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-stone-400" />
          </div>
          <input
            type="text"
            className="block w-full h-11 pl-9 pr-10 border border-[#D8D2C8] rounded-md bg-[#F4F1EB] text-base sm:text-sm text-[#1C1917] placeholder:text-stone-400 placeholder:font-light focus:outline-hidden focus:bg-white focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 transition-colors"
            placeholder="ค้นหาชื่อร้าน, พื้นที่ หรืออาการซ่อม (เช่น ซ่อมบอร์ด, เปลี่ยนจอ)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="ล้างคำค้นหา"
              className="absolute inset-y-0 right-2 my-auto w-7 h-7 rounded-full bg-stone-200 hover:bg-stone-300 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="sm:hidden h-px bg-[#ECE8E0]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => requestLocation(true)}
          aria-pressed={Boolean(userLocation)}
          className={`inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 rounded-md font-heading text-[13.5px] sm:text-[13px] font-semibold whitespace-nowrap shrink-0 border shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_6px_-2px_rgba(28,25,23,0.12)] transition-colors cursor-pointer ${
            userLocation
              ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] hover:bg-[#D1FAE5]'
              : 'bg-[#FFF4ED] text-[#9A3412] border-[#FDBA74]/80 hover:bg-[#FFE8D6]'
          }`}
        >
          {userLocation ? (
            <>
              <MapPin className="w-4 h-4 shrink-0" />
              <span>เรียงตามระยะทางแล้ว</span>
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4 shrink-0" />
              <span>เรียงตามร้านใกล้ฉัน (GPS)</span>
            </>
          )}
        </button>
      </div>

      {/* Row 2: Quick Symptom Filter Chips + Non-overlapping Mobile Scroll Controls */}
      <div className="pt-2.5 border-t border-[#ECE8E0] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollChipsBy(-150)}
              aria-label="เลื่อนตัวกรองไปทางซ้าย"
              className="sm:hidden w-8 h-10 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-[#23272E] shadow-2xs flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <div
            ref={chipsScrollRef}
            onScroll={syncScrollCue}
            role="group"
            aria-label="กรองร้านซ่อมตามอาการ"
            className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible hide-scrollbar scroll-smooth py-0.5 sm:py-0"
          >
            {serviceFilters.map((filter) => {
              const isActive = selectedService === filter.id;
              const count = serviceCounts[filter.id];
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedService && setSelectedService(filter.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 rounded-md border text-[12.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#23272E] text-white border-[#23272E] font-medium shadow-xs'
                      : 'bg-[#FAF9F7] text-stone-700 border-[#1C1917]/[0.10] hover:border-[#EA580C]/40 hover:text-[#C2410C]'
                  }`}
                >
                  <span>{filter.label}</span>
                  {typeof count === 'number' && (
                    <span
                      className={`font-heading text-[11px] px-1.5 py-0.2 rounded-xs ${
                        isActive ? 'bg-white/20 text-stone-100' : 'bg-[#EFECE6] text-stone-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollChipsBy(150)}
              aria-label="เลื่อนดูอาการซ่อมเพิ่มเติม"
              className="sm:hidden w-8 h-10 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-[#23272E] shadow-2xs flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {!userLocation && (
          <div className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-xs text-[#9A3412] shrink-0">
            <Info className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
            <span>เปิด GPS เพื่อคำนวณระยะทางจริงจากตำแหน่งของคุณ</span>
          </div>
        )}
      </div>

      {locationError && (
        <p className="text-xs text-[#9A3412] bg-[#FFF4ED] px-3 py-1.5 rounded-md border border-[#FDBA74]/70 w-fit">
          {locationError}
        </p>
      )}
    </section>
  );
};

export default ProvidersPreviewFilterBar;
