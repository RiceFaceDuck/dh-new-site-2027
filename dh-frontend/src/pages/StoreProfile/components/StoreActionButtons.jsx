import React from 'react';
import { useToast } from '../../../context/ToastContext';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { Phone, MapPin, Share2 } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
import { trackGenerateLead } from '../../../firebase/productAnalyticsService';
import { resolveMapsUrl } from '../utils/storeUrlUtils';

const StoreActionButtons = ({ partner }) => {
  const { showToast } = useToast();
  const name = getCustomerDisplayName(partner, 'ช่างซ่อมอิสระ');
  const role = partner?.services || partner?.role || 'บริการซ่อมคอมพิวเตอร์และอุปกรณ์ไอที';
  const phone = partner?.phone || partner?.storeProfile?.phone || '';
  const partnerUid = partner?.id || partner?.userId;
  const adId = partnerUid ? 'AD-CARD-' + partnerUid : null;
  const mapsUrl = resolveMapsUrl(partner);

  const handlePhoneClick = () => {
    trackGenerateLead({ leadSource: 'partner_contact_click', partnerId: partnerUid || '', label: 'phone' });
    if (partnerUid && adId) {
      trackAdClick('partner_ads', adId, {
        type: 'BUSINESS_CARD',
        ownerId: partnerUid,
        placement: 'store_profile_hero',
        actionType: 'phone_call',
        targetUrl: phone ? `tel:${phone}` : ''
      }).catch(() => {});
    }
  };

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: name, text: role, url: window.location.href }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      if (showToast) showToast('คัดลอกลิงก์ร้านค้าเรียบร้อยแล้ว', 'success');
    }
  };

  return (
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full">
      {phone && (
        <a
          href={`tel:${phone}`}
          title={`โทรติดต่อ: ${phone}`}
          onClick={handlePhoneClick}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 sm:px-5 rounded-lg bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white border border-[#C2410C]/80 border-b-2 border-b-[#9A3412]/80 font-heading text-sm font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_10px_-3px_rgba(220,76,11,0.35)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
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
          title="นำทางด้วย Google Maps"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 sm:px-5 rounded-lg bg-[#23272E] hover:bg-[#323842] text-white border border-[#14171C] border-b-2 border-b-[#0B0D11] font-heading text-sm font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          <MapPin size={15} className="shrink-0 text-[#FDBA74]" />
          <span>นำทางแผนที่</span>
        </a>
      )}
      <button
        type="button"
        onClick={handleShare}
        title="แชร์ร้านค้านี้"
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-[#FAF9F7] hover:bg-[#F4F1EB] border border-[#D8D2C8] hover:border-[#EA580C]/50 text-[#1C1917] font-heading text-sm font-medium transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap ${
          phone && mapsUrl ? 'col-span-2 sm:col-span-1' : ''
        }`}
      >
        <Share2 size={15} className="shrink-0 text-stone-500" />
        <span>แชร์หน้าร้าน</span>
      </button>
    </div>
  );
};

export default React.memo(StoreActionButtons);
