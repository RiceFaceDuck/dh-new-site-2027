import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe,
  Package,
  Plus,
  RefreshCw,
  Search,
  X
} from 'lucide-react';
import {
  copyTextSafely,
  extractTrackingNumber,
  getCourierVisualInfo
} from 'dh-shared/src/utils/shippingTrackingUtils';
import {
  classifyOrderStatus,
  formatMoney,
  formatOrderDateTH,
  getTodayIsoDate,
  isOrderDraftGroup,
  isOrderFromWeb,
  isOrderTaxInvoice,
  isWebOrderUnassigned,
  resolveOrderCustomerName,
  resolveOrderCustomerPhone,
  resolveOrderNetTotal,
  resolvePaymentChannelLabel,
  resolveShippingLabel,
  sanitizeStaffNickname
} from '../utils/billingV2Formatters';

export default function ReceiptListView({
  orders,
  filteredOrders,
  loading,
  isSearching,
  filter,
  setFilter,
  searchQuery,
  setSearchQuery,
  onTriggerServerSearch,
  dateRange,
  setDateRange,
  periodPreset: controlledPeriodPreset,
  setPeriodPreset: setControlledPeriodPreset,
  currentPage = 1,
  hasNextPage = false,
  isDatePaginated = false,
  onNextPage,
  onPrevPage,
  onRefresh,
  onNewBill,
  onSelectOrder,
  onEditOrder
}) {
  const [localPeriodPreset, setLocalPeriodPreset] = useState('recent'); // 'recent' | 'today' | 'month' | 'custom'
  const periodPreset = controlledPeriodPreset ?? localPeriodPreset;
  const setPeriodPreset = setControlledPeriodPreset ?? setLocalPeriodPreset;
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(() => dateRange?.start || getTodayIsoDate());
  const [draftEnd, setDraftEnd] = useState(() => dateRange?.end || getTodayIsoDate());
  const [copiedTrackingOrderId, setCopiedTrackingOrderId] = useState(null);
  const datePickerRef = useRef(null);
  const copyTrackingTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTrackingTimerRef.current) clearTimeout(copyTrackingTimerRef.current);
    };
  }, []);

  const handleCopyRowTracking = async (e, rowKey, trackingNum) => {
    e.stopPropagation();
    const ok = await copyTextSafely(trackingNum);
    if (ok) {
      setCopiedTrackingOrderId(rowKey);
      if (copyTrackingTimerRef.current) clearTimeout(copyTrackingTimerRef.current);
      copyTrackingTimerRef.current = setTimeout(() => {
        copyTrackingTimerRef.current = null;
        setCopiedTrackingOrderId(null);
      }, 1600);
    }
  };

  useEffect(() => {
    if (!datePickerOpen) return;
    const handleClickOutside = (e) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target)) {
        setDatePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [datePickerOpen]);

  const formatShortIso = (iso) => {
    if (!iso || typeof iso !== 'string') return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}`;
  };

  const customDateLabel = useMemo(() => {
    if (periodPreset !== 'custom') return '';
    const s = dateRange?.start;
    const e = dateRange?.end;
    if (s && e && s === e) return formatShortIso(s);
    if (s && e) return `${formatShortIso(s)}-${formatShortIso(e)}`;
    if (s) return `ตั้งแต่ ${formatShortIso(s)}`;
    if (e) return `ถึง ${formatShortIso(e)}`;
    return '';
  }, [periodPreset, dateRange]);

  const handleOpenDatePicker = () => {
    const todayStr = getTodayIsoDate();
    setDraftStart(dateRange?.start || todayStr);
    setDraftEnd(dateRange?.end || dateRange?.start || todayStr);
    setDatePickerOpen((prev) => !prev);
  };

  const handleApplyCustomDate = () => {
    if (typeof setDateRange !== 'function') return;
    let start = draftStart || draftEnd || '';
    let end = draftEnd || draftStart || '';
    if (start && end && start > end) {
      [start, end] = [end, start];
    }
    if (!start && !end) {
      setPeriodPreset('recent');
      setDateRange({ start: '', end: '' });
    } else {
      setPeriodPreset('custom');
      setDateRange({ start, end });
    }
    setDatePickerOpen(false);
  };

  const handleSelectPeriod = (preset) => {
    setDatePickerOpen(false);
    setPeriodPreset(preset);
    if (typeof setDateRange !== 'function') return;
    const now = new Date();
    const todayStr = getTodayIsoDate(now);
    if (preset === 'today') {
      setDateRange({ start: todayStr, end: todayStr });
    } else if (preset === 'month') {
      const firstOfMonth = getTodayIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
      setDateRange({ start: firstOfMonth, end: todayStr });
    } else {
      setDateRange({ start: '', end: '' });
    }
  };

  const sortedRows = useMemo(() => {
    const list = [...(filteredOrders || [])];
    list.sort((a, b) => {
      const idA = String(a.orderId || a.id || '');
      const idB = String(b.orderId || b.id || '');
      const cmp = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return list.map((order) => {
      const orderId = order.orderId || order.id;
      const staffNick = sanitizeStaffNickname(order.staffNickname);
      return {
        order,
        orderId,
        statusInfo: classifyOrderStatus(order),
        fromWeb: isOrderFromWeb(order),
        needsTax: isOrderTaxInvoice(order),
        unassignedWeb: isWebOrderUnassigned(order),
        netTotal: resolveOrderNetTotal(order),
        customerName: resolveOrderCustomerName(order),
        customerPhone: resolveOrderCustomerPhone(order),
        courierInfo: getCourierVisualInfo(order),
        trackingNum: extractTrackingNumber(order),
        paymentRef: order.transactionRef || '',
        bankLabel: resolvePaymentChannelLabel(order),
        dateLabel: formatOrderDateTH(order),
        staffNick
      };
    });
  }, [filteredOrders, sortOrder]);
  const { countAll, countPaid, countDraft, countVoid } = useMemo(() => {
    let all = 0;
    let paid = 0;
    let draft = 0;
    let voided = 0;
    const list = orders || [];
    for (let i = 0; i < list.length; i += 1) {
      const o = list[i];
      if (String(o.orderStatus || o.status || '').toLowerCase() === 'superseded') continue;
      all += 1;
      const key = classifyOrderStatus(o).key;
      if (key === 'paid') paid += 1;
      else if (isOrderDraftGroup(key)) draft += 1;
      else if (key === 'void') voided += 1;
    }
    return { countAll: all, countPaid: paid, countDraft: draft, countVoid: voided };
  }, [orders]);

  const filterTabs = [
    { id: 'All', label: `ทั้งหมด (${countAll})` },
    { id: 'Paid', label: `ชำระแล้ว (${countPaid})` },
    { id: 'Draft', label: `ฉบับร่าง (${countDraft})` },
    { id: 'Cancelled', label: `ยกเลิก (${countVoid})` }
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[var(--bv2-canvas)]">
      {/* Solid Navy Top Header (DH Backoffice Standard) */}
      <div className="bv2-page-topbar flex items-center justify-between gap-4 px-7 py-3.5 shrink-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[19px] font-semibold text-white tracking-tight">
            ใบเสร็จการขาย ทั้งหมด
          </h1>
          <span className="text-[12.5px] text-blue-200 bv2-num">
            ({filteredOrders.length} รายการ)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="bv2-topbar-btn"
            onClick={onRefresh}
            disabled={loading}
            title="อัปเดตรายการล่าสุดจากเซิร์ฟเวอร์"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            รีเฟรช
          </button>
          <button type="button" className="bv2-btn bv2-btn-primary" onClick={onNewBill}>
            <Plus size={16} strokeWidth={2.5} />
            ใหม่
          </button>
        </div>
      </div>

      {/* Filter Tabs + Search Bar */}
      <div className="flex items-center justify-between gap-4 flex-wrap px-7 py-3 border-b border-slate-300 bg-[var(--bv2-subtle)] shadow-xs shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap" role="tablist">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-blue-700 border border-blue-300 shadow-xs font-semibold'
                    : 'text-slate-700 hover:bg-white/70 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          {/* Period Scope Selector: Custom Date / Recent 100 / Today / This Month (100/page) */}
          <div
            ref={datePickerRef}
            className="relative inline-flex items-center bg-white border border-slate-300 rounded-md p-0.5 text-[12px]"
          >
            <button
              type="button"
              onClick={handleOpenDatePicker}
              title="เลือกวันที่หรือช่วงวันที่"
              className={`px-2 py-1 rounded inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer ${
                periodPreset === 'custom' || datePickerOpen
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <Calendar size={13} />
              {customDateLabel && <span className="bv2-num">{customDateLabel}</span>}
            </button>
            {[
              { id: 'recent', label: 'ล่าสุด (200)' },
              { id: 'today', label: 'วันนี้' },
              { id: 'month', label: 'เดือนนี้' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPeriod(p.id)}
                className={`px-2.5 py-1 rounded text-[12px] font-medium transition-colors cursor-pointer ${
                  periodPreset === p.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}

            {datePickerOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-40 w-[272px] bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-left">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12.5px] font-semibold text-slate-800">
                    เลือกวันที่ใบเสร็จ
                  </span>
                  <button
                    type="button"
                    onClick={() => setDatePickerOpen(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                    aria-label="ปิดหน้าต่างเลือกวันที่"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11.5px] text-slate-500 mb-0.5">
                      ตั้งแต่วันที่
                    </label>
                    <input
                      type="date"
                      value={draftStart}
                      onChange={(e) => setDraftStart(e.target.value)}
                      className="bv2-input w-full text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] text-slate-500 mb-0.5">
                      ถึงวันที่
                    </label>
                    <input
                      type="date"
                      value={draftEnd}
                      onChange={(e) => setDraftEnd(e.target.value)}
                      className="bv2-input w-full text-[12.5px]"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const todayStr = getTodayIsoDate();
                      setDraftStart(todayStr);
                      setDraftEnd(todayStr);
                    }}
                    className="text-[11.5px] text-slate-500 hover:text-blue-600 cursor-pointer"
                  >
                    วันนี้
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectPeriod('recent')}
                      className="px-2.5 py-1 rounded text-[12px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      ล้าง
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyCustomDate}
                      className="px-3 py-1 rounded text-[12px] font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                    >
                      กรองวันที่
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="relative flex-1 sm:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              className="bv2-input"
              style={{ paddingLeft: '34px' }}
              placeholder="ค้นหาทุกบิล: เลขบิล, ชื่อลูกค้า, SKU, พัสดุ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && typeof onTriggerServerSearch === 'function') {
                  e.preventDefault();
                  onTriggerServerSearch();
                }
              }}
            />
            {isSearching && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-blue-600">
                ค้นหา...
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width Zoho Ledger Table on Elevated Sheet */}
      <div className="flex-1 overflow-auto min-h-0 p-4 sm:px-6">
        <div className="bv2-sheet overflow-x-auto">
        <table className="bv2-zoho-table">
          <thead>
            <tr>
              <th>
                <button
                  type="button"
                  onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-blue-200 cursor-pointer select-none"
                  title="คลิกเพื่อสลับเรียงลำดับหมายเลขใบเสร็จ (เฉพาะรายการในช่วงที่เลือก)"
                >
                  <span>หมายเลขใบเสร็จการขาย</span>
                  {sortOrder === 'desc' ? (
                    <ArrowDown size={13} className="text-blue-300" />
                  ) : (
                    <ArrowUp size={13} className="text-blue-300" />
                  )}
                </button>
              </th>
              <th>สถานะ</th>
              <th className="text-right">จำนวนเงินสุทธิ</th>
              <th>วันที่ใบเสร็จ</th>
              <th>การจัดส่ง / พัสดุ</th>
              <th>ชื่อลูกค้า</th>
              <th>โหมดการชำระเงิน</th>
              <th>สร้างโดย</th>
            </tr>
          </thead>
          <tbody>
            {loading && sortedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-14 text-slate-400">
                  กำลังโหลดรายการใบเสร็จการขาย...
                </td>
              </tr>
            ) : sortedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-14">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <strong className="text-slate-800 text-[15px]">
                      ไม่พบใบเสร็จการขายตามเงื่อนไขที่ค้นหา
                    </strong>
                    <p className="text-[13px]">
                      ลองเปลี่ยนคำค้นหา หรือล้างตัวกรองสถานะเพื่อดูรายการทั้งหมด
                    </p>
                    {(filter !== 'All' || searchQuery || periodPreset !== 'recent') && (
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-secondary bv2-btn-sm mt-1"
                        onClick={() => {
                          setFilter('All');
                          setSearchQuery('');
                          handleSelectPeriod('recent');
                        }}
                      >
                        ล้างตัวกรอง
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              sortedRows.map(({
                order,
                orderId,
                statusInfo,
                fromWeb,
                needsTax,
                unassignedWeb,
                netTotal,
                customerName,
                customerPhone,
                courierInfo,
                trackingNum,
                paymentRef,
                bankLabel,
                dateLabel,
                staffNick
              }) => {
                const rowKey = order.id || orderId;
                const isCopiedRow = copiedTrackingOrderId === rowKey;
                return (
                  <tr
                    key={rowKey}
                    onClick={() => onSelectOrder(order)}
                    className={`${fromWeb ? 'bv2-web-row' : ''} ${
                      unassignedWeb ? 'bv2-web-unassigned' : ''
                    }`}
                  >
                    <td>
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-blue-600 font-semibold bv2-num">{orderId}</span>
                        {needsTax && (
                          <span
                            title="ต้องออกใบกำกับภาษี"
                            className="inline-flex items-center px-1.5 py-[1px] rounded text-[10px] font-semibold tracking-wide bg-purple-100 text-purple-700 border border-purple-200 leading-tight shrink-0"
                          >
                            TAX
                          </span>
                        )}
                      </div>
                      {fromWeb && (
                        <div className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-medium mt-0.5">
                          <Globe size={11} />
                          ออเดอร์ออนไลน์
                        </div>
                      )}
                    </td>

                    <td>
                      <span className={`bv2-status ${statusInfo.className}`}>
                        {statusInfo.label}
                      </span>
                      {order.isStockDeducted && statusInfo.key === 'paid' && (
                        <span className="text-[11.5px] text-slate-400 ml-1">• ตัดสต็อกแล้ว</span>
                      )}
                    </td>

                    <td className="text-right font-semibold text-slate-900 bv2-num whitespace-nowrap">
                      ฿ {formatMoney(netTotal)}
                    </td>

                    <td className="text-slate-600 bv2-num whitespace-nowrap">
                      {dateLabel}
                    </td>

                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11.5px] font-semibold border leading-tight ${courierInfo.badgeClass}`}
                        >
                          {courierInfo.label}
                        </span>
                        {trackingNum ? (
                          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-mono font-medium max-w-[180px]">
                            <Package size={11} className="text-teal-600 shrink-0" />
                            <span className="truncate">{trackingNum}</span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyRowTracking(e, rowKey, trackingNum)}
                              title="คัดลอกเลขพัสดุ"
                              aria-label="คัดลอกเลขพัสดุ"
                              className="p-0.5 rounded hover:bg-teal-100 text-teal-700 cursor-pointer shrink-0"
                            >
                              {isCopiedRow ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                            </button>
                          </div>
                        ) : courierInfo.isDelivery ? (
                          <span className="text-[11px] text-slate-400">รอเลขพัสดุ</span>
                        ) : null}
                        {paymentRef && paymentRef !== trackingNum && (
                          <div className="text-[11px] text-slate-400 bv2-num">{paymentRef}</div>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="font-medium text-slate-900 max-w-[240px] truncate">
                        {customerName}
                      </div>
                      <div className="text-[11.5px] text-slate-500 bv2-num">{customerPhone}</div>
                    </td>

                    <td className="text-slate-700 whitespace-nowrap">{bankLabel}</td>

                    <td>
                      {staffNick ? (
                        <span className="text-slate-700">{staffNick}</span>
                      ) : (
                        <span className="text-amber-600 font-medium text-[12.5px]">
                          ยังไม่ตรวจสอบ
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>

        {isDatePaginated && (currentPage > 1 || hasNextPage) && (
          <div className="flex items-center justify-between gap-3 mt-3 px-1 text-[12.5px] text-slate-600">
            <span className="bv2-num">
              หน้า <strong>{currentPage}</strong> • แสดง {sortedRows.length} รายการ (จำกัดหน้าละ 100 รายการ)
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevPage}
                disabled={currentPage <= 1 || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft size={14} />
                หน้าก่อนหน้า
              </button>
              <button
                type="button"
                onClick={onNextPage}
                disabled={!hasNextPage || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                หน้าถัดไป
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
