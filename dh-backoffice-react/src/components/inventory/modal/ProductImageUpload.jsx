import { useState, useEffect } from 'react';
import { UploadCloud, Loader2, Star, Trash2, Eye, EyeOff, ImageOff, RefreshCw } from 'lucide-react';
import { getRenderableImageUrl } from 'dh-shared/src/utils/imageProcessingUtils.js';
import useProductImageUpload from '../hooks/useProductImageUpload';

/**
 * 🖼️ ProductImageUpload Component (Pure UI Presentation)
 * โฉม Tier High: Gallery Wall Studio Bay + Thumbnail Strip
 */
export default function ProductImageUpload({
  form, setForm,
  activeImageUrl, setActiveImageUrl,
  isUploading, setIsUploading,
  uploadProgress, setUploadProgress,
  isImageHealing = false
}) {
  const [mainImageError, setMainImageError] = useState(false);
  const [failedThumbUrls, setFailedThumbUrls] = useState({});
  const [retryCounter, setRetryCounter] = useState(0);

  useEffect(() => {
    setMainImageError(false);
  }, [activeImageUrl, retryCounter]);

  const handleRetryImages = (e) => {
    e.stopPropagation();
    setMainImageError(false);
    setFailedThumbUrls({});
    setRetryCounter(c => c + 1);
  };

  const {
    isDragOver,
    fileInputRef,
    handleFiles,
    onDragOver,
    onDragLeave,
    onDrop,
    removeImage,
    setCoverImage,
    toggleVisibility
  } = useProductImageUpload({
    form, setForm,
    activeImageUrl, setActiveImageUrl,
    isUploading, setIsUploading,
    uploadProgress, setUploadProgress
  });

  const imagesList = Array.isArray(form.images) ? form.images : [];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 shadow-[0_4px_16px_-4px_rgba(15,23,42,0.1)] flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            รูปภาพสินค้า ({imagesList.length})
          </span>
          {isImageHealing && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-600 dark:text-sky-400">
              <Loader2 size={10} className="animate-spin" /> กำลังดึงรูปเดิม...
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={isUploading}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer disabled:opacity-50"
        >
          + เพิ่มรูป
        </button>
      </div>

      {/* 1. Gallery Wall Studio Stage */}
      <div
        className={`w-full aspect-video rounded-xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden relative group transition-all cursor-pointer ${
          isDragOver
            ? 'border-sky-500 bg-sky-50/80 dark:border-orange-500 dark:bg-orange-950/20'
            : 'border-slate-300/90 dark:border-slate-700 bg-[#e2e8f2] dark:bg-slate-800/90 hover:border-sky-500'
        }`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
      >
        <input
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={e => handleFiles(e.target.files)}
        />

        {isUploading ? (
          <div className="flex flex-col items-center text-slate-800 dark:text-orange-400">
            <Loader2 size={34} className="animate-spin mb-2" />
            <span className="font-bold text-xs">กำลังอัปโหลดขึ้น Firebase...</span>
            <span className="text-[11px] font-mono mt-1">{uploadProgress}%</span>
          </div>
        ) : activeImageUrl ? (
          <div className="w-full h-full relative flex items-center justify-center">
            {mainImageError ? (
              <div className="flex flex-col items-center justify-center text-center p-4 text-rose-600 dark:text-rose-400">
                <ImageOff size={32} className="mb-2 opacity-80" />
                <span className="text-xs font-bold">โหลดภาพไม่สำเร็จ</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  คลังภาพ (Storage) หรือลิงก์อาจมีปัญหา
                </span>
                <button
                  type="button"
                  onClick={handleRetryImages}
                  className="mt-2.5 px-3 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-xs inline-flex items-center gap-1.5 cursor-pointer z-20"
                >
                  <RefreshCw size={12} /> ลองโหลดใหม่
                </button>
              </div>
            ) : (
              <img
                key={`${activeImageUrl}-${retryCounter}`}
                src={getRenderableImageUrl(activeImageUrl)}
                alt="Active"
                className="w-full h-full object-contain p-1"
                referrerPolicy="no-referrer"
                onError={() => setMainImageError(true)}
                loading="lazy"
              />
            )}

            {activeImageUrl === imagesList[0] && (
              <div className="absolute top-2.5 left-2.5 bg-amber-400 text-amber-950 text-[11px] font-extrabold px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1">
                <Star size={11} fill="currentColor" /> ภาพปก
              </div>
            )}
            {!mainImageError && (
              <div className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <span className="text-white font-bold text-xs flex items-center gap-2 bg-slate-900/85 px-3.5 py-2 rounded-lg backdrop-blur-xs">
                  <UploadCloud size={15} /> ลากหรือคลิกเพื่อเพิ่มรูป
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center p-4">
            <div className="w-12 h-12 bg-white dark:bg-slate-700 shadow-sm rounded-full flex items-center justify-center mx-auto mb-2 text-sky-600 dark:text-sky-400">
              <UploadCloud size={22} />
            </div>
            <p className="font-bold text-sm text-slate-700 dark:text-slate-200">ลากไฟล์ภาพวางที่นี่</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">คลิกเลือกไฟล์ได้หลายภาพพร้อมกัน</p>
          </div>
        )}
      </div>

      {/* 2. Thumbnails Gallery Strip */}
      {imagesList.length > 0 && (
        <div className="grid grid-cols-5 gap-2">
          {imagesList.map((imgUrl, idx) => {
            const isHidden = form.hiddenImages?.includes(imgUrl);
            const isActive = activeImageUrl === imgUrl;
            return (
              <div
                key={imgUrl || idx}
                onClick={() => setActiveImageUrl(imgUrl)}
                className={`aspect-square rounded-lg overflow-hidden relative group cursor-pointer transition-all bg-[#e2e8f2] dark:bg-slate-800 ${
                  isActive ? 'ring-2 ring-sky-600 dark:ring-orange-500 shadow-sm' : 'hover:opacity-90'
                }`}
              >
                {failedThumbUrls[imgUrl] ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-rose-50 dark:bg-rose-950/30 text-rose-500 gap-0.5">
                    <ImageOff size={14} />
                    <span className="text-[9px] font-bold">เสีย</span>
                  </div>
                ) : (
                  <img
                    key={`${imgUrl}-${retryCounter}`}
                    src={getRenderableImageUrl(imgUrl)}
                    alt={`Thumb ${idx + 1}`}
                    className={`w-full h-full object-cover ${isHidden ? 'opacity-40 grayscale' : ''}`}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedThumbUrls(prev => ({ ...prev, [imgUrl]: true }))}
                    loading="lazy"
                  />
                )}

                {idx === 0 && (
                  <div className="absolute top-1 left-1 bg-amber-400 text-amber-950 p-0.5 rounded z-10">
                    <Star size={9} fill="currentColor" />
                  </div>
                )}
                {isHidden && (
                  <div className="absolute top-1 right-1 bg-slate-700 text-white p-0.5 rounded z-10">
                    <EyeOff size={9} />
                  </div>
                )}

                <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 p-1">
                  {idx !== 0 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setCoverImage(idx); }}
                      className="p-1 bg-white text-amber-500 rounded-full hover:bg-amber-50 shadow-xs transition-colors cursor-pointer"
                      title="ตั้งเป็นภาพปก"
                    >
                      <Star size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); toggleVisibility(imgUrl); }}
                    className="p-1 bg-white text-blue-600 rounded-full hover:bg-blue-50 shadow-xs transition-colors cursor-pointer"
                    title={isHidden ? 'เปิดแสดงผล' : 'ซ่อนภาพนี้'}
                  >
                    {isHidden ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removeImage(idx, imgUrl); }}
                    className="p-1 bg-white text-rose-600 rounded-full hover:bg-rose-50 shadow-xs transition-colors cursor-pointer"
                    title="ลบภาพ"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
