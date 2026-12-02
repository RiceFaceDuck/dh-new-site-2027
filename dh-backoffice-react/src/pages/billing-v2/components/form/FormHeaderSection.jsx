import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, UserPlus, Wallet } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { formatMoney, SHIPPING_METHOD_OPTIONS } from '../../utils/billingV2Formatters';

export default function FormHeaderSection({
  draft,
  customers,
  customerInputRef,
  onSelectCustomer,
  onOpenQuickAddCustomer,
  onUpdateDraft,
  onShippingChange
}) {
  const [custQuery, setCustQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const blurTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const selectedCustomerName = draft.customer
    ? getCustomerDisplayName(draft.customer, '')
    : draft.walkInName || '';

  // Pre-build customer search index once per directory load (avoids regex + lowercase per keystroke)
  const indexedCustomers = useMemo(() => {
    return (customers || []).map((c) => ({
      customer: c,
      nameLower: getCustomerDisplayName(c, '').toLowerCase(),
      phoneDigits: String(c.phone || c.phoneNumber || '').replace(/\D/g, ''),
      codeLower: String(c.accountId || c.customerCode || '').toLowerCase()
    }));
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = (custQuery || '').trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    if (!q) return (customers || []).slice(0, 12);
    const out = [];
    for (let i = 0; i < indexedCustomers.length; i += 1) {
      const item = indexedCustomers[i];
      if (
        item.nameLower.includes(q) ||
        item.codeLower.includes(q) ||
        (qDigits.length >= 3 && item.phoneDigits.includes(qDigits))
      ) {
        out.push(item.customer);
        if (out.length >= 15) break;
      }
    }
    return out;
  }, [custQuery, customers, indexedCustomers]);

  const walletBalance = Number(draft.customer?.walletBalance ?? draft.customer?.dhWallet ?? 0);

  return (
    <div className="space-y-3.5 max-w-[940px]">
      {/* Customer Row */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">ชื่อลูกค้า</label>

        <div className="relative">
          <input
            ref={customerInputRef}
            type="text"
            className="bv2-input"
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
            onBlur={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              blurTimerRef.current = setTimeout(() => {
                blurTimerRef.current = null;
                setDropdownOpen(false);
              }, 160);
            }}
            autoComplete="off"
          />

          {dropdownOpen && (
            <div className="bv2-combo-dropdown">
              {filteredCustomers.length === 0 ? (
                <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
                  ไม่พบลูกค้าในแคช — กด &quot;+ เพิ่มลูกค้าใหม่&quot; ด้านขวา
                </div>
              ) : (
                filteredCustomers.map((c) => {
                  const display = getCustomerDisplayName(c, 'ไม่ระบุชื่อ');
                  const cWallet = Number(c.walletBalance ?? c.dhWallet ?? 0);
                  return (
                    <div
                      key={c.uid || c.id}
                      className="bv2-combo-option"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectCustomer(c);
                        setDropdownOpen(false);
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-slate-900 truncate">{display}</div>
                        <div className="text-[11.5px] text-slate-500 bv2-num">
                          {c.phone || c.phoneNumber || '-'} · {c.role || 'ทั่วไป'}
                        </div>
                      </div>
                      {cWallet > 0 && (
                        <span className="text-[11.5px] font-semibold text-emerald-600 bv2-num shrink-0">
                          Wallet ฿{formatMoney(cWallet)}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            className="bv2-btn bv2-btn-soft-blue bv2-btn-sm"
            onClick={onOpenQuickAddCustomer}
          >
            <UserPlus size={14} /> + เพิ่มลูกค้าใหม่
          </button>

          {draft.customer?.role && (
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11.5px] font-medium border border-slate-200">
              {draft.customer.role}
            </span>
          )}

          {walletBalance > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11.5px] font-semibold border border-emerald-200 bv2-num">
              <Wallet size={12} /> Wallet ฿{formatMoney(walletBalance)}
            </span>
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

      {/* R7: Locked Salesperson (Read-Only) */}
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
        <span className="text-[12px] text-slate-500">
          ล็อกอัตโนมัติตามผู้ล็อกอิน / ผู้เปิดบิลเดิม (ไม่สามารถแก้ไขได้)
        </span>
      </div>

      {/* Shipping Method */}
      <div className="grid grid-cols-1 md:grid-cols-[190px_minmax(260px,400px)_1fr] items-center gap-3">
        <label className="text-[13.5px] font-medium text-slate-700">การจัดส่ง</label>
        <select
          className="bv2-select"
          value={draft.courier}
          onChange={(e) => onShippingChange(e.target.value)}
        >
          {SHIPPING_METHOD_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-slate-500">
          เปลี่ยนช่องทางแล้วปรับค่าส่งเริ่มต้นให้อัตโนมัติ
        </span>
      </div>
    </div>
  );
}
