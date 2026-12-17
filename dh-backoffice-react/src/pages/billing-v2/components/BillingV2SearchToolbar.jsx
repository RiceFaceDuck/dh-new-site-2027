import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X
} from 'lucide-react';
import { formatMoney, getTodayIsoDate } from '../utils/billingV2Formatters';
import BillingV2TempRecoveryButton from './BillingV2TempRecoveryButton';

const RECENT_SEARCHES_KEY = 'dh_bv2_recent_searches_v1';

const QUICK_EXAMPLES = [
  { query: 'SCB >1000 รอพัสดุ', desc: 'โอน SCB ยอดตั้งแต่ 1,000 ที่ยังรอเลขพัสดุ' },
  { query: 'KEX รอพัสดุ', desc: 'บิลส่ง KEX ที่ยังไม่ได้ยิงเลขพัสดุ' },
  { query: '500-2000 ภาษี', desc: 'ยอด 500–2,000 บาท ออกใบกำกับภาษี' },
  { query: 'เครดิต', desc: 'บิลเครดิตค้างจ่ายทั้งหมด' }
];

function loadRecentSearches() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentSearches(list) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // ignore storage errors
  }
}

export default function BillingV2SearchToolbar({
  loading,
  onRefresh,
  onNewBill,
  filterTabs,
  filter,
  setFilter,
  periodPreset,
  customDateLabel,
  datePickerOpen,
  datePickerRef,
  draftStart,
  draftEnd,
  setDraftStart,
  setDraftEnd,
  onOpenDatePicker,
  onCloseDatePicker,
  onApplyCustomDate,
  onSelectPeriod,
  smartQueryText,
  onChangeSmartQuery,
  isSearching,
  onTriggerServerSearch,
  advancedFilters,
  setAdvancedFilters,
  parsedQuery,
  dynamicOptions,
  presetCounts,
  effective,
  resultCount,
  resultTotalAmount,
  onResetAll,
  tempDrafts = [],
  onRecoverTemp,
  onDeleteTemp,
  onClearAllTemps
}) {
  const [omniboxOpen, setOmniboxOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [showZeroPresets, setShowZeroPresets] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => loadRecentSearches());

  const omniboxRef = useRef(null);
  const searchWrapRef = useRef(null);
  const popoverWrapRef = useRef(null);

  // Keyboard shortcuts: '/' focuses omnibox, 'Escape' closes dropdown/popover
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = String(e.target?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        omniboxRef.current?.focus();
        setOmniboxOpen(true);
      } else if (e.key === 'Escape') {
        setOmniboxOpen(false);
        setPopoverOpen(false);
        omniboxRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click closes omnibox dropdown & filter popover
  useEffect(() => {
    const onMouseDown = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setOmniboxOpen(false);
      }
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const commitRecentSearch = (val) => {
    const trimmed = String(val || '').trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const next = [trimmed, ...prev.filter((x) => x !== trimmed)].slice(0, 5);
      saveRecentSearches(next);
      return next;
    });
  };

  const applyQuickQuery = (q) => {
    onChangeSmartQuery(q);
    commitRecentSearch(q);
    setOmniboxOpen(false);
  };

  const togglePreset = (presetId) => {
    if (presetId === 'pending_tracking' && advancedFilters.trackingState !== 'pending') {
      if (filter === 'Draft' || filter === 'Cancelled') {
        setFilter('All');
      }
    } else if (presetId === 'pending_payment' && !advancedFilters.pendingPaymentOnly) {
      if (filter === 'Paid' || filter === 'Cancelled') {
        setFilter('All');
      }
    }

    setAdvancedFilters((prev) => {
      if (presetId === 'pending_tracking') {
        return { ...prev, trackingState: prev.trackingState === 'pending' ? 'All' : 'pending' };
      }
      if (presetId === 'pending_payment') {
        return { ...prev, pendingPaymentOnly: !prev.pendingPaymentOnly };
      }
      if (presetId === 'web_orders') {
        return { ...prev, channel: prev.channel === 'storefront' ? 'All' : 'storefront' };
      }
      if (presetId === 'credit_bills') {
        return { ...prev, creditOnly: !prev.creditOnly };
      }
      if (presetId === 'tax_invoice') {
        return { ...prev, taxOnly: !prev.taxOnly };
      }
      return prev;
    });
  };

  const smartPresets = [
    {
      id: 'pending_tracking',
      label: 'รอเลขพัสดุ',
      count: presetCounts.pending_tracking,
      active: effective.trackingState === 'pending',
      icon: Package,
      iconColor: 'text-amber-600',
      activeCls: 'bg-amber-600 text-white shadow-sm'
    },
    {
      id: 'pending_payment',
      label: 'รอตรวจสลิป',
      count: presetCounts.pending_payment,
      active: effective.pendingPaymentOnly,
      icon: Clock,
      iconColor: 'text-orange-600',
      activeCls: 'bg-orange-600 text-white shadow-sm'
    },
    {
      id: 'web_orders',
      label: 'ออเดอร์หน้าเว็บ',
      count: presetCounts.web_orders,
      active: effective.channel === 'storefront',
      icon: Globe,
      iconColor: 'text-sky-600',
      activeCls: 'bg-sky-600 text-white shadow-sm'
    },
    {
      id: 'credit_bills',
      label: 'บิลเครดิต',
      count: presetCounts.credit_bills,
      active: effective.creditOnly,
      icon: Wallet,
      iconColor: 'text-indigo-600',
      activeCls: 'bg-indigo-600 text-white shadow-sm'
    },
    {
      id: 'tax_invoice',
      label: 'ใบกำกับภาษี',
      count: presetCounts.tax_invoice,
      active: effective.taxOnly,
      icon: FileText,
      iconColor: 'text-emerald-600',
      activeCls: 'bg-emerald-600 text-white shadow-sm'
    }
  ];

  const manualFilterCount = useMemo(() => {
    let n = 0;
    if (advancedFilters.bank !== 'All') n += 1;
    if (advancedFilters.courier !== 'All') n += 1;
    if (advancedFilters.trackingState !== 'All') n += 1;
    if (advancedFilters.fulfillment !== 'All') n += 1;
    if (advancedFilters.channel !== 'All') n += 1;
    if (advancedFilters.staff !== 'All') n += 1;
    if (advancedFilters.taxOnly) n += 1;
    if (advancedFilters.creditOnly) n += 1;
    if (advancedFilters.pendingPaymentOnly) n += 1;
    if (advancedFilters.minAmount !== '' || advancedFilters.maxAmount !== '') n += 1;
    return n;
  }, [advancedFilters]);

  const activeChips = useMemo(() => {
    const chips = [];
    const removeRawToken = (rawToken) => {
      const targetLow = String(rawToken || '').toLowerCase();
      const next = String(smartQueryText || '')
        .split(/\s+/)
        .filter((t) => t && t.toLowerCase() !== targetLow)
        .join(' ');
      onChangeSmartQuery(next);
    };

    for (const tok of parsedQuery.detectedTokens) {
      chips.push({
        id: `auto-${tok.key}-${tok.rawToken}`,
        label: tok.label,
        isAuto: true,
        onRemove: () => removeRawToken(tok.rawToken)
      });
    }
    for (const ft of parsedQuery.freeTokens) {
      chips.push({
        id: `free-${ft}`,
        label: `คำค้น: "${ft}"`,
        isAuto: false,
        onRemove: () => removeRawToken(ft)
      });
    }

    if (advancedFilters.bank !== 'All') {
      chips.push({
        id: 'f-bank',
        label: `ชำระ: ${advancedFilters.bank}`,
        onRemove: () => setAdvancedFilters((p) => ({ ...p, bank: 'All' }))
      });
    }
    if (advancedFilters.trackingState !== 'All') {
      chips.push({
        id: 'f-tracking',
        label: advancedFilters.trackingState === 'pending' ? 'พัสดุ: รอเลขพัสดุ' : 'พัสดุ: มีเลขแล้ว',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, trackingState: 'All' }))
      });
    }
    if (advancedFilters.fulfillment !== 'All') {
      chips.push({
        id: 'f-fulfill',
        label: advancedFilters.fulfillment === 'StorePickup' ? 'จัดส่ง: รับหน้าร้าน' : 'จัดส่ง: ขนส่ง',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, fulfillment: 'All' }))
      });
    }
    if (advancedFilters.courier !== 'All') {
      chips.push({
        id: 'f-courier',
        label: `ขนส่ง: ${advancedFilters.courier}`,
        onRemove: () => setAdvancedFilters((p) => ({ ...p, courier: 'All' }))
      });
    }
    if (advancedFilters.channel !== 'All') {
      chips.push({
        id: 'f-channel',
        label: advancedFilters.channel === 'storefront' ? 'ช่องทาง: หน้าเว็บ' : 'ช่องทาง: POS',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, channel: 'All' }))
      });
    }
    if (advancedFilters.staff !== 'All') {
      chips.push({
        id: 'f-staff',
        label: `พนักงาน: ${advancedFilters.staff}`,
        onRemove: () => setAdvancedFilters((p) => ({ ...p, staff: 'All' }))
      });
    }
    if (advancedFilters.pendingPaymentOnly) {
      chips.push({
        id: 'f-pending-pay',
        label: 'รอตรวจสลิป',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, pendingPaymentOnly: false }))
      });
    }
    if (advancedFilters.taxOnly) {
      chips.push({
        id: 'f-tax',
        label: 'ใบกำกับภาษี',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, taxOnly: false }))
      });
    }
    if (advancedFilters.creditOnly) {
      chips.push({
        id: 'f-credit',
        label: 'บิลเครดิต',
        onRemove: () => setAdvancedFilters((p) => ({ ...p, creditOnly: false }))
      });
    }
    if (advancedFilters.minAmount !== '' || advancedFilters.maxAmount !== '') {
      const minStr = advancedFilters.minAmount !== '' ? `฿${Number(advancedFilters.minAmount).toLocaleString()}` : '0';
      const maxStr = advancedFilters.maxAmount !== '' ? `฿${Number(advancedFilters.maxAmount).toLocaleString()}` : 'ไม่จำกัด';
      chips.push({
        id: 'f-amount',
        label: `ยอดเงิน: ${minStr} – ${maxStr}`,
        onRemove: () => setAdvancedFilters((p) => ({ ...p, minAmount: '', maxAmount: '' }))
      });
    }
    return chips;
  }, [advancedFilters, onChangeSmartQuery, parsedQuery, setAdvancedFilters, smartQueryText]);

  const hasAnyAdvancedActive = activeChips.length > 0;
  const hasZeroPresets = smartPresets.some((p) => p.count === 0);
  const visiblePresets = showZeroPresets
    ? smartPresets
    : smartPresets.filter((p) => p.count > 0 || p.active);

  return (
    <>
      {/* Row 1: Solid Navy Topbar + Integrated Smart Omnibox + Actions */}
      <div className="bv2-page-topbar flex items-center justify-between gap-4 px-7 py-2.5 shrink-0 flex-wrap relative z-40">
        <div className="flex items-center gap-2.5 shrink-0">
          <h1 className="text-[18px] font-semibold text-white tracking-tight">
            ใบเสร็จการขาย
          </h1>
          <span className="px-2.5 py-0.5 rounded-[6px] bg-white/15 text-white text-[12.5px] bv2-num font-semibold">
            พบ {resultCount} บิล • ฿{formatMoney(resultTotalAmount)}
          </span>
        </div>

        {/* Center: Smart Omnibox */}
        <div ref={searchWrapRef} className="relative flex-1 max-w-[480px] min-w-[260px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
          />
          <input
            ref={omniboxRef}
            type="text"
            value={smartQueryText}
            onFocus={() => setOmniboxOpen(true)}
            onChange={(e) => {
              onChangeSmartQuery(e.target.value);
              setOmniboxOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setOmniboxOpen(false);
                omniboxRef.current?.blur();
              } else if (e.key === 'Enter') {
                commitRecentSearch(smartQueryText);
                setOmniboxOpen(false);
                if (typeof onTriggerServerSearch === 'function' && parsedQuery.freeTokens.length > 0) {
                  onTriggerServerSearch();
                }
              }
            }}
            placeholder="ค้นหาอัจฉริยะ: GRAB, SCB >1000, รอพัสดุ, SKU..."
            className="w-full h-8.5 pl-9 pr-14 rounded-[6px] bg-white text-[13px] text-slate-900 placeholder:text-slate-500 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isSearching && (
              <span className="text-[11px] text-blue-600 font-medium">ค้นหา...</span>
            )}
            {smartQueryText ? (
              <button
                type="button"
                onClick={() => onChangeSmartQuery('')}
                className="p-0.5 rounded-[4px] text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 cursor-pointer"
                title="ล้างคำค้น"
              >
                <X size={14} />
              </button>
            ) : (
              <kbd className="px-1.5 py-0.5 rounded-[4px] bg-slate-200 text-slate-700 text-[10.5px] font-mono font-semibold">
                /
              </kbd>
            )}
          </div>

          {omniboxOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 rounded-[10px] bg-white ring-1 ring-slate-300 shadow-2xl z-50 overflow-hidden">
              <div className="px-3.5 py-1.5 bg-[#0f172a] text-slate-200 text-[11px] font-medium flex items-center justify-between">
                <span>พิมพ์ผสมได้: ธนาคาร + ยอด (&gt;1000) + รอพัสดุ + ชื่อ/SKU</span>
                <span className="text-slate-400 font-mono">ESC ปิด</span>
              </div>

              {parsedQuery.detectedTokens.length > 0 && (
                <div className="px-3.5 py-2.5 bg-blue-50 border-b border-slate-200">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-800 mb-1.5">
                    <Sparkles size={12} />
                    <span>ระบบจับเงื่อนไขอัตโนมัติ ({parsedQuery.detectedTokens.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {parsedQuery.detectedTokens.map((tok, idx) => (
                      <span
                        key={`${tok.key}-${idx}`}
                        className="px-2 py-0.5 rounded-[4px] bg-blue-600 text-white text-[11.5px] font-medium"
                      >
                        {tok.label}
                      </span>
                    ))}
                    {parsedQuery.freeTokens.map((ft, idx) => (
                      <span
                        key={`free-${idx}`}
                        className="px-2 py-0.5 rounded-[4px] bg-slate-800 text-white text-[11.5px]"
                      >
                        คำค้น: {ft}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-2.5 border-b border-slate-200">
                <div className="px-1.5 pb-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  ลองพิมพ์ผสมได้ทันที
                </div>
                <div className="space-y-0.5">
                  {QUICK_EXAMPLES.map((ex) => (
                    <button
                      key={ex.query}
                      type="button"
                      onClick={() => applyQuickQuery(ex.query)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[6px] text-left hover:bg-blue-50 cursor-pointer transition-colors"
                    >
                      <span className="text-[12.5px] font-semibold text-blue-700 bv2-num">
                        {ex.query}
                      </span>
                      <span className="text-[11.5px] text-slate-600 truncate">{ex.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {recentSearches.length > 0 && (
                <div className="p-2.5 bg-[#f1f5f9]">
                  <div className="flex items-center justify-between px-1.5 pb-1">
                    <span className="text-[11px] font-semibold text-slate-500">ค้นหาล่าสุด</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecentSearches([]);
                        saveRecentSearches([]);
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      ล้างประวัติ
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap px-1">
                    {recentSearches.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => applyQuickQuery(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-white text-[12px] text-slate-800 hover:text-blue-700 shadow-xs cursor-pointer"
                      >
                        <Clock size={11} className="text-slate-500" />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <BillingV2TempRecoveryButton
            tempDrafts={tempDrafts}
            onRecoverTemp={onRecoverTemp}
            onDeleteTemp={onDeleteTemp}
            onClearAllTemps={onClearAllTemps}
          />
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

      {/* Row 2: Single Unified Filter Bar (Status Tabs + Presets | Period + Advanced Filter Trigger) */}
      <div className="bg-[#d8e2f0] border-b border-slate-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] px-7 py-2 shrink-0 relative z-30">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {/* Left: Status Tabs + Divider + Actionable Quick Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-0.5 bg-[#eef3fa] rounded-[6px] p-0.5" role="tablist">
              {filterTabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-[5px] text-[12.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-blue-700 shadow-xs font-semibold'
                        : 'text-slate-700 hover:bg-white/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="h-5 w-px bg-slate-400/50 mx-0.5 hidden sm:inline-block" />

            {visiblePresets.map((preset) => {
              const Icon = preset.icon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => togglePreset(preset.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    preset.active
                      ? preset.activeCls
                      : 'bg-[#eef3fa] text-slate-800 hover:bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  <Icon
                    size={12}
                    className={preset.active ? 'text-white' : preset.iconColor}
                  />
                  <span>{preset.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-[4px] text-[11px] bv2-num font-semibold ${
                      preset.active
                        ? 'bg-black/20 text-white'
                        : 'bg-slate-800/10 text-slate-800'
                    }`}
                  >
                    {preset.count}
                  </span>
                </button>
              );
            })}

            {hasZeroPresets && (
              <button
                type="button"
                onClick={() => setShowZeroPresets((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] text-slate-600 hover:bg-white/60 cursor-pointer"
                title="ซ่อน/แสดงปุ่มที่มียอดเป็น 0"
              >
                {showZeroPresets ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>{showZeroPresets ? 'ซ่อนยอด 0' : 'ทั้งหมด'}</span>
              </button>
            )}
          </div>

          {/* Right: Period Scope Selector + Obsidian Filter Trigger */}
          <div className="flex items-center gap-2 flex-wrap">
            <div
              ref={datePickerRef}
              className="relative inline-flex items-center bg-[#eef3fa] rounded-[6px] p-0.5 text-[12px] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
            >
              <button
                type="button"
                onClick={onOpenDatePicker}
                title="เลือกวันที่หรือช่วงวันที่"
                className={`px-2 py-1 rounded-[4px] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer ${
                  periodPreset === 'custom' || datePickerOpen
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-white'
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
                  onClick={() => onSelectPeriod(p.id)}
                  className={`px-2.5 py-1 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer ${
                    periodPreset === p.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}

              {datePickerOpen && (
                <div className="absolute right-0 sm:left-0 top-full mt-1.5 z-50 w-[272px] bg-white rounded-[10px] ring-1 ring-slate-300 shadow-2xl p-3 text-left">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12.5px] font-semibold text-slate-800">
                      เลือกวันที่ใบเสร็จ
                    </span>
                    <button
                      type="button"
                      onClick={onCloseDatePicker}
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
                        onClick={() => onSelectPeriod('recent')}
                        className="px-2.5 py-1 rounded-[6px] text-[12px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        ล้าง
                      </button>
                      <button
                        type="button"
                        onClick={onApplyCustomDate}
                        className="px-3 py-1 rounded-[6px] text-[12px] font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                      >
                        กรองวันที่
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Obsidian Filter Popover Trigger */}
            <div ref={popoverWrapRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setPopoverOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer shadow-sm ${
                  popoverOpen || manualFilterCount > 0
                    ? 'bg-[#0f172a] text-white ring-2 ring-blue-500/50'
                    : 'bg-[#1e293b] text-white hover:bg-[#0f172a]'
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>ตัวกรอง</span>
                {manualFilterCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-[4px] bg-blue-500 text-white text-[11px] bv2-num font-semibold">
                    {manualFilterCount}
                  </span>
                )}
              </button>

              {popoverOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-[520px] max-w-[92vw] rounded-[10px] overflow-hidden z-50 bg-[#dde6f2] ring-1 ring-slate-400/60 shadow-2xl"
                >
                  {/* Dark Obsidian Header */}
                  <div className="bg-gradient-to-r from-[#0f172a] to-[#1e293b] text-white px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13.5px] font-semibold">ตัวกรองขั้นสูง (0 Reads)</div>
                      <div className="text-[11.5px] text-slate-300 bv2-num">
                        พบ {resultCount} บิล • ยอดรวม ฿{formatMoney(resultTotalAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onResetAll}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-white/10 hover:bg-white/20 text-[11.5px] text-slate-200 cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      รีเซ็ต
                    </button>
                  </div>

                  {/* Flat-First Tonal Filter Grid */}
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[12.5px]">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        ธนาคาร / ช่องทางชำระ
                      </label>
                      <select
                        value={advancedFilters.bank}
                        onChange={(e) => setAdvancedFilters((p) => ({ ...p, bank: e.target.value }))}
                        className="w-full h-8 px-2.5 rounded-[6px] bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                      >
                        <option value="All">ทุกช่องทาง</option>
                        {dynamicOptions.banks.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        พนักงานผู้สร้างบิล
                      </label>
                      <select
                        value={advancedFilters.staff}
                        onChange={(e) => setAdvancedFilters((p) => ({ ...p, staff: e.target.value }))}
                        className="w-full h-8 px-2.5 rounded-[6px] bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                      >
                        <option value="All">พนักงานทุกคน</option>
                        {dynamicOptions.staffList.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        การจัดส่ง & เลขพัสดุ
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={advancedFilters.fulfillment}
                          onChange={(e) => setAdvancedFilters((p) => ({ ...p, fulfillment: e.target.value }))}
                          className="w-1/2 h-8 px-2 rounded-[6px] bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none"
                        >
                          <option value="All">ทุกแบบ</option>
                          <option value="Delivery">ส่งพัสดุ</option>
                          <option value="StorePickup">รับหน้าร้าน</option>
                        </select>
                        <select
                          value={advancedFilters.trackingState}
                          onChange={(e) => setAdvancedFilters((p) => ({ ...p, trackingState: e.target.value }))}
                          className="w-1/2 h-8 px-2 rounded-[6px] bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none"
                        >
                          <option value="All">พัสดุทั้งหมด</option>
                          <option value="pending">รอเลขพัสดุ</option>
                          <option value="has_tracking">มีเลขแล้ว</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        ขนส่ง
                      </label>
                      <select
                        value={advancedFilters.courier}
                        onChange={(e) => setAdvancedFilters((p) => ({ ...p, courier: e.target.value }))}
                        className="w-full h-8 px-2.5 rounded-[6px] bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none"
                      >
                        <option value="All">ทุกขนส่ง</option>
                        {dynamicOptions.couriers.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                        ช่วงยอดเงินสุทธิ (บาท)
                      </label>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                          <input
                            type="number"
                            placeholder="ขั้นต่ำ"
                            value={advancedFilters.minAmount}
                            onChange={(e) => setAdvancedFilters((p) => ({ ...p, minAmount: e.target.value }))}
                            className="w-1/2 h-8 px-2.5 rounded-[6px] bg-white text-slate-900 bv2-num shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none"
                          />
                          <span className="text-slate-600">–</span>
                          <input
                            type="number"
                            placeholder="สูงสุด"
                            value={advancedFilters.maxAmount}
                            onChange={(e) => setAdvancedFilters((p) => ({ ...p, maxAmount: e.target.value }))}
                            className="w-1/2 h-8 px-2.5 rounded-[6px] bg-white text-slate-900 bv2-num shadow-[0_1px_2px_rgba(15,23,42,0.10)] focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          {[
                            { label: '<500', min: '', max: '499' },
                            { label: '500–2,000', min: '500', max: '2000' },
                            { label: '>2,000', min: '2001', max: '' }
                          ].map((rng) => (
                            <button
                              key={rng.label}
                              type="button"
                              onClick={() =>
                                setAdvancedFilters((p) => ({ ...p, minAmount: rng.min, maxAmount: rng.max }))
                              }
                              className="px-2 py-1 rounded-[4px] bg-slate-800/10 hover:bg-slate-800/20 text-[11px] text-slate-800 font-medium bv2-num cursor-pointer"
                            >
                              {rng.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-between gap-2 flex-wrap pt-1">
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'All', label: 'ทุกช่องทาง' },
                          { id: 'pos', label: 'หน้าร้าน POS' },
                          { id: 'storefront', label: 'หน้าเว็บ' }
                        ].map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setAdvancedFilters((p) => ({ ...p, channel: ch.id }))}
                            className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                              advancedFilters.channel === ch.id
                                ? 'bg-[#0f172a] text-white shadow-sm'
                                : 'bg-white text-slate-800 hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.10)]'
                            }`}
                          >
                            {ch.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[12px] font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={advancedFilters.taxOnly}
                            onChange={(e) => setAdvancedFilters((p) => ({ ...p, taxOnly: e.target.checked }))}
                            className="rounded accent-blue-600"
                          />
                          ใบกำกับภาษี
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[12px] font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={advancedFilters.creditOnly}
                            onChange={(e) => setAdvancedFilters((p) => ({ ...p, creditOnly: e.target.checked }))}
                            className="rounded accent-blue-600"
                          />
                          บิลเครดิต
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#cfd9e8] px-4 py-2.5 flex items-center justify-between border-t border-slate-400/40">
                    <button
                      type="button"
                      onClick={onResetAll}
                      className="text-[12.5px] font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                    >
                      ล้างทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => setPopoverOpen(false)}
                      className="px-4 py-1.5 rounded-[6px] bg-blue-600 hover:bg-blue-700 text-white text-[12.5px] font-semibold bv2-num shadow-sm cursor-pointer"
                    >
                      ดู {resultCount} บิล
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Slim Active Chips Strip (only appears when search/filters are active) */}
        {hasAnyAdvancedActive && (
          <div className="flex items-center gap-1.5 flex-wrap mt-1.5 pt-1.5 border-t border-slate-400/30">
            {activeChips.map((chip) => (
              <span
                key={chip.id}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11.5px] font-medium shadow-xs ${
                  chip.isAuto ? 'bg-blue-600 text-white' : 'bg-[#1e293b] text-white'
                }`}
              >
                {chip.isAuto && <Sparkles size={10} className="text-blue-200" />}
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="p-0.5 rounded-[4px] hover:bg-white/20 cursor-pointer"
                  aria-label={`ลบตัวกรอง ${chip.label}`}
                >
                  <X size={10} />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-700 hover:text-slate-950 ml-1 cursor-pointer"
            >
              <RotateCcw size={11} />
              ล้างทั้งหมด
            </button>
          </div>
        )}
      </div>
    </>
  );
}
