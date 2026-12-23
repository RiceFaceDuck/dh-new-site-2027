import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Store } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import useAdViewTracker from '../../../hooks/useAdViewTracker';

const HomePreviewPartnerCard = ({ partner, placement = 'home_preview_providers' }) => {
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
  const role = partner.services || partner.role || 'ช่างซ่อมคอมพิวเตอร์และโน้ตบุ๊ค';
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

  const getDisplayDistance = () => {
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
  };
  const displayDistance = getDisplayDistance();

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
      className="group relative bg-linear-to-b from-[#FFFFFF] to-[#F7F6F3] border border-[#1C1917]/[0.09] rounded-md flex overflow-hidden min-h-[132px] h-full shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)] hover:border-[#1C1917]/[0.16] hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_16px_32px_-12px_rgba(28,25,23,0.22),0_4px_10px_-2px_rgba(28,25,23,0.08)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
    >
      {/* Left Store Photo */}
      <div className="w-[100px] sm:w-[116px] shrink-0 bg-[#ECE9E2] border-r border-[#1C1917]/[0.06] relative overflow-hidden flex items-center justify-center">
        {imgFailed || !resolvedAvatar ? (
          <div className="w-full h-full bg-[#EFECE7] text-[#23272E] flex items-center justify-center">
            <Store size={28} strokeWidth={1.75} />
          </div>
        ) : (
          <img
            src={resolvedAvatar}
            alt={name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        )}
      </div>

      {/* Right Content */}
      <div className="flex-1 min-w-0 p-3 flex flex-col text-left">
        <h3
          className="font-heading text-[13.5px] sm:text-sm font-bold text-[#1C1917] leading-snug line-clamp-2 break-words group-hover:text-[#C2410C] transition-colors"
          title={name}
        >
          {name}
        </h3>
        <p
          className="text-[11.5px] text-stone-600 font-light leading-snug line-clamp-2 mt-1 break-words"
          title={role}
        >
          {role}
        </p>

        <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
          {displayDistance ? (
            <span className="inline-flex items-center gap-1 font-heading text-[11px] font-semibold text-[#9A3412] bg-[#FFF4ED] border border-[#FDBA74]/60 px-2 py-0.5 rounded-sm truncate max-w-[58%]">
              <MapPin size={11} className="text-[#EA580C] shrink-0" />
              <span className="truncate">เดินทาง {displayDistance}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-heading text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-sm truncate max-w-[58%]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="truncate">เปิดรับงาน</span>
            </span>
          )}

          <span className="font-heading text-[11.5px] font-medium bg-[#23272E] group-hover:bg-[#EA580C] text-white px-2.5 py-1 rounded-sm shrink-0 transition-colors">
            ดูร้าน / ติดต่อ
          </span>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(HomePreviewPartnerCard);
