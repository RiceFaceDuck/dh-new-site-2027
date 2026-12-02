import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import toast from 'react-hot-toast';
import { convertToThaiBahtText, getRenderableImageUrl, handleImageError } from 'dh-shared';
import { ReceiptA5Sheets, printA5Element } from '../../../components/billing/pos/ReceiptTemplate';
import PrintReceiptModePopup from '../../../components/billing/pos/receipt/PrintReceiptModePopup';
import { billingStatusTransaction } from '../../../firebase/billingStatusTransaction';
import { billingDeleteService } from '../../../firebase/billingDeleteService';
import { useAuth } from '../../../contexts/AuthContext';
import {
  classifyOrderStatus,
  formatMoney,
  formatOrderDateTH,
  isOrderFromWeb,
  isWebOrderUnassigned,
  resolveOrderCustomerName,
  resolveOrderNetTotal,
  snipA5ElementToClipboard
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
  const { user, profile, isManagerOrOwner } = useAuth();
  const hasManagerAccess = typeof isManagerOrOwner === 'function' ? isManagerOrOwner() : false;

  const [a5Format, setA5Format] = useState(selectedOrder?.receiptFormat || 'short');
  const [moreOpen, setMoreOpen] = useState(false);
  const [isSnipping, setIsSnipping] = useState(false);
  const [snippedDone, setSnippedDone] = useState(false);
  const [isActionBusy, setIsActionBusy] = useState(false);
  const [scale, setScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSlipFullscreen, setIsSlipFullscreen] = useState(false);
  const [isPrintPopupOpen, setIsPrintPopupOpen] = useState(false);
  const [fullscreenScale, setFullscreenScale] = useState(1);
  const [fullscreenContentH, setFullscreenContentH] = useState(A5_BASE_H);

  const canvasRef = useRef(null);
  const paperHostRef = useRef(null);
  const moreMenuRef = useRef(null);
  const fullscreenScrollRef = useRef(null);
  const fullscreenPaperRef = useRef(null);
  const snipTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (snipTimerRef.current) clearTimeout(snipTimerRef.current);
    };
  }, []);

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

  // Sync format when switching selected order
  useEffect(() => {
    setA5Format(selectedOrder?.receiptFormat || 'short');
    setMoreOpen(false);
    if (snipTimerRef.current) {
      clearTimeout(snipTimerRef.current);
      snipTimerRef.current = null;
    }
    setSnippedDone(false);
    setIsFullscreen(false);
    setIsSlipFullscreen(false);
    setIsPrintPopupOpen(false);
  }, [orderId, selectedOrder?.receiptFormat]);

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

  // Fit-to-width proportional A5 scaling in Fullscreen viewer (preserves aspect ratio, rAF-throttled)
  useEffect(() => {
    if (!isFullscreen) return;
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
  }, [isFullscreen, orderId, a5Format, renderableSlipUrl]);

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

  const currentStaffNickname =
    profile?.nickname || profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'พนักงาน';

  const handlePrintA5 = () => {
    setIsPrintPopupOpen(true);
  };

  const handleSelectPrintMode = (mode) => {
    setIsPrintPopupOpen(false);
    const sheetsEl = paperHostRef.current?.querySelector('#bv2-split-printable-receipt');
    if (!sheetsEl) {
      toast.error('ไม่พบเทมเพลตบิล A5 สำหรับสั่งพิมพ์');
      return;
    }
    const modeLabel =
      mode === 'color' ? 'สี' : mode === 'copy' ? 'สำเนา' : 'ทั้งสี และ สำเนา';
    printA5Element(sheetsEl, orderId, mode);
    toast.success(`เปิดหน้าต่างพิมพ์บิล A5 (${orderId}) · ${modeLabel}`);
  };

  const handleSnipA5 = async () => {
    const firstSheet = paperHostRef.current?.querySelector('.receipt-page-container');
    if (!firstSheet) {
      toast.error('ไม่พบแผ่นบิลสำหรับสนิปภาพ');
      return;
    }
    setIsSnipping(true);
    try {
      const result = await snipA5ElementToClipboard(firstSheet, `${orderId || 'receipt'}.png`);
      setSnippedDone(true);
      if (result.mode === 'clipboard') {
        toast.success(`สนิปภาพบิล ${orderId} ลง Clipboard แล้ว — กด Ctrl+V ส่งในแชตได้เลย`);
      } else {
        toast.success(`บันทึกภาพบิล ${orderId}.png ลงเครื่องเรียบร้อย`);
      }
      if (snipTimerRef.current) clearTimeout(snipTimerRef.current);
      snipTimerRef.current = setTimeout(() => {
        snipTimerRef.current = null;
        setSnippedDone(false);
      }, 2400);
    } catch (err) {
      console.error('[BillingV2] Snip error:', err);
      toast.error(`สนิปภาพบิลไม่สำเร็จ: ${err.message || 'เกิดข้อผิดพลาด'}`);
    } finally {
      setIsSnipping(false);
    }
  };

  const handleClaimWebOrder = async () => {
    if (!docId || !user?.uid) return;
    setIsActionBusy(true);
    try {
      const res = await billingStatusTransaction.assignStaffHandler(
        docId,
        user.uid,
        currentStaffNickname
      );
      if (res?.assigned) {
        toast.success(`รับเรื่องออเดอร์ออนไลน์ ${orderId} โดย "${currentStaffNickname}" แล้ว`);
        onOrderMutated?.();
      } else if (res?.staffNickname) {
        toast(`ออเดอร์นี้มีผู้รับเรื่องแล้วโดย "${res.staffNickname}"`, { icon: 'ℹ️' });
      }
    } catch (err) {
      console.error('[BillingV2] Claim web order error:', err);
      toast.error(`รับเรื่องออเดอร์ไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  };

  const handleVoidOrder = async () => {
    setMoreOpen(false);
    const hasDeductedStock = Boolean(selectedOrder?.isStockDeducted);
    const confirmMsg = hasDeductedStock
      ? `ยืนยันยกเลิกบิล ${orderId} (Void) และคืนสต็อกสินค้าใช่หรือไม่?`
      : `ยืนยันยกเลิกบิล ${orderId} (Void) ใช่หรือไม่?`;
    if (!window.confirm(confirmMsg)) return;
    setIsActionBusy(true);
    try {
      await billingStatusTransaction.updateOrderStatus(
        docId,
        'cancelled',
        selectedOrder?.orderStatus || selectedOrder?.status,
        user?.uid || 'system'
      );
      toast.success(
        hasDeductedStock
          ? `ยกเลิกบิล ${orderId} (Void) และคืนสต็อกเรียบร้อย`
          : `ยกเลิกบิล ${orderId} (Void) เรียบร้อย`
      );
      onOrderMutated?.();
    } catch (err) {
      console.error('[BillingV2] Void order error:', err);
      toast.error(`ยกเลิกบิลไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  };

  const handleDeleteDraft = async () => {
    setMoreOpen(false);
    if (!hasManagerAccess) {
      toast.error('เฉพาะผู้จัดการหรือแอดมินเท่านั้นที่สามารถลบบิลร่างได้');
      return;
    }
    if (!window.confirm(`ยืนยันลบบิลร่าง ${orderId} ถาวรใช่หรือไม่? การลบไม่สามารถกู้คืนได้`)) return;
    setIsActionBusy(true);
    try {
      await billingDeleteService.deleteOrderPermanently(docId, user?.uid || 'system');
      toast.success(`ลบบิลร่าง ${orderId} เรียบร้อย`);
      onClose();
      onOrderMutated?.();
    } catch (err) {
      console.error('[BillingV2] Delete draft error:', err);
      toast.error(`ลบบิลร่างไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  };

  return (
    <div className="bv2-split-shell">
      {/* Left Master List */}
      <aside className="bv2-split-master hidden md:flex">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 shrink-0">
          <strong className="text-[13.5px] font-semibold text-slate-800">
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
                onClick={() => onSelectOrder(o)}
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
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 bg-white border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <button
              type="button"
              className="bv2-btn bv2-btn-ghost-muted bv2-btn-sm"
              onClick={onClose}
            >
              <ArrowLeft size={14} /> ตารางทั้งหมด
            </button>
            <strong className="text-[17px] font-semibold text-slate-900 bv2-num">{orderId}</strong>
            <span className={`bv2-status ${statusInfo.className}`}>{statusInfo.label}</span>
            {fromWeb && (
              <span className="inline-flex items-center gap-1 text-[12px] text-sky-600 font-medium">
                <Globe size={13} /> ออเดอร์ออนไลน์
              </span>
            )}
          </div>

          <button
            type="button"
            className="bv2-btn bv2-btn-ghost-muted bv2-btn-sm"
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
        <div className="flex items-center justify-between gap-2 flex-wrap px-5 py-2.5 bg-white border-b border-slate-200 shrink-0">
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
                ) : statusInfo.key === 'paid' ? (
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

            {/* Right Auxiliary Column: Expand A5 Button + Read-Only Transfer Slip for Accounting */}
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

      {/* Slip Lightbox Viewer Overlay (Read-Only for Accounting) */}
      {isSlipFullscreen &&
        renderableSlipUrl &&
        createPortal(
          <div
            onClick={() => setIsSlipFullscreen(false)}
            className="fixed inset-0 z-[130] bg-slate-900/80 backdrop-blur-[2px] flex items-center justify-center p-4 cursor-pointer"
            style={{ fontFamily: "'IBM Plex Sans Thai', 'Prompt', sans-serif" }}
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
                  onClick={() => setIsSlipFullscreen(false)}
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
        )}

      {/* Fullscreen A5 Viewer Overlay */}
      {isFullscreen &&
        createPortal(
          <div
            onClick={() => setIsFullscreen(false)}
            className="fixed inset-0 z-[120] bg-slate-900/75 backdrop-blur-[2px] flex flex-col items-center p-3 sm:p-4 cursor-pointer"
            style={{ fontFamily: "'IBM Plex Sans Thai', 'Prompt', sans-serif" }}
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
                  onClick={() => setA5Format((prev) => (prev === 'short' ? 'full' : 'short'))}
                  title="สลับรูปแบบใบเสร็จ A5"
                >
                  <span className={a5Format === 'short' ? 'active' : ''}>ฉบับย่อ</span>
                  <span>/</span>
                  <span className={a5Format === 'full' ? 'active' : ''}>ฉบับเต็ม</span>
                </button>
                <button
                  type="button"
                  className="bv2-btn bv2-btn-primary bv2-btn-sm"
                  onClick={handlePrintA5}
                >
                  <Printer size={14} /> พิมพ์บิล A5
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  title="ปิดหน้าต่างขยาย"
                  aria-label="ปิดหน้าต่างขยาย"
                  className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Fullscreen Body: Enlarged A5 Sheet + Enlarged Side-by-Side Transfer Slip */}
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

              {/* Right Pane: Enlarged Transfer Slip (Accounting Comparison) */}
              {renderableSlipUrl && (
                <aside className="w-full md:w-[340px] lg:w-[400px] shrink-0 border-t md:border-t-0 md:border-l border-slate-300/90 bg-[#d5dce7]/80 flex flex-col min-h-0">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-white/90 border-b border-slate-200 shrink-0">
                    <span className="text-[13px] font-semibold text-slate-800">สลิปการโอน</span>
                    <button
                      type="button"
                      onClick={() => setIsSlipFullscreen(true)}
                      title="ซูมสลิปเต็มจอ"
                      className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      <ZoomIn size={14} /> ซูมเต็มจอ
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto p-4 flex items-start justify-center">
                    <button
                      type="button"
                      onClick={() => setIsSlipFullscreen(true)}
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
        )}

      <PrintReceiptModePopup
        isOpen={isPrintPopupOpen}
        orderId={orderId}
        onSelectMode={handleSelectPrintMode}
        onClose={() => setIsPrintPopupOpen(false)}
      />
    </div>
  );
}
