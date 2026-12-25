import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Lock, RefreshCw, RotateCcw, Search, Settings, UserPlus, X } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { formatMoney, SHIPPING_METHOD_OPTIONS } from '../../utils/billingV2Formatters';
import { buildCustomerSearchIndex, filterCustomersSmart, getCustomerHighlightTerms } from '../../utils/customerSearchMatcher';
import { HighlightText, HighlightPhone } from './HighlightMatch';
import CustomerBadgeCard from './CustomerBadgeCard';

const MAX_VALID_FUTURE_MS = 86_400_000;

function formatShortLastOrder(rawDate) {
  if (!rawDate) return '';
  let ms = 0;
  if (typeof rawDate === 'number') ms = rawDate;
  else if (typeof rawDate?.toMillis === 'function') ms = rawDate.toMillis();
  else if (typeof rawDate?.seconds === 'number') ms = rawDate.seconds * 1000;
  else {
    const parsed = Date.parse(String(rawDate));
    if (!Number.isNaN(parsed)) ms = parsed;
  }
  if (!ms || ms <= 0 || ms > Date.now() + MAX_VALID_FUTURE_MS) return '';
  try {
    return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }).format(new Date(ms));
  } catch {
    return '';
  }
}

const formatRoleOptionLabel = (name) => {
  const clean = String(name || '').trim();
  if (!clean || clean.toLowerCase() === 'member / general') return 'ลูกค้าทั่วไป';
  return clean;
};

const resolveCanonicalRoleValue = (rawRole, roleOptions = []) => {
  const clean = String(rawRole || '').trim();
  if (!clean) return '';
  const directMatch = (roleOptions || []).find((r) => r.name === clean || r.id === clean);
  if (directMatch) return directMatch.name || directMatch.id;

  const lower = clean.toLowerCase();
  const findOpt = (pred) => (roleOptions || []).find(pred);

  if (['customer', 'general', 'member', 'member / general', 'ลูกค้าทั่วไป'].includes(lower)) {
    const m = findOpt((r) => r.id === 'member' || String(r.name || '').toLowerCase() === 'member / general');
    return m ? (m.name || m.id) : 'Member / General';
  }
  if (['ร้านช่าง (wholesale)', 'wholesale / mechanic', 'wholesale', 'ร้านช่าง'].includes(lower) || lower.includes('ช่าง')) {
    const m = findOpt((r) => r.id === 'wholesale' || String(r.name || '').includes('ช่าง'));
    return m ? (m.name || m.id) : clean;
  }
  if (['นิติบุคคล (vip)', 'vip', 'vip enterprise partner'].includes(lower) || lower.includes('vip')) {
    const m = findOpt((r) => r.id === 'enterprise' || String(r.name || '').toLowerCase().includes('vip'));
    return m ? (m.name || m.id) : clean;
  }
  if (['ลูกค้ารายใหญ่', 'partner'].includes(lower) || lower.includes('รายใหญ่')) {
    const m = findOpt((r) => r.id === 'partner' || String(r.name || '').includes('รายใหญ่'));
    return m ? (m.name || m.id) : clean;
  }
  return clean;
};

export default function FormHeaderSection({
  draft,
  customers,
  customerInputRef,
  onSelectCustomer,
  onOpenQuickAddCustomer,
  onRefreshCustomers,
  isRefreshingCustomers = false,
  onSyncCustomersDelta,
  isSyncingCustomersDelta = false,
  roleOptions = [],
  isUpdatingCustomerRole = false,
  onChangeCustomerRole,
  onOpenEditCustomer,
  onUpdateDraft,
  onShippingChange,
  canTransferSalesperson = false,
  staffDirectory = [],
  isLoadingStaff = false,
  onLoadStaffDirectory,
  onTransferSalesperson,
  onRevertTransferSalesperson
}) {
  const [custQuery, setCustQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeOptionIdx, setActiveOptionIdx] = useState(0);
  const [staffPickerOpen, setStaffPickerOpen] = useState(false);
  const [staffQuery, setStaffQuery] = useState('');
  const blurTimerRef = useRef(null);
  const staffPickerRef = useRef(null);
  const optionRefs = useRef([]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!staffPickerOpen) return;
    const handleOutsideClick = (e) => {
      if (staffPickerRef.current && !staffPickerRef.current.contains(e.target)) {
        setStaffPickerOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setStaffPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [staffPickerOpen]);

  const filteredStaff = useMemo(() => {
    const q = (staffQuery || '').trim().toLowerCase();
    const list = Array.isArray(staffDirectory) ? staffDirectory : [];
    const sorted = [...list].sort((a, b) => {
      const nameA = a.nickname || a.displayName || a.firstName || a.email || '';
      const nameB = b.nickname || b.displayName || b.firstName || b.email || '';
      return nameA.localeCompare(nameB, 'th');
    });
    if (!q) return sorted;
    const tokens = q.split(/\s+/).filter(Boolean);
    return sorted.filter((s) => {
      const blob = [s.nickname, s.displayName, s.firstName, s.lastName, s.role, s.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((t) => blob.includes(t));
    });
  }, [staffDirectory, staffQuery]);

  const selectedCustomerName = draft.customer
    ? getCustomerDisplayName(draft.customer, '')
    : draft.walkInName || '';

  // Pre-build multi-field customer search index once per directory load
  const indexedCustomers = useMemo(
    () => buildCustomerSearchIndex(customers),
    [customers]
  );

  const filteredCustomers = useMemo(
    () => filterCustomersSmart(indexedCustomers, custQuery, 15),
    [indexedCustomers, custQuery]
  );

  const highlightTerms = useMemo(
    () => getCustomerHighlightTerms(custQuery, indexedCustomers),
    [indexedCustomers, custQuery]
  );

  // Reset active keyboard index when query or filtered results change
  useEffect(() => {
    if (!dropdownOpen) return;
    if (custQuery.trim() && filteredCustomers.length > 0) {
      setActiveOptionIdx(1);
    } else {
      setActiveOptionIdx(0);
    }
  }, [custQuery, dropdownOpen, filteredCustomers.length]);

  useEffect(() => {
    if (!dropdownOpen) return;
    optionRefs.current[activeOptionIdx]?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionIdx, dropdownOpen]);

  const currentCustomerRole = draft.customer?.role || draft.customer?.rank || '';
  const resolvedCustomerRole = useMemo(
    () => resolveCanonicalRoleValue(currentCustomerRole, roleOptions),
    [currentCustomerRole, roleOptions]
  );
  const hasCurrentRoleInOptions = useMemo(() => {
    if (!resolvedCustomerRole) return true;
    return (roleOptions || []).some(
      (r) => r.name === resolvedCustomerRole || r.id === resolvedCustomerRole
    );
  }, [resolvedCustomerRole, roleOptions]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
      <div className="space-y-3.5 max-w-[940px]">
      {/* Customer Row */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">ชื่อลูกค้า</label>

        <div className="relative">
          <input
            ref={customerInputRef}
            type="text"
            className="bv2-input pr-8"
            placeholder="พิมพ์ชื่อร้าน / เบอร์โทร / รหัสลูกค้า (F2)..."
            value={dropdownOpen ? custQuery : selectedCustomerName}
            onFocus={() => {
              if (blurTimerRef.current) {
                clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
              }
              setCustQuery(selectedCustomerName);
              setDropdownOpen(true);
            }}
            onChange={(e) => {
              setCustQuery(e.target.value);
              setDropdownOpen(true);
              if (!e.target.value.trim()) onSelectCustomer(null);
            }}
            onKeyDown={(e) => {
              const totalOptions = 1 + filteredCustomers.length;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (!dropdownOpen) {
                  setDropdownOpen(true);
                  return;
                }
                setActiveOptionIdx((prev) => (prev + 1) % totalOptions);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (!dropdownOpen) {
                  setDropdownOpen(true);
                  return;
                }
                setActiveOptionIdx((prev) => (prev - 1 + totalOptions) % totalOptions);
              } else if (e.key === 'Enter' && dropdownOpen) {
                e.preventDefault();
                if (activeOptionIdx === 0) {
                  onSelectCustomer(null, { walkInName: 'ลูกค้าทั่วไป' });
                  setDropdownOpen(false);
                } else {
                  const chosen = filteredCustomers[activeOptionIdx - 1];
                  if (chosen) {
                    onSelectCustomer(chosen);
                    setDropdownOpen(false);
                  }
                }
              } else if (e.key === 'Escape' && dropdownOpen) {
                e.preventDefault();
                setDropdownOpen(false);
              }
            }}
            onBlur={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              blurTimerRef.current = setTimeout(() => {
                blurTimerRef.current = null;
                setDropdownOpen(false);
              }, 160);
            }}
            autoComplete="off"
          />

          {(dropdownOpen ? custQuery : selectedCustomerName) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="ล้างชื่อลูกค้า"
              title="ล้างช่องค้นหาลูกค้า"
              onMouseDown={(e) => {
                e.preventDefault();
                setCustQuery('');
                onSelectCustomer(null);
                setDropdownOpen(true);
                customerInputRef?.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}

          {dropdownOpen && (
            <div className="bv2-combo-dropdown">
              <div
                ref={(el) => {
                  optionRefs.current[0] = el;
                }}
                onMouseEnter={() => setActiveOptionIdx(0)}
                className={`bv2-combo-option border-b border-slate-100 bg-slate-50/70 ${
                  activeOptionIdx === 0 ? 'is-active' : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelectCustomer(null, { walkInName: 'ลูกค้าทั่วไป' });
                  setDropdownOpen(false);
                }}
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-blue-700 truncate">
                    ลูกค้าทั่วไป (ไม่ระบุร้าน / Walk-in)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    เปิดบิลโดยไม่ผูกบัญชีร้านค้า (คงราคาส่งเริ่มต้น)
                  </div>
                </div>
              </div>
              {filteredCustomers.length === 0 ? (
                <div className="px-3 py-2.5 text-[12.5px] text-slate-500 flex items-center justify-between gap-2 flex-wrap">
                  <span>ไม่พบลูกค้าในแคช — กด &quot;+ เพิ่มลูกค้าใหม่&quot; ด้านขวา</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSyncCustomersDelta && (
                      <button
                        type="button"
                        disabled={isSyncingCustomersDelta || isRefreshingCustomers}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onSyncCustomersDelta(0);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw size={11} className={isSyncingCustomersDelta ? 'animate-spin' : ''} />
                        {isSyncingCustomersDelta ? 'กำลังซิงก์...' : 'ซิงก์ข้อมูลล่าสุด'}
                      </button>
                    )}
                    {onRefreshCustomers && (
                      <button
                        type="button"
                        disabled={isRefreshingCustomers || isSyncingCustomersDelta}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onRefreshCustomers();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11.5px] font-medium bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                      >
                        {isRefreshingCustomers ? 'กำลังโหลด...' : 'รีโหลดทั้งหมด'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                (() => { const hl = highlightTerms; return filteredCustomers.map((c, idx) => {
                  const optionIndex = idx + 1;
                  const display = getCustomerDisplayName(c, 'ไม่ระบุชื่อ');
                  const cWallet = Number(c.walletBalance ?? c.dhWallet ?? 0);
                  const cPoints = Number(c.creditPoints ?? c.totalAccumulatedPoints ?? 0);
                  const cCode = c.accountId || c.customerCode || '';
                  const lastOrderText = formatShortLastOrder(c.lastOrderDate);
                  return (
                    <div
                      key={c.uid || c.id}
                      ref={(el) => {
                        optionRefs.current[optionIndex] = el;
                      }}
                      onMouseEnter={() => setActiveOptionIdx(optionIndex)}
                      className={`bv2-combo-option ${activeOptionIdx === optionIndex ? 'is-active' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectCustomer(c);
                        setDropdownOpen(false);
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-slate-900 line-clamp-2 break-words flex items-center gap-1.5 flex-wrap">
                          <span><HighlightText text={display} strongTerms={hl.strongTerms} weakTerms={hl.weakTerms} legacyId={hl.legacyId} /></span>
                          {cCode && (
                            <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {cCode}
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-slate-500 bv2-num">
                          <HighlightPhone phone={c.phone || c.phoneNumber || '-'} digitTerms={hl.digitTerms} /> · {c.role || 'ทั่วไป'}
                          {lastOrderText ? ` · ล่าสุด ${lastOrderText}` : ''}
                        </div>
                      </div>
                      {cWallet > 0 ? (
                        <span className="text-[11.5px] font-semibold text-emerald-600 bv2-num shrink-0">
                          Wallet ฿{formatMoney(cWallet)}
                        </span>
                      ) : cPoints > 0 ? (
                        <span className="text-[11.5px] font-medium text-slate-500 bv2-num shrink-0">
                          {cPoints.toLocaleString('en-US')} pts
                        </span>
                      ) : null}
                    </div>
                  );
                }); })()
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-nowrap min-w-0">
          <button
            type="button"
            className="bv2-btn bv2-btn-soft-blue bv2-btn-sm !h-[36px] shrink-0 whitespace-nowrap"
            onClick={() => onOpenQuickAddCustomer?.(dropdownOpen ? custQuery : '')}
          >
            <UserPlus size={14} /> + เพิ่มลูกค้าใหม่
          </button>

          {draft.customer && (draft.customer.uid || draft.customer.id) && (draft.customer.uid || draft.customer.id) !== 'WALK-IN' ? (
            <select
              aria-label="ประเภทลูกค้า"
              title="กดเพื่อเปลี่ยนประเภทลูกค้า หรือสลับเป็นลูกค้าขาจร"
              disabled={isUpdatingCustomerRole}
              value={resolvedCustomerRole || 'Member / General'}
              onChange={(e) => {
                if (e.target.value === '__SWITCH_WALKIN__') {
                  onSelectCustomer(null, { walkInName: 'ลูกค้าทั่วไป' });
                  return;
                }
                onChangeCustomerRole?.(e.target.value);
              }}
              className="h-[36px] w-[150px] min-w-[120px] max-w-[165px] shrink truncate px-2 pr-6 rounded bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[12px] font-medium border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 cursor-pointer"
            >
              {!hasCurrentRoleInOptions && resolvedCustomerRole && (
                <option value={resolvedCustomerRole}>{formatRoleOptionLabel(resolvedCustomerRole)}</option>
              )}
              {(roleOptions || []).map((r) => (
                <option key={r.id || r.name} value={r.name || r.id}>
                  {formatRoleOptionLabel(r.name)}
                </option>
              ))}
              <option value="__SWITCH_WALKIN__">เปลี่ยนเป็นลูกค้าขาจร (ล้างข้อมูล ลูกค้า)</option>
            </select>
          ) : (
            <select
              aria-label="ประเภทลูกค้า"
              title="บิลลูกค้าทั่วไป (ไม่ระบุร้าน — คงโหมดราคาส่งเริ่มต้น)"
              value="WALK-IN"
              onChange={() => onSelectCustomer(null, { walkInName: 'ลูกค้าทั่วไป' })}
              className="h-[36px] w-[150px] min-w-[120px] max-w-[165px] shrink truncate px-2 pr-6 rounded bg-slate-100 text-slate-700 text-[12px] font-medium border border-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="WALK-IN">ลูกค้าทั่วไป</option>
            </select>
          )}
        </div>
      </div>

      {/* Receipt Date */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">
          วันที่ของใบเสร็จ <span className="text-red-500">*</span>
        </label>
        <input
          type="date"
          className="bv2-input bv2-num"
          value={draft.date}
          onChange={(e) => onUpdateDraft({ date: e.target.value })}
        />
        <div />
      </div>

      {/* Receipt Number */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">
          หมายเลขใบเสร็จการขาย <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          className={`bv2-input bv2-input-readonly ${
            draft.orderId ? 'bv2-num text-slate-800 font-semibold' : 'text-slate-500 italic'
          }`}
          value={draft.orderId || 'จะสร้างเลขที่บิลเมื่อกดบันทึก'}
          readOnly
        />
        <span className="text-[12px] text-slate-500">
          ออกเลขจริง DH-26-XXXX อัตโนมัติเมื่อกดบันทึกร่างหรือรับชำระ
        </span>
      </div>

      {/* R7: Salesperson + Delegation / Transfer */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">
          พนักงานขาย <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <input
            type="text"
            className="bv2-input bv2-input-readonly text-slate-700 font-medium pr-8"
            value={draft.staffNickname || '-'}
            readOnly
          />
          <Lock
            size={13}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-600 pointer-events-none"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap relative" ref={staffPickerRef}>
          {canTransferSalesperson ? (
            <>
              <button
                type="button"
                className="bv2-btn bv2-btn-soft-blue bv2-btn-sm"
                onClick={() => {
                  const nextOpen = !staffPickerOpen;
                  setStaffPickerOpen(nextOpen);
                  if (nextOpen) {
                    setStaffQuery('');
                    onLoadStaffDirectory?.();
                  }
                }}
              >
                <ArrowLeftRight size={13} /> โอนผู้รับผิดชอบ
              </button>

              {draft.transferredFrom && draft.transferredFrom !== draft.staffNickname && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[11.5px] font-medium border border-amber-200">
                  <span>โอนจาก {draft.transferredFrom}</span>
                  {onRevertTransferSalesperson && (
                    <button
                      type="button"
                      title="คืนค่ากลับเป็นผู้รับผิดชอบเดิม"
                      onClick={onRevertTransferSalesperson}
                      className="text-amber-700 hover:text-amber-900 cursor-pointer inline-flex items-center"
                    >
                      <RotateCcw size={11} />
                    </button>
                  )}
                </span>
              )}

              {staffPickerOpen && (
                <div className="absolute left-0 top-[calc(100%+6px)] z-50 w-[310px] bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-slate-800">
                      เลือกผู้รับผิดชอบบิลใหม่ ({filteredStaff.length})
                    </span>
                    <button
                      type="button"
                      disabled={isLoadingStaff}
                      onClick={() => onLoadStaffDirectory?.(true)}
                      title="รีเฟรชรายชื่อพนักงาน"
                      className="text-slate-500 hover:text-blue-600 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={isLoadingStaff ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  <div className="p-2 border-b border-slate-100">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                      <input
                        type="text"
                        autoFocus
                        className="w-full h-[30px] pl-8 pr-2.5 text-[12.5px] border border-slate-200 rounded bg-white focus:outline-none focus:border-blue-500"
                        placeholder="ค้นหาชื่อเล่น / ชื่อ / ตำแหน่ง..."
                        value={staffQuery}
                        onChange={(e) => setStaffQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="max-h-[280px] overflow-y-auto divide-y divide-slate-100">
                    {isLoadingStaff && filteredStaff.length === 0 ? (
                      <div className="px-3 py-4 text-center text-[12px] text-slate-500">
                        กำลังโหลดรายชื่อพนักงาน...
                      </div>
                    ) : filteredStaff.length === 0 ? (
                      <div className="px-3 py-4 text-center text-[12px] text-slate-500">
                        ไม่พบรายชื่อพนักงาน
                      </div>
                    ) : (
                      filteredStaff.map((s) => {
                        const displayNick =
                          s.nickname || s.displayName || s.firstName || s.email?.split('@')[0] || 'พนักงาน';
                        const isCurrent =
                          (draft.sellerUid && (s.uid === draft.sellerUid || s.id === draft.sellerUid)) ||
                          displayNick === draft.staffNickname;
                        return (
                          <button
                            key={s.uid || s.id}
                            type="button"
                            onClick={() => {
                              onTransferSalesperson?.(s);
                              setStaffPickerOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isCurrent
                                ? 'bg-blue-50/80 text-blue-800'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium truncate flex items-center gap-1.5">
                                <span>{displayNick}</span>
                                {s.role && (
                                  <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-normal">
                                    {s.role}
                                  </span>
                                )}
                              </div>
                              {(s.displayName && s.displayName !== displayNick) || s.email ? (
                                <div className="text-[11px] text-slate-500 truncate">
                                  {s.displayName && s.displayName !== displayNick
                                    ? s.displayName
                                    : s.email}
                                </div>
                              ) : null}
                            </div>
                            {isCurrent && <Check size={14} className="text-blue-600 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <span className="text-[12px] text-slate-500">
              ล็อกอัตโนมัติตามผู้ล็อกอิน / ผู้เปิดบิลเดิม (ไม่สามารถแก้ไขได้)
            </span>
          )}
        </div>
      </div>

      {/* Shipping Method */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-start gap-3">
        <label className="text-[13.5px] font-medium text-slate-700 md:pt-1.5">การจัดส่ง</label>
        <div className="space-y-2">
          <select
            className="bv2-select w-full"
            value={draft.courier}
            onChange={(e) => onShippingChange(e.target.value)}
          >
            {SHIPPING_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {draft.courier === 'OTHER' && (
            <input
              type="text"
              className="bv2-input w-full !bg-blue-50/40 !border-blue-300"
              placeholder="พิมพ์ชื่อขนส่ง เช่น Nim Express, Best Express..."
              value={draft.customCourier || ''}
              onChange={(e) => onUpdateDraft({ customCourier: e.target.value })}
            />
          )}
        </div>
        <span className="text-[12px] text-slate-500 md:pt-1.5">
          เปลี่ยนช่องทางแล้วปรับค่าส่งเริ่มต้นให้อัตโนมัติ
        </span>
      </div>
      </div>

      {draft.customer && (
        <div className="w-full">
          <CustomerBadgeCard customer={draft.customer} />
          {onOpenEditCustomer && (
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={onOpenEditCustomer}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] text-[12px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <Settings size={13} className="shrink-0" />
                <span>แก้ไข</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
