import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Store,
  MapPin,
  Phone,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  Navigation
} from 'lucide-react';
import { getRenderableImageUrl } from '../../utils/imageUtils';
import { calculateDistance } from '../../utils/geoUtils';
import brushedSilverSteel from '../../pages/HomePreview/assets/textures/brushed-silver-steel.webp';
import btnLine from './assets/btn-line.webp';
import btnMessenger from './assets/btn-messenger.webp';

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
    // ignore invalid storage
  }
  return null;
};

const formatRealDistance = (partner, userLocation) => {
  if (!partner) return null;
  if (typeof partner.distanceKm === 'number' && Number.isFinite(partner.distanceKm)) {
    return partner.distanceKm < 1
      ? `${Math.round(partner.distanceKm * 1000)} เมตร`
      : `${Math.floor(partner.distanceKm)} กม.`;
  }
  if (partner.formattedDistance) {
    const str = String(partner.formattedDistance).trim();
    if (str) {
      const numMatch = str.match(/\d+(\.\d+)?/);
      if (numMatch) {
        const num = parseFloat(numMatch[0]);
        if (str.includes('เมตร')) return `${Math.round(num)} เมตร`;
        return `${Math.floor(num)} กม.`;
      }
      return str;
    }
  }
  if (userLocation) {
    const lat = Number(partner.latitude ?? partner.lat);
    const lng = Number(partner.longitude ?? partner.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      const km = calculateDistance(userLocation.lat, userLocation.lng, lat, lng);
      return km < 1 ? `${Math.round(km * 1000)} เมตร` : `${Math.floor(km)} กม.`;
    }
  }
  return null;
};

const MessengerResult = ({
  partner,
  setMode,
  openLink,
  onFindOtherPartner,
  totalPartners = 0,
  partnerIndex = 0,
  onRequestGps,
  locatingGps = false
}) => {
  const rawPhoto =
    partner?.storeImage ||
    partner?.imageUrl ||
    partner?.storeLogoUrl ||
    partner?.profileImage ||
    partner?.image ||
    partner?.avatar ||
    partner?.photoURL ||
    (partner?.galleryImages && partner.galleryImages[0]) ||
    null;

  const photoUrl = getRenderableImageUrl(rawPhoto, 240);
  const [imgError, setImgError] = useState(!photoUrl);
  const [userLocation, setUserLocation] = useState(() => readStoredUserLocation());

  useEffect(() => {
    setImgError(!photoUrl);
  }, [photoUrl, partner?.id, partner?.storeName]);

  useEffect(() => {
    const syncLocation = () => {
      setUserLocation(readStoredUserLocation());
    };
    window.addEventListener('dh:location_updated', syncLocation);
    return () => window.removeEventListener('dh:location_updated', syncLocation);
  }, []);

  if (!partner) return null;

  const storeName =
    partner.storeName || partner.partnerName || partner.customerName || 'DH Partner';
  const distanceText = formatRealDistance(partner, userLocation);
  const messengerTarget = partner.messengerUrl || partner.facebookMapLink;
  const hasLine = Boolean(partner.lineUrl);
  const hasMessenger = Boolean(messengerTarget);
  const partnerId = partner.id || partner.userId;
  const storeProfileUrl = partnerId ? `/store/${partnerId}` : partner.targetUrl;

  return (
    <div className="space-y-3 flex-1 flex flex-col">
      {/* Top Bar: Back + Calm Verified Pill */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMode('menu')}
          className="min-h-[44px] px-2.5 -ml-1.5 rounded-[8px] font-heading text-xs font-semibold text-stone-600 hover:text-[#1C1917] hover:bg-[#F4F1EB] inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
        >
          <ArrowLeft size={14} />
          <span>กลับเมนูหลัก</span>
        </button>

        <span className="inline-flex items-center gap-1 text-[11px] font-heading font-semibold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1 rounded-[6px]">
          <ShieldCheck size={13} className="shrink-0" />
          <span>พาร์ทเนอร์ยืนยันแล้ว</span>
        </span>
      </div>

      {/* Partner Identity Card: Brushed Silver Steel Plate */}
      <div className="relative overflow-hidden rounded-[10px] bg-[#F1F3F6] border border-[#1C1917]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),inset_0_-1.5px_0_rgba(15,23,42,0.20),0_10px_20px_-6px_rgba(15,23,42,0.28),0_3px_8px_-2px_rgba(15,23,42,0.16)] p-3 flex items-center gap-3">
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

        {/* White Framed Logo Bay */}
        <div
          className={`relative z-10 w-16 h-16 shrink-0 rounded-[8px] border border-[#1C1917]/12 p-1.5 shadow-2xs flex items-center justify-center overflow-hidden ${
            imgError || !photoUrl ? 'bg-[#F4F1EB]' : 'bg-white'
          }`}
        >
          {imgError || !photoUrl ? (
            <Store size={24} className="text-[#23272E]" />
          ) : (
            <img
              src={photoUrl}
              alt={storeName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain rounded-xs"
            />
          )}
        </div>

        {/* Store Name & Real GPS Distance */}
        <div className="relative z-10 min-w-0 flex-1 text-left">
          <h4
            className="font-heading font-bold text-[15px] text-[#14171C] leading-snug line-clamp-2"
            title={storeName}
          >
            {storeName}
          </h4>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {distanceText ? (
              <span className="inline-flex items-center gap-1 font-heading text-xs font-bold text-[#9A3412] bg-white/95 border border-[#EA580C]/40 px-2.5 py-0.5 rounded-sm shadow-2xs">
                <MapPin size={12} className="text-[#EA580C] shrink-0" />
                <span>เดินทาง {distanceText}</span>
              </span>
            ) : !userLocation && onRequestGps ? (
              <button
                type="button"
                onClick={onRequestGps}
                disabled={locatingGps}
                className="min-h-[28px] px-2.5 py-0.5 rounded-sm bg-white/95 hover:bg-[#EA580C] text-[#9A3412] hover:text-white border border-[#EA580C]/45 font-heading text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-60"
              >
                <Navigation size={11} className="shrink-0" />
                <span>{locatingGps ? 'กำลังหาพิกัด...' : 'เปิด GPS ดูระยะทาง'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-heading text-[11.5px] font-medium text-[#047857] bg-white/90 border border-emerald-600/25 px-2 py-0.5 rounded-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                <span>เปิดรับงาน</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Services & Description Well */}
      {(partner.services || partner.description) && (
        <div className="bg-[#F4F1EB] rounded-[10px] p-3 border border-[#E5DFD5] text-left space-y-1">
          {partner.services && (
            <>
              <p className="font-heading text-[11px] font-semibold text-stone-500">
                บริการของทางร้าน
              </p>
              <p className="text-xs text-[#1C1917] leading-relaxed line-clamp-3">
                {partner.services}
              </p>
            </>
          )}
          {!partner.services && partner.description && (
            <p className="text-xs text-[#1C1917] leading-relaxed line-clamp-3">
              {partner.description}
            </p>
          )}
        </div>
      )}

      {/* Action Buttons (All >= 44px) */}
      <div className="flex flex-col gap-2 mt-auto pt-1">
        {partner.phone && (
          <a
            href={`tel:${partner.phone}`}
            className="w-full min-h-[44px] px-4 bg-[#23272E] hover:bg-linear-to-b hover:from-[#F06524] hover:to-[#DC4C0B] text-white font-heading font-semibold rounded-[8px] border-b-[2px] border-b-black/60 shadow-xs transition-all flex items-center justify-center gap-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <Phone size={15} className="shrink-0" />
            <span>โทรปรึกษาเดี๋ยวนี้</span>
          </a>
        )}

        {(hasMessenger || hasLine) && (
          <div
            className={
              hasMessenger && hasLine
                ? 'grid grid-cols-2 gap-2.5'
                : 'flex justify-center'
            }
          >
            {hasMessenger && (
              <button
                type="button"
                onClick={() => openLink(messengerTarget)}
                aria-label="ติดต่อร้านผ่าน Messenger"
                title="ติดต่อร้านผ่าน Messenger"
                className={`${
                  hasMessenger && hasLine ? 'w-full' : 'w-full max-w-[190px]'
                } min-h-[44px] h-[46px] flex items-center justify-center rounded-[8px] overflow-hidden transition-transform hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]`}
              >
                <img
                  src={btnMessenger}
                  alt="Messenger"
                  className="w-full h-full object-contain select-none"
                />
              </button>
            )}

            {hasLine && (
              <button
                type="button"
                onClick={() => openLink(partner.lineUrl)}
                aria-label="ติดต่อร้านผ่าน LINE"
                title="ติดต่อร้านผ่าน LINE"
                className={`${
                  hasMessenger && hasLine ? 'w-full' : 'w-full max-w-[190px]'
                } min-h-[44px] h-[46px] flex items-center justify-center rounded-[8px] overflow-hidden transition-transform hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]`}
              >
                <img
                  src={btnLine}
                  alt="LINE"
                  className="w-full h-full object-contain select-none"
                />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          {onFindOtherPartner && (
            <button
              type="button"
              onClick={onFindOtherPartner}
              className="flex-1 min-h-[44px] px-3 bg-[#F4F1EB] hover:bg-[#EAE5DC] text-[#1C1917] font-heading font-semibold rounded-[8px] border border-[#D8D2C8] border-b-[2px] border-b-[#C6BEB2] transition-colors flex items-center justify-center gap-1.5 text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
            >
              <RefreshCw size={14} className="text-[#EA580C] shrink-0" />
              <span>
                สลับร้านถัดไป{totalPartners > 1 ? ` (${partnerIndex + 1}/${totalPartners})` : ''}
              </span>
            </button>
          )}

          {storeProfileUrl && (
            <button
              type="button"
              onClick={() => openLink(storeProfileUrl)}
              className="min-h-[44px] px-3.5 bg-white hover:bg-stone-50 text-stone-700 font-heading font-semibold rounded-[8px] border border-[#D8D2C8] transition-colors flex items-center justify-center gap-1 text-xs shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
            >
              <ExternalLink size={13} />
              <span>ดูหน้าร้าน</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessengerResult;
