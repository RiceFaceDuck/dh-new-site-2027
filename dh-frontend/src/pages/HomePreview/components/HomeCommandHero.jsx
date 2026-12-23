import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  LayoutGrid,
  MapPin,
  Cpu,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const QUICK_SEARCH_TERMS = ['หน้าจอ', 'คีย์บอร์ด', 'สายชาร์จ', 'พัดลม', 'สายแพร'];

const HomeCommandHero = ({ banners = [], loading, autoplay, autoplaySpeed = 5000 }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const totalBanners = banners.length;
  const safeIndex = totalBanners > 0 ? currentIndex % totalBanners : 0;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const handleNext = useCallback(() => {
    if (totalBanners <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalBanners);
  }, [totalBanners]);

  const handlePrev = useCallback(() => {
    if (totalBanners <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + totalBanners) % totalBanners);
  }, [totalBanners]);

  useEffect(() => {
    if (!autoplay || isPaused || prefersReducedMotion || totalBanners <= 1) return;
    const timer = setInterval(handleNext, autoplaySpeed);
    return () => clearInterval(timer);
  }, [autoplay, isPaused, prefersReducedMotion, totalBanners, autoplaySpeed, handleNext]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/categories');
    }
  };

  const handleQuickTerm = (term) => {
    navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };
  const handleTouchMove = (e) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };
  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 50) handleNext();
    else if (diff < -50) handlePrev();
    touchStartX.current = 0;
    touchEndX.current = 0;
  };

  const activeBanner = banners[safeIndex];

  return (
    <section
      aria-label="ค้นหาอะไหล่และบริการหลัก"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch"
    >
      {/* Left Column: Deep Matte Obsidian Command Console */}
      <div className="lg:col-span-7 relative overflow-hidden bg-linear-to-b from-[#272B33] to-[#1A1D23] border border-white/10 rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_42px_-16px_rgba(17,20,26,0.42),0_6px_14px_-4px_rgba(17,20,26,0.20)] p-5 sm:p-6 lg:p-7 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6px] rounded-[6px] border border-white/[0.05]"
        />
        <div className="relative z-10">
          <span className="text-xs font-heading font-semibold text-[#FB923C]">
            DH-Servicehub • อะไหล่โน้ตบุ๊คและเครือข่ายร้านซ่อม
          </span>

          <h1 className="font-heading text-[22px] sm:text-[26px] lg:text-[29px] font-bold text-[#F8FAFC] leading-[1.25] mt-1.5">
            ค้นหาอะไหล่โน้ตบุ๊คตรงรุ่น และร้านซ่อมใกล้คุณ
          </h1>

          <p className="text-[13.5px] sm:text-sm text-[#A8B0BC] leading-relaxed mt-2">
            ค้นหาด้วยชื่อรุ่นเครื่องหรือรหัส Part Number (PN) เลือกดูตามหมวดอะไหล่ หรือค้นหาช่างและร้านซ่อมที่เปิดรับงานใกล้ตำแหน่งของคุณ
          </p>

          {/* Recessed Dark Search Input (IME-safe via native form submit) */}
          <form onSubmit={handleSearchSubmit} role="search" className="mt-4">
            <label htmlFor="preview-home-search" className="sr-only">
              ค้นหาอะไหล่ รหัส Part Number หรือรุ่นโน้ตบุ๊ค
            </label>
            <div className="relative flex items-center">
              <Search
                size={17}
                strokeWidth={2}
                className="absolute left-3.5 text-stone-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="preview-home-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.nativeEvent?.isComposing || e.keyCode === 229)) {
                    e.preventDefault();
                  }
                }}
                placeholder="พิมพ์ชื่อรุ่นเครื่อง หรือรหัส Part Number (เช่น N156HGA, 19.5V)..."
                className="w-full h-12 text-base sm:text-sm pl-10 pr-[124px] bg-[#14171C] focus:bg-[#0F1216] text-white placeholder:text-slate-400 placeholder:font-light border border-white/12 shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] focus:border-[#F06524] focus:ring-2 focus:ring-[#F06524]/25 rounded-md focus:outline-hidden transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-[98px] w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-stone-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={13} strokeWidth={2.5} />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 h-9 px-3.5 bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white font-heading text-[13px] font-semibold rounded-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_12px_-2px_rgba(220,76,11,0.5)] transition-all cursor-pointer whitespace-nowrap"
              >
                ค้นหาอะไหล่
              </button>
            </div>
          </form>

          {/* Quick Search Shortcuts */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-stone-400 mr-0.5">ค้นหาบ่อย:</span>
            {QUICK_SEARCH_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleQuickTerm(term)}
                className="min-h-[32px] px-2.5 rounded-sm bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs text-stone-200 hover:text-white transition-colors cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Dual-Track Primary Actions */}
        <div className="relative z-10 mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2.5">
          <Link
            to="/categories"
            className="min-h-[44px] px-4 rounded-md bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white border border-[#C2410C]/80 font-heading text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_-4px_rgba(220,76,11,0.45)] transition-all"
          >
            <LayoutGrid size={16} />
            <span>ดูหมวดหมู่อะไหล่</span>
          </Link>

          <Link
            to="/providers"
            className="min-h-[44px] px-4 rounded-md bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-stone-100 font-heading text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <MapPin size={16} className="text-[#FB923C]" />
            <span>ค้นหาช่าง / ร้านซ่อม</span>
          </Link>

          <Link
            to="/hardware-scanner"
            className="min-h-[44px] px-2.5 text-[13px] font-medium text-stone-300 hover:text-white underline decoration-white/30 hover:decoration-[#FB923C] underline-offset-4 inline-flex items-center gap-1.5 transition-colors"
          >
            <Cpu size={15} className="shrink-0 text-[#FB923C]" />
            <span>ไม่ทราบรุ่น? เช็คสเปคเครื่องฟรี</span>
          </Link>
        </div>
      </div>

      {/* Right Column: Warm Stone Studio Showcase Frame */}
      <div
        className="lg:col-span-5 bg-[#FAF9F7] border border-[#1C1917]/[0.09] rounded-lg overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_18px_38px_-14px_rgba(28,25,23,0.18),0_4px_10px_-2px_rgba(28,25,23,0.06)] flex flex-col"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:flex-1 lg:min-h-[260px] bg-linear-to-b from-[#EAE7E0] to-[#DFDBD3] overflow-hidden">
          {loading ? (
            <div className="w-full h-full bg-slate-100 animate-pulse" aria-label="กำลังโหลดแบนเนอร์" />
          ) : (
            banners.map((banner, index) => {
              const isActive = index === safeIndex;
              const isContain = banner.imageFit === 'contain';
              const overlayColor = banner.overlay?.color || '#132642';
              const overlayOpacity = (banner.overlay?.opacity ?? 82) / 100;
              const overlayDirection = banner.overlay?.direction || 'to-r';
              const isOverlayEnabled = !isContain && banner.overlay?.enabled !== false;

              let gradientBackground = `linear-gradient(to right, ${overlayColor} 0%, ${overlayColor} 45%, transparent 100%)`;
              if (overlayDirection === 'to-t') {
                gradientBackground = `linear-gradient(to top, ${overlayColor} 0%, ${overlayColor} 60%, transparent 100%)`;
              } else if (overlayDirection === 'full') {
                gradientBackground = overlayColor;
              }

              const hasForegroundText =
                Boolean(banner.badge?.isActive && banner.badge?.text) ||
                Boolean(banner.title) ||
                Boolean(banner.subtitle?.isActive && banner.subtitle?.text) ||
                Boolean(banner.primaryButton?.isActive && banner.primaryButton?.label) ||
                Boolean(banner.secondaryButton?.isActive && banner.secondaryButton?.label);

              return (
                <div
                  key={banner.id || index}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 w-full h-full transition-opacity duration-500 motion-reduce:transition-none ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  } ${isContain ? 'bg-[#F5F4F1]' : 'bg-[#1C1917]'}`}
                >
                  <img
                    src={banner.imageUrl || '/user-bg.webp'}
                    alt={banner.badge?.text || 'แบนเนอร์ประชาสัมพันธ์ DH-Servicehub'}
                    loading={index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : 'low'}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/user-bg.webp';
                    }}
                    className={`w-full h-full ${
                      isContain ? 'object-contain object-center' : 'object-cover object-center'
                    }`}
                  />

                  {isOverlayEnabled && overlayOpacity > 0 && hasForegroundText && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{ background: gradientBackground, opacity: overlayOpacity }}
                    />
                  )}

                  {!isContain && hasForegroundText && (
                    <div
                      className={`absolute inset-0 z-10 p-4 sm:p-5 flex flex-col justify-center ${
                        banner.textAlignment === 'center'
                          ? 'items-center text-center'
                          : 'items-start text-left'
                      }`}
                    >
                      {banner.badge?.isActive && banner.badge?.text && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-xs text-[10px] font-heading font-bold uppercase tracking-wider mb-1.5"
                          style={{
                            backgroundColor: `${banner.badge.color || '#facc15'}25`,
                            color: banner.badge.color || '#facc15',
                            border: `1px solid ${banner.badge.color || '#facc15'}50`
                          }}
                        >
                          {banner.badge.text}
                        </span>
                      )}

                      {banner.title && (
                        <h2
                          className="font-heading text-base sm:text-lg font-bold leading-snug text-white max-w-md mb-2"
                          dangerouslySetInnerHTML={{ __html: banner.title }}
                        />
                      )}

                      {banner.subtitle?.isActive && banner.subtitle?.text && (
                        <p className="text-xs text-slate-200 max-w-sm mb-3 leading-relaxed line-clamp-2">
                          {banner.subtitle.text}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {banner.primaryButton?.isActive && banner.primaryButton?.label && (
                          <Link
                            to={banner.primaryButton.link || '/categories'}
                            tabIndex={isActive ? 0 : -1}
                            className="px-3.5 py-1.5 rounded-sm bg-yellow-400 hover:bg-yellow-300 text-slate-900 font-heading text-xs font-semibold transition-colors"
                          >
                            {banner.primaryButton.label}
                          </Link>
                        )}
                        {banner.secondaryButton?.isActive && banner.secondaryButton?.label && (
                          <Link
                            to={banner.secondaryButton.link || '/providers'}
                            tabIndex={isActive ? 0 : -1}
                            className="px-3.5 py-1.5 rounded-sm bg-white/95 hover:bg-white text-slate-900 font-heading text-xs font-semibold transition-colors"
                          >
                            {banner.secondaryButton.label}
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Dedicated Bottom Carousel Bar */}
        <div className="px-3 py-2 bg-[#F7F6F3] border-t border-[#1C1917]/[0.07] flex items-center justify-between gap-2">
          <div className="text-xs text-stone-700 font-medium truncate">
            {activeBanner?.badge?.isActive && activeBanner?.badge?.text
              ? activeBanner.badge.text
              : 'ข่าวสารและแคมเปญ'}
            {totalBanners > 1 && (
              <span className="text-stone-400 ml-1.5">
                ({safeIndex + 1}/{totalBanners})
              </span>
            )}
          </div>

          {totalBanners > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="แบนเนอร์ก่อนหน้า"
                className="w-8 h-8 rounded-sm border border-[#1C1917]/[0.12] bg-white hover:bg-[#EFECE7] text-stone-700 flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-1 px-1">
                {banners.map((b, idx) => (
                  <button
                    key={b.id || idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`ไปยังแบนเนอร์ที่ ${idx + 1}`}
                    aria-current={idx === safeIndex ? 'true' : undefined}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-5 bg-[#EA580C]'
                        : 'w-2 bg-stone-300 hover:bg-stone-400'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                aria-label="แบนเนอร์ถัดไป"
                className="w-8 h-8 rounded-sm border border-[#1C1917]/[0.12] bg-white hover:bg-[#EFECE7] text-stone-700 flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default HomeCommandHero;
