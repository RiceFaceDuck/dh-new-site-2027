import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Edit3,
  FileDown,
  Globe,
  Maximize2,
  MoreHorizontal,
  Plus,
  Printer,
  Trash2,
  X,
  XCircle,
  ZoomIn
} from 'lucide-react';
import { convertToThaiBahtText, getRenderableImageUrl, handleImageError } from 'dh-shared';
import { ReceiptA5Sheets } from '../../../components/billing/pos/ReceiptTemplate';
import PrintReceiptModePopup from '../../../components/billing/pos/receipt/PrintReceiptModePopup';
import { useReceiptSplitActions } from '../hooks/useReceiptSplitActions';
import { FullscreenA5Modal, SlipLightboxModal } from './modals/ReceiptSplitLightboxes';
import {
  classifyOrderStatus,
  formatMoney,
  formatOrderDateTH,
  isOrderFromWeb,
  isWebOrderUnassigned,
  resolveOrderCustomerName,
  resolveOrderNetTotal
} from '../utils/billingV2Formatters';

const A5_BASE_W = 559; // 148mm at 96dpi
const A5_BASE_H = 794; // 210mm at 96dpi

export default function ReceiptSplitView({
  filteredOrders,
  selectedOrder,
  onSelectOrder,
  onClose,
  onNewBill,
  onEditOrder,
  onOrderMutated
}) {
  const [a5Format, setA5Format] = useState(selectedOrder?.receiptFormat || 'short');
  const [moreOpen, setMoreOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSlipFullscreen, setIsSlipFullscreen] = useState(false);
  const [isPrintPopupOpen, setIsPrintPopupOpen] = useState(false);

  const canvasRef = useRef(null);
  const paperHostRef = useRef(null);
  const moreMenuRef = useRef(null);

  const orderId = selectedOrder?.orderId || selectedOrder?.id || '';
  const docId = selectedOrder?.id || selectedOrder?.orderId || '';
  const statusInfo = classifyOrderStatus(selectedOrder);
  const fromWeb = isOrderFromWeb(selectedOrder);
  const unassignedWeb = isWebOrderUnassigned(selectedOrder);
  const rawSlipUrl =
    selectedOrder?.slipUrl ||
    selectedOrder?.slipImage ||
    selectedOrder?.paymentSlipUrl ||
    selectedOrder?.paymentDetails?.slipUrl ||
    '';
  const renderableSlipUrl = rawSlipUrl ? getRenderableImageUrl(rawSlipUrl) : '';

  const closeMoreMenu = useCallback(() => setMoreOpen(false), []);

  const {
    hasManagerAccess,
    currentStaffNickname,
    isSnipping,
    snippedDone,
    isActionBusy,
    resetSnipState,
    handleSelectPrintMode,
    handleSnipA5,
    handleClaimWebOrder,
    handleVoidOrder,
    handleDeleteDraft
  } = useReceiptSplitActions({
    selectedOrder,
    orderId,
    docId,
    paperHostRef,
    onClose,
    onOrderMutated,
    onCloseMoreMenu: closeMoreMenu
  });

  // Sync format when switching selected order
  useEffect(() => {
    setA5Format(selectedOrder?.receiptFormat || 'short');
    setMoreOpen(false);
    resetSnipState();
    setIsFullscreen(false);
    setIsSlipFullscreen(false);
    setIsPrintPopupOpen(false);
  }, [orderId, resetSnipState, selectedOrder?.receiptFormat]);

  // Close Fullscreen / Slip Lightbox viewer on Escape key (only when print popup is closed)
  useEffect(() => {
    if ((!isFullscreen && !isSlipFullscreen) || isPrintPopupOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isSlipFullscreen) setIsSlipFullscreen(false);
        else setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, isSlipFullscreen, isPrintPopupOpen]);

  // R10: Auto-Fit true A5 (559x794) inside visible Split View pane without clipping (rAF-throttled)
  useEffect(() => {
    let rafId = null;
    const computeScale = () => {
      const el = canvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const slipReserveW = renderableSlipUrl && rect.width >= 760 ? 236 : 48;
      const availW = Math.max(240, rect.width - 40 - slipReserveW);
      const availH = Math.max(280, rect.height - 40);
      const nextScale = Math.min(1, availW / A5_BASE_W, availH / A5_BASE_H);
      setScale(Math.max(0.45, Number(nextScale.toFixed(3))));
    };
    const scheduleScale = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        computeScale();
      });
    };
    computeScale();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleScale) : null;
    if (ro && canvasRef.current) ro.observe(canvasRef.current);
    window.addEventListener('resize', scheduleScale);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', scheduleScale);
    };
  }, [orderId, unassignedWeb, renderableSlipUrl]);

  // Close More dropdown on outside click
  useEffect(() => {
    if (!moreOpen) return;
    const handleClickOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [moreOpen]);

  const handlePrintA5 = () => setIsPrintPopupOpen(true);

  const onConfirmPrintMode = (mode) => {
    setIsPrintPopupOpen(false);
    handleSelectPrintMode(mode);
  };

  return (
    <div className="bv2-split-shell">
      {/* Left Master List */}
      <aside className="bv2-split-master hidden md:flex">
        <div className="bv2-page-topbar flex items-center justify-between px-4 py-3 shrink-0">
          <strong className="text-[13.5px] font-semibold text-white">
            ใบเสร็จการขาย ({filteredOrders.length})
          </strong>
          <button type="button" className="bv2-btn bv2-btn-primary bv2-btn-sm" onClick={onNewBill}>
            <Plus size={14} /> ใหม่
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {filteredOrders.map((o) => {
            const oId = o.orderId || o.id;
            const isActive = oId === orderId;
            const oWeb = isOrderFromWeb(o);
            const oUnassigned = isWebOrderUnassigned(o);
            const oStatus = classifyOrderStatus(o);

            return (
              <div
                key={o.id || oId}
                onClick={() => (isActive ? onClose() : onSelectOrder(o))}
                title={isActive ? 'คลิกอีกครั้งเพื่อหุบหน้าบิล' : undefined}
                className={`bv2-split-master-item ${isActive ? 'active' : ''} ${
                  oWeb ? 'bv2-web-row' : ''
                } ${oUnassigned ? 'bv2-web-unassigned' : ''}`}
              >
                <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-slate-900">
                  <span className="truncate">{resolveOrderCustomerName(o)}</span>
                  <span className="bv2-num font-semibold shrink-0">
                    ฿{formatMoney(resolveOrderNetTotal(o))}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-500 mt-1">
                  <span className="bv2-num">
                    {oId} · {formatOrderDateTH(o)}
                  </span>
                  {oUnassigned ? (
                    <span className="text-sky-600 font-semibold">ออนไลน์ · รอรับเรื่อง</span>
                  ) : (
                    <span className={oStatus.className}>{oStatus.label}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Right Detail Pane */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#dde3ec]">
        {/* Solid Navy Header Bar */}
        <div className="bv2-page-topbar flex items-center justify-between gap-3 px-5 py-3 shrink-0">
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <button
              type="button"
              className="bv2-topbar-btn"
              onClick={onClose}
            >
              <ArrowLeft size={14} /> ตารางทั้งหมด
            </button>
            <strong className="text-[17px] font-semibold text-white bv2-num">{orderId}</strong>
            <span className="px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-white/15 text-white border border-white/25">
              {statusInfo.label}
            </span>
            {fromWeb && (
              <span className="inline-flex items-center gap-1 text-[12px] text-sky-200 font-medium">
                <Globe size={13} /> ออเดอร์ออนไลน์
              </span>
            )}
          </div>

          <button
            type="button"
            className="bv2-topbar-btn"
            onClick={onClose}
          >
            <X size={15} /> ปิด
          </button>
        </div>

        {/* R14: Unassigned Web Order Claim Strip */}
        {unassignedWeb && (
          <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-sky-50 border-b border-sky-200 text-[13px] text-sky-900 shrink-0">
            <span>
              <strong>ออเดอร์สั่งซื้อจากหน้าเว็บ</strong> · ยังไม่มีพนักงานรับเรื่องตรวจสลิป
            </span>
            <button
              type="button"
              className="bv2-btn bv2-btn-primary bv2-btn-sm"
              onClick={handleClaimWebOrder}
              disabled={isActionBusy}
            >
              รับเรื่องตรวจสลิป ({currentStaffNickname})
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 flex-wrap px-5 py-2.5 bg-[var(--bv2-subtle)] border-b border-slate-300 shadow-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className="bv2-btn bv2-btn-primary bv2-btn-sm"
              onClick={handlePrintA5}
            >
              <Printer size={14} /> พิมพ์บิล A5
            </button>

            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={() => onEditOrder(selectedOrder)}
            >
              <Edit3 size={14} /> แก้ไขบิลนี้
            </button>

            <button
              type="button"
              className="bv2-a5-switch"
              onClick={() => setA5Format((prev) => (prev === 'short' ? 'full' : 'short'))}
              title="สลับรูปแบบใบเสร็จ A5"
            >
              <span className={a5Format === 'short' ? 'active' : ''}>ฉบับย่อ</span>
              <span>/</span>
              <span className={a5Format === 'full' ? 'active' : ''}>ฉบับเต็ม</span>
            </button>

            <button
              type="button"
              className="bv2-btn bv2-btn-ghost bv2-btn-sm"
              onClick={handlePrintA5}
              title="เปิดหน้าต่างพิมพ์เพื่อบันทึกเป็น PDF"
            >
              <FileDown size={14} /> ดาวน์โหลด PDF
            </button>

            {/* R11: Snip Receipt PNG to Clipboard */}
            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={handleSnipA5}
              disabled={isSnipping}
              title="คัดลอกภาพบิล A5 เป็น PNG ลง Clipboard ไปวางส่งในแชตได้เลย"
            >
              {snippedDone ? (
                <>
                  <Check size={14} className="text-emerald-600" /> คัดลอกภาพบิลแล้ว
                </>
              ) : (
                <>
                  <Camera size={14} /> {isSnipping ? 'กำลังสนิปภาพ...' : 'สนิปภาพบิล'}
                </>
              )}
            </button>
          </div>

          {/* R13: Hidden Danger Actions under "⋯ เพิ่มเติม" */}
          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              className="bv2-btn bv2-btn-ghost-muted bv2-btn-sm"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="เพิ่มเติม"
            >
              <MoreHorizontal size={15} /> เพิ่มเติม
            </button>

            {moreOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50">
                {statusInfo.key === 'draft' ? (
                  <button
                    type="button"
                    disabled={isActionBusy || !hasManagerAccess}
                    onClick={handleDeleteDraft}
                    className="w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 text-red-600 hover:bg-red-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Trash2 size={14} />
                    ลบบิลร่าง (สิทธิ์ผู้จัดการ)
                  </button>
                ) : statusInfo.key !== 'void' ? (
                  <button
                    type="button"
                    disabled={isActionBusy}
                    onClick={handleVoidOrder}
                    className="w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 text-red-600 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
                  >
                    <XCircle size={14} />
                    {selectedOrder?.isStockDeducted ? 'ยกเลิกบิล (Void · คืนสต็อก)' : 'ยกเลิกบิล (Void)'}
                  </button>
                ) : (
                  <div className="px-3.5 py-2 text-[12.5px] text-slate-400">
                    บิลนี้ถูกยกเลิกแล้ว
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* R9 + R10 + R16: True A5 Auto-Fit WYSIWYG Canvas */}
        <div
          ref={canvasRef}
          className="flex-1 overflow-auto min-h-0 flex justify-center items-start p-5"
        >
          <div className="flex flex-wrap lg:flex-nowrap items-start justify-center gap-3">
            <div
              style={{
                width: `${Math.round(A5_BASE_W * scale)}px`,
                minHeight: `${Math.round(A5_BASE_H * scale)}px`,
                position: 'relative'
              }}
            >
              <div
                ref={paperHostRef}
                style={{
                  width: `${A5_BASE_W}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left'
                }}
              >
                <ReceiptA5Sheets
                  orderData={selectedOrder}
                  format={a5Format}
                  convertToThaiBahtText={convertToThaiBahtText}
                  containerId="bv2-split-printable-receipt"
                />
              </div>
            </div>

            {/* Right Auxiliary Column: Expand A5 Button + Read-Only Transfer Slip */}
            <div className="flex flex-col items-start gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                title="ขยายบิลเต็มหน้าจอ"
                aria-label="ขยายบิลเต็มหน้าจอ"
                className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50/50 shadow-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Maximize2 size={16} />
              </button>

              {renderableSlipUrl && (
                <div className="w-[210px] bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 bg-slate-50/70">
                    <span className="text-[12px] font-semibold text-slate-700">สลิปการโอน</span>
                    <button
                      type="button"
                      onClick={() => setIsSlipFullscreen(true)}
                      title="คลิกขยายดูสลิปเต็มจอ"
                      aria-label="ขยายดูสลิป"
                      className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      <ZoomIn size={14} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSlipFullscreen(true)}
                    title="คลิกเพื่อขยายดูสลิป"
                    className="block w-full bg-slate-50 p-2 hover:bg-slate-100/80 transition-colors cursor-zoom-in"
                  >
                    <img
                      src={renderableSlipUrl}
                      alt={`สลิปการโอน ${orderId}`}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageError(e, rawSlipUrl)}
                      className="w-full max-h-[340px] object-contain rounded-[4px] mx-auto"
                    />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <SlipLightboxModal
        isOpen={isSlipFullscreen}
        orderId={orderId}
        renderableSlipUrl={renderableSlipUrl}
        rawSlipUrl={rawSlipUrl}
        onClose={() => setIsSlipFullscreen(false)}
      />

      <FullscreenA5Modal
        isOpen={isFullscreen}
        orderId={orderId}
        selectedOrder={selectedOrder}
        a5Format={a5Format}
        renderableSlipUrl={renderableSlipUrl}
        rawSlipUrl={rawSlipUrl}
        onToggleFormat={() => setA5Format((prev) => (prev === 'short' ? 'full' : 'short'))}
        onPrintA5={handlePrintA5}
        onOpenSlipFullscreen={() => setIsSlipFullscreen(true)}
        onClose={() => setIsFullscreen(false)}
      />

      <PrintReceiptModePopup
        isOpen={isPrintPopupOpen}
        orderId={orderId}
        onSelectMode={onConfirmPrintMode}
        onClose={() => setIsPrintPopupOpen(false)}
      />
    </div>
  );
}
