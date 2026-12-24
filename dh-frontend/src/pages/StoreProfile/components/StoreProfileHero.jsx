import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, Check, Store } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import StoreLikeButton from './StoreLikeButton';
import StoreViewBadge from './StoreViewBadge';
import StoreActionButtons from './StoreActionButtons';
import { useStoreStats } from '../hooks/useStoreStats';
import { useStoreDistance } from '../hooks/useStoreDistance';
import brushedSilverSteel from '../../HomePreview/assets/textures/brushed-silver-steel.webp';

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
  const [imgFailed, setImgFailed] = React.useState(false);

  const rawAvatar =
    partner?.storeImage ||
    partner?.storeProfile?.logoUrl ||
    partner?.avatar ||
    '/logo.png';
  const avatar = getRenderableImageUrl(rawAvatar);
  const name = getCustomerDisplayName(partner, 'ช่างซ่อมอิสระ');
  const tagline =
    partner?.description ||
    partner?.storeProfile?.description ||
    partner?.services ||
    'บริการซ่อมคอมพิวเตอร์และจำหน่ายอะไหล่โน้ตบุ๊ก';
  const openHours = partner?.openHours || partner?.storeProfile?.openHours || '';
  const address = partner?.address || partner?.storeProfile?.address || '';
  const serviceTags = parseServiceTags(partner?.services || partner?.storeProfile?.services || '');
  const hasQuickFacts = Boolean(openHours || address);

  // สถิติยอดวิว (All-time & Today) และการกดไลก์ (Likes) + ระยะทาง GPS จริง
  const { likeCount, viewCount, todayViewCount, isLiked, isLiking, toggleLike } =
    useStoreStats(partner);
  const { hasStoreCoords, distanceText, locating, requestGps } = useStoreDistance(partner);

  return (
    <section aria-label="ข้อมูลร้านพาร์ทเนอร์" className="space-y-3">
      {/* Breadcrumb */}
      <nav
        aria-label="เส้นทางหน้าเว็บ"
        className="flex items-center flex-wrap gap-1.5 text-xs text-stone-500"
      >
        <Link to="/" className="hover:text-[#C2410C] transition-colors py-0.5">
          หน้าหลัก
        </Link>
        <span className="text-stone-400">/</span>
        <Link to="/providers" className="hover:text-[#C2410C] transition-colors py-0.5">
          ค้นหาร้านช่างใกล้คุณ
        </Link>
        <span className="text-stone-400">/</span>
        <span className="text-[#9A3412] font-medium truncate max-w-[220px] sm:max-w-md">{name}</span>
      </nav>

      {/* Thick Porcelain Hero Card */}
      <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[12px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_14px_28px_-10px_rgba(15,23,42,0.26),0_4px_10px_-2px_rgba(15,23,42,0.14)]">
        {/* Top Brushed Silver Steel Strip */}
        <div className="relative overflow-hidden bg-[#F1F3F6] border-b border-[#1C1917]/18 shadow-[inset_0_-1px_0_rgba(15,23,42,0.12)] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <img
            src={brushedSilverSteel}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none opacity-60 brightness-[1.10] contrast-[0.82]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(105deg, rgba(255,255,255,0.36) 0%, rgba(248,250,252,0.14) 42%, rgba(255,255,255,0.54) 76%, rgba(248,250,252,0.70) 100%)'
            }}
          />

          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-heading font-semibold bg-white/95 text-[#14171C] border border-[#1C1917]/15 shadow-2xs">
              <Check size={13} strokeWidth={2.5} className="text-emerald-600 shrink-0" />
              <span>พาร์ทเนอร์ยืนยันตัวตน</span>
            </span>

            {distanceText ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-heading font-semibold bg-white/95 text-[#9A3412] border border-[#EA580C]/40 shadow-2xs">
                <MapPin size={13} className="text-[#EA580C] shrink-0" />
                <span>เดินทาง {distanceText}</span>
              </span>
            ) : hasStoreCoords ? (
              <button
                type="button"
                onClick={requestGps}
                disabled={locating}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] rounded-md text-xs font-heading font-semibold bg-[#23272E] hover:bg-[#EA580C] text-white transition-colors cursor-pointer shadow-2xs"
              >
                <MapPin size={13} className="shrink-0" />
                <span>{locating ? 'กำลังหาพิกัด...' : 'ดูระยะทาง (GPS)'}</span>
              </button>
            ) : null}
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <StoreViewBadge viewCount={viewCount} todayViewCount={todayViewCount} />
            <StoreLikeButton
              likeCount={likeCount}
              isLiked={isLiked}
              isLiking={isLiking}
              onToggleLike={toggleLike}
            />
          </div>
        </div>

        {/* Hero Body */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] gap-5 md:gap-6 items-center">
          {/* Logo / Storefront Photo Frame (Full-Bleed Edge-to-Edge) */}
          <div className="w-44 h-44 sm:w-52 sm:h-52 md:w-[230px] md:h-[230px] mx-auto md:mx-0 md:self-center rounded-[10px] border border-[#E5DFD5] bg-[#FAF8F5] flex items-center justify-center shrink-0 overflow-hidden">
            {imgFailed || !avatar ? (
              <Store size={42} className="text-stone-400" />
            ) : (
              <img
                src={avatar}
                alt={name}
                fetchPriority="high"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            )}
          </div>

          {/* Info Column */}
          <div className="min-w-0 flex flex-col justify-between gap-3.5 text-center md:text-left">
            <div className="min-w-0">
              <h1 className="font-heading text-xl sm:text-2xl lg:text-[26px] font-bold text-[#1C1917] leading-snug break-words [text-wrap:balance]">
                {name}
              </h1>
              <p className="text-[#9A3412] font-medium text-sm sm:text-[15px] mt-1 leading-relaxed break-words">
                {tagline}
              </p>
            </div>

            {/* Recessed Stone Quick Facts Well (Zero Horizontal Overflow) */}
            {hasQuickFacts && (
              <div className="w-full min-w-0 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] px-3.5 py-2.5 flex flex-col gap-2 text-[13px] text-stone-700 text-left">
                {openHours && (
                  <div className="flex items-start gap-2 min-w-0">
                    <Clock size={15} className="text-[#EA580C] shrink-0 mt-0.5" />
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      เวลาเปิด-ปิด:{' '}
                      <strong className="font-semibold text-[#1C1917]">{openHours}</strong>
                    </span>
                  </div>
                )}
                {address && (
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPin size={15} className="text-[#EA580C] shrink-0 mt-0.5" />
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      พื้นที่: <strong className="font-semibold text-[#1C1917]">{address}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Service Chips */}
            {serviceTags.length > 0 && (
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5">
                {serviceTags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-xs font-medium text-[#44403C] bg-[#FAF9F7] border border-[#D8D2C8] px-2.5 py-1 rounded-md"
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
    </section>
  );
};

export default StoreProfileHero;
