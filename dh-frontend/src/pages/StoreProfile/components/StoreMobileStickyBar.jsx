import React from 'react';
import { Phone, MapPin } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { resolveMapsUrl, resolveSocialLinks } from '../utils/storeUrlUtils';

/**
 * 📱 StoreMobileStickyBar (Pure Presentation Component)
 * Fixed bottom quick-contact bar for mobile visitors (< md) so they can
 * call, navigate, or message via LINE without scrolling back to the top.
 */
const StoreMobileStickyBar = ({ partner }) => {
  if (!partner) return null;

  const phone = partner?.phone || partner?.storeProfile?.phone || '';
  const mapsUrl = resolveMapsUrl(partner);
  const { lineUrl } = resolveSocialLinks(partner);
  const partnerUid = partner?.id || partner?.userId;
  const adId = partnerUid ? `AD-CARD-${partnerUid}` : null;

  if (!phone && !mapsUrl && !lineUrl) return null;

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
    <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] px-3 py-2.5 flex items-center gap-2">
      {phone && (
        <a
          href={`tel:${phone}`}
          onClick={handlePhoneClick}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold active:scale-[0.98]"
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
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-lg bg-[#0870B8] hover:bg-[#065A96] text-white text-[13px] font-semibold active:scale-[0.98]"
        >
          <MapPin size={15} className="shrink-0" />
          <span>แผนที่</span>
        </a>
      )}
      {lineUrl && (
        <a
          href={lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold active:scale-[0.98]"
        >
          <img src="/images/line_logo.webp" alt="LINE" className="w-4 h-4 object-contain" />
          <span>LINE</span>
        </a>
      )}
    </div>
  );
};

export default React.memo(StoreMobileStickyBar);
