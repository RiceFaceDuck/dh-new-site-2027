import { useState, useEffect, useRef } from 'react';
import { X, AlertTriangle, ImagePlus, Video, Send, Loader2 } from 'lucide-react';
import {
  COMMUNITY_CATEGORIES,
  findForbiddenCommunityTerms,
  extractYouTubeVideoId,
  getCategoryMeta
} from '../../../utils/communitySchema';

const CommunityComposerDialog = ({ isOpen, isSubmitting = false, onClose, onSubmitPost }) => {
  const dialogRef = useRef(null);
  const [categoryId, setCategoryId] = useState(COMMUNITY_CATEGORIES[0].id);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [structuredValues, setStructuredValues] = useState({});
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [localImages, setLocalImages] = useState([]);
  const [mediaError, setMediaError] = useState('');
  const [formError, setFormError] = useState('');

  const activeCategory = getCategoryMeta(categoryId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let pressedOutside = false;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutside && isOutside(e) && !isSubmitting) {
        dialog.close();
      }
      pressedOutside = false;
    };

    const handleClose = () => {
      if (!isSubmitting) onClose?.();
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('close', handleClose);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose, isSubmitting]);

  useEffect(() => {
    return () => {
      localImages.forEach((img) => {
        if (img.previewUrl) URL.revokeObjectURL(img.previewUrl);
      });
    };
  }, [localImages]);

  const combinedText = [
    title,
    summary,
    ...Object.values(structuredValues).map((v) => String(v || ''))
  ].join(' ');
  const copyWarnings = findForbiddenCommunityTerms(combinedText);
  const youtubeId = extractYouTubeVideoId(youtubeUrl);

  const handleFieldChange = (key, value) => {
    setStructuredValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleFileChange = (e) => {
    setMediaError('');
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const hasVideo = files.some((f) => f.type.startsWith('video/'));
    if (hasVideo) {
      setMediaError('ไม่อนุญาตให้อัปโหลดไฟล์วิดีโอตรง กรุณาวางลิงก์ YouTube แทนเพื่อประหยัดพื้นที่และโหลดเร็ว');
      return;
    }

    const validImages = files.filter((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type));
    if (validImages.length === 0) {
      setMediaError('รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WebP เท่านั้น');
      return;
    }

    const remainingSlots = Math.max(0, 4 - localImages.length);
    const nextFiles = validImages.slice(0, remainingSlots).map((file) => ({
      file,
      name: file.name,
      previewUrl: URL.createObjectURL(file)
    }));

    setLocalImages((prev) => [...prev, ...nextFiles]);
  };

  const handleRemoveImage = (index) => {
    setLocalImages((prev) => {
      const target = prev[index];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    if (!title.trim()) {
      setFormError('กรุณากรอกหัวข้อโพสต์');
      return;
    }

    for (const field of activeCategory.fields) {
      if (field.required && !String(structuredValues[field.key] || '').trim()) {
        setFormError(`กรุณากรอกช่อง "${field.label}" ให้ครบถ้วน`);
        return;
      }
    }

    if (!summary.trim()) {
      setFormError('กรุณากรอกรายละเอียดเพิ่มเติม');
      return;
    }

    if (youtubeUrl.trim() && !youtubeId) {
      setFormError('ลิงก์ YouTube ไม่ถูกต้อง กรุณาใช้ลิงก์ youtube.com หรือ youtu.be');
      return;
    }

    const builtStructured = {};
    activeCategory.fields.forEach((field) => {
      const raw = String(structuredValues[field.key] || '').trim();
      if (field.isTags) {
        builtStructured[field.key] = raw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
      } else {
        builtStructured[field.key] = raw;
      }
    });

    const ok = await onSubmitPost?.({
      categoryId,
      title: title.trim(),
      summary: summary.trim(),
      structuredData: builtStructured,
      youtubeUrl: youtubeUrl.trim(),
      imageFiles: localImages.map((i) => i.file)
    });

    if (ok !== false) {
      setTitle('');
      setSummary('');
      setStructuredValues({});
      setYoutubeUrl('');
      setLocalImages([]);
      setFormError('');
      onClose?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="composer-dialog-title"
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl rounded-md bg-white border border-slate-300 shadow-xl p-0 backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-[#1C1917] text-white border-b border-stone-700">
        <div>
          <h1 id="composer-dialog-title" className="font-heading text-base font-bold">
            สร้างโพสต์ใหม่ในชุมชนช่าง
          </h1>
          <p className="text-[11px] text-stone-300">
            เลือกหมวดหมู่ช่างก่อนกรอกข้อมูลเพื่อช่วยให้เพื่อนช่างค้นหาเคสได้ง่าย
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="ปิดหน้าต่างสร้างโพสต์"
          className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
        {/* Step 1: Structured Category Selection */}
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#1C1917]">
            1. เลือกประเภทโพสต์ (บังคับ)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {COMMUNITY_CATEGORIES.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryId(cat.id);
                    setStructuredValues({});
                    setFormError('');
                  }}
                  className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-orange-50 border-[#C2410C] text-[#1C1917]'
                      : 'bg-[#FAF9F7] border-slate-200 hover:border-slate-300 text-stone-700'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-2">
                    <span>{cat.label}</span>
                    <span className="text-[10px] font-normal text-stone-500">{cat.englishLabel}</span>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-1">{cat.shortDesc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Copywriting Guard Alert */}
        {copyWarnings.length > 0 && (
          <div className="p-3 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>คำแนะนำการสื่อสาร:</strong> พบคำที่อาจสื่อความหมายตายตัวเกินไป (
              {copyWarnings.map((w) => `"${w}"`).join(', ')}) แนะนำให้ระบุสเปกหรือรหัสพาร์ตแทนค่ะ
            </div>
          </div>
        )}

        {/* Title */}
        <div className="space-y-1">
          <label htmlFor="community-post-title" className="block text-xs font-bold text-[#1C1917]">
            หัวข้อโพสต์ <span className="text-rose-600">*</span>
          </label>
          <input
            id="community-post-title"
            type="text"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ระบุรุ่นเครื่องหรือสรุปประเด็นให้ชัดเจน..."
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
          />
        </div>

        {/* Dynamic Structured Fields */}
        <div className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-3.5 space-y-3">
          <div className="text-xs font-bold text-[#9A3412]">
            ข้อมูลเฉพาะหมวด: {activeCategory.label}
          </div>
          {activeCategory.fields.map((field) => (
            <div key={field.key} className="space-y-1">
              <label htmlFor={`field-${field.key}`} className="block text-xs font-semibold text-[#1C1917]">
                {field.label} {field.required && <span className="text-rose-600">*</span>}
              </label>
              {field.multiline ? (
                <textarea
                  id={`field-${field.key}`}
                  rows={2}
                  value={structuredValues[field.key] || ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full p-2.5 text-xs sm:text-sm bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
                />
              ) : (
                <input
                  id={`field-${field.key}`}
                  type="text"
                  value={structuredValues[field.key] || ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full h-9 px-3 text-xs sm:text-sm bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
                />
              )}
            </div>
          ))}
        </div>

        {/* Main Details */}
        <div className="space-y-1">
          <label htmlFor="community-post-summary" className="block text-xs font-bold text-[#1C1917]">
            รายละเอียดเพิ่มเติม <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="community-post-summary"
            rows={3}
            maxLength={5000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="เล่าบริบทหน้างาน ผลทดสอบ หรือข้อสังเกตที่เป็นประโยชน์ต่อเพื่อนช่าง..."
            className="w-full p-3 text-sm bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
          />
        </div>

        {/* Media Controls: YouTube URL + Compressed Image Only */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label htmlFor="community-youtube-url" className="block text-xs font-bold text-[#1C1917]">
              ลิงก์วิดีโอ YouTube (ถ้ามี)
            </label>
            <div className="relative flex items-center">
              <Video size={15} className="absolute left-3 text-stone-400 pointer-events-none" />
              <input
                id="community-youtube-url"
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
              />
            </div>
            {youtubeUrl.trim() && (
              <p className={`text-[11px] ${youtubeId ? 'text-emerald-700' : 'text-rose-600'}`}>
                {youtubeId
                  ? `ตรวจพบวิดีโอ YouTube (${youtubeId}) — ฝังแบบ Privacy-Enhanced`
                  : 'รูปแบบลิงก์ YouTube ไม่ถูกต้อง'}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-bold text-[#1C1917]">
              แนบรูปภาพ (บีบอัดอัตโนมัติ สูงสุด 4 รูป)
            </span>
            <label className="h-9 px-3 rounded-md border border-dashed border-slate-300 hover:border-[#C2410C] bg-[#FAF9F7] text-xs font-semibold text-stone-700 flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <ImagePlus size={14} className="text-[#C2410C]" />
              <span>เลือกรูปภาพ ({localImages.length}/4)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {mediaError && <p className="text-xs text-rose-600 font-medium">{mediaError}</p>}

        {localImages.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {localImages.map((img, idx) => (
              <div key={idx} className="relative aspect-video rounded-md overflow-hidden border border-slate-200">
                <img src={img.previewUrl} alt={img.name} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  aria-label="ลบรูปภาพ"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}

        {formError && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
            {formError}
          </p>
        )}

        <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-4 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs sm:text-sm font-semibold text-stone-700 cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 px-5 rounded-md bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>{isSubmitting ? 'กำลังอัปโหลดและเผยแพร่...' : 'เผยแพร่โพสต์'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default CommunityComposerDialog;
