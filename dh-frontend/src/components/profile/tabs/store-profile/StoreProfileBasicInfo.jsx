import { Store, UploadCloud, Loader2, Image as ImageIcon } from 'lucide-react';
import LazyImage from '../../../common/LazyImage';
import { MAX_GALLERY_IMAGES } from './hooks/useStoreProfile';

const StoreProfileBasicInfo = ({
  storeData,
  setStoreData,
  hasDraft = false,
  isDraftSaving = false,
  uploadingStoreImage,
  handleStoreImageUpload,
  uploadingGallery,
  handleGalleryImageUpload,
  handleRemoveGalleryImage
}) => {
  const galleryList = storeData.galleryImages || [];

  return (
    <div className="store-profile-basic-info-container">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5 mb-5">
        <h4 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
          <ImageIcon size={17} className="text-[#0870B8]" />
          <span>รูปภาพและข้อมูลหลัก</span>
        </h4>
        {(hasDraft || isDraftSaving) && (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium transition-colors select-none ${
              isDraftSaving
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
            title={isDraftSaving ? 'กำลังจำข้อมูลแบบร่างชั่วคราว...' : 'ระบบจำข้อมูลแบบร่างชั่วคราวในเครื่องให้แล้ว'}
          >
            {isDraftSaving ? 'temp🔄️ กำลังจำแบบร่าง...' : 'temp✅ จำแบบร่างแล้ว'}
          </span>
        )}
      </div>

      {/* 2-Column Main Grid (Logo 220px + Fields) */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-6 items-start">
        {/* Store Image Upload */}
        <div className="flex flex-col">
          <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
            ภาพโปรไฟล์ร้าน / โลโก้
          </label>
          <div className="aspect-square w-full max-w-[220px] mx-auto md:mx-0 rounded-[10px] bg-white border-[1.5px] border-dashed border-slate-300 relative overflow-hidden group hover:border-[#0870B8] transition-colors">
            {storeData.storeImage ? (
              <LazyImage
                src={storeData.storeImage}
                alt="Store"
                className="w-full h-full"
                imgClassName="object-contain"
                fallbackSrc="/logo.png"
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <Store size={32} className="mb-2 opacity-50" />
                <span className="text-xs font-medium">อัปโหลดรูปภาพ</span>
              </div>
            )}
            <label
              className={`absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-1 text-white text-xs font-medium transition-opacity cursor-pointer backdrop-blur-xs ${
                uploadingStoreImage ? 'pointer-events-none opacity-100' : ''
              }`}
            >
              <input type="file" accept="image/*" onChange={handleStoreImageUpload} className="hidden" />
              {uploadingStoreImage ? (
                <Loader2 className="animate-spin text-white" size={24} />
              ) : (
                <>
                  <UploadCloud className="text-white" size={24} />
                  <span>เปลี่ยนรูปโลโก้</span>
                </>
              )}
            </label>
          </div>
          <p className="text-[11.5px] text-slate-500 mt-2 text-center md:text-left">
            รองรับ JPG, PNG, WebP (1:1)
          </p>
        </div>

        {/* Basic Info Inputs */}
        <div className="space-y-3.5 min-w-0">
          <div>
            <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
              ชื่อร้าน / ชื่อกิจการ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={storeData.storeName}
              onChange={(e) => setStoreData({ ...storeData, storeName: e.target.value })}
              required
              placeholder="เช่น DH Computer Repair"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 outline-hidden transition-all text-slate-900 text-sm font-normal placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
                คำอธิบายสั้นๆ (จุดเด่น)
              </label>
              <input
                type="text"
                value={storeData.description}
                onChange={(e) => setStoreData({ ...storeData, description: e.target.value })}
                placeholder="เช่น ซ่อมด่วน รอรับได้เลย ประเมินอาการฟรี"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 outline-hidden transition-all text-slate-900 text-sm font-normal placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
                เวลาเปิด-ปิดร้าน
              </label>
              <input
                type="text"
                value={storeData.openHours}
                onChange={(e) => setStoreData({ ...storeData, openHours: e.target.value })}
                placeholder="เช่น จันทร์-ศุกร์ 09:00 - 18:00 น."
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 outline-hidden transition-all text-slate-900 text-sm font-normal placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
              รูปแบบการให้บริการ (Services)
            </label>
            <textarea
              value={storeData.services}
              onChange={(e) => setStoreData({ ...storeData, services: e.target.value })}
              placeholder="เช่น รับซ่อมมือถือ, รับซ่อมคอมพิวเตอร์, งานเดินสายต่างๆ, ให้บริการถึงบ้าน..."
              rows="2"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg resize-y focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 outline-hidden transition-all text-slate-900 text-sm font-normal placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Rich Description */}
      <div className="mt-5">
        <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
          รายละเอียดร้านค้าแบบเต็ม (แสดงในหน้าร้าน)
        </label>
        <textarea
          value={storeData.richDescription || ''}
          onChange={(e) => setStoreData({ ...storeData, richDescription: e.target.value })}
          placeholder="ประวัติร้าน, ความเชี่ยวชาญ, ทีมช่าง, เงื่อนไขการให้บริการ..."
          rows="3"
          className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg resize-y focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 outline-hidden transition-all text-slate-900 text-sm font-normal placeholder:text-slate-400"
        />
      </div>

      {/* Image Gallery */}
      <div id="store-sec-gallery" className="mt-8 scroll-mt-24">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 mb-4">
          <h4 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
            <ImageIcon size={17} className="text-[#0870B8]" />
            <span>แกลลอรี่หน้าร้าน (สูงสุด {MAX_GALLERY_IMAGES} รูป)</span>
            {uploadingGallery && (
              <span className="inline-flex items-center gap-1.5 text-[#0870B8] text-xs font-normal">
                <Loader2 className="animate-spin w-3.5 h-3.5" />
                กำลังอัปโหลด...
              </span>
            )}
          </h4>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {galleryList.length} / {MAX_GALLERY_IMAGES} รูป
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {galleryList.map((imgUrl, idx) => (
            <div key={idx} className="relative aspect-square rounded-lg border border-slate-200 bg-slate-50 overflow-hidden group">
              <LazyImage
                src={imgUrl}
                alt={`Gallery ${idx + 1}`}
                className="w-full h-full"
                imgClassName="object-contain"
                fallbackSrc="/logo.png"
              />
              <span className="absolute bottom-1 left-1 bg-slate-900/65 text-white text-[10px] px-1.5 py-0.5 rounded-xs tabular-nums">
                #{idx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveGalleryImage(idx)}
                title="ลบรูปนี้"
                className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white w-5 h-5 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10 text-xs font-bold shadow-xs cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
          {galleryList.length < MAX_GALLERY_IMAGES && (
            <label
              className={`aspect-square flex flex-col items-center justify-center bg-slate-50 border-[1.5px] border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#0870B8] hover:bg-[#EDF4FB] hover:text-[#0870B8] text-slate-500 transition-colors ${
                uploadingGallery ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <UploadCloud className="mb-1" size={20} />
              <span className="text-[11px] font-medium">เพิ่มรูป</span>
              <input type="file" accept="image/*" multiple onChange={handleGalleryImageUpload} className="hidden" disabled={uploadingGallery} />
            </label>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoreProfileBasicInfo;
