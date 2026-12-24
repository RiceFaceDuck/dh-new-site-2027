import { useState, useEffect, useRef, useId } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X, Headphones, Store } from 'lucide-react';
import { findNearbyPartners } from '../../firebase/partnerLocationService';
import { useGeolocation } from '../../hooks/useGeolocation';
import { calculateDistance } from '../../utils/geoUtils';
import MessengerMenu from './MessengerMenu';
import MessengerRadar from './MessengerRadar';
import MessengerResult from './MessengerResult';
import { trackGenerateLead } from '../../firebase/productAnalyticsService';

const saveLocationToSession = (latitude, longitude) => {
  const coords = { lat: latitude, lng: longitude };
  try {
    sessionStorage.setItem('dh_user_location', JSON.stringify(coords));
    window.dispatchEvent(new CustomEvent('dh:location_updated', { detail: coords }));
  } catch {
    // ignore storage errors
  }
};

const enrichPartnerWithDistance = (partnerItem, lat, lng) => {
  if (!partnerItem) return partnerItem;
  const pLat = Number(partnerItem.latitude ?? partnerItem.lat);
  const pLng = Number(partnerItem.longitude ?? partnerItem.lng);
  if (!Number.isFinite(pLat) || !Number.isFinite(pLng) || pLat === 0 || pLng === 0) {
    return partnerItem;
  }
  const km = calculateDistance(lat, lng, pLat, pLng);
  return {
    ...partnerItem,
    distanceKm: km,
    formattedDistance: km < 1 ? `${Math.round(km * 1000)} เมตร` : `${Math.floor(km)} กม.`
  };
};

const FloatingMessenger = () => {
  const location = useLocation();
  const dialogTitleId = useId();
  const isProductDetail = location.pathname.startsWith('/product/');
  const isStoreProfile = location.pathname.startsWith('/store/');
  const { getUserCurrentLocation } = useGeolocation();

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState('menu');
  const [partner, setPartner] = useState(null);
  const [nearbyPartners, setNearbyPartners] = useState([]);
  const [partnerIndex, setPartnerIndex] = useState(0);
  const [error, setError] = useState(null);
  const [showTooltip, setShowTooltip] = useState(true);
  const [locatingGps, setLocatingGps] = useState(false);
  const [hasConsent, setHasConsent] = useState(() => {
    try {
      return !!localStorage.getItem('dh_cookie_consent');
    } catch {
      return false;
    }
  });

  const partnerTimeoutRef = useRef(null);
  const toggleTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (partnerTimeoutRef.current) clearTimeout(partnerTimeoutRef.current);
      if (toggleTimeoutRef.current) clearTimeout(toggleTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const handleConsentUpdate = () => {
      try {
        setHasConsent(!!localStorage.getItem('dh_cookie_consent'));
      } catch {
        setHasConsent(false);
      }
    };
    window.addEventListener('dh_cookie_consent_updated', handleConsentUpdate);
    return () => window.removeEventListener('dh_cookie_consent_updated', handleConsentUpdate);
  }, []);

  useEffect(() => {
    const handleOpenPartnerChat = (event) => {
      const partnerData = event.detail?.partner;
      if (partnerData) {
        setPartner(partnerData);
        setMode('partner_context');
        setIsOpen(true);
        setShowTooltip(false);
        setError(null);
      }
    };
    window.addEventListener('open_partner_chat', handleOpenPartnerChat);
    return () => window.removeEventListener('open_partner_chat', handleOpenPartnerChat);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(() => setShowTooltip(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  if (!hasConsent) return null;

  const handleFindNearestPartner = async (isSwitching = false) => {
    const switching = isSwitching === true;
    setMode('radar');
    setError(null);
    if (!switching) setPartner(null);

    try {
      const coords = await getUserCurrentLocation();
      saveLocationToSession(coords.latitude, coords.longitude);
      const list = await findNearbyPartners(coords.latitude, coords.longitude, 50);

      if (partnerTimeoutRef.current) clearTimeout(partnerTimeoutRef.current);
      partnerTimeoutRef.current = setTimeout(() => {
        if (list && list.length > 0) {
          setNearbyPartners(list);
          const nextIdx = switching ? (partnerIndex + 1) % list.length : 0;
          setPartnerIndex(nextIdx);
          setPartner(list[nextIdx]);
          setMode('result');
        } else {
          setError('ยังไม่มีร้านพาร์ทเนอร์ในรัศมีพื้นที่ของคุณ');
          setMode('menu');
        }
      }, 250);
    } catch (err) {
      if (err?.message && err.message.includes('Permission')) {
        setError('กรุณาเปิด GPS บนอุปกรณ์เพื่อค้นหาร้านใกล้เคียง');
      } else {
        setError('ไม่สามารถดึงพิกัด GPS ได้ กรุณาลองใหม่อีกครั้ง');
      }
      setMode('menu');
    }
  };

  const handleRequestGps = async () => {
    setLocatingGps(true);
    try {
      const coords = await getUserCurrentLocation();
      saveLocationToSession(coords.latitude, coords.longitude);
      setNearbyPartners((prev) =>
        (prev || []).map((item) => enrichPartnerWithDistance(item, coords.latitude, coords.longitude))
      );
      setPartner((prev) => enrichPartnerWithDistance(prev, coords.latitude, coords.longitude));
    } catch {
      // Calm UI: silent on denial or timeout
    } finally {
      setLocatingGps(false);
    }
  };

  const handleNextPartner = () => {
    if (nearbyPartners.length > 1) {
      const nextIdx = (partnerIndex + 1) % nearbyPartners.length;
      setPartnerIndex(nextIdx);
      setPartner(nearbyPartners[nextIdx]);
    } else {
      handleFindNearestPartner(true);
    }
  };

  const toggleMessenger = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    setShowTooltip(false);
    if (!nextState) {
      if (toggleTimeoutRef.current) clearTimeout(toggleTimeoutRef.current);
      toggleTimeoutRef.current = setTimeout(() => setMode('menu'), 220);
    }
  };

  const openLink = (url) => {
    if (!url) return;
    if (url.includes('line.me')) {
      trackGenerateLead({ leadSource: 'line_oa_click', label: 'floating_help_widget' });
    } else if (url.includes('m.me')) {
      trackGenerateLead({ leadSource: 'messenger_click', label: 'floating_help_widget' });
    } else if (url.startsWith('tel:') || url.includes('maps.google') || url.includes('goo.gl/maps')) {
      trackGenerateLead({ leadSource: 'partner_contact_click', partnerId: partner?.id || '', label: 'floating_help_widget' });
    }
    if (url.startsWith('/')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const finalUrl = !url.startsWith('http') && !url.startsWith('tel:') ? `https://${url}` : url;
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  };

  const isPartnerHeader = mode === 'partner_context' || mode === 'result';

  const fabBottomClass = isStoreProfile
    ? 'bottom-[132px] lg:bottom-6 right-4 md:right-6'
    : isProductDetail
      ? 'bottom-[128px] md:bottom-6 right-4 md:right-6'
      : 'bottom-[76px] md:bottom-6 right-4 md:right-6';

  const panelPosClass = isStoreProfile
    ? 'left-3 right-3 sm:left-auto sm:right-6 sm:w-[360px] bottom-[194px] lg:bottom-[92px] max-h-[calc(100dvh-260px)] lg:max-h-[calc(100dvh-120px)]'
    : isProductDetail
      ? 'left-3 right-3 sm:left-auto sm:right-6 sm:w-[360px] bottom-[188px] md:bottom-[92px] max-h-[calc(100dvh-255px)] md:max-h-[calc(100dvh-120px)]'
      : 'left-3 right-3 sm:left-auto sm:right-6 sm:w-[360px] bottom-[136px] md:bottom-[92px] max-h-[calc(100dvh-205px)] md:max-h-[calc(100dvh-120px)]';

  return (
    <>
      {/* Widget Dialog Panel (Thick Porcelain + Obsidian Header) */}
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby={dialogTitleId}
        aria-hidden={!isOpen}
        className={`fixed ${panelPosClass} z-100 mx-auto sm:mx-0 max-w-[366px] sm:max-w-none bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[12px] shadow-[0_20px_48px_-14px_rgba(28,25,23,0.28),0_4px_12px_-2px_rgba(28,25,23,0.10)] overflow-hidden flex flex-col transition-all duration-200 ease-out origin-bottom-right ${
          isOpen
            ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto visible'
            : 'opacity-0 scale-95 translate-y-3 pointer-events-none invisible'
        }`}
      >
        {/* Obsidian Header */}
        <div className="px-4 py-3.5 bg-linear-to-r from-[#272B33] to-[#1A1D23] text-white border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[8px] bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-[#FDBA74]">
              {isPartnerHeader ? <Store size={20} /> : <Headphones size={20} />}
            </div>
            <div className="min-w-0">
              <h3
                id={dialogTitleId}
                className="font-heading font-bold text-[15px] text-white leading-tight truncate"
              >
                {isPartnerHeader ? 'ข้อมูลพาร์ทเนอร์' : 'ศูนย์ช่วยเหลือ DH'}
              </h3>
              <p className="text-[11px] text-stone-300 flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>พร้อมให้บริการ</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMessenger}
            aria-label="ปิดหน้าต่างศูนย์ช่วยเหลือ"
            className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-[8px] hover:bg-white/10 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <X size={20} strokeWidth={2.2} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 bg-white overflow-y-auto flex-1 flex flex-col">
          {mode === 'menu' && (
            <MessengerMenu
              error={error}
              handleFindNearestPartner={handleFindNearestPartner}
            />
          )}

          {mode === 'radar' && (
            <MessengerRadar onCancel={() => { setMode('menu'); setError(null); }} />
          )}

          {(mode === 'result' || mode === 'partner_context') && (
            <MessengerResult
              partner={partner}
              setMode={(nextMode) => { setMode(nextMode); setError(null); }}
              openLink={openLink}
              onFindOtherPartner={handleNextPartner}
              totalPartners={nearbyPartners.length}
              partnerIndex={partnerIndex}
              onRequestGps={handleRequestGps}
              locatingGps={locatingGps}
            />
          )}
        </div>
      </div>

      {/* Floating Action Button + Calm Tooltip */}
      <div className={`fixed ${fabBottomClass} z-100 flex items-center pointer-events-none`}>
        {/* Calm Tooltip (Obsidian Pill, Static Burnt Copper Dot) */}
        <div
          aria-hidden={!showTooltip || isOpen}
          className={`absolute right-full mr-3.5 bg-[#23272E] text-white px-3.5 py-2.5 rounded-[10px] shadow-[0_10px_24px_-6px_rgba(17,20,26,0.45)] border border-white/12 whitespace-nowrap flex items-center gap-2.5 transition-all duration-200 ${
            showTooltip && !isOpen
              ? 'opacity-100 translate-x-0 pointer-events-auto visible'
              : 'opacity-0 translate-x-2 pointer-events-none invisible'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-[#EA580C] shrink-0" />
          <div className="text-left">
            <p className="font-heading text-xs font-bold text-white leading-tight">
              ต้องการความช่วยเหลือ?
            </p>
            <p className="text-[11px] text-stone-300 mt-0.5 leading-tight">
              ติดต่อแอดมิน หรือหาช่างใกล้คุณ
            </p>
          </div>
          <span
            aria-hidden="true"
            className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-2.5 bg-[#23272E] border-r border-b border-white/12 transform -rotate-45"
          />
        </div>

        {/* FAB Button (Obsidian -> Burnt Copper Hover, Zero Glow Halo, Zero Red Dot) */}
        <button
          type="button"
          onClick={toggleMessenger}
          aria-label={isOpen ? 'ปิดศูนย์ช่วยเหลือ DH' : 'เปิดศูนย์ช่วยเหลือ DH'}
          aria-expanded={isOpen}
          className={`pointer-events-auto w-[52px] h-[52px] md:w-14 md:h-14 rounded-full flex items-center justify-center text-white border border-white/15 border-b-[3px] border-b-[#0B0D11] shadow-[0_10px_24px_-6px_rgba(17,20,26,0.45)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 ${
            isOpen
              ? 'bg-[#23272E] hover:bg-[#323842]'
              : 'bg-linear-to-b from-[#2A2F38] to-[#1A1D23] hover:from-[#F06524] hover:to-[#DC4C0B]'
          }`}
        >
          {isOpen ? <X size={22} strokeWidth={2.4} /> : <MessageCircle size={24} strokeWidth={2.2} />}
        </button>
      </div>
    </>
  );
};

export default FloatingMessenger;
