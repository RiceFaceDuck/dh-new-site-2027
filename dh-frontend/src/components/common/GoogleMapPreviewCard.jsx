import React, { useState, useEffect } from 'react';
import { MapPin, ExternalLink, CheckCircle2, Navigation, X } from 'lucide-react';

/**
 * Pure presentational Google Maps Place Preview Card.
 * Mirrors the familiar Google Maps Share preview card (thumbnail left, place details & link right)
 * with graceful fallback for legacy coordinate-only partners and missing/expired og:image URLs.
 */
const GoogleMapPreviewCard = ({
  placeName = '',
  placeAddress = '',
  previewImage = '',
  shareUrl = '',
  mapsUrl = '',
  latitude = null,
  longitude = null,
  fallbackImage = '',
  variant = 'settings', // 'settings' | 'storefront'
  showCoordsBadge = false,
  onClear = null
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setFallbackFailed(false);
  }, [previewImage, fallbackImage]);

  const lat = Number(latitude);
  const lng = Number(longitude);
  const hasCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;

  const targetHref =
    shareUrl ||
    mapsUrl ||
    (hasCoords ? `https://www.google.com/maps?q=${lat},${lng}` : '');

  if (!targetHref && !placeName && !hasCoords) {
    return null;
  }

  const displayTitle = placeName?.trim() || 'ตำแหน่งร้านค้าบน Google Maps';
  const displaySubtitle =
    placeAddress?.trim() ||
    (hasCoords ? `พิกัด GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}` : 'เปิดดูเส้นทางและข้อมูลร้านบน Google Maps');

  let domainLabel = 'google.com/maps';
  try {
    if (shareUrl) {
      const u = new URL(shareUrl);
      domainLabel = u.hostname.replace(/^www\./, '');
    } else if (targetHref) {
      const u = new URL(targetHref);
      domainLabel = u.hostname.replace(/^www\./, '');
    }
  } catch {
    domainLabel = 'maps.app.goo.gl';
  }

  const activeImage =
    !imgFailed && previewImage
      ? previewImage
      : !fallbackFailed && fallbackImage
        ? fallbackImage
        : '';

  const handleImageError = () => {
    if (!imgFailed && previewImage) {
      setImgFailed(true);
    } else {
      setFallbackFailed(true);
    }
  };

  return (
    <div
      className={`group relative bg-white rounded-[10px] shadow-[0_4px_16px_-2px_rgba(15,23,42,0.10)] hover:shadow-[0_8px_24px_-4px_rgba(8,112,184,0.18)] transition-all duration-200 overflow-hidden ${
        variant === 'settings' ? 'ring-1 ring-slate-200/80' : 'ring-1 ring-slate-200/70'
      }`}
    >
      <div className="flex flex-col sm:flex-row items-stretch">
        {/* Left Thumbnail (Google Maps Share Card style) */}
        <a
          href={targetHref || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="relative w-full sm:w-36 md:w-40 h-32 sm:h-auto shrink-0 bg-slate-100 overflow-hidden block"
          aria-label={`เปิดดู ${displayTitle} บน Google Maps`}
        >
          {activeImage ? (
            <img
              src={activeImage}
              alt={displayTitle}
              onError={handleImageError}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full min-h-[112px] bg-gradient-to-br from-[#0f172a] via-[#1e3a5f] to-[#0870B8] flex flex-col items-center justify-center p-3 text-white">
              <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-xs flex items-center justify-center mb-1.5 shadow-inner">
                <MapPin size={20} className="text-rose-300" />
              </div>
              <span className="text-[11px] font-medium text-sky-100 tracking-wide">Google Maps</span>
            </div>
          )}

          {/* Subtle corner domain chip on mobile */}
          <span className="sm:hidden absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-medium backdrop-blur-xs">
            {domainLabel}
          </span>
        </a>

        {/* Right Place Info */}
        <div className="flex-1 min-w-0 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <a
                href={targetHref || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[14.5px] sm:text-[15px] font-semibold text-slate-900 hover:text-[#0870B8] transition-colors line-clamp-1 break-words"
              >
                {displayTitle}
              </a>

              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  title="ล้างตัวอย่างลิงก์นี้"
                  className="inline-flex items-center gap-1 px-2 py-1 -mt-0.5 rounded-[6px] text-[11px] font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                >
                  <X size={13} />
                  <span>ล้างลิงก์</span>
                </button>
              )}
            </div>

            <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed break-words">
              {displaySubtitle}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#0870B8]">
                {domainLabel}
              </span>
              {showCoordsBadge && hasCoords && (
                <span
                  title={`พิกัด: ${lat.toFixed(6)}, ${lng.toFixed(6)}`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium"
                >
                  <CheckCircle2 size={11} className="shrink-0" />
                  <span>ปักหมุดสำเร็จ • ค้นหาร้านใกล้ฉันได้แล้ว</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <a
              href={targetHref || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[36px] px-3.5 rounded-[8px] bg-[#EDF4FB] hover:bg-[#dcebfa] text-[#0870B8] text-xs font-semibold transition-colors"
            >
              <Navigation size={13} className="shrink-0" />
              <span>{variant === 'storefront' ? 'เปิดดูรีวิว & นำทางบน Google Maps' : 'เปิดดูใน Google Maps'}</span>
              <ExternalLink size={12} className="shrink-0" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(GoogleMapPreviewCard);
