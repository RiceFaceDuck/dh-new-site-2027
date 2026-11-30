import React from 'react';
import { Info } from 'lucide-react';

const StoreProfileDetails = ({ partner = {}, onOpenLightbox }) => {
  const description = partner.richDescription || partner.description;
  const galleryImages = partner.galleryImages || [];

  return (
    <div className="bg-white rounded-[10px] shadow-xs border border-slate-200 p-5 sm:p-6">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Info size={18} className="text-[#0870B8] shrink-0" />
          <span>รายละเอียดบริการ</span>
        </h2>
      </div>

      <div className="max-w-none">
        {description ? (
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{description}</p>
        ) : (
          <p className="text-sm text-slate-500 italic">ร้านค้านี้ยังไม่ได้เพิ่มรายละเอียดเพิ่มเติม แต่พร้อมให้บริการตามหมวดหมู่ความเชี่ยวชาญครับ</p>
        )}
      </div>

      {galleryImages.length > 0 && (
        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-semibold text-slate-900">
              ผลงาน / แกลลอรี่ภาพ ({galleryImages.length} รูป)
            </h3>
            <span className="text-xs text-slate-400">คลิกที่ภาพเพื่อดูเต็มจอ</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 items-center">
            {galleryImages.map((img, idx) => (
              <div
                key={idx}
                onClick={() => onOpenLightbox && onOpenLightbox(idx)}
                className="cursor-pointer flex items-center justify-center h-44 sm:h-52 w-full"
              >
                <div className="relative inline-block max-w-full max-h-full group">
                  <img
                    loading="lazy"
                    src={img}
                    alt={`Gallery ${idx + 1}`}
                    className="max-h-44 sm:max-h-52 max-w-full h-auto w-auto object-contain rounded-lg group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 rounded-lg transition-colors flex items-center justify-center pointer-events-none">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900/75 text-white text-[11px] font-medium px-2.5 py-1 rounded-full">
                      ดูภาพใหญ่
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(StoreProfileDetails);
