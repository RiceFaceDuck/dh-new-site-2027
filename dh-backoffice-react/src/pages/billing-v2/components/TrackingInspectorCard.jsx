import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Pencil, Trash2, Truck, X } from 'lucide-react';
import {
  copyTextSafely,
  extractTrackingNumber,
  getCourierVisualInfo
} from 'dh-shared/src/utils/shippingTrackingUtils';

/**
 * Pure UI Inspector Card for viewing and quick-editing an order's trackingNumber
 * inside the Billing v2 Split View right rail.
 */
export default function TrackingInspectorCard({
  order,
  isSaving = false,
  onSaveTracking
}) {
  const currentTracking = extractTrackingNumber(order);
  const courierInfo = getCourierVisualInfo(order);
  const trackingUrl = currentTracking ? courierInfo.getTrackingUrl(currentTracking) : '';

  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(currentTracking);
  const [copied, setCopied] = useState(false);

  const orderKey = order?.id || order?.orderId || '';

  useEffect(() => {
    setInputValue(currentTracking);
    setIsEditing(false);
    setCopied(false);
  }, [orderKey, currentTracking]);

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
      <div className="p-3">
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
