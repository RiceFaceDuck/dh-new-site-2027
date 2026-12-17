import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Globe,
  Package,
  Plus,
  RefreshCw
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
import {
  DEFAULT_ADVANCED_FILTERS,
  applyBillingV2AdvancedFilters,
  computeBillingV2PresetCounts,
  extractDynamicFilterOptions,
  parseSmartQuery
} from '../utils/billingV2SmartSearch';
import BillingV2SearchToolbar from './BillingV2SearchToolbar';
import { HighlightText } from './form/HighlightMatch';

function buildSuggestedReceiptId(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return null;
  const yy = String(new Date().getFullYear()).slice(-2);
  if (/^\d{1,5}$/.test(q)) {
    return `DH-${yy}-${q.padStart(4, '0')}`;
  }
  const shortMatch = q.match(/^(\d{2})-(\d{1,5})$/);
  if (shortMatch) {
    return `DH-${shortMatch[1]}-${shortMatch[2].padStart(4, '0')}`;
  }
  const fullMatch = q.match(/^dh-?(\d{2})-?(\d{1,5})$/i);
  if (fullMatch) {
    return `DH-${fullMatch[1]}-${fullMatch[2].padStart(4, '0')}`;
  }
  return null;
}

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
  smartQueryText: controlledSmartQueryText,
  onChangeSmartQuery: controlledOnChangeSmartQuery,
  advancedFilters: controlledAdvancedFilters,
  setAdvancedFilters: controlledSetAdvancedFilters,
  dynamicOptions: controlledDynamicOptions,
  presetCounts: controlledPresetCounts,
  parsedQuery: controlledParsedQuery,
  advancedResult: controlledAdvancedResult,
  onResetAllFilters: controlledOnResetAllFilters,
  currentPage = 1,
  hasNextPage = false,
  isDatePaginated = false,
  onNextPage,
  onPrevPage,
  onRefresh,
  onNewBill,
  onSelectOrder,
  onEditOrder,
  tempDrafts = [],
  onRecoverTemp,
  onDeleteTemp,
  onClearAllTemps
}) {
  const [localPeriodPreset, setLocalPeriodPreset] = useState('recent'); // 'recent' | 'today' | 'month' | 'custom'
  const periodPreset = controlledPeriodPreset ?? localPeriodPreset;
  const setPeriodPreset = setControlledPeriodPreset ?? setLocalPeriodPreset;
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(() => dateRange?.start || getTodayIsoDate());
  const [draftEnd, setDraftEnd] = useState(() => dateRange?.end || getTodayIsoDate());
  const [copiedTrackingOrderId, setCopiedTrackingOrderId] = useState(null);
  const [localSmartQueryText, setLocalSmartQueryText] = useState(() => searchQuery || '');
  const [localAdvancedFilters, setLocalAdvancedFilters] = useState(DEFAULT_ADVANCED_FILTERS);
  const smartQueryText = controlledSmartQueryText ?? localSmartQueryText;
  const advancedFilters = controlledAdvancedFilters ?? localAdvancedFilters;
  const setAdvancedFilters = controlledSetAdvancedFilters ?? setLocalAdvancedFilters;
  const datePickerRef = useRef(null);
  const copyTrackingTimerRef = useRef(null);

  const localDynamicOptions = useMemo(() => extractDynamicFilterOptions(orders), [orders]);
  const dynamicOptions = controlledDynamicOptions ?? localDynamicOptions;
  const localPresetCounts = useMemo(() => computeBillingV2PresetCounts(orders), [orders]);
  const presetCounts = controlledPresetCounts ?? localPresetCounts;
  const localParsedQuery = useMemo(
    () => parseSmartQuery(smartQueryText, dynamicOptions.staffList, dynamicOptions.banks),
    [smartQueryText, dynamicOptions.staffList, dynamicOptions.banks]
  );
  const parsedQuery = controlledParsedQuery ?? localParsedQuery;
  const highlightTerms = useMemo(
    () => (parsedQuery?.freeTokens || []).filter((t) => t && t.length >= 2),
    [parsedQuery?.freeTokens]
  );
  const suggestedReceiptId = useMemo(
    () => buildSuggestedReceiptId(smartQueryText),
    [smartQueryText]
  );

  const handleChangeSmartQuery =
    controlledOnChangeSmartQuery ??
    ((nextText) => {
      setLocalSmartQueryText(nextText);
      const nextParsed = parseSmartQuery(nextText, dynamicOptions.staffList, dynamicOptions.banks);
      setSearchQuery(nextParsed.freeTokens.join(' '));
    });

  const handleResetAllFilters =
    controlledOnResetAllFilters ??
    (() => {
      setLocalSmartQueryText('');
      setSearchQuery('');
      setLocalAdvancedFilters(DEFAULT_ADVANCED_FILTERS);
    });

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

  const localAdvancedResult = useMemo(
    () => applyBillingV2AdvancedFilters(filteredOrders, advancedFilters, parsedQuery),
    [filteredOrders, advancedFilters, parsedQuery]
  );
  const advancedResult = controlledAdvancedResult ?? localAdvancedResult;

  const sortedRows = useMemo(() => {
    const list = [...(advancedResult.rows || [])];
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
  }, [advancedResult.rows, sortOrder]);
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
    <div
      className="flex flex-col flex-1 min-h-0 bg-[var(--bv2-canvas)]"
      style={{ '--bv2-canvas': '#cfd9e8' }}
    >
      {/* Unified 2-Row Command Header & Filter Toolbar */}
      <BillingV2SearchToolbar
        loading={loading}
        onRefresh={onRefresh}
        onNewBill={onNewBill}
        filterTabs={filterTabs}
        filter={filter}
        setFilter={setFilter}
        periodPreset={periodPreset}
        customDateLabel={customDateLabel}
        datePickerOpen={datePickerOpen}
        datePickerRef={datePickerRef}
        draftStart={draftStart}
        draftEnd={draftEnd}
        setDraftStart={setDraftStart}
        setDraftEnd={setDraftEnd}
        onOpenDatePicker={handleOpenDatePicker}
        onCloseDatePicker={() => setDatePickerOpen(false)}
        onApplyCustomDate={handleApplyCustomDate}
        onSelectPeriod={handleSelectPeriod}
        smartQueryText={smartQueryText}
        onChangeSmartQuery={handleChangeSmartQuery}
        isSearching={isSearching}
        onTriggerServerSearch={onTriggerServerSearch}
        advancedFilters={advancedFilters}
        setAdvancedFilters={setAdvancedFilters}
        parsedQuery={parsedQuery}
        dynamicOptions={dynamicOptions}
        presetCounts={presetCounts}
        effective={advancedResult.effective}
        resultCount={advancedResult.count}
        resultTotalAmount={advancedResult.totalAmount}
        onResetAll={handleResetAllFilters}
        tempDrafts={tempDrafts}
        onRecoverTemp={onRecoverTemp}
        onDeleteTemp={onDeleteTemp}
        onClearAllTemps={onClearAllTemps}
      />

      {/* Full-Width Zoho Ledger Table on Elevated Sheet */}
      <div className="flex-1 flex flex-col min-h-0 p-4 sm:px-6">
        <div className="bv2-sheet bv2-sheet-scroll">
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
                    <div className="mt-1.5 px-4 py-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-slate-700 text-[13px] max-w-lg leading-relaxed shadow-xs">
                      <span className="mr-1.5" aria-hidden="true">⚠️</span>
                      <strong className="text-red-600">หากเป็นใบเสร็จเก่า</strong> กรุณาใส่
                      <span className="text-red-600 font-semibold">เลขที่ใบเสร็จแบบเต็ม</span> เช่น{' '}
                      <code className="px-1.5 py-0.5 rounded bg-white border border-amber-300 font-semibold text-slate-900 bv2-num">
                        DH-XX-XXXX
                      </code>{' '}
                      แล้วกด <span className="text-red-600 font-semibold">Enter</span> เพื่อค้นหาจากระบบทั้งหมด
                    </div>
                    {suggestedReceiptId && (
                      <div className="mt-1 flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50/90 border border-blue-200 text-[13px] text-slate-700 max-w-lg">
                        <span>
                          คุณกำลังจะหาใบเสร็จ{' '}
                          <strong className="text-blue-800 bv2-num">{suggestedReceiptId}</strong>{' '}
                          ใช่หรือไม่?
                        </span>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12.5px] font-semibold shadow-xs transition-colors cursor-pointer"
                          onClick={() => {
                            handleChangeSmartQuery(suggestedReceiptId);
                            if (typeof onTriggerServerSearch === 'function') {
                              onTriggerServerSearch(suggestedReceiptId);
                            }
                          }}
                        >
                          ค้นหา {suggestedReceiptId} ทันที
                        </button>
                      </div>
                    )}
                    {(filter !== 'All' || smartQueryText || periodPreset !== 'recent' || advancedResult.count !== filteredOrders.length) && (
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-secondary bv2-btn-sm mt-1"
                        onClick={() => {
                          setFilter('All');
                          handleResetAllFilters();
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
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-blue-600 font-semibold bv2-num whitespace-nowrap">
                          <HighlightText text={orderId} strongTerms={highlightTerms} />
                        </span>
                        {fromWeb && (
                          <span
                            title="ออเดอร์สั่งซื้อจากหน้าเว็บไซต์"
                            className="inline-flex items-center gap-1 px-2 py-[3.5px] rounded-[5px] bg-[#0369a1] text-white text-[10.5px] font-semibold tracking-wide leading-none shrink-0"
                          >
                            <Globe size={11} strokeWidth={2.4} />
                            หน้าเว็บ
                          </span>
                        )}
                        {needsTax && (
                          <span
                            title="บิลมี VAT 7% / ใบกำกับภาษี"
                            className="inline-flex items-center gap-1 px-2 py-[3.5px] rounded-[5px] bg-[#4338ca] text-white text-[10.5px] font-semibold tracking-wide leading-none shrink-0"
                          >
                            <FileText size={11} strokeWidth={2.4} />
                            VAT 7%
                          </span>
                        )}
                      </div>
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
                            <span className="truncate">
                              <HighlightText text={trackingNum} strongTerms={highlightTerms} />
                            </span>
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
                        ) : courierInfo.isDelivery && statusInfo.key === 'paid' ? (
                          <span className="text-[11px] text-slate-400">รอเลขพัสดุ</span>
                        ) : null}
                        {paymentRef && paymentRef !== trackingNum && (
                          <div className="text-[11px] text-slate-400 bv2-num">{paymentRef}</div>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="font-medium text-slate-900 max-w-[240px] truncate">
                        <HighlightText text={customerName} strongTerms={highlightTerms} />
                      </div>
                      <div className="text-[11.5px] text-slate-500 bv2-num">
                        <HighlightText text={customerPhone} strongTerms={highlightTerms} />
                      </div>
                    </td>

                    <td className="text-slate-700 whitespace-nowrap">{bankLabel}</td>

                    <td>
                      {staffNick ? (
                        <span className="text-slate-700">
                          <HighlightText text={staffNick} strongTerms={highlightTerms} />
                        </span>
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
          <div className="flex items-center justify-between gap-3 mt-3 px-1 text-[12.5px] text-slate-600 shrink-0">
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
