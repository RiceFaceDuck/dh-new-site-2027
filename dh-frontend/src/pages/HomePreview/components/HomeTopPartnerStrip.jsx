import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, MapPin, Navigation, Store } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import brushedSilverSteel from '../assets/textures/brushed-silver-steel.webp';

const CompactPartnerTile = ({ partner }) => {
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

  const resolvedAvatar = getRenderableImageUrl(rawAvatar, 320);
  const [imgFailed, setImgFailed] = useState(!resolvedAvatar);

  useEffect(() => {
    setImgFailed(!resolvedAvatar);
  }, [resolvedAvatar]);

  const name = getCustomerDisplayName(partner, 'ช่างซ่อมอิสระ');
  const role = partner.services || partner.role || 'ช่างซ่อมคอมพิวเตอร์และโน้ตบุ๊ค';
  const partnerUid = partner.id || partner.userId;
  const adId = 'AD-CARD-' + partnerUid;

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
        placement: 'home_preview_top_strip'
      });
    } catch {
      // ignore telemetry error
    }
  };

  return (
    <Link
      to={`/store/${partnerUid}`}
      onClick={handleClick}
      className="group relative overflow-hidden rounded-[10px] min-h-[96px] flex items-stretch bg-[#F1F3F6] border border-[#1C1917]/20 hover:border-[#EA580C]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),inset_0_-1.5px_0_rgba(15,23,42,0.22),0_14px_28px_-8px_rgba(15,23,42,0.34),0_6px_12px_-3px_rgba(15,23,42,0.20),0_1px_3px_rgba(15,23,42,0.14)] hover:-translate-y-0.5 transition-all duration-200"
    >
      {/* Real Studio Brushed Silver Stainless Steel Plate (Clean Bright Anodized Tone) */}
      <img
        src={brushedSilverSteel}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none opacity-60 brightness-[1.10] contrast-[0.82]"
      />

      {/* Clean Satin Silver Sheen Glaze (Lifts Right-Side Dark Shadow Without Losing Grain) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(255,255,255,0.36) 0%, rgba(248,250,252,0.14) 42%, rgba(255,255,255,0.54) 76%, rgba(248,250,252,0.70) 100%)'
        }}
      />

      {/* Full-Bleed Left Storefront Photo Bay */}
      <div className="w-[88px] sm:w-[96px] shrink-0 self-stretch bg-[#C8CCD2] border-r border-[#1C1917]/10 relative overflow-hidden flex items-center justify-center z-10">
        {imgFailed || !resolvedAvatar ? (
          <div className="w-full h-full flex items-center justify-center text-[#1E222A]">
            <Store size={24} strokeWidth={1.75} />
          </div>
        ) : (
          <>
            <img
              src={resolvedAvatar}
              alt={name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/20 via-transparent to-transparent"
            />
          </>
        )}
      </div>

      {/* Spacious 3-Row Right Body (High-Contrast Engraved Dark Typography) */}
      <div className="flex-1 min-w-0 p-3 flex flex-col justify-between relative z-10 text-left">
        <div>
          <div
            className="font-heading text-[13.5px] sm:text-[14px] font-bold text-[#14171C] group-hover:text-[#9A3412] leading-snug truncate transition-colors"
            title={name}
          >
            {name}
          </div>
          <div
            className="text-[11.5px] text-[#2E3440] font-normal leading-snug truncate mt-0.5"
            title={role}
          >
            {role}
          </div>
        </div>

        {/* Dedicated Bottom Meta + Action Bar */}
        <div className="mt-2 pt-2 border-t border-[#1C1917]/12 flex items-center justify-between gap-2">
          {displayDistance ? (
            <span className="inline-flex items-center gap-1 font-heading text-[11px] font-semibold text-[#9A3412] bg-white/85 backdrop-blur-[2px] border border-[#EA580C]/30 shadow-2xs px-2 py-0.5 rounded-sm shrink-0">
              <MapPin size={11} className="text-[#EA580C] shrink-0" />
              <span>เดินทาง {displayDistance}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-heading text-[11px] font-medium text-emerald-800 bg-white/85 backdrop-blur-[2px] border border-emerald-600/25 shadow-2xs px-2 py-0.5 rounded-sm shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span>เปิดรับงาน</span>
            </span>
          )}

          <span className="inline-flex items-center gap-0.5 text-[11px] font-heading font-semibold bg-[#1E222A] group-hover:bg-linear-to-b group-hover:from-[#F06524] group-hover:to-[#DC4C0B] text-white border border-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_2px_6px_rgba(0,0,0,0.2)] px-2.5 py-1 rounded-sm shrink-0 transition-all">
            <span>ติดต่อ</span>
            <ChevronRight size={12} />
          </span>
        </div>
      </div>
    </Link>
  );
};

const HomeTopPartnerStrip = ({
  partners = [],
  loading,
  locating,
  userLocation,
  requestLocation,
  allPartnersCount = 0
}) => {
  const topThree = (partners || []).slice(0, 3);

  if (!loading && topThree.length === 0) {
    return null;
  }

  return (
    <section aria-label="ร้าน Partner แนะนำใกล้คุณ" className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-3">
        <div>
          <h2 className="font-heading text-base sm:text-[17px] font-bold text-[#1C1917] flex items-center gap-1.5 leading-tight">
            <Store size={17} className="text-[#EA580C] shrink-0" />
            <span>ร้าน Partner แนะนำใกล้คุณ</span>
          </h2>
          <p className="text-xs md:text-[13px] text-stone-600 font-light mt-0.5">
            ร้านซ่อมคอมและโน้ตบุ๊คที่เปิดรับงานใกล้ตำแหน่งของคุณ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating}
            aria-pressed={Boolean(userLocation)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-heading text-xs font-semibold border shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors cursor-pointer whitespace-nowrap ${
              userLocation
                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                : 'bg-[#FFF4ED] text-[#9A3412] border-[#FDBA74]/70 hover:bg-[#FFE8D6]'
            }`}
          >
            {userLocation ? (
              <>
                <MapPin size={13} className="shrink-0" />
                <span>เรียงตามระยะทางแล้ว</span>
              </>
            ) : (
              <>
                <Navigation size={13} className="shrink-0" />
                <span>{locating ? 'กำลังหาพิกัด...' : 'เรียงตามร้านใกล้ฉัน'}</span>
              </>
            )}
          </button>

          <Link
            to="/providers"
            className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FAF9F7] border border-[#1C1917]/[0.10] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading text-xs font-medium shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors whitespace-nowrap"
          >
            <span>ดูทั้งหมด{allPartnersCount > 0 ? ` (${allPartnersCount})` : ''}</span>
            <ArrowRight
              size={13}
              className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
            />
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 animate-pulse">
          {[...Array(3)].map((_, idx) => (
            <div
              key={idx}
              className="min-h-[96px] bg-[#D4D7DC] border border-[#1C1917]/15 rounded-[10px] flex overflow-hidden"
            >
              <div className="w-[88px] sm:w-[96px] bg-[#C8CCD2] shrink-0" />
              <div className="flex-1 p-3 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="h-3.5 bg-black/15 rounded-xs w-2/3" />
                  <div className="h-3 bg-black/10 rounded-xs w-full" />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-black/10">
                  <div className="h-5 bg-white/70 rounded-xs w-20" />
                  <div className="h-6 bg-black/20 rounded-xs w-14" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {topThree.map((partner) => (
            <CompactPartnerTile
              key={partner.id || partner.userId}
              partner={partner}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default HomeTopPartnerStrip;
