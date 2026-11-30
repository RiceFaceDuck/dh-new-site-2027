import React from 'react';
import { useToast } from '../../../context/ToastContext';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { Phone, MapPin, Share2 } from 'lucide-react';
import { trackAdClick } from '../../../firebase/marketingAnalyticsService';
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
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer"
        >
          <Phone size={16} className="shrink-0" />
          <span className="truncate">โทรติดต่อร้าน</span>
        </a>
      )}
      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="นำทางด้วย Google Maps"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg bg-[#0870B8] hover:bg-[#065A96] text-white text-sm font-semibold shadow-xs transition-all active:scale-[0.98] cursor-pointer"
        >
          <MapPin size={16} className="shrink-0" />
          <span className="truncate">นำทางแผนที่</span>
        </a>
      )}
      <button
        type="button"
        onClick={handleShare}
        title="แชร์ร้านค้านี้"
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 hover:border-slate-400 text-slate-700 text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${
          phone && mapsUrl ? 'col-span-2 sm:col-span-1' : ''
        }`}
      >
        <Share2 size={15} className="shrink-0 text-slate-500" />
        <span>แชร์หน้าร้าน</span>
      </button>
    </div>
  );
};

export default React.memo(StoreActionButtons);
