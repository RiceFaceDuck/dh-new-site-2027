import React, { useEffect, useState, useCallback } from 'react';
import { MapPin, ShoppingBag, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { marketingService } from '../../../firebase/marketingService';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import { fetchAllActivePartners } from '../../../firebase/partnerLocationService';
import { calculateDistance } from '../../../utils/geoUtils';
import useAdViewTracker from '../../../hooks/useAdViewTracker';
import ProductAdModal from '../../../components/ads/ProductAdModal';

const readStoredUserLocation = () => {
  try {
    const raw = sessionStorage.getItem('dh_user_location');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lat = Number(parsed?.lat);
    const lng = Number(parsed?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
  } catch {
    // ignore invalid sessionStorage
  }
  return null;
};

let pendingLocationPromise = null;

const requestBrowserLocation = (highAccuracy = false) => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  if (pendingLocationPromise) return pendingLocationPromise;

  pendingLocationPromise = new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const coords = { lat: latitude, lng: longitude };
        try {
          sessionStorage.setItem('dh_user_location', JSON.stringify(coords));
          window.dispatchEvent(new CustomEvent('dh:location_updated', { detail: coords }));
        } catch {
          // ignore storage errors
        }
        pendingLocationPromise = null;
        resolve(coords);
      },
      () => {
        pendingLocationPromise = null;
        resolve(null);
      },
      {
        timeout: highAccuracy ? 10000 : 8000,
        enableHighAccuracy: highAccuracy,
        maximumAge: 300000
      }
    );
  });

  return pendingLocationPromise;
};

const formatDistanceValue = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'number') {
    return raw < 1 ? `${Math.round(raw * 1000)} เมตร` : `${Math.floor(raw)} กม.`;
  }
  return String(raw).replace(/(\d+)\.\d+\s*กม\./, (_, intPart) => `${intPart} กม.`);
};

const getSubtitle = (ad, isProduct) => {
  const rawDisplayName = ad.partnerName || ad.customerName || 'DH Partner';
  const isTitleSame = ad.title?.trim().toLowerCase() === rawDisplayName.trim().toLowerCase();
  const shopBio =
    ad.description || ad.services || ad.role || (isProduct ? 'สินค้าแนะนำ' : 'Official Partner');
  return isTitleSame
    ? shopBio
    : ad.description
      ? `${rawDisplayName} - ${ad.description}`
      : rawDisplayName;
};

const HomePreviewAdCard = ({ ad, placement = 'home_preview_grid' }) => {
  const navigate = useNavigate();
  const collectionName =
    ad?._collection || (ad?.type === 'PRODUCT_LINK' ? 'user_sku_ads' : 'partner_ads');
  const adType = ad?.type || 'BUSINESS_CARD';
  const ownerId = ad?.userId || ad?.ownerId || 'unknown';

  const { ref: cardRef } = useAdViewTracker({
    adId: ad?.id,
    adCollection: collectionName,
    adType,
    ownerId,
    placement,
    threshold: 0.5,
    dwellTimeMs: 1000,
    enabled: Boolean(ad?.id && ad.id !== 'preview-mode'),
    metadata: ad
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [hasUserLocation, setHasUserLocation] = useState(() => Boolean(readStoredUserLocation()));
  const [locating, setLocating] = useState(false);
  const [distanceText, setDistanceText] = useState(() =>
    formatDistanceValue(ad?.formattedDistance)
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (ad?.type === 'PRODUCT_LINK') return;

    let isMounted = true;
    const resolveDistance = async () => {
      try {
        if (ad?.formattedDistance) {
          if (isMounted) {
            setDistanceText(formatDistanceValue(ad.formattedDistance));
            setHasUserLocation(true);
          }
          return;
        }

        const loc = readStoredUserLocation();
        if (!loc) {
          if (isMounted) {
            setHasUserLocation(false);
            setDistanceText(null);
          }
          return;
        }

        if (isMounted) setHasUserLocation(true);

        let partnerLat = Number(ad?.latitude ?? ad?.lat);
        let partnerLng = Number(ad?.longitude ?? ad?.lng);

        if (!Number.isFinite(partnerLat) || !Number.isFinite(partnerLng) || partnerLat === 0 || partnerLng === 0) {
          const partners = await fetchAllActivePartners();
          const partnerId =
            ad?.ownerId ||
            ad?.partnerId ||
            (ad?.id?.startsWith('AD-CARD-') ? ad.id.replace('AD-CARD-', '') : ad?.id);
          const matched = (partners || []).find(
            (p) => (p.id || p.partnerId || p.userId) === partnerId
          );
          partnerLat = Number(matched?.latitude ?? matched?.lat);
          partnerLng = Number(matched?.longitude ?? matched?.lng);
        }

        if (
          Number.isFinite(partnerLat) &&
          Number.isFinite(partnerLng) &&
          partnerLat !== 0 &&
          partnerLng !== 0 &&
          isMounted
        ) {
          const distKm = calculateDistance(loc.lat, loc.lng, partnerLat, partnerLng);
          setDistanceText(
            distKm < 1 ? `${Math.round(distKm * 1000)} เมตร` : `${Math.floor(distKm)} กม.`
          );
        } else if (isMounted) {
          setDistanceText(null);
        }
      } catch (e) {
        console.warn('Distance calc error', e);
      }
    };

    resolveDistance();
    if (!readStoredUserLocation() && !ad?.formattedDistance) {
      requestBrowserLocation(false);
    }

    window.addEventListener('dh:location_updated', resolveDistance);
    return () => {
      isMounted = false;
      window.removeEventListener('dh:location_updated', resolveDistance);
    };
  }, [ad]);

  const handleRequestGpsClick = useCallback(async (e) => {
    e.stopPropagation();
    setLocating(true);
    await requestBrowserLocation(true);
    setLocating(false);
  }, []);

  const openLink = useCallback((url) => {
    if (!url) return;
    const finalUrl = !url.startsWith('http') && !url.startsWith('tel:') ? 'https://' + url : url;
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  }, []);

  const handleAdClick = (e) => {
    e.stopPropagation();
    if (ad?.id && ad.id !== 'preview-mode') {
      const col = ad._collection || (ad.type === 'PRODUCT_LINK' ? 'user_sku_ads' : 'partner_ads');
      marketingService.trackAdClick(col, ad.id, ad);
    }
    if (ad?.id === 'preview-mode') {
      setIsModalOpen(true);
      return;
    }
    if (ad?.type === 'BUSINESS_CARD') {
      navigate(`/store/${ad.ownerId || ad.partnerId || 'unknown'}`);
    } else if (ad?.targetUrl) {
      openLink(ad.targetUrl);
    } else {
      setIsModalOpen(true);
    }
  };

  const closeModal = useCallback((e) => {
    if (e) e.stopPropagation();
    setIsModalOpen(false);
  }, []);

  if (!ad) return null;

  const rawImage =
    ad.imageUrl ||
    ad.imageurl ||
    ad.image ||
    (ad.images && ad.images[0]) ||
    ad.img ||
    ad.picture ||
    ad.photo ||
    ad.storeImage ||
    ad.avatar ||
    ad.photoURL ||
    ad.profileImage ||
    (ad.storeProfile && ad.storeProfile.logoUrl) ||
    '';
  const safeImageUrl = getRenderableImageUrl(rawImage, 500);
  const isProduct = ad.type === 'PRODUCT_LINK';
  const subtitle = getSubtitle(ad, isProduct);

  return (
    <>
      <article
        ref={cardRef}
        onClick={handleAdClick}
        className="group relative flex flex-col h-full cursor-pointer bg-linear-to-b from-[#272B33] to-[#1A1D23] border border-white/10 border-b-[4px] border-b-[#0B0D11] rounded-[10px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_4px_-1px_rgba(17,20,26,0.35),0_12px_24px_-10px_rgba(17,20,26,0.4)] hover:border-white/20 hover:-translate-y-1 transition-all duration-150 text-white"
      >
        {/* Image Frame */}
        <div className="relative aspect-square w-full bg-[#14171C] border-b border-white/10 overflow-hidden flex items-center justify-center">
          {ad.isSponsoredAd && (
            isProduct ? (
              <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 bg-[#14171C]/90 border border-white/15 px-2 py-0.5 rounded-sm pointer-events-none">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FB923C]" />
                <span className="text-[10px] font-heading font-semibold text-stone-100 uppercase tracking-wider">
                  SPONSORED
                </span>
              </div>
            ) : distanceText ? (
              <div className="absolute top-2 left-2 z-20 max-w-[85%] flex items-center gap-1 bg-[#14171C]/90 border border-white/15 px-2 py-0.5 rounded-sm pointer-events-none">
                <MapPin size={11} className="text-[#FB923C] shrink-0" />
                <span className="text-[10.5px] font-heading font-semibold text-[#FDBA74] truncate">
                  เดินทาง {distanceText}
                </span>
              </div>
            ) : !hasUserLocation ? (
              <button
                type="button"
                onClick={handleRequestGpsClick}
                disabled={locating}
                className="absolute top-2 left-2 z-20 max-w-[85%] flex items-center gap-1 bg-[#14171C]/90 hover:bg-[#EA580C] border border-[#FDBA74]/50 px-2 py-0.5 rounded-sm text-[#FDBA74] hover:text-white transition-colors cursor-pointer"
              >
                <MapPin size={11} className="shrink-0" />
                <span className="text-[10.5px] font-heading font-semibold truncate">
                  {locating ? 'กำลังหาพิกัด...' : 'เปิด GPS ดูระยะทาง'}
                </span>
              </button>
            ) : (
              <div className="absolute top-2 left-2 z-20 max-w-[85%] flex items-center gap-1 bg-[#14171C]/90 border border-white/15 px-2 py-0.5 rounded-sm pointer-events-none">
                <MapPin size={11} className="text-stone-400 shrink-0" />
                <span className="text-[10.5px] font-heading font-medium text-stone-300 truncate">
                  ไม่ระบุพิกัดร้าน
                </span>
              </div>
            )
          )}

          {imgFailed || !safeImageUrl ? (
            <div className="w-full h-full flex items-center justify-center text-stone-500">
              <Store size={34} strokeWidth={1.5} />
            </div>
          ) : (
            <img
              src={safeImageUrl}
              alt={ad.title || 'ร้าน Partner แนะนำ'}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          )}
        </div>

        {/* Content */}
        <div className="p-2.5 xl:p-3 flex flex-col gap-1.5 flex-1 text-left">
          <h3
            className="font-heading text-[13px] xl:text-[13.5px] font-bold text-stone-100 leading-snug line-clamp-2 break-words group-hover:text-[#FDBA74] transition-colors"
            title={ad.title}
          >
            {ad.title}
          </h3>

          <div className="text-[11.5px] text-stone-400 leading-snug line-clamp-2 flex items-start gap-1">
            {isProduct ? (
              <ShoppingBag size={12} className="shrink-0 mt-0.5 text-[#FB923C]" />
            ) : (
              <Store size={12} className="shrink-0 mt-0.5 text-[#FB923C]" />
            )}
            <span className="break-words">{subtitle}</span>
          </div>

          <div className="mt-auto pt-2.5 border-t border-white/10 flex flex-col gap-2">
            {isProduct && ad.price && (
              <div className="font-heading text-[14px] xl:text-[15px] font-bold text-white leading-none">
                ฿{Number(ad.price).toLocaleString()}
              </div>
            )}
            <button
              type="button"
              className="w-full min-h-[34px] rounded-md bg-white/10 hover:bg-[#EA580C] text-white border border-white/15 hover:border-[#EA580C] font-heading text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer"
            >
              {isProduct ? 'เข้าชมสินค้า' : 'ติดต่อทันที'}
            </button>
          </div>
        </div>
      </article>

      <ProductAdModal
        isOpen={isModalOpen}
        onClose={closeModal}
        ad={ad}
        safeImageUrl={safeImageUrl}
        isProduct={isProduct}
        openLink={openLink}
      />
    </>
  );
};

export default React.memo(HomePreviewAdCard);
