import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Check } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import StoreLikeButton from './StoreLikeButton';
import StoreViewBadge from './StoreViewBadge';
import StoreActionButtons from './StoreActionButtons';
import { useStoreStats } from '../hooks/useStoreStats';

/**
 * Parses comma/newline-separated services into up to 6 clean short chips.
 */
const parseServiceTags = (rawServices) => {
  if (!rawServices || typeof rawServices !== 'string') return [];
  return rawServices
    .split(/[,\n•|]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 42)
    .slice(0, 6);
};

const StoreProfileHero = ({ partner }) => {
  const rawAvatar =
    partner?.storeImage ||
    partner?.storeProfile?.logoUrl ||
    partner?.avatar ||
    '/logo.png';
  const avatar = getRenderableImageUrl(rawAvatar);
  const name = getCustomerDisplayName(partner, 'ช่างซ่อมอิสระ');
  const tagline = partner?.description || partner?.storeProfile?.description || partner?.services || 'บริการซ่อมคอมพิวเตอร์และจำหน่ายอะไหล่โน้ตบุ๊ก';
  const openHours = partner?.openHours || partner?.storeProfile?.openHours || '';
  const address = partner?.address || partner?.storeProfile?.address || '';
  const serviceTags = parseServiceTags(partner?.services || partner?.storeProfile?.services || '');
  const hasQuickFacts = Boolean(openHours || address);

  // 💖 สถิติยอดวิว (All-time & Today) และการกดไลก์ (Likes)
  const {
    likeCount,
    viewCount,
    todayViewCount,
    isLiked,
    isLiking,
    toggleLike
  } = useStoreStats(partner);

  return (
    <div className="max-w-4xl lg:max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-5 relative z-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 mb-3.5">
        <Link to="/" className="hover:text-[#0870B8] transition-colors">หน้าหลัก</Link>
        <span>›</span>
        <Link to="/providers" className="hover:text-[#0870B8] transition-colors">ค้นหาร้านช่างใกล้คุณ</Link>
        <span>›</span>
        <span className="text-slate-800 font-medium truncate max-w-[220px] sm:max-w-md">{name}</span>
      </nav>

      {/* Main Hero Card */}
      <div className="bg-white rounded-[10px] shadow-xs border border-slate-200 p-5 sm:p-6 md:p-7 grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-5 md:gap-7 items-stretch">
        {/* Avatar / Store Logo */}
        <div className="w-36 h-36 sm:w-44 sm:h-44 md:w-[220px] md:h-[220px] mx-auto md:mx-0 rounded-[10px] overflow-hidden border border-slate-200 bg-white flex items-center justify-center shrink-0">
          <img
            src={avatar}
            alt={name}
            className="w-full h-full object-contain"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/logo.png';
            }}
          />
        </div>

        {/* Store Info Column */}
        <div className="flex flex-col justify-between min-w-0 gap-3.5 text-center md:text-left">
          {/* Top Row: Verified + Title + Stats */}
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#EDF4FB] text-[#0870B8] border border-sky-200 mb-1.5">
                <Check size={12} strokeWidth={2.5} />
                พาร์ทเนอร์ยืนยันตัวตน
              </span>
              <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-slate-900 leading-snug break-words">
                {name}
              </h1>
              <p className="text-[#0870B8] font-medium text-sm sm:text-[15px] mt-0.5">
                {tagline}
              </p>
            </div>

            {/* Stats Row (Views + Like) */}
            <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 shrink-0">
              <StoreViewBadge viewCount={viewCount} todayViewCount={todayViewCount} />
              <StoreLikeButton
                likeCount={likeCount}
                isLiked={isLiked}
                isLiking={isLiking}
                onToggleLike={toggleLike}
              />
            </div>
          </div>

          {/* Quick Facts Strip (Hours + Area) */}
          {hasQuickFacts && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-2 sm:gap-x-5 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-[13px] text-slate-600 text-left">
              {openHours && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} className="text-[#0870B8] shrink-0" />
                  <span>เวลาเปิด-ปิด: <strong className="font-medium text-slate-900">{openHours}</strong></span>
                </span>
              )}
              {address && (
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin size={15} className="text-[#0870B8] shrink-0" />
                  <span className="truncate max-w-full sm:max-w-[380px]">
                    พื้นที่: <strong className="font-medium text-slate-900">{address}</strong>
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Service Tags */}
          {serviceTags.length > 0 && (
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5">
              {serviceTags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs font-normal text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="pt-1 mt-auto">
            <StoreActionButtons partner={partner} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoreProfileHero;
