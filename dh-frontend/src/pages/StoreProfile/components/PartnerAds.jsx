import React from 'react';
import { Store } from 'lucide-react';
import HomePreviewAdCard from '../../HomePreview/components/HomePreviewAdCard';
import usePartnerAds from '../hooks/usePartnerAds';

/**
 * Presentation component for displaying recommended partner ads in Store Profile.
 * Clean Architecture & SRP: Data fetching and filtering is delegated to usePartnerAds hook.
 * Preserves public ActivePartners check & zero extra Firestore reads.
 */
const PartnerAds = ({ partnerId, partner = null }) => {
  const resolvedPartnerId = partnerId || partner?.id;
  const { ads, loading } = usePartnerAds(resolvedPartnerId, partner);

  if (loading) {
    return (
      <section className="mt-6 bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 sm:p-6">
        <div className="h-5 w-48 bg-[#F4F1EB] rounded-sm mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {[...Array(4)].map((_, idx) => (
            <div
              key={idx}
              className="rounded-[10px] bg-[#F4F1EB] border border-[#E5DFD5] p-3 aspect-[3/4]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (!ads || ads.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="สินค้าและบริการแนะนำจากทางร้าน"
      className="mt-6 bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]"
    >
      <div className="pb-3 mb-4 border-b border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#1C1917] flex items-center gap-2">
            <Store size={18} className="text-[#EA580C] shrink-0" />
            <span>สินค้าและบริการแนะนำจากทางร้าน</span>
          </h2>
          <p className="text-xs sm:text-[13px] text-stone-600 mt-0.5">
            เลือกชมสินค้าหรือบริการพิเศษที่ทางร้านคัดสรรมาให้คุณ
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 items-stretch">
        {ads.map((ad) => (
          <div key={ad.id} className="h-full">
            <HomePreviewAdCard ad={ad} placement="store_partner_ads" />
          </div>
        ))}
      </div>
    </section>
  );
};

export default React.memo(PartnerAds);
