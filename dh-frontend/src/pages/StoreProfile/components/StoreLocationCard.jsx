import React from 'react';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { resolveMapsUrl } from '../utils/storeUrlUtils';

const StoreLocationCard = ({ partner = {} }) => {
  const mapsUrl = resolveMapsUrl(partner);
  const lat = Number(partner.latitude ?? partner.storeProfile?.latitude ?? 0);
  const lng = Number(partner.longitude ?? partner.storeProfile?.longitude ?? 0);
  const hasCoords = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;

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

      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#EDF4FB] hover:bg-sky-100 border border-sky-200 text-[#0870B8] text-[13px] font-semibold transition-colors"
        >
          <span>เปิดดูตำแหน่งบน Google Maps</span>
          <ArrowUpRight size={14} />
        </a>
      )}
    </div>
  );
};

export default React.memo(StoreLocationCard);
