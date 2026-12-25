import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import ProductList from '../components/ProductList';
import LazyImage from '../components/common/LazyImage';
import {
  Search,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Database,
  Wrench,
  Phone,
  MessageCircle,
  X,
  ShieldCheck,
  Store,
  Clock,
  MapPin,
  RotateCcw
} from 'lucide-react';
import { filterProductsByQuery, findRelatedProducts } from '../utils/searchMatcher';
import { getStorefrontCatalog, subscribeStorefrontCatalogUpdates } from '../services/storefrontCatalogService';
import { marketingService } from '../firebase/marketingService';
import { fetchAllActivePartners } from '../firebase/partnerLocationService';
import { calculateDistance } from '../utils/geoUtils';
import useAdViewTracker from '../hooks/useAdViewTracker';

const ITEMS_PER_PAGE = 50;

const POPULAR_TAGS = [
  'อะแดปเตอร์',
  'คีย์บอร์ด',
  'หน้าจอ',
  'พัดลม',
  'บานพับ',
  'สายแพร',
  'ลำโพง',
  'Dell',
  'HP',
  'Lenovo',
  'Acer',
  'Asus',
  'Apple'
];

const SHORTCUT_CATEGORIES = [
  { name: 'อะแดปเตอร์ชาร์จ', query: 'อะแดปเตอร์', desc: 'ครบทุกแบรนด์ ทุกรุ่น' },
  { name: 'หน้าจอ LCD/LED', query: 'หน้าจอ', desc: '14.0, 15.6, ทุกขนาด' },
  { name: 'ลำโพงโน๊ตบุ๊ค', query: 'ลำโพง', desc: 'ตรงรุ่น เสียงใสชัดเจน' },
  { name: 'คีย์บอร์ด', query: 'คีย์บอร์ด', desc: 'ปุ่มไฟ/ธรรมดา ทุกรุ่น' },
  { name: 'พัดลมระบายความร้อน', query: 'พัดลม', desc: 'ตรงรุ่น ระบายความร้อนดี' },
  { name: 'บานพับและสายแพร', query: 'บานพับ', desc: 'แข็งแรง ทนทาน' }
];

const getPageNumbers = (current, total) => {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [];
  if (current <= 3) {
    pages.push(1, 2, 3, 4, '...', total);
  } else if (current >= total - 2) {
    pages.push(1, '...', total - 3, total - 2, total - 1, total);
  } else {
    pages.push(1, '...', current - 1, current, current + 1, '...', total);
  }
  return pages;
};

const SearchTechnicianCardItem = ({ ad, onContactClick }) => {
  const { ref: cardRef } = useAdViewTracker({
    adId: ad?.id,
    adCollection: 'partner_ads',
    adType: ad?.type || 'BUSINESS_CARD',
    ownerId: ad?.ownerId || 'unknown',
    placement: 'search_technician_modal',
    threshold: 0.5,
    dwellTimeMs: 1000,
    enabled: Boolean(ad?.id),
    metadata: {
      title: ad.title || ad.partnerName
    }
  });

  // Distance Formatter: จัดรูปแบบระยะทางมาตรฐาน
  const getDisplayDistance = () => {
    if (typeof ad.distanceKm === 'number' && !isNaN(ad.distanceKm)) {
      return ad.distanceKm < 1
        ? `${Math.round(ad.distanceKm * 1000)} เมตร`
        : `${Math.floor(ad.distanceKm)} กม.`;
    }
    if (ad.formattedDistance) return ad.formattedDistance;
    return null;
  };
  const displayDistance = getDisplayDistance();

  return (
    <div ref={cardRef} className="bg-white rounded-md border border-[#D8D2C8] p-4 shadow-xs space-y-3">
      {ad.imageUrl && (
        <div className="w-full aspect-video bg-[#F4F1EB] rounded-md overflow-hidden flex items-center justify-center border border-[#ECE8E0]">
          <LazyImage
            src={ad.imageUrl}
            alt={ad.title || ad.partnerName || 'นามบัตรช่าง'}
            className="w-full h-full object-cover"
            imgClassName="object-cover"
            fallbackSrc="/logo.png"
          />
        </div>
      )}
      <div className="space-y-1">
        <div className="inline-flex max-w-full">
          <div className="p-[1px] rounded-xs bg-gradient-to-r from-violet-500 via-pink-500 via-amber-400 via-emerald-400 to-cyan-500 shadow-xs max-w-full">
            <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-xs px-2 py-0.5 rounded-xs max-w-full">
              <MapPin size={11} className="text-violet-600 shrink-0" />
              <span className="text-[11px] sm:text-xs font-normal text-stone-700 tracking-tight truncate">
                {displayDistance ? (
                  <>เดินทาง <span className="text-violet-700 font-medium">{displayDistance}</span></>
                ) : (
                  <span>ไม่ทราบระยะทาง</span>
                )}
              </span>
            </div>
          </div>
        </div>

        <h4 className="font-heading font-bold text-[#1C1917] text-lg leading-tight pt-0.5">
          {ad.title || ad.partnerName || 'ร้านช่างซ่อมโน๊ตบุ๊ค'}
        </h4>

        {ad.description && (
          <p className="text-sm text-stone-600 font-normal leading-relaxed whitespace-pre-line break-words pt-0.5">
            {ad.description}
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        {ad.phone && (
          <a
            href={`tel:${ad.phone}`}
            onClick={() => onContactClick(ad, 'phone_call', `tel:${ad.phone}`)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-medium tracking-wide transition-all shadow-2xs cursor-pointer active:scale-95"
          >
            <Phone size={13} /> โทรหาช่าง
          </a>
        )}
        {ad.messengerUrl && (
          <a
            href={ad.messengerUrl.startsWith('http') ? ad.messengerUrl : `https://${ad.messengerUrl}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => onContactClick(ad, 'facebook_chat', ad.messengerUrl)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white rounded-md text-xs font-medium tracking-wide transition-all shadow-2xs cursor-pointer active:scale-95"
          >
            <MessageCircle size={13} /> แชท Facebook
          </a>
        )}
        {ad.lineUrl && (
          <a
            href={ad.lineUrl.startsWith('http') ? ad.lineUrl : `https://${ad.lineUrl}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => onContactClick(ad, 'line_chat', ad.lineUrl)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md text-xs font-medium tracking-wide transition-all shadow-2xs cursor-pointer active:scale-95"
          >
            <MessageCircle size={13} /> ทัก LINE ร้าน
          </a>
        )}
      </div>
    </div>
  );
};

const SearchPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryParam = searchParams.get('q') || '';
  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const requestedPage = isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [catalogMeta, setCatalogMeta] = useState(null);
  const [showTechnicianModal, setShowTechnicianModal] = useState(false);
  const [technicianAds, setTechnicianAds] = useState([]);

  const [typedQuery, setTypedQuery] = useState(queryParam);
  const currentQueryRef = useRef(queryParam);
  const resultsTopRef = useRef(null);

  useEffect(() => {
    setTypedQuery(queryParam);
    currentQueryRef.current = queryParam;
  }, [queryParam]);

  const handleSmartBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/categories');
    }
  };

  const applyNewQuery = (rawTerm) => {
    const trimmed = String(rawTerm || '').trim();
    setTypedQuery(trimmed);
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  };

  const handleLocalSearchSubmit = (e) => {
    e.preventDefault();
    applyNewQuery(typedQuery);
  };

  // โหลดข้อมูลนามบัตรช่าง/พาร์ทเนอร์ พร้อมคำนวณระยะทางและจำกัดสูงสุด 8 รายการ
  useEffect(() => {
    let isMounted = true;

    const loadAdsAndLocation = async () => {
      try {
        const [ads, activePartners] = await Promise.all([
          marketingService.getActivePartnerAds('BUSINESS_CARD'),
          fetchAllActivePartners().catch(() => [])
        ]);

        if (!isMounted || !Array.isArray(ads) || ads.length === 0) return;

        let userLat = null;
        let userLng = null;
        try {
          const locStr = sessionStorage.getItem('dh_user_location');
          if (locStr) {
            const parsed = JSON.parse(locStr);
            if (parsed && parsed.lat && parsed.lng) {
              userLat = Number(parsed.lat);
              userLng = Number(parsed.lng);
            }
          }
        } catch {
          // ignore invalid session location
        }

        const partnersMap = new Map();
        (activePartners || []).forEach(p => {
          const id = p.id || p.partnerId || p.userId;
          if (id) partnersMap.set(id, p);
        });

        const enrichedAds = ads.map(ad => {
          const partnerId = ad.ownerId || ad.partnerId || (ad.id?.startsWith('AD-CARD-') ? ad.id.replace('AD-CARD-', '') : ad.id);
          const matchedPartner = partnersMap.get(partnerId);

          const lat = Number(ad.latitude || matchedPartner?.latitude);
          const lng = Number(ad.longitude || matchedPartner?.longitude);
          const points = Number(ad.creditPoints ?? matchedPartner?.points ?? 0);

          let distanceKm = null;
          let formattedDistance = null;
          if (userLat && userLng && lat && lng) {
            distanceKm = calculateDistance(userLat, userLng, lat, lng);
            formattedDistance = distanceKm < 1 ? `${Math.round(distanceKm * 1000)} เมตร` : `${Math.floor(distanceKm)} กม.`;
          }

          return {
            ...ad,
            partnerId,
            latitude: lat || null,
            longitude: lng || null,
            points,
            distanceKm,
            formattedDistance
          };
        });

        if (userLat && userLng) {
          enrichedAds.sort((a, b) => {
            const distA = typeof a.distanceKm === 'number' ? a.distanceKm : Infinity;
            const distB = typeof b.distanceKm === 'number' ? b.distanceKm : Infinity;
            if (distA !== distB) return distA - distB;
            return (b.points || 0) - (a.points || 0);
          });
        }

        setTechnicianAds(enrichedAds.slice(0, 8));
      } catch (err) {
        console.warn('⚠️ [SearchPage] Could not load technician ads:', err?.message || err);
      }
    };

    loadAdsAndLocation();

    return () => { isMounted = false; };
  }, []);

  const handleTechnicianContactClick = (ad, actionType, targetUrl) => {
    if (ad?.id) {
      marketingService.trackAdClick('partner_ads', ad.id, {
        type: ad.type || 'BUSINESS_CARD',
        placement: 'search_technician_modal',
        ownerId: ad.ownerId || '',
        action: actionType,
        targetUrl: targetUrl
      });
    }
  };

  // Enterprise Client-Side Hydration & Search Flow
  useEffect(() => {
    if (!queryParam.trim()) {
      setLoading(false);
      setProducts([]);
      setFilteredProducts([]);
      setRelatedProducts([]);
      return;
    }

    let isSubscribed = true;

    const performSearch = (catalogItems, meta) => {
      if (!isSubscribed) return;
      const q = currentQueryRef.current;
      setProducts(catalogItems);
      setCatalogMeta(meta);

      const matched = filterProductsByQuery(catalogItems, q);
      setFilteredProducts(matched);

      const matchedIds = matched.map(m => m.id || m.sku);
      const related = findRelatedProducts(catalogItems, q, matchedIds);
      setRelatedProducts(related);
      setLoading(false);
    };

    const initSearchCatalog = async () => {
      try {
        setLoading(true);
        setError(null);

        const result = await getStorefrontCatalog();
        if (result && Array.isArray(result.products)) {
          if (result.products.length === 0) {
            setError('ไม่สามารถโหลดข้อมูลสินค้าเพื่อค้นหาได้ กรุณาตรวจสอบการเชื่อมต่อหรือรีเฟรชหน้าเว็บ');
            setLoading(false);
          } else {
            performSearch(result.products, result.meta);
          }
        } else {
          setError('ไม่สามารถโหลดข้อมูลสินค้าเพื่อค้นหาได้ กรุณาลองใหม่อีกครั้ง');
          setLoading(false);
        }
      } catch (err) {
        console.error('Error fetching products for search:', err);
        setError('ไม่สามารถโหลดข้อมูลสินค้าเพื่อค้นหาได้ กรุณาลองใหม่อีกครั้ง');
        setLoading(false);
      }
    };

    initSearchCatalog();

    const unsubscribe = subscribeStorefrontCatalogUpdates((fullItems, meta) => {
      if (isSubscribed && fullItems && fullItems.length > 0) {
        performSearch(fullItems, meta);
      }
    });

    return () => {
      isSubscribed = false;
      unsubscribe();
    };
  }, [queryParam]);

  useEffect(() => {
    if (!loading && products.length > 0) {
      if (!queryParam.trim()) {
        setFilteredProducts([]);
        setRelatedProducts([]);
        return;
      }

      const matched = filterProductsByQuery(products, queryParam);
      setFilteredProducts(matched);

      const matchedIds = matched.map(m => m.id || m.sku);
      const related = findRelatedProducts(products, queryParam, matchedIds);
      setRelatedProducts(related);
    }
  }, [queryParam]);

  // Pagination calculations (50 items per page)
  const totalCount = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const startItem = totalCount > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0;
  const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalCount);

  const paginatedProducts = useMemo(() => {
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const cappedRelatedProducts = useMemo(() => {
    return relatedProducts.slice(0, ITEMS_PER_PAGE);
  }, [relatedProducts]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    const nextParams = {};
    if (queryParam.trim()) {
      nextParams.q = queryParam.trim();
    }
    if (newPage > 1) {
      nextParams.page = String(newPage);
    }
    setSearchParams(nextParams);

    if (resultsTopRef.current) {
      resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const popularTags = POPULAR_TAGS;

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

      <div className="relative z-10 w-full min-h-screen flex flex-col animate-fade-in pb-24 md:pb-16">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-3 md:pt-5 space-y-5">

          {/* Directory-Style Header */}
          <header className="pb-4 border-b border-[#D8D2C8]">
            <nav aria-label="เส้นทางหน้าเว็บ" className="flex items-center gap-1.5 text-xs text-stone-500 mb-2">
              <Link to="/" className="hover:text-[#C2410C] transition-colors">
                หน้าหลัก
              </Link>
              <span className="text-stone-400">/</span>
              <span className="text-[#9A3412] font-medium">ค้นหาอะไหล่</span>
            </nav>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={handleSmartBack}
                  aria-label="ย้อนกลับไปหน้าก่อนหน้า"
                  className="mt-0.5 p-2.5 bg-[#FAF9F7] hover:bg-white border border-[#D8D2C8] hover:border-[#EA580C]/50 rounded-md transition-all text-stone-600 hover:text-[#1C1917] cursor-pointer active:scale-95 shadow-2xs shrink-0"
                >
                  <ArrowLeft size={17} />
                </button>
                <div>
                  <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight flex items-center gap-2">
                    ค้นหาอะไหล่โน้ตบุ๊ก
                  </h1>
                  <p className="text-stone-600 font-light mt-0.5 text-xs sm:text-[13.5px] leading-relaxed">
                    พิมพ์ชื่ออะไหล่ รหัส Part Number (PN) หรือรุ่นเครื่อง ระบบแสดงผลหน้าละ {ITEMS_PER_PAGE} รายการเพื่อความรวดเร็ว
                  </p>
                </div>
              </div>

              {queryParam && !loading && (
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <div className="inline-flex items-center gap-2 bg-[#FAF9F7] text-[#1C1917] border border-[#D8D2C8] rounded-md px-3 py-1.5 font-heading text-xs font-semibold shadow-2xs">
                    <Search className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                    <span>พบ {totalCount.toLocaleString()} รายการ</span>
                  </div>
                  {catalogMeta?.isPartial && (
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] text-stone-600 bg-white/80 px-2.5 py-1.5 rounded-md border border-[#D8D2C8]"
                      title="กำลังซิงค์คลังสินค้าฉบับเต็มในเบื้องหลัง"
                    >
                      <Database size={12} className="text-[#EA580C] animate-pulse" />
                      ซิงค์คลังเบื้องหลัง...
                    </span>
                  )}
                </div>
              )}
            </div>
          </header>

          {/* Elevated Tactile Search & Quick-Tag Toolbar */}
          <section
            aria-label="กล่องค้นหาและแท็กยอดนิยม"
            className="w-full bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.05)] p-3.5 sm:p-4 space-y-3"
          >
            {/* Row 1: Search Form */}
            <form onSubmit={handleLocalSearchSubmit} role="search" className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-stone-400" />
                </div>
                <input
                  type="text"
                  value={typedQuery}
                  onChange={(e) => setTypedQuery(e.target.value)}
                  aria-label="ค้นหาอะไหล่ รหัสสินค้า หรือรุ่นโน๊ตบุ๊ค"
                  placeholder="ค้นหาอะไหล่, รหัสสินค้า (PN), หรือรุ่นโน๊ตบุ๊ค..."
                  className="block w-full h-11 pl-10 pr-10 border border-[#D8D2C8] rounded-md bg-[#F4F1EB] text-base sm:text-sm text-[#1C1917] placeholder:text-stone-400 placeholder:font-light focus:outline-hidden focus:bg-white focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 transition-colors"
                />
                {typedQuery && (
                  <button
                    type="button"
                    onClick={() => applyNewQuery('')}
                    aria-label="ล้างคำค้นหา"
                    className="absolute inset-y-0 right-2 my-auto w-7 h-7 rounded-md bg-stone-200/80 hover:bg-stone-300 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading && Boolean(queryParam)}
                aria-label="ค้นหาสินค้า"
                className={`inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 rounded-md font-heading text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer active:scale-[0.99] ${
                  loading && Boolean(queryParam)
                    ? 'bg-stone-400 text-white cursor-not-allowed'
                    : 'bg-[#23272E] hover:bg-[#EA580C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_-2px_rgba(28,25,23,0.22)]'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>ค้นหาอะไหล่</span>
              </button>
            </form>

            {/* Row 2: Popular Quick Tags */}
            <div className="pt-2.5 border-t border-[#ECE8E0] flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-heading font-semibold text-stone-500 flex items-center gap-1.5 shrink-0">
                <Sparkles size={13} className="text-[#EA580C]" />
                แท็กด่วน:
              </span>
              <div className="flex items-center gap-1.5 flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible hide-scrollbar py-0.5 sm:py-0">
                {popularTags.map(tag => {
                  const isActive = queryParam.trim().toLowerCase() === tag.toLowerCase();
                  return (
                    <Link
                      key={tag}
                      to={`/search?q=${encodeURIComponent(tag)}`}
                      className={`inline-flex items-center min-h-[32px] px-2.5 py-1 border rounded-md text-xs whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
                        isActive
                          ? 'bg-[#23272E] text-white border-[#23272E] font-medium shadow-xs'
                          : 'bg-[#FAF9F7] text-stone-700 border-[#1C1917]/[0.10] hover:border-[#EA580C]/45 hover:text-[#C2410C] hover:bg-white'
                      }`}
                    >
                      #{tag}
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Active Query & Pagination Summary Bar */}
          {queryParam && (
            <div
              ref={resultsTopRef}
              className="scroll-mt-20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#FAF9F7]/90 border border-[#D8D2C8] rounded-md px-3.5 py-2.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-stone-500">คำค้นหา:</span>
                  <span className="font-heading font-bold text-[#C2410C] bg-[#FFF7ED] border border-[#FDBA74]/60 px-2 py-0.5 rounded-xs">
                    &quot;{queryParam}&quot;
                  </span>
                </div>

                {loading ? (
                  <span className="text-stone-500 font-medium">กำลังค้นหาจากคลังสินค้า...</span>
                ) : totalCount > 0 ? (
                  <span className="text-stone-600">
                    แสดงรายการที่{' '}
                    <span className="font-heading font-semibold text-[#1C1917]">
                      {startItem.toLocaleString()} - {endItem.toLocaleString()}
                    </span>{' '}
                    จากทั้งหมด{' '}
                    <span className="font-heading font-semibold text-[#EA580C]">
                      {totalCount.toLocaleString()}
                    </span>{' '}
                    รายการ
                    {totalPages > 1 && (
                      <span className="ml-1.5 text-stone-400">
                        (หน้า {currentPage}/{totalPages})
                      </span>
                    )}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                {totalPages > 1 && !loading && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1}
                      aria-label="หน้าก่อนหน้า"
                      className="w-8 h-8 rounded-md border border-[#D8D2C8] bg-white hover:border-[#EA580C]/50 text-stone-700 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-xs font-heading font-semibold text-stone-700 px-1.5 tabular-nums">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= totalPages}
                      aria-label="หน้าถัดไป"
                      className="w-8 h-8 rounded-md border border-[#D8D2C8] bg-white hover:border-[#EA580C]/50 text-stone-700 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => applyNewQuery('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8D2C8] bg-white hover:bg-[#F4F1EB] text-stone-600 hover:text-[#1C1917] text-xs font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>ล้างค้นหา</span>
                </button>
              </div>
            </div>
          )}

          {/* Main Results Area */}
          <div>
            {error ? (
              <div className="bg-red-50 text-red-700 p-6 rounded-md text-center border border-red-200/90 shadow-xs max-w-md mx-auto my-6 space-y-3">
                <p className="font-heading font-semibold text-base mb-1">เกิดข้อผิดพลาดในการโหลดสินค้า</p>
                <p className="text-xs text-red-600">{error}</p>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setLoading(true);
                    getStorefrontCatalog({ forceRefresh: true })
                      .then(res => {
                        if (res && res.products && res.products.length > 0) {
                          setProducts(res.products);
                          setCatalogMeta(res.meta);
                          const matched = filterProductsByQuery(res.products, queryParam);
                          setFilteredProducts(matched);
                          const matchedIds = matched.map(m => m.id || m.sku);
                          setRelatedProducts(findRelatedProducts(res.products, queryParam, matchedIds));
                          setLoading(false);
                        } else {
                          setError('ไม่สามารถโหลดข้อมูลสินค้าเพื่อค้นหาได้ กรุณาตรวจสอบการเชื่อมต่อ');
                          setLoading(false);
                        }
                      })
                      .catch(() => {
                        setError('ไม่สามารถโหลดข้อมูลสินค้าเพื่อค้นหาได้ กรุณาลองใหม่อีกครั้ง');
                        setLoading(false);
                      });
                  }}
                  className="mt-3 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  ลองใหม่อีกครั้ง
                </button>
              </div>
            ) : loading && filteredProducts.length === 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
                {[...Array(10)].map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-md p-3 border border-[#D8D2C8] shadow-xs flex flex-col animate-pulse"
                  >
                    <div className="w-full aspect-square bg-[#F4F1EB] rounded-md mb-3 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full border-2 border-[#D8D2C8] border-t-[#EA580C] animate-spin" />
                    </div>
                    <div className="h-4 bg-[#EFECE6] rounded-xs w-3/4 mb-2" />
                    <div className="h-3 bg-[#EFECE6] rounded-xs w-1/2 mb-4" />
                    <div className="mt-auto h-5 bg-[#EFECE6] rounded-xs w-1/3" />
                  </div>
                ))}
              </div>
            ) : paginatedProducts.length > 0 ? (
              <div className="space-y-6">
                <ProductList products={paginatedProducts} />

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <nav
                    aria-label="ตัวแบ่งหน้าผลการค้นหา"
                    className="bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[2px] border-b-[#C6BEB2] px-4 py-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3.5"
                  >
                    <div className="text-xs sm:text-sm text-stone-600 order-2 sm:order-1 text-center sm:text-left">
                      แสดงรายการที่{' '}
                      <span className="font-heading font-bold text-[#1C1917]">
                        {startItem.toLocaleString()} - {endItem.toLocaleString()}
                      </span>{' '}
                      จากทั้งหมด{' '}
                      <span className="font-heading font-bold text-[#EA580C]">
                        {totalCount.toLocaleString()}
                      </span>{' '}
                      รายการ
                      <span className="ml-2 text-stone-400">(หน้า {currentPage}/{totalPages})</span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 order-1 sm:order-2 flex-wrap justify-center">
                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage <= 1 || loading}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs sm:text-sm font-heading font-semibold border transition-colors bg-[#FAF9F7] text-[#1C1917] border-[#D8D2C8] hover:bg-white hover:border-[#EA580C]/50 hover:text-[#C2410C] disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                        aria-label="หน้าก่อนหน้า"
                      >
                        <ChevronLeft size={16} />
                        <span>ก่อนหน้า</span>
                      </button>

                      <div className="flex items-center gap-1">
                        {getPageNumbers(currentPage, totalPages).map((p, idx) => {
                          if (p === '...') {
                            return (
                              <span
                                key={`ellipsis-${idx}`}
                                className="w-7 sm:w-8 text-center text-stone-400 font-bold text-xs select-none"
                              >
                                ...
                              </span>
                            );
                          }
                          const isActive = p === currentPage;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => handlePageChange(p)}
                              disabled={loading}
                              className={`min-w-[34px] h-9 px-2 rounded-md text-xs sm:text-sm font-heading font-bold transition-colors flex items-center justify-center cursor-pointer ${
                                isActive
                                  ? 'bg-[#23272E] text-white border border-[#23272E] shadow-xs'
                                  : 'bg-white text-stone-700 border border-[#D8D2C8] hover:border-[#EA580C]/50 hover:text-[#C2410C]'
                              }`}
                              aria-label={`ไปที่หน้า ${p}`}
                              aria-current={isActive ? 'page' : undefined}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage >= totalPages || loading}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs sm:text-sm font-heading font-semibold border transition-colors bg-[#FAF9F7] text-[#1C1917] border-[#D8D2C8] hover:bg-white hover:border-[#EA580C]/50 hover:text-[#C2410C] disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                        aria-label="หน้าถัดไป"
                      >
                        <span>ถัดไป</span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </nav>
                )}
              </div>
            ) : queryParam ? (
              <div className="space-y-8 animate-fade-in">
                <div className="text-center py-8 px-5 sm:px-8 bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-sm max-w-xl mx-auto space-y-4">
                  <div className="space-y-1.5">
                    <div className="w-12 h-12 rounded-md bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center mx-auto mb-2">
                      <Search size={22} />
                    </div>
                    <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1C1917]">
                      ไม่พบสินค้าตรงเป๊ะสำหรับ &quot;{queryParam}&quot;
                    </h2>
                    <p className="text-stone-500 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
                      ลองตรวจสอบตัวสะกด หรือใช้คำค้นหาที่สั้นลง เช่น ชื่อแบรนด์ หรือรหัสอะไหล่ (PN)
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#ECE8E0] space-y-1.5">
                    <h3 className="font-heading font-bold text-sm sm:text-base text-[#1C1917]">
                      หาอะไหล่ไม่เจอ หรือต้องการให้ช่างช่วยเช็ค?
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-500">
                      ส่งรูปโน๊ตบุ๊คหรืออาการเสียให้ช่างประจำร้านช่วยเทียบได้เลย
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setShowTechnicianModal(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs sm:text-sm font-heading font-semibold tracking-wide transition-all shadow-xs cursor-pointer active:scale-95"
                      >
                        <Phone size={14} /> ติดต่อช่างทันที
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#ECE8E0] space-y-2">
                    <div className="text-xs text-stone-500 font-medium">
                      ลองค้นหาด้วยคำเหล่านี้:
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {['อะแดปเตอร์', 'พัดลม', 'คีย์บอร์ด', 'หน้าจอ', 'ลำโพง'].map(term => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => applyNewQuery(term)}
                          className="px-3 py-1.5 bg-[#FAF9F7] hover:bg-white border border-[#D8D2C8] hover:border-[#EA580C]/50 rounded-md text-xs font-medium text-stone-700 hover:text-[#C2410C] transition-colors cursor-pointer shadow-2xs active:scale-95"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Zero Dead-End: สินค้าใกล้เคียง */}
                {cappedRelatedProducts.length > 0 && (
                  <div className="space-y-4 pt-5 border-t border-[#D8D2C8]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-[#FFF7ED] border border-[#FDBA74]/60 rounded-md text-[#EA580C]">
                          <Sparkles size={18} />
                        </div>
                        <div>
                          <h2 className="font-heading text-lg md:text-xl font-bold text-[#1C1917]">
                            สินค้าใกล้เคียงที่น่าสนใจ
                          </h2>
                          <p className="text-xs text-stone-500">
                            สินค้าในหมวดหมู่ที่เกี่ยวข้องที่อาจตรงกับความต้องการของคุณ
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-heading font-semibold text-stone-700 bg-[#FAF9F7] border border-[#D8D2C8] px-2.5 py-1 rounded-md shrink-0">
                        {cappedRelatedProducts.length} รายการ
                      </span>
                    </div>

                    <ProductList products={cappedRelatedProducts} />
                  </div>
                )}
              </div>
            ) : (
              /* Empty State (เมื่อยังไม่ได้พิมพ์คำค้นหา) */
              <div className="bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(28,25,23,0.14)] p-5 sm:p-8 max-w-3xl mx-auto my-2 space-y-6">
                <div className="text-center space-y-2">
                  <div className="w-14 h-14 bg-[#23272E] text-[#FB923C] rounded-md flex items-center justify-center mx-auto shadow-sm">
                    <Search size={26} />
                  </div>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917]">
                    ค้นหาอะไหล่โน๊ตบุ๊คที่คุณต้องการ
                  </h2>
                  <p className="text-stone-500 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
                    พิมพ์ชื่ออะไหล่ แบรนด์ รหัสสินค้า (PN) ในช่องด้านบน หรือเลือกหมวดอะไหล่ยอดนิยมด้านล่างได้ทันที
                  </p>
                </div>

                {/* Shortcut Categories */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left">
                  {SHORTCUT_CATEGORIES.map((item) => (
                    <button
                      key={item.query}
                      type="button"
                      onClick={() => applyNewQuery(item.query)}
                      className="p-3.5 rounded-md bg-[#FAF9F7] hover:bg-white border border-[#D8D2C8] hover:border-[#EA580C]/50 transition-all text-left group cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.99]"
                    >
                      <div className="font-heading font-bold text-sm text-[#1C1917] group-hover:text-[#C2410C] flex items-center justify-between gap-2">
                        <span className="truncate">{item.name}</span>
                        <ChevronRight size={15} className="text-stone-400 group-hover:text-[#EA580C] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <div className="text-xs text-stone-500 mt-1">{item.desc}</div>
                    </button>
                  ))}
                </div>

                {/* Technician Consultation Banner */}
                <div className="p-4 bg-linear-to-r from-[#272B33] to-[#1A1D23] border border-white/10 rounded-md flex flex-col sm:flex-row items-center justify-between gap-3.5 text-left shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shrink-0">
                      <Wrench size={18} />
                    </div>
                    <div>
                      <div className="font-heading font-bold text-sm text-[#F8FAFC]">
                        ต้องการปรึกษาช่างผู้เชี่ยวชาญโดยตรง?
                      </div>
                      <div className="text-xs text-[#A8B0BC]">
                        สอบถามอาการเสีย เทียบสเปกอะไหล่ หรือส่งรูปให้ช่างช่วยเช็คได้ทันที
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTechnicianModal(true)}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-heading font-semibold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0 inline-flex items-center justify-center gap-1.5"
                  >
                    <Phone size={13} /> ติดต่อช่างทันที
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Modal ป้ายโฆษณานามบัตรช่าง */}
          {showTechnicianModal && (
            createPortal(
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-xs animate-fade-in"
                onClick={() => setShowTechnicianModal(false)}
              >
                <div
                  className="bg-white rounded-[10px] border border-[#D8D2C8] shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="p-4 bg-linear-to-r from-[#272B33] via-[#1F232A] to-[#1A1D23] text-white flex items-center justify-between border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shrink-0">
                        <Wrench size={16} />
                      </div>
                      <div>
                        <h3 className="font-heading font-bold text-sm sm:text-base leading-tight">ป้ายนามบัตรช่าง / พันธมิตร DH</h3>
                        <p className="text-[11px] text-[#A8B0BC]">ปรึกษาปัญหาซ่อม เทียบสเปกอะไหล่โดยตรง</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/providers"
                        onClick={() => setShowTechnicianModal(false)}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-medium transition-all shadow-xs active:scale-95 cursor-pointer"
                      >
                        <Search size={13} />
                        <span className="whitespace-nowrap">ค้นหาช่างทั้งหมด</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setShowTechnicianModal(false)}
                        aria-label="ปิดหน้าต่าง"
                        className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Modal Body */}
                  <div className="p-5 overflow-y-auto space-y-4 bg-[#F5F3EF]">
                    {technicianAds.length > 0 ? (
                      technicianAds.slice(0, 8).map((ad) => (
                        <SearchTechnicianCardItem key={ad.id} ad={ad} onContactClick={handleTechnicianContactClick} />
                      ))
                    ) : (
                      <div className="bg-white rounded-md border border-[#D8D2C8] p-5 shadow-xs space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-md bg-[#23272E] text-[#FB923C] flex items-center justify-center font-heading font-black text-xl shadow-xs">
                            DH
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-xs inline-flex items-center gap-1">
                                <ShieldCheck size={11} /> ช่างประจำศูนย์ใหญ่ DH Notebook
                              </span>
                            </div>
                            <h4 className="font-heading font-bold text-[#1C1917] text-base">ศูนย์บริการและอะไหล่โน๊ตบุ๊คครบวงจร</h4>
                            <p className="text-xs text-stone-500">เชี่ยวชาญเปลี่ยนจอ, คีย์บอร์ด, เมนบอร์ด ทุกยี่ห้อ</p>
                          </div>
                        </div>

                        <div className="p-3 bg-[#FAF9F7] rounded-md border border-[#ECE8E0] text-xs text-stone-700 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Clock size={13} className="text-emerald-600 shrink-0" />
                            <span>เปิดบริการทุกวัน: 09:00 - 19:00 น.</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Store size={13} className="text-emerald-600 shrink-0" />
                            <span>บริการส่งพัสดุด่วนทั่วประเทศ / มีหน้าร้านรองรับ</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                          <a
                            href="tel:0832328988"
                            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-medium tracking-wide transition-all shadow-xs active:scale-95"
                          >
                            <Phone size={14} /> โทรปรึกษาช่าง: 083-232-8988
                          </a>
                          <a
                            href="https://line.me"
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md text-xs font-medium tracking-wide transition-all shadow-xs active:scale-95"
                          >
                            <MessageCircle size={14} /> ทักแชท LINE ช่าง
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer note */}
                  <div className="p-3 bg-[#EFECE6] border-t border-[#D8D2C8] text-center text-[11px] text-stone-600">
                    ส่งรูปถ่ายอาการเสีย หรือโค้ดรุ่นเครื่องให้ช่างช่วยเทียบอะไหล่ได้ฟรี ไม่มีค่าใช้จ่าย
                  </div>
                </div>
              </div>,
              document.body
            )
          )}

        </div>
      </div>
    </>
  );
};

export default SearchPage;
