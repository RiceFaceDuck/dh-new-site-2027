import React from 'react';
import { Info, Images } from 'lucide-react';

const StoreProfileDetails = ({ partner = {}, onOpenLightbox }) => {
  const description = partner.richDescription || partner.description;
  const galleryImages = partner.galleryImages || [];

  return (
    <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5DFD5]">
        <h2 className="font-heading text-base font-bold text-[#1C1917] flex items-center gap-2">
          <Info size={18} className="text-[#EA580C] shrink-0" />
          <span>รายละเอียดบริการ</span>
        </h2>
      </div>

      {description ? (
        <p className="text-sm sm:text-[15px] text-stone-700 leading-relaxed whitespace-pre-wrap [text-wrap:pretty]">
          {description}
        </p>
      ) : (
        <div className="rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] px-4 py-3 text-sm text-stone-600">
          ร้านค้านี้ยังไม่ได้เพิ่มรายละเอียดเพิ่มเติม แต่พร้อมให้บริการตามหมวดหมู่ความเชี่ยวชาญครับ
        </div>
      )}

      {galleryImages.length > 0 && (
        <div className="mt-6 pt-5 border-t border-[#E5DFD5]">
          <div className="flex items-center justify-between mb-4 gap-2">
            <h3 className="font-heading text-[15px] font-bold text-[#1C1917] flex items-center gap-2">
              <Images size={17} className="text-[#EA580C] shrink-0" />
              <span>ผลงาน / แกลลอรี่ภาพ ({galleryImages.length} รูป)</span>
            </h3>
            <span className="text-xs text-stone-500">คลิกที่ภาพเพื่อดูเต็มจอ</span>
          </div>

          {/* Uncropped Masonry Gallery */}
          <div className="columns-2 sm:columns-3 gap-3">
            {galleryImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onOpenLightbox && onOpenLightbox(idx)}
                aria-label={`ดูภาพผลงานที่ ${idx + 1} แบบเต็มจอ`}
                className="break-inside-avoid mb-3 w-full block group relative overflow-hidden rounded-[8px] bg-[#FAF8F5] border border-[#E5DFD5] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <img
                  loading="lazy"
                  src={img}
                  alt={`ผลงานร้าน ${idx + 1}`}
                  className="w-full h-auto block object-contain rounded-[8px] group-hover:scale-[1.02] transition-transform duration-200"
                />
                <span className="pointer-events-none absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#23272E]/85 text-white text-[11px] font-heading font-medium px-2.5 py-1 rounded-full">
                  ดูภาพใหญ่
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(StoreProfileDetails);
