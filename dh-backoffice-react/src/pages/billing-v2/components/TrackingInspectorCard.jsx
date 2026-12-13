import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Pencil,
  ScanBarcode,
  Trash2,
  Truck,
  X,
  ZoomIn
} from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared';
import {
  copyTextSafely,
  extractTrackingNumber,
  getCourierVisualInfo
} from 'dh-shared/src/utils/shippingTrackingUtils';
import { scanTrackingFromImageFile } from '../utils/trackingBarcodeScanner';

/**
 * Pure UI Inspector Card for viewing and quick-editing an order's trackingNumber
 * and parcel label image (Ctrl+V paste, auto-barcode scan, lightbox zoom)
 * inside the Billing v2 Split View right rail.
 */
export default function TrackingInspectorCard({
  order,
  isSaving = false,
  isUploadingImage = false,
  onSaveTracking,
  onUploadTrackingImage,
  onRemoveTrackingImage,
  onOpenTrackingImage
}) {
  const currentTracking = extractTrackingNumber(order);
  const courierInfo = getCourierVisualInfo(order);
  const trackingUrl = currentTracking ? courierInfo.getTrackingUrl(currentTracking) : '';
  const savedImageUrl = order?.trackingImageUrl || '';

  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(currentTracking);
  const [copied, setCopied] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [scanStatus, setScanStatus] = useState({ state: 'idle', message: '' });

  const fileInputRef = useRef(null);
  const objectUrlRef = useRef('');
  const orderKey = order?.id || order?.orderId || '';

  useEffect(() => {
    setInputValue(currentTracking);
    setIsEditing(false);
    setCopied(false);
    setScanStatus({ state: 'idle', message: '' });
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setLocalPreviewUrl('');
  }, [orderKey, currentTracking]);

  useEffect(() => {
    if (savedImageUrl && localPreviewUrl) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
      setLocalPreviewUrl('');
    }
  }, [savedImageUrl, localPreviewUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const processParcelImageFile = useCallback(
    async (file) => {
      if (!file || !file.type?.startsWith('image/') || isSaving || isUploadingImage) return;

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextUrl;
      setLocalPreviewUrl(nextUrl);
      setScanStatus({ state: 'scanning', message: 'กำลังสแกนบาร์โค้ดจากภาพ...' });

      let scannedTracking = '';
      try {
        const result = await scanTrackingFromImageFile(file);
        if (!result.supported) {
          setScanStatus({
            state: 'unsupported',
            message: 'เบราว์เซอร์ไม่รองรับสแกนบาร์โค้ด (กรอกเลขพัสดุเองได้)'
          });
        } else if (result.trackingNumber) {
          scannedTracking = result.trackingNumber;
          setInputValue(scannedTracking);
          setIsEditing(false);
          setScanStatus({
            state: 'found',
            message: `อ่านเลขพัสดุสำเร็จ: ${scannedTracking}`
          });
        } else {
          setIsEditing(true);
          setScanStatus({
            state: 'not_found',
            message: 'ไม่พบบาร์โค้ดในภาพ กรุณากรอกเลขพัสดุเอง'
          });
        }
      } catch {
        setScanStatus({
          state: 'error',
          message: 'สแกนภาพไม่สำเร็จ กรุณากรอกเลขพัสดุเอง'
        });
      }

      await onUploadTrackingImage?.(file, scannedTracking);
    },
    [isSaving, isUploadingImage, onUploadTrackingImage]
  );

  // Support Ctrl+V image paste directly in Split View
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processParcelImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processParcelImageFile]);

  const handleCopy = async () => {
    if (!currentTracking) return;
    const ok = await copyTextSafely(currentTracking);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (isSaving) return;
    const nextVal = String(inputValue || '').trim();
    if (nextVal === currentTracking) {
      setIsEditing(false);
      return;
    }
    const ok = await onSaveTracking?.(nextVal);
    if (ok) {
      setIsEditing(false);
    }
  };

  const handleClear = async () => {
    if (isSaving || !currentTracking) return;
    const ok = await onSaveTracking?.('');
    if (ok) {
      setInputValue('');
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setInputValue(currentTracking);
    setIsEditing(false);
  };

  const handleRemoveImage = async () => {
    if (isUploadingImage) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setLocalPreviewUrl('');
    setScanStatus({ state: 'idle', message: '' });
    if (savedImageUrl) {
      await onRemoveTrackingImage?.();
    }
  };

  const displayImageUrl = localPreviewUrl || (savedImageUrl ? getRenderableImageUrl(savedImageUrl) : '');
  const showEditMode = !currentTracking || isEditing;

  return (
    <div className="w-[238px] bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <Truck size={13} className="text-slate-600 shrink-0" />
          <span className="text-[12px] font-semibold text-slate-700 truncate">
            หมายเลขพัสดุ
          </span>
        </div>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold border shrink-0 ${courierInfo.badgeClass}`}
        >
          {courierInfo.label}
        </span>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processParcelImageFile(file);
            e.target.value = '';
          }}
        />

        {/* Parcel Label / Slip Image Zone */}
        {displayImageUrl ? (
          <div className="space-y-1.5">
            <div className="relative group rounded-md bg-slate-100 p-1.5 border border-slate-200">
              <button
                type="button"
                onClick={() => onOpenTrackingImage?.(displayImageUrl)}
                title="คลิกเพื่อขยายดูภาพพัสดุ"
                className="block w-full cursor-zoom-in rounded-[4px] overflow-hidden"
              >
                <img
                  src={displayImageUrl}
                  alt="ภาพใบปะหน้าพัสดุ"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (savedImageUrl) handleImageError(e, savedImageUrl);
                  }}
                  className="w-full max-h-[150px] object-contain mx-auto rounded-[4px]"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-medium opacity-90 group-hover:opacity-100">
                  <ZoomIn size={11} /> ขยาย
                </span>
              </button>

              {isUploadingImage && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center rounded-md">
                  <Loader2 size={18} className="animate-spin text-blue-600" />
                </div>
              )}

              <button
                type="button"
                disabled={isUploadingImage}
                onClick={handleRemoveImage}
                title="ลบรูปภาพพัสดุ"
                aria-label="ลบรูปภาพพัสดุ"
                className="absolute top-2 right-2 w-5 h-5 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <X size={11} />
              </button>
            </div>

            {scanStatus.state !== 'idle' && (
              <div
                className={`flex items-start gap-1.5 px-2 py-1 rounded text-[10.5px] leading-snug ${
                  scanStatus.state === 'found'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : scanStatus.state === 'scanning'
                      ? 'bg-blue-50 text-blue-800 border border-blue-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {scanStatus.state === 'scanning' && (
                  <Loader2 size={12} className="shrink-0 mt-0.5 animate-spin" />
                )}
                {scanStatus.state === 'found' && (
                  <CheckCircle2 size={12} className="shrink-0 mt-0.5 text-emerald-600" />
                )}
                {(scanStatus.state === 'not_found' ||
                  scanStatus.state === 'unsupported' ||
                  scanStatus.state === 'error') && (
                  <AlertCircle size={12} className="shrink-0 mt-0.5 text-amber-600" />
                )}
                <span className="min-w-0 break-words">{scanStatus.message}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/80 p-2 text-center space-y-1.5">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-600">
              <ClipboardPaste size={13} className="text-blue-600 shrink-0" />
              <span>กด Ctrl+V วางภาพพัสดุ</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={isUploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
              >
                <ImagePlus size={11} /> เลือกรูป
              </button>
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                <ScanBarcode size={11} /> อ่านเลขพัสดุอัตโนมัติ
              </span>
            </div>
          </div>
        )}

        {!showEditMode ? (
          <div className="space-y-2.5">
            <div className="bg-teal-50/75 border border-teal-200 rounded-md px-2.5 py-2 font-mono text-[13px] font-semibold text-teal-900 break-all select-all">
              {currentTracking}
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium border transition-colors cursor-pointer ${
                    copied
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>

                {trackingUrl && (
                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium bg-white text-blue-600 border border-slate-200 hover:bg-blue-50 transition-colors"
                    title={`เช็คพัสดุ ${courierInfo.label}`}
                  >
                    <ExternalLink size={12} />
                    เช็คพัสดุ
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="แก้ไขหมายเลขพัสดุ"
              >
                <Pencil size={12} />
                แก้ไข
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            <input
              type="text"
              value={inputValue}
              disabled={isSaving}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && isEditing) {
                  e.preventDefault();
                  handleCancel();
                }
              }}
              placeholder="กรอกเลขพัสดุ เช่น KEX..."
              className="w-full px-2.5 py-1.5 rounded-md bg-white border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 outline-none text-[12.5px] font-mono text-slate-800 placeholder:font-sans placeholder:text-slate-400"
            />

            {!courierInfo.isDelivery && (
              <p className="text-[11px] text-slate-400 leading-snug">
                รับสินค้าเองหน้าร้าน (ระบุเลขพัสดุเพิ่มได้หากส่งตามหลัง)
              </p>
            )}

            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    (!currentTracking && !String(inputValue || '').trim())
                  }
                  className="inline-flex items-center justify-center px-3 py-1 rounded-md text-[12px] font-semibold bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSaving ? 'กำลังบันทึก...' : 'บันทึก'}
                </button>

                {isEditing && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleCancel}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md text-[12px] font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X size={12} />
                    ยกเลิก
                  </button>
                )}
              </div>

              {isEditing && currentTracking && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleClear}
                  title="ล้างเลขพัสดุ"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} />
                  ล้าง
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
