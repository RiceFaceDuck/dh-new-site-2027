import React, { useState, useEffect } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { resolveMapsUrl } from '../utils/storeUrlUtils';
import { useStoreDistance } from '../hooks/useStoreDistance';

const StoreLocationCard = ({ partner = {} }) => {
  const mapsUrl = resolveMapsUrl(partner);
  const lat = Number(partner.latitude ?? partner.storeProfile?.latitude ?? 0);
  const lng = Number(partner.longitude ?? partner.storeProfile?.longitude ?? 0);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
  const preview = partner.mapPlacePreview || partner.storeProfile?.mapPlacePreview || null;
  const { distanceText } = useStoreDistance(partner);

  const [previewImgFailed, setPreviewImgFailed] = useState(false);
  const [fallbackImgFailed, setFallbackImgFailed] = useState(false);

  useEffect(() => {
    setPreviewImgFailed(false);
    setFallbackImgFailed(false);
  }, [preview?.previewImage, partner.storeImage, partner.imageUrl]);

  if (!partner.address && !partner.landmarks && !hasCoords && !mapsUrl) {
    return null;
  }

  const targetHref =
    preview?.shareUrl ||
    mapsUrl ||
    (hasCoords ? `https://www.google.com/maps?q=${lat},${lng}` : '');

  const placeTitle =
    preview?.placeName?.trim() ||
    partner.storeName?.trim() ||
    partner.partnerName?.trim() ||
    'ตำแหน่งร้านค้าบน Google Maps';

  const placeSubtitle =
    preview?.placeAddress?.trim() ||
    partner.address?.trim() ||
    (hasCoords
      ? `พิกัด GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
      : 'เปิดดูเส้นทางและข้อมูลร้านบน Google Maps');

  let domainLabel = 'google.com/maps';
  try {
    if (targetHref) {
      domainLabel = new URL(targetHref).hostname.replace(/^www\./, '');
    }
  } catch {
    domainLabel = 'maps.app.goo.gl';
  }

  const hasPlacePhoto = Boolean(!previewImgFailed && preview?.previewImage);
  const storeFallback = !fallbackImgFailed ? partner.storeImage || partner.imageUrl : '';

  return (
    <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]">
      <div className="pb-3 mb-3.5 border-b border-[#E5DFD5]">
        <h3 className="font-heading text-base font-bold text-[#1C1917] flex items-center gap-2">
          <MapPin size={17} className="text-[#EA580C] shrink-0" />
          <span>ตำแหน่งที่ตั้งร้าน</span>
        </h3>
      </div>

      {/* Recessed Address & Landmarks Well */}
      {(partner.address || partner.landmarks) && (
        <div className="mb-3.5 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] p-3 space-y-2">
          {partner.address && (
            <div>
              <p className="text-[11px] font-heading font-semibold text-stone-500 mb-0.5">ที่อยู่ร้าน</p>
              <p className="text-[13px] text-[#1C1917] leading-relaxed break-words">{partner.address}</p>
            </div>
          )}
          {partner.landmarks && (
            <div className={partner.address ? 'pt-2 border-t border-[#E5DFD5]' : ''}>
              <p className="text-[11px] font-heading font-semibold text-stone-500 mb-0.5">จุดสังเกต</p>
              <p className="text-[13px] text-[#1C1917] leading-relaxed break-words">{partner.landmarks}</p>
            </div>
          )}
        </div>
      )}

      {/* Vertical Place Preview Card */}
      {targetHref && (
        <div className="rounded-[8px] border border-[#E5DFD5] bg-[#FAF8F5] overflow-hidden">
          {hasPlacePhoto ? (
            <a
              href={targetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block h-32 w-full bg-stone-100 overflow-hidden"
            >
              <img
                src={preview.previewImage}
                alt={placeTitle}
                onError={() => setPreviewImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </a>
          ) : storeFallback ? (
            <a
              href={targetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block h-36 w-full bg-stone-100 border-b border-[#E5DFD5] overflow-hidden"
            >
              <img
                src={storeFallback}
                alt={placeTitle}
                onError={() => setFallbackImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            </a>
          ) : (
            <div className="h-20 w-full bg-linear-to-r from-[#272B33] to-[#1A1D23] flex items-center justify-center gap-2 text-white">
              <MapPin size={18} className="text-[#FDBA74]" />
              <span className="font-heading text-xs font-semibold">Google Maps</span>
            </div>
          )}

          <div className="p-3.5 space-y-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className="text-[11px] font-medium text-stone-500">{domainLabel}</span>
                {distanceText && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-white border border-[#EA580C]/35 text-[11px] font-heading font-semibold text-[#9A3412]">
                    เดินทาง {distanceText}
                  </span>
                )}
              </div>
              <p className="font-heading text-sm font-bold text-[#1C1917] leading-snug break-words">
                {placeTitle}
              </p>
              <p className="text-xs text-stone-600 mt-0.5 line-clamp-2 leading-relaxed break-words">
                {placeSubtitle}
              </p>
            </div>

            <a
              href={targetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-3.5 rounded-[8px] bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <Navigation size={14} className="shrink-0" />
              <span>เปิดดูรีวิว &amp; นำทางบน Google Maps</span>
              <ExternalLink size={13} className="shrink-0" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(StoreLocationCard);
