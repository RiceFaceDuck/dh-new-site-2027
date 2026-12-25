import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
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

/** VAT bill (> 0) defaults to full A5 format; otherwise use saved format or short. */
const getDefaultA5Format = (order) => {
  const vat = Number(order?.vatAmount ?? order?.vat ?? 0);
  if (vat > 0) return 'full';
  return order?.receiptFormat || 'short';
};
import { useReceiptSplitActions } from '../hooks/useReceiptSplitActions';
import { useReceiptOverlayNotes } from '../hooks/useReceiptOverlayNotes';
import { useCustomerData } from '../../Customers/hooks/useCustomerData';
import ReceiptOverlayLeftRail from './overlay-notes/ReceiptOverlayLeftRail';
import ReceiptItemsOverlayLayer from './overlay-notes/ReceiptItemsOverlayLayer';
import CompactChatReceipt from './CompactChatReceipt';
import TrackingInspectorCard from './TrackingInspectorCard';
import { FullscreenA5Modal, SlipLightboxModal, TrackingImageLightboxModal } from './modals/ReceiptSplitLightboxes';
import {
  classifyOrderStatus,
  formatMoney,
  formatOrderDateTH,
  isOrderFromWeb,
  isWebOrderUnassigned,
  resolveOrderCustomerName,
  resolveOrderNetTotal
} from '../utils/billingV2Formatters';
import { normalizeOrderSlips } from '../utils/billingV2DraftMapper';

const A5_BASE_W = 559; // 148mm at 96dpi
const A5_BASE_H = 794; // 210mm at 96dpi

export default function ReceiptSplitView({
  filteredOrders,
  selectedOrder,
  onSelectOrder,
  onClose,
  onNewBill,
  onEditOrder,
  onOrderMutated,
  onTrackingUpdated
}) {
  const defaultA5Format = getDefaultA5Format(selectedOrder);
  const [a5Format, setA5Format] = useState(defaultA5Format);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSlipFullscreen, setIsSlipFullscreen] = useState(false);
  const [trackingLightboxUrl, setTrackingLightboxUrl] = useState('');
  const [activeSlipIndex, setActiveSlipIndex] = useState(0);
  const [isPrintPopupOpen, setIsPrintPopupOpen] = useState(false);
  const [itemPopover, setItemPopover] = useState(null);
  const [copiedItem, setCopiedItem] = useState(false);

  const canvasRef = useRef(null);
  const paperHostRef = useRef(null);
  const compactReceiptRef = useRef(null);
  const moreMenuRef = useRef(null);
  const itemPopoverRef = useRef(null);
  const copyTimerRef = useRef(null);

  const { customers: cachedCustomers } = useCustomerData({
    enableActiveStats: false,
    enableFocusRefresh: false,
    enableOrderReconcileOnRefresh: false,
    deltaThrottleMs: 5 * 60 * 1000
  });

  const enrichedSelectedOrder = useMemo(() => {
    if (!selectedOrder) return selectedOrder;
    if (selectedOrder.customer?.accountId || selectedOrder.customer?.customerCode) {
      return selectedOrder;
    }
    const targetUid = selectedOrder.customer?.uid || selectedOrder.customerId || '';
    if (!targetUid || targetUid === 'WALK-IN' || !Array.isArray(cachedCustomers) || cachedCustomers.length === 0) {
      return selectedOrder;
    }
    const matched = cachedCustomers.find((c) => c.uid === targetUid || c.id === targetUid);
    const code = matched?.accountId || matched?.customerCode || '';
    if (!code) return selectedOrder;
    return {
      ...selectedOrder,
      customer: {
        ...(selectedOrder.customer || {}),
        accountId: matched.accountId || code,
        customerCode: matched.customerCode || code
      }
    };
  }, [selectedOrder, cachedCustomers]);

  const orderId = selectedOrder?.orderId || selectedOrder?.id || '';
  const docId = selectedOrder?.id || selectedOrder?.orderId || '';
  const statusInfo = classifyOrderStatus(selectedOrder);
  const fromWeb = isOrderFromWeb(selectedOrder);
  const unassignedWeb = isWebOrderUnassigned(selectedOrder);
  const orderSlips = normalizeOrderSlips(
    selectedOrder?.paymentDetails?.slipUrl &&
      !selectedOrder?.slipUrl &&
      !selectedOrder?.slipImage &&
      !selectedOrder?.paymentSlipUrl &&
      (!Array.isArray(selectedOrder?.slips) || selectedOrder.slips.length === 0)
      ? { ...selectedOrder, slipUrl: selectedOrder.paymentDetails.slipUrl }
      : selectedOrder
  );
  const safeSlipIndex = orderSlips.length > 0 ? Math.min(activeSlipIndex, orderSlips.length - 1) : 0;
  const activeSlip = orderSlips[safeSlipIndex] || null;
  const rawSlipUrl = activeSlip?.url || '';
  const renderableSlipUrl = rawSlipUrl ? getRenderableImageUrl(rawSlipUrl) : '';

  useEffect(() => {
    setActiveSlipIndex(0);
  }, [orderId]);

  const closeMoreMenu = useCallback(() => setMoreOpen(false), []);

  const {
    hasManagerAccess,
    currentStaffNickname,
    isSnipping,
    snippedDone,
    isActionBusy,
    isSavingTracking,
    isUploadingTrackingImage,
    resetSnipState,
    handleSelectPrintMode,
    handleSnipA5,
    handleClaimWebOrder,
    handleVoidOrder,
    handleDeleteDraft,
    handleSaveTracking,
    handleUploadTrackingImage,
    handleRemoveTrackingImage,
    handleSaveOverlayNotes
  } = useReceiptSplitActions({
    selectedOrder,
    orderId,
    docId,
    paperHostRef,
    compactReceiptRef,
    onClose,
    onOrderMutated,
    onTrackingUpdated,
    onCloseMoreMenu: closeMoreMenu
  });

  const {
    notes: overlayNotes,
    selectedNoteId: selectedOverlayNoteId,
    selectedNote: selectedOverlayNote,
    editingNoteId: editingOverlayNoteId,
    isDirty: isOverlayDirty,
    isSaving: isSavingOverlayNotes,
    setSelectedNoteId: setSelectedOverlayNoteId,
    setEditingNoteId: setEditingOverlayNoteId,
    addNote: handleAddOverlayNote,
    updateNote: handleUpdateOverlayNote,
    deleteNote: handleDeleteOverlayNote,
    clearSelection: clearOverlaySelection,
    saveNotes: handlePersistOverlayNotes
  } = useReceiptOverlayNotes({
    orderKey: docId,
    initialNotes: selectedOrder?.receiptOverlayNotes,
    onSaveNotes: handleSaveOverlayNotes
  });

  // Sync format when switching selected order
  useEffect(() => {
    setA5Format(defaultA5Format);
    setMoreOpen(false);
    resetSnipState();
    setIsFullscreen(false);
    setIsSlipFullscreen(false);
    setTrackingLightboxUrl('');
    setIsPrintPopupOpen(false);
    setItemPopover(null);
    setCopiedItem(false);
  }, [orderId, resetSnipState, defaultA5Format]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Close item action popover on outside click or Escape key
  useEffect(() => {
    if (!itemPopover) return;
    const handleClickOutside = (e) => {
      if (itemPopoverRef.current && !itemPopoverRef.current.contains(e.target)) {
        setItemPopover(null);
        setCopiedItem(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setItemPopover(null);
        setCopiedItem(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [itemPopover]);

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
      const railReserveW = rect.width >= 960 ? 452 : rect.width >= 760 ? 256 : 48;
      const availW = Math.max(240, rect.width - 40 - railReserveW);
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
    clearOverlaySelection();
    window.requestAnimationFrame(() => {
      handleSelectPrintMode(mode);
    });
  };

  const handleItemNameClick = useCallback((item, e) => {
    const itemName = String(item?.name || item?.itemName || '').trim();
    if (!itemName) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const x = Math.max(140, Math.min(centerX, window.innerWidth - 140));
    const y = Math.max(52, rect.top - 6);
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopiedItem(false);
    setItemPopover({ itemName, x, y });
  }, []);

  const handleCopyItemName = useCallback(async () => {
    if (!itemPopover?.itemName) return;
    const text = itemPopover.itemName;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedItem(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setItemPopover(null);
      setCopiedItem(false);
    }, 900);
  }, [itemPopover]);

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

            {/* R11: Snip Compact Chat Receipt PNG to Clipboard */}
            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={handleSnipA5}
              disabled={isSnipping}
              title="สนิปภาพบิลแบบย่อ (ส่งแช็ต LINE) ลง Clipboard"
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
          onMouseDown={(e) => {
            if (e.target === canvasRef.current) clearOverlaySelection();
          }}
          className="flex-1 overflow-auto min-h-0 flex justify-center items-start p-5"
        >
          <div className="flex flex-wrap lg:flex-nowrap items-start justify-center gap-3">
            {/* Left Auxiliary Column: "+ เพิ่มข้อความ" Overlay Note Controls */}
            <ReceiptOverlayLeftRail
              notesCount={overlayNotes.length}
              selectedNote={selectedOverlayNote}
              isDirty={isOverlayDirty}
              isSaving={isSavingOverlayNotes}
              canSave={Boolean(docId)}
              onAddNote={handleAddOverlayNote}
              onUpdateSelectedNote={handleUpdateOverlayNote}
              onDeleteSelectedNote={handleDeleteOverlayNote}
              onSaveNotes={handlePersistOverlayNotes}
            />

            {/* Off-screen Compact Chat Receipt for instant PNG snip */}
            <div
              style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none', zIndex: -1 }}
              aria-hidden="true"
            >
              <CompactChatReceipt order={selectedOrder} receiptRef={compactReceiptRef} />
            </div>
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
                  orderData={enrichedSelectedOrder}
                  format={a5Format}
                  convertToThaiBahtText={convertToThaiBahtText}
                  containerId="bv2-split-printable-receipt"
                  onItemNameClick={handleItemNameClick}
                  renderItemsOverlay={({ pageIndex }) => (
                    <ReceiptItemsOverlayLayer
                      notes={overlayNotes}
                      pageIndex={pageIndex}
                      interactive={true}
                      selectedNoteId={selectedOverlayNoteId}
                      editingNoteId={editingOverlayNoteId}
                      onSelectNote={setSelectedOverlayNoteId}
                      onEditNote={setEditingOverlayNoteId}
                      onUpdateNote={handleUpdateOverlayNote}
                      onDeleteNote={handleDeleteOverlayNote}
                      onClearSelection={clearOverlaySelection}
                    />
                  )}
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

              {orderSlips.length > 0 && (
                <div className="w-[238px] bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 bg-slate-50/70">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[12px] font-semibold text-slate-700">สลิปการโอน</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-100 text-blue-700 bv2-num">
                        {orderSlips.length} สลิป
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsSlipFullscreen(true)}
                      title="คลิกขยายดูสลิปเต็มจอ"
                      aria-label="ขยายดูสลิป"
                      className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer shrink-0"
                    >
                      <ZoomIn size={14} />
                    </button>
                  </div>

                  {/* Card-Stack Peek Layout (like fanned playing cards) */}
                  <div className="bg-slate-50 p-2.5">
                    {(() => {
                      const backSlips = orderSlips
                        .map((s, idx) => ({ slip: s, idx }))
                        .filter((entry) => entry.idx !== safeSlipIndex)
                        .slice(0, 3);
                      const peekStep = 14;
                      const leftPad = backSlips.length * peekStep;
                      return (
                        <div
                          className="relative"
                          style={{ paddingLeft: `${leftPad}px` }}
                        >
                          {/* Back fanned/peeking cards on the left */}
                          {backSlips.map((entry, stackPos) => {
                            const offsetLeft = stackPos * peekStep;
                            const scaleY = 1 - (backSlips.length - stackPos) * 0.03;
                            return (
                              <button
                                key={entry.slip.id || `${entry.slip.url}_${entry.idx}`}
                                type="button"
                                onClick={() => setActiveSlipIndex(entry.idx)}
                                title={`คลิกเพื่อดูสลิปใบที่ ${entry.idx + 1}`}
                                style={{
                                  left: `${offsetLeft}px`,
                                  transform: `scaleY(${scaleY})`,
                                  zIndex: stackPos + 1
                                }}
                                className="absolute top-0 bottom-0 w-[calc(100%-0px)] max-w-[185px] rounded-md border border-slate-300 bg-white shadow-sm overflow-hidden hover:border-blue-400 transition-all cursor-pointer text-left"
                              >
                                <img
                                  src={getRenderableImageUrl(entry.slip.url)}
                                  alt={`สลิปใบที่ ${entry.idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleImageError(e, entry.slip.url)}
                                  className="w-full h-full object-cover opacity-80"
                                />
                                <span className="absolute top-1.5 left-1 w-4 h-4 rounded-full bg-slate-800/85 text-white text-[9.5px] font-bold flex items-center justify-center bv2-num">
                                  {entry.idx + 1}
                                </span>
                              </button>
                            );
                          })}

                          {/* Front active card */}
                          <button
                            type="button"
                            onClick={() => setIsSlipFullscreen(true)}
                            title="คลิกเพื่อขยายดูสลิป"
                            style={{ zIndex: backSlips.length + 2 }}
                            className="relative block w-full bg-white p-1.5 rounded-md border border-slate-300 shadow-md hover:border-blue-400 transition-colors cursor-zoom-in"
                          >
                            <img
                              src={renderableSlipUrl}
                              alt={`สลิปการโอน ${orderId} (${safeSlipIndex + 1}/${orderSlips.length})`}
                              referrerPolicy="no-referrer"
                              onError={(e) => handleImageError(e, rawSlipUrl)}
                              className="w-full max-h-[300px] object-contain rounded-[4px] mx-auto"
                            />
                            {orderSlips.length > 1 && (
                              <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-semibold bv2-num">
                                {safeSlipIndex + 1}/{orderSlips.length}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })()}

                    {orderSlips.length > 1 && (
                      <div className="flex items-center justify-center gap-1 mt-2">
                        {orderSlips.map((s, idx) => (
                          <button
                            key={s.id || idx}
                            type="button"
                            onClick={() => setActiveSlipIndex(idx)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium bv2-num transition-colors cursor-pointer ${
                              idx === safeSlipIndex
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <TrackingInspectorCard
                order={selectedOrder}
                isSaving={isSavingTracking}
                isUploadingImage={isUploadingTrackingImage}
                onSaveTracking={handleSaveTracking}
                onUploadTrackingImage={handleUploadTrackingImage}
                onRemoveTrackingImage={handleRemoveTrackingImage}
                onOpenTrackingImage={(url) => setTrackingLightboxUrl(url)}
              />
            </div>
          </div>
        </div>
      </section>

      <TrackingImageLightboxModal
        isOpen={Boolean(trackingLightboxUrl)}
        orderId={orderId}
        trackingNumber={selectedOrder?.trackingNumber || ''}
        imageUrl={trackingLightboxUrl}
        rawImageUrl={selectedOrder?.trackingImageUrl || ''}
        onClose={() => setTrackingLightboxUrl('')}
      />

      <SlipLightboxModal
        isOpen={isSlipFullscreen}
        orderId={orderId}
        slips={orderSlips}
        activeIndex={safeSlipIndex}
        onChangeIndex={setActiveSlipIndex}
        renderableSlipUrl={renderableSlipUrl}
        rawSlipUrl={rawSlipUrl}
        onClose={() => setIsSlipFullscreen(false)}
      />

      <FullscreenA5Modal
        isOpen={isFullscreen}
        orderId={orderId}
        selectedOrder={enrichedSelectedOrder}
        a5Format={a5Format}
        slips={orderSlips}
        activeSlipIndex={safeSlipIndex}
        onChangeSlipIndex={setActiveSlipIndex}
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

      {itemPopover && typeof document !== 'undefined' && createPortal(
        <div
          ref={itemPopoverRef}
          style={{
            left: `${itemPopover.x}px`,
            top: `${itemPopover.y}px`,
            transform: 'translate(-50%, -100%)'
          }}
          className="fixed z-[70] bg-white border border-slate-200 rounded-lg shadow-lg p-1.5 flex items-center gap-1"
        >
          <button
            type="button"
            onClick={handleCopyItemName}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
          >
            {copiedItem ? (
              <>
                <Check size={13} className="text-emerald-600" />
                <span className="text-emerald-700">คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            disabled
            title="ยังไม่เปิดใช้งาน"
            className="px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-slate-100 text-slate-400 cursor-not-allowed"
          >
            เคลม
          </button>
          <button
            type="button"
            disabled
            title="ยังไม่เปิดใช้งาน"
            className="px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-slate-100 text-slate-400 cursor-not-allowed"
          >
            เปลี่ยน
          </button>
          <button
            type="button"
            disabled
            title="ยังไม่เปิดใช้งาน"
            className="px-2.5 py-1.5 rounded-md text-[12px] font-medium bg-slate-100 text-slate-400 cursor-not-allowed"
          >
            คืน
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
