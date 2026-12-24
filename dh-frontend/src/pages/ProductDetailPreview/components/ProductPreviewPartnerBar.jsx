import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, MapPin, Store, ChevronRight } from 'lucide-react';
import { useToast } from '../../../context/ToastContext';
import { useNearestPartner } from '../../../components/partner/hooks/useNearestPartner';
import useAdViewTracker from '../../../hooks/useAdViewTracker';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import brushedSilverSteel from '../../HomePreview/assets/textures/brushed-silver-steel.webp';

export default function ProductPreviewPartnerBar() {
  const navigate = useNavigate();
  const { partner, loading, error } = useNearestPartner();
  const { showToast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);

  const partnerUid = partner?.id || partner?.userId;
  const adId = 'AD-CARD-' + partnerUid;

  const { ref: boxRef } = useAdViewTracker({
    adId,
    adCollection: 'partner_ads',
    adType: 'BUSINESS_CARD',
    ownerId: partnerUid || 'unknown',
    placement: 'product_detail_nearest_partner',
    threshold: 0.5,
    dwellTimeMs: 1000,
    enabled: Boolean(partnerUid),
    metadata: {
      storeName: partner?.storeName,
      services: partner?.services
    }
  });

  const rawPhoto =
    partner?.storeImage ||
    partner?.imageUrl ||
    partner?.fallbackAdImage ||
    (partner?.galleryImages && partner.galleryImages[0]) ||
    partner?.storeLogoUrl ||
    partner?.profileImage ||
    null;

  const resolvedPhoto = getRenderableImageUrl(rawPhoto, 320);

  useEffect(() => {
    setImgFailed(!resolvedPhoto);
  }, [resolvedPhoto]);

  const displayDistance = (() => {
    if (!partner) return null;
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

  if (loading) {
    return (
      <div className="w-full min-h-[96px] rounded-lg bg-[#E2E5EA] border border-[#1C1917]/15 animate-pulse p-3.5 flex items-center gap-3">
        <div className="w-16 h-16 rounded-md bg-white/70 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-black/15 rounded-xs w-36" />
          <div className="h-4 bg-black/15 rounded-xs w-2/3" />
        </div>
      </div>
    );
  }

  if (error || !partner) return null;

  const handleCardClick = () => {
    if (!partnerUid) return;
    trackAdClick('partner_ads', adId, {
      type: 'BUSINESS_CARD',
      ownerId: partnerUid,
      placement: 'product_detail_nearest_partner',
      actionType: 'store_profile_view',
      targetUrl: `/store/${partnerUid}`
    }).catch(() => {});
    navigate(`/store/${partnerUid}`);
  };

  const handlePhoneClick = (e) => {
    e.stopPropagation();
    if (partnerUid) {
      trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid,
        placement: 'product_detail_nearest_partner',
        actionType: 'phone_call',
        targetUrl: partner.phone ? `tel:${partner.phone}` : ''
      }).catch(() => {});
    }
    if (partner.phone) {
      window.location.href = `tel:${partner.phone}`;
    } else {
      showToast('ร้านค้านี้ยังไม่ได้ระบุเบอร์โทรศัพท์ติดต่อ', 'info');
    }
  };

  const handleLineClick = (e) => {
    e.stopPropagation();
    if (partnerUid) {
      trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid,
        placement: 'product_detail_nearest_partner',
        actionType: 'line_chat',
        targetUrl: partner.lineUrl || ''
      }).catch(() => {});
    }
    if (partner.lineUrl) {
      window.open(partner.lineUrl, '_blank', 'noopener,noreferrer');
    } else {
      showToast('ร้านค้านี้ยังไม่ได้ระบุลิงก์ LINE ติดต่อ', 'info');
    }
  };

  const handleMessengerClick = (e) => {
    e.stopPropagation();
    if (partnerUid) {
      trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid,
        placement: 'product_detail_nearest_partner',
        actionType: 'facebook_chat',
        targetUrl: partner.messengerUrl || ''
      }).catch(() => {});
    }
    if (partner.messengerUrl) {
      window.open(partner.messengerUrl, '_blank', 'noopener,noreferrer');
    } else {
      showToast('ร้านค้านี้ยังไม่ได้ระบุลิงก์ Messenger ติดต่อ', 'info');
    }
  };

  return (
    <div
      ref={boxRef}
      onClick={handleCardClick}
      title={`ดูข้อมูลและสินค้าทั้งหมดของร้าน ${partner.storeName || ''}`}
      className="group relative overflow-hidden rounded-lg bg-[#F1F3F6] border border-[#1C1917]/20 hover:border-[#EA580C]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),inset_0_-1.5px_0_rgba(15,23,42,0.20),0_12px_24px_-8px_rgba(15,23,42,0.30),0_4px_10px_-2px_rgba(15,23,42,0.18)] p-3 sm:p-3.5 flex flex-col gap-3 cursor-pointer transition-all duration-150"
    >
      {/* Brushed Silver Steel Texture (Clean Bright Anodized Tone) */}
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

      {/* Top Row: Framed Logo + Store Info & GPS Distance */}
      <div className="relative z-10 flex items-start sm:items-center gap-3 min-w-0">
        <div
          className={`w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] shrink-0 rounded-lg border border-[#1C1917]/12 p-1 shadow-2xs flex items-center justify-center overflow-hidden ${
            imgFailed || !resolvedPhoto ? 'bg-[#F4F1EB]' : 'bg-white'
          }`}
        >
          {imgFailed || !resolvedPhoto ? (
            <Store size={24} className="text-[#23272E]" />
          ) : (
            <img
              src={resolvedPhoto}
              alt={partner.storeName || 'ร้านพาร์ทเนอร์'}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain rounded-xs"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <span className="font-heading text-[11px] font-semibold text-[#2E3440]">
              ผู้ให้บริการ ใกล้คุณ
            </span>
            {displayDistance ? (
              <span className="inline-flex items-center gap-1 font-heading text-[11px] font-semibold text-[#9A3412] bg-white/90 border border-[#EA580C]/35 px-2 py-0.5 rounded-sm shrink-0">
                <MapPin size={11} className="text-[#EA580C] shrink-0" />
                <span>เดินทาง {displayDistance}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-heading text-[11px] font-medium text-emerald-800 bg-white/90 border border-emerald-600/25 px-2 py-0.5 rounded-sm shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                <span>เปิดรับงาน</span>
              </span>
            )}
          </div>

          <h2 className="font-heading text-sm sm:text-base font-bold text-[#14171C] group-hover:text-[#9A3412] leading-snug line-clamp-1 transition-colors">
            {partner.storeName}
          </h2>
          <p className="text-xs sm:text-[13px] text-[#2E3440] font-normal line-clamp-1 mt-0.5">
            {partner.description || partner.richDescription || partner.services || 'บริการตรวจเช็คและซ่อมด่วน'}
          </p>
        </div>
      </div>

      {/* Bottom Row: Unclipped Contact Buttons */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex items-center gap-2 pt-2.5 border-t border-[#1C1917]/12 cursor-default"
      >
        <button
          type="button"
          onClick={handlePhoneClick}
          className="flex-1 min-h-[40px] px-3 bg-[#1E222A] hover:bg-linear-to-b hover:from-[#F06524] hover:to-[#DC4C0B] text-white rounded-md font-heading text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-all whitespace-nowrap cursor-pointer"
        >
          <Phone size={14} className="shrink-0" />
          <span>โทรติดต่อ</span>
        </button>

        {partner.lineUrl && (
          <button
            type="button"
            onClick={handleLineClick}
            aria-label="ติดต่อผ่าน LINE"
            title="ติดต่อผ่าน LINE"
            className="min-w-[40px] min-h-[40px] bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md inline-flex items-center justify-center shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
              <path d="M24 10.304c0-5.369-5.383-9.738-12-9.738-6.616 0-12 4.369-12 9.738 0 4.814 4.269 8.846 10.036 9.608.391.084.922.258 1.057.592.122.302.079.771.038 1.085l-.171 1.027c-.053.303-.242 1.186 1.039.647 1.281-.54 6.911-4.069 9.428-6.967 1.739-1.907 2.573-3.843 2.573-5.992z" />
            </svg>
          </button>
        )}

        {partner.messengerUrl && (
          <button
            type="button"
            onClick={handleMessengerClick}
            aria-label="ติดต่อผ่าน Messenger"
            title="ติดต่อผ่าน Messenger"
            className="min-w-[40px] min-h-[40px] bg-[#0084FF] hover:bg-[#0073e6] text-white rounded-md inline-flex items-center justify-center shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
              <path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.3 2.246.464 3.443.464 6.627 0 12-4.974 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.056-3.26-5.963 3.26 6.559-6.963 3.13 3.259 5.888-3.259-6.558 6.963z" />
            </svg>
          </button>
        )}

        <button
          type="button"
          onClick={handleCardClick}
          className="min-h-[40px] px-3 bg-white/90 hover:bg-white text-[#14171C] border border-[#1C1917]/15 rounded-md font-heading text-xs font-semibold inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <span>ดูร้าน</span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
