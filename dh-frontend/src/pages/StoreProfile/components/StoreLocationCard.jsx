import React from 'react';
import { MapPin } from 'lucide-react';
import { resolveMapsUrl } from '../utils/storeUrlUtils';
import GoogleMapPreviewCard from '../../../components/common/GoogleMapPreviewCard';

const StoreLocationCard = ({ partner = {} }) => {
  const mapsUrl = resolveMapsUrl(partner);
  const lat = Number(partner.latitude ?? partner.storeProfile?.latitude ?? 0);
  const lng = Number(partner.longitude ?? partner.storeProfile?.longitude ?? 0);
  const hasCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
  const preview = partner.mapPlacePreview || partner.storeProfile?.mapPlacePreview || null;

  if (!partner.address && !partner.landmarks && !hasCoords && !mapsUrl) {
    return null;
  }

  return (
    <div className="bg-white rounded-[10px] shadow-xs border border-slate-200 p-5 sm:p-6">
      <div className="pb-3 mb-3.5 border-b border-slate-200">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <MapPin size={17} className="text-rose-500 shrink-0" />
          <span>ตำแหน่งที่ตั้งร้าน</span>
        </h3>
      </div>

      {partner.address && (
        <div className="mb-3">
          <p className="text-xs font-medium text-slate-400 mb-0.5">ที่อยู่ร้าน</p>
          <p className="text-[13.5px] text-slate-700 leading-relaxed">{partner.address}</p>
        </div>
      )}

      {partner.landmarks && (
        <div className="mb-3">
          <p className="text-xs font-medium text-slate-400 mb-0.5">จุดสังเกต</p>
          <p className="text-[13.5px] text-slate-700 leading-relaxed">{partner.landmarks}</p>
        </div>
      )}

      {(mapsUrl || hasCoords) && (
        <div className="mt-3">
          <GoogleMapPreviewCard
            placeName={preview?.placeName || partner.storeName || partner.partnerName}
            placeAddress={preview?.placeAddress || partner.address}
            previewImage={preview?.previewImage}
            shareUrl={preview?.shareUrl}
            mapsUrl={mapsUrl}
            latitude={hasCoords ? lat : null}
            longitude={hasCoords ? lng : null}
            fallbackImage={partner.storeImage || partner.imageUrl}
            variant="storefront"
          />
        </div>
      )}
    </div>
  );
};

export default React.memo(StoreLocationCard);
