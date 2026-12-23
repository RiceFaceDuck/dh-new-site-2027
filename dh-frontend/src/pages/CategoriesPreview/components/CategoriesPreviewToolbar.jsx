import { useRef, useState, useEffect, useCallback } from 'react';
import { Search, X, ChevronLeft, ChevronRight, Info } from 'lucide-react';

const CategoriesPreviewToolbar = ({
  searchTerm,
  setSearchTerm,
  onSearchSubmit,
  activeGroup,
  setActiveGroup,
  groups = [],
  groupCounts = {}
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
  }, [syncScrollCue, groups.length]);

  const scrollChipsBy = (delta) => {
    const el = chipsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSearchSubmit) onSearchSubmit(searchTerm);
  };

  return (
    <section
      aria-label="ค้นหาอะไหล่และกรองหมวดหมู่"
      className="w-full bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.05)] p-3 sm:p-4 mb-5 flex flex-col gap-3"
    >
      {/* Row 1: Real Parts & PN Search Form */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-stone-400" />
          </div>
          <input
            type="text"
            aria-label="ค้นหา Part Number รุ่นเครื่อง หรือชื่ออะไหล่"
            className="block w-full h-11 pl-9 pr-10 border border-[#D8D2C8] rounded-md bg-[#F4F1EB] text-base sm:text-sm text-[#1C1917] placeholder:text-stone-400 placeholder:font-light focus:outline-hidden focus:bg-white focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 transition-colors"
            placeholder="พิมพ์รหัส Part Number (PN), รุ่นเครื่อง หรือชื่ออะไหล่..."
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

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 rounded-md bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(28,25,23,0.22)] transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>ค้นหาอะไหล่</span>
        </button>
      </form>

      {/* Row 2: 4-Group Filter Pills with Real Counts + Non-Overlapping Mobile Scroll Controls */}
      <div className="pt-2.5 border-t border-[#ECE8E0] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollChipsBy(-150)}
              aria-label="เลื่อนกลุ่มหมวดหมู่ไปทางซ้าย"
              className="sm:hidden w-8 h-10 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-[#23272E] shadow-2xs flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <div
            ref={chipsScrollRef}
            onScroll={syncScrollCue}
            role="group"
            aria-label="กรองตามกลุ่มหมวดหมู่อะไหล่"
            className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible hide-scrollbar scroll-smooth py-0.5 sm:py-0"
          >
            {groups.map((group) => {
              const isActive = activeGroup === group.id;
              const count = groupCounts[group.id];
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveGroup(group.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 rounded-md border text-[12.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#23272E] text-white border-[#23272E] font-medium shadow-xs'
                      : 'bg-[#FAF9F7] text-stone-700 border-[#1C1917]/[0.10] hover:border-[#EA580C]/40 hover:text-[#C2410C]'
                  }`}
                >
                  <span>{group.label}</span>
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
              aria-label="เลื่อนดูกลุ่มหมวดหมู่เพิ่มเติม"
              className="sm:hidden w-8 h-10 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-[#23272E] shadow-2xs flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11.5px] sm:text-xs text-stone-600 shrink-0">
          <Info className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
          <span>พิมพ์เพื่อกรองหมวดทันที หรือกด Enter เพื่อค้นหาอะไหล่ทั้งร้าน</span>
        </div>
      </div>
    </section>
  );
};

export default CategoriesPreviewToolbar;
