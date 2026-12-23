import React from 'react';
import { Phone, MapPin, MessageCircle } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { resolveMapsUrl, resolveSocialLinks } from '../utils/storeUrlUtils';

/**
 * StoreMobileStickyBar (Pure Presentation Component)
 * Stacked cleanly ABOVE BottomNav (60px) on < lg screens with >= 44px touch targets.
 */
const StoreMobileStickyBar = ({ partner }) => {
  if (!partner) return null;

  const phone = partner?.phone || partner?.storeProfile?.phone || '';
  const mapsUrl = resolveMapsUrl(partner);
  const { lineUrl, messengerUrl } = resolveSocialLinks(partner);
  const partnerUid = partner?.id || partner?.userId;
  const adId = partnerUid ? `AD-CARD-${partnerUid}` : null;

  if (!phone && !mapsUrl && !lineUrl && !messengerUrl) return null;

  const handlePhoneClick = () => {
    if (partnerUid && adId) {
      trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid,
        placement: 'store_profile_mobile_sticky',
        actionType: 'phone_call',
        targetUrl: phone ? `tel:${phone}` : ''
      }).catch(() => {});
    }
  };

  return (
    <div
      data-store-sticky-bar="true"
      className="lg:hidden fixed bottom-[60px] inset-x-0 z-40 bg-[#23272E]/96 backdrop-blur-md border-t border-white/10 shadow-[0_-6px_24px_rgba(28,25,23,0.24)] px-3 py-2 flex items-center gap-2"
    >
      {phone && (
        <a
          href={`tel:${phone}`}
          onClick={handlePhoneClick}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white font-heading text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap shadow-xs"
        >
          <Phone size={15} className="shrink-0" />
          <span>โทรเลย</span>
        </a>
      )}
      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 text-white font-heading text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap"
        >
          <MapPin size={15} className="shrink-0 text-[#FDBA74]" />
          <span>แผนที่</span>
        </a>
      )}
      {lineUrl ? (
        <a
          href={lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white font-heading text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <img src="/images/line_logo.webp" alt="LINE" className="w-4 h-4 object-contain" />
          <span>LINE</span>
        </a>
      ) : messengerUrl ? (
        <a
          href={messengerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-[#0084FF] hover:bg-[#0073e6] text-white font-heading text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <MessageCircle size={15} className="shrink-0" />
          <span>แชท</span>
        </a>
      ) : null}
    </div>
  );
};

export default React.memo(StoreMobileStickyBar);
