import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, ZoomIn } from 'lucide-react';
import { convertToThaiBahtText, handleImageError } from 'dh-shared';
import { ReceiptA5Sheets } from '../../../../components/billing/pos/ReceiptTemplate';

const A5_BASE_W = 559;
const A5_BASE_H = 794;

export function SlipLightboxModal({ isOpen, orderId, renderableSlipUrl, rawSlipUrl, onClose }) {
  if (!isOpen || !renderableSlipUrl) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="bv2-portal-root fixed inset-0 z-[130] bg-slate-900/80 backdrop-blur-[2px] flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-[90vw] max-h-[90vh] bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col cursor-default"
      >
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-[14px] text-slate-900 truncate">
              สลิปการโอน · {orderId}
            </span>
            <span className="text-[12px] text-slate-400 hidden sm:inline">
              (กด Esc เพื่อปิด)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="ปิดหน้าต่างสลิป"
            aria-label="ปิดหน้าต่างสลิป"
            className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4 bg-[#dde3ec] overflow-auto flex items-center justify-center">
          <img
            src={renderableSlipUrl}
            alt={`สลิปการโอน ${orderId}`}
            referrerPolicy="no-referrer"
            onError={(e) => handleImageError(e, rawSlipUrl)}
            className="max-w-[82vw] max-h-[78vh] object-contain rounded-md shadow-xs bg-white"
          />
        </div>
      </div>
    </div>,
    document.body
  );
}

export function FullscreenA5Modal({
  isOpen,
  orderId,
  selectedOrder,
  a5Format,
  renderableSlipUrl,
  rawSlipUrl,
  onToggleFormat,
  onPrintA5,
  onOpenSlipFullscreen,
  onClose
}) {
  const [fullscreenScale, setFullscreenScale] = useState(1);
  const [fullscreenContentH, setFullscreenContentH] = useState(A5_BASE_H);
  const fullscreenScrollRef = useRef(null);
  const fullscreenPaperRef = useRef(null);

  // Fit-to-width proportional A5 scaling in Fullscreen viewer (preserves aspect ratio, rAF-throttled)
  useEffect(() => {
    if (!isOpen) return;
    let rafId = null;
    const computeFullscreenLayout = () => {
      const scrollEl = fullscreenScrollRef.current;
      const paperEl = fullscreenPaperRef.current;
      if (scrollEl) {
        const availW = Math.max(240, scrollEl.clientWidth - 44);
        const nextScale = Math.max(0.5, Number((availW / A5_BASE_W).toFixed(3)));
        setFullscreenScale(nextScale);
      }
      if (paperEl) {
        setFullscreenContentH(Math.max(A5_BASE_H, paperEl.offsetHeight));
      }
    };
    const scheduleLayout = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        computeFullscreenLayout();
      });
    };
    computeFullscreenLayout();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleLayout) : null;
    if (ro) {
      if (fullscreenScrollRef.current) ro.observe(fullscreenScrollRef.current);
      if (fullscreenPaperRef.current) ro.observe(fullscreenPaperRef.current);
    }
    window.addEventListener('resize', scheduleLayout);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', scheduleLayout);
    };
  }, [isOpen, orderId, a5Format, renderableSlipUrl]);

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="bv2-portal-root fixed inset-0 z-[120] bg-slate-900/75 backdrop-blur-[2px] flex flex-col items-center p-3 sm:p-4 cursor-pointer"
    >
      {/* Fullscreen Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          renderableSlipUrl ? 'max-w-[84vw] xl:max-w-[1220px]' : 'max-w-[48vw]'
        } min-w-[340px] flex items-center justify-between gap-3 bg-white px-4 py-2.5 rounded-t-xl border-b border-slate-200 shadow-sm cursor-default shrink-0`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-semibold text-[14px] text-slate-900 truncate">
            บิลขนาด A5 · {orderId}
          </span>
          <span className="text-[12px] text-slate-400 hidden sm:inline">
            (กด Esc เพื่อปิด)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="bv2-a5-switch"
            onClick={onToggleFormat}
            title="สลับรูปแบบใบเสร็จ A5"
          >
            <span className={a5Format === 'short' ? 'active' : ''}>ฉบับย่อ</span>
            <span>/</span>
            <span className={a5Format === 'full' ? 'active' : ''}>ฉบับเต็ม</span>
          </button>
          <button
            type="button"
            className="bv2-btn bv2-btn-primary bv2-btn-sm"
            onClick={onPrintA5}
          >
            <Printer size={14} /> พิมพ์บิล A5
          </button>
          <button
            type="button"
            onClick={onClose}
            title="ปิดหน้าต่างขยาย"
            aria-label="ปิดหน้าต่างขยาย"
            className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Fullscreen Body */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          renderableSlipUrl ? 'max-w-[84vw] xl:max-w-[1220px]' : 'max-w-[48vw]'
        } min-w-[340px] flex-1 min-h-0 flex flex-col md:flex-row bg-[#dde3ec] rounded-b-xl overflow-hidden cursor-default`}
      >
        {/* Left Pane: Fullscreen Scrollable A5 Sheet */}
        <div
          ref={fullscreenScrollRef}
          className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden p-5 flex justify-center items-start"
        >
          <div
            style={{
              width: `${Math.round(A5_BASE_W * fullscreenScale)}px`,
              height: `${Math.round(fullscreenContentH * fullscreenScale)}px`,
              position: 'relative',
              flexShrink: 0
            }}
          >
            <div
              ref={fullscreenPaperRef}
              style={{
                width: `${A5_BASE_W}px`,
                transform: `scale(${fullscreenScale})`,
                transformOrigin: 'top left'
              }}
            >
              <ReceiptA5Sheets
                orderData={selectedOrder}
                format={a5Format}
                convertToThaiBahtText={convertToThaiBahtText}
                containerId="bv2-fullscreen-printable-receipt"
              />
            </div>
          </div>
        </div>

        {/* Right Pane: Enlarged Transfer Slip */}
        {renderableSlipUrl && (
          <aside className="w-full md:w-[340px] lg:w-[400px] shrink-0 border-t md:border-t-0 md:border-l border-slate-300/90 bg-[#d5dce7]/80 flex flex-col min-h-0">
            <div className="flex items-center justify-between px-4 py-2.5 bg-white/90 border-b border-slate-200 shrink-0">
              <span className="text-[13px] font-semibold text-slate-800">สลิปการโอน</span>
              <button
                type="button"
                onClick={onOpenSlipFullscreen}
                title="ซูมสลิปเต็มจอ"
                className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <ZoomIn size={14} /> ซูมเต็มจอ
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4 flex items-start justify-center">
              <button
                type="button"
                onClick={onOpenSlipFullscreen}
                title="คลิกเพื่อซูมสลิปเต็มจอ"
                className="block w-full bg-white p-2 rounded-lg border border-slate-200 shadow-xs hover:border-blue-300 transition-colors cursor-zoom-in"
              >
                <img
                  src={renderableSlipUrl}
                  alt={`สลิปการโอน ${orderId}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleImageError(e, rawSlipUrl)}
                  className="w-full max-h-[calc(100vh-165px)] object-contain rounded-[4px] mx-auto"
                />
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>,
    document.body
  );
}
