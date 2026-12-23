import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, MessageCircle, Store } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import useAdViewTracker from '../../../hooks/useAdViewTracker';
import { PROVIDER_SERVICE_FILTERS } from '../../Providers/hooks/useProvidersList';

const ProvidersPreviewCard = ({ partner, placement = 'providers_preview_directory' }) => {
  const rawAvatar =
    partner.storeImage ||
    partner.storeProfile?.logoUrl ||
    partner.avatar ||
    partner.photoURL ||
    partner.profileImage ||
    partner.profilePicture ||
    partner.logo ||
    partner.photo ||
    null;

  const resolvedAvatar = getRenderableImageUrl(rawAvatar, 400);
  const [imgFailed, setImgFailed] = useState(!resolvedAvatar);

  useEffect(() => {
    setImgFailed(!resolvedAvatar);
  }, [resolvedAvatar]);

  const name = getCustomerDisplayName(partner, 'ช่างซ่อมอิสระ');
  const role = partner.services || partner.description || partner.role || 'ช่างซ่อมคอมพิวเตอร์และโน้ตบุ๊ค';
  const partnerUid = partner.id || partner.userId;
  const adId = 'AD-CARD-' + partnerUid;

  const { ref: cardRef } = useAdViewTracker({
    adId,
    adCollection: 'partner_ads',
    adType: 'BUSINESS_CARD',
    ownerId: partnerUid || 'unknown',
    placement,
    threshold: 0.5,
    dwellTimeMs: 1000,
    enabled: Boolean(partnerUid),
    metadata: {
      partnerName: name,
      services: role
    }
  });

  const derivedTags = useMemo(() => {
    const haystack = `${partner?.storeName || ''} ${partner?.services || ''} ${partner?.description || ''}`.toLowerCase();
    return PROVIDER_SERVICE_FILTERS.filter(
      (f) => f.id !== 'all' && f.keywords.some((kw) => haystack.includes(kw.toLowerCase()))
    ).slice(0, 3);
  }, [partner?.storeName, partner?.services, partner?.description]);

  const hasMapCoords = Boolean(
    partner.googleMapLink ||
      partner.mapsUrl ||
      partner.googleMapsUrl ||
      (Number(partner.latitude ?? partner.lat) && Number(partner.longitude ?? partner.lng))
  );
  const hasPhone = Boolean(partner.phone && String(partner.phone).trim());
  const hasChat = Boolean(partner.lineUrl || partner.messengerUrl);

  const displayDistance = (() => {
    if (typeof partner.distanceKm === 'number' && !isNaN(partner.distanceKm)) {
      return partner.distanceKm < 1
        ? `${Math.round(partner.distanceKm * 1000)} เมตร`
        : `${Math.floor(partner.distanceKm)} กม.`;
    }
    if (!partner.formattedDistance) return null;
    const str = String(partner.formattedDistance);
    const numMatch = str.match(/\d+(\.\d+)?/);
    if (numMatch) {
      const num = parseFloat(numMatch[0]);
      if (str.includes('เมตร')) return `${Math.round(num)} เมตร`;
      return `${Math.floor(num)} กม.`;
    }
    return str;
  })();

  const handleClick = async () => {
    try {
      await trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid || 'unknown',
        placement
      });
    } catch (e) {
      console.error('Failed to track click', e);
    }
  };

  return (
    <Link
      ref={cardRef}
      to={`/store/${partnerUid}`}
      onClick={handleClick}
      className="group relative bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] flex flex-col h-full overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_12px_24px_-12px_rgba(28,25,23,0.18),0_2px_6px_-1px_rgba(28,25,23,0.06)] hover:border-[#C6BEB2] hover:border-b-[#EA580C] hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_16px_32px_-12px_rgba(28,25,23,0.24),0_4px_10px_-2px_rgba(28,25,23,0.08)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer text-left"
    >
      {/* Top Identity Row: Framed Logo Stage + Shop Name & Real Capability Tags */}
      <div className="p-3.5 pb-2.5 flex items-start gap-3">
        <div
          className={`w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] shrink-0 rounded-lg border border-[#E5E0D8] p-1.5 shadow-[inset_0_1px_2px_rgba(28,25,23,0.04)] flex items-center justify-center overflow-hidden ${
            imgFailed || !resolvedAvatar ? 'bg-[#F4F1EB]' : 'bg-white'
          }`}
        >
          {imgFailed || !resolvedAvatar ? (
            <div className="w-full h-full flex items-center justify-center text-[#23272E]">
              <Store size={28} strokeWidth={1.75} />
            </div>
          ) : (
            <img
              src={resolvedAvatar}
              alt={name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain rounded-[4px]"
            />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3
            className="font-heading text-[15px] font-bold text-[#1C1917] leading-snug line-clamp-2 break-words group-hover:text-[#C2410C] transition-colors"
            title={name}
          >
            {name}
          </h3>

          {derivedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 mt-1.5">
              {derivedTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center bg-[#F4F1EB] text-stone-700 border border-[#E5E0D8] text-[11px] font-medium px-2 py-0.5 rounded-sm leading-tight"
                >
                  {tag.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Middle Body: Service Summary & Real Available Contact Channels */}
      <div className="px-3.5 pb-3 flex-1 flex flex-col gap-2">
        <p
          className="text-[12.5px] text-stone-600 font-light leading-relaxed line-clamp-2 break-words"
          title={role}
        >
          {role}
        </p>

        {(hasMapCoords || hasPhone || hasChat) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 mt-auto pt-0.5">
            {hasMapCoords && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={11} className="text-[#EA580C] shrink-0" />
                <span>มีแผนที่นำทาง</span>
              </span>
            )}
            {hasPhone && (
              <span className="inline-flex items-center gap-1">
                <Phone size={11} className="text-stone-500 shrink-0" />
                <span>มีเบอร์โทร</span>
              </span>
            )}
            {hasChat && (
              <span className="inline-flex items-center gap-1">
                <MessageCircle size={11} className="text-emerald-600 shrink-0" />
                <span>มีแชตร้าน</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Floating Recessed Action Dock */}
      <div className="mt-auto mx-3.5 mb-3.5 px-2.5 py-2 bg-[#F4F1EB] rounded-[8px] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] flex items-center justify-between gap-2">
        {displayDistance ? (
          <span className="inline-flex items-center gap-1 font-heading text-[11.5px] font-semibold text-[#9A3412] bg-[#FFF4ED] border border-[#FDBA74]/70 px-2 py-0.5 rounded-sm truncate max-w-[58%]">
            <MapPin size={12} className="text-[#EA580C] shrink-0" />
            <span className="truncate">เดินทาง {displayDistance}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-heading text-[11.5px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-sm truncate max-w-[58%]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
            <span className="truncate">เปิดรับงาน</span>
          </span>
        )}

        <span className="font-heading text-[12px] font-semibold bg-[#23272E] group-hover:bg-[#EA580C] text-white px-3 py-1.5 rounded-md shrink-0 transition-colors">
          ดูร้าน / ติดต่อ
        </span>
      </div>
    </Link>
  );
};

export default React.memo(ProvidersPreviewCard);
