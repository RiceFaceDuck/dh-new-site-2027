import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, IdCard, X } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { useQuickAddCustomer } from '../../hooks/useQuickAddCustomer';

export default function QuickAddCustomerV2Modal({
  isOpen,
  initialQuery = '',
  existingCustomers = [],
  onSyncCustomersDelta,
  onClose,
  onCustomerSelected
}) {
  const {
    rawText,
    formExpanded,
    setFormExpanded,
    isSaving,
    accountName,
    setAccountName,
    phone,
    setPhone,
    role,
    setRole,
    addressLine,
    setAddressLine,
    matchRows,
    handlePasteChange,
    handleSelectExisting,
    handleSaveNewCustomer
  } = useQuickAddCustomer({
    isOpen,
    initialQuery,
    existingCustomers,
    onSyncCustomersDelta,
    onCustomerSelected
  });

  const backdropMouseDownRef = useRef(false);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[100] bg-slate-900/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className="w-full max-w-[540px] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-[16px] font-semibold text-slate-900">เพิ่มลูกค้าใหม่</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
          {/* Smart Paste Box */}
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-slate-700">
              วางข้อความจากแชต หรือพิมพ์ชื่อ/เบอร์เพื่อตรวจสอบซ้ำ (0 Read)
            </label>
            <textarea
              rows={2}
              value={rawText}
              onChange={(e) => handlePasteChange(e.target.value)}
              placeholder="เช่น ร้านสมชายคอมพิวเตอร์ คุณสมชาย โทร 081-234-5678 กทม. 10220..."
              className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              autoFocus
            />
          </div>

          {/* R22: Clean ID-Card Selection List (Create New + Matches) */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setFormExpanded((v) => !v)}
              className="bv2-pick-row create-row"
            >
              <div className="text-blue-600 shrink-0">
                <IdCard size={20} strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-slate-900 truncate">
                  สร้างรายชื่อลูกค้าใหม่{accountName ? ` : ${accountName}` : ''}
                </div>
                <div className="text-[12px] text-slate-500">
                  {formExpanded
                    ? 'กำลังกรอกข้อมูลลูกค้าด้านล่าง'
                    : 'คลิกเพื่อกางช่องกรอกชื่อ-เบอร์-ที่อยู่'}
                </div>
              </div>
              <span className="text-[12px] font-medium text-blue-600 shrink-0 inline-flex items-center gap-0.5">
                {formExpanded ? 'ซ่อนฟอร์ม' : 'สร้างใหม่'} <ChevronRight size={14} />
              </span>
            </button>

            {matchRows.map((m) => {
              const c = m.customer;
              const name = getCustomerDisplayName(c, 'ไม่ระบุชื่อ');
              const cWallet = Number(c.walletBalance ?? c.dhWallet ?? 0);
              return (
                <button
                  key={`${m.kind}_${c.uid || c.id}`}
                  type="button"
                  onClick={() => handleSelectExisting(c)}
                  className={`bv2-pick-row match-${m.kind}`}
                >
                  <div
                    className={
                      m.kind === 'phone' ? 'text-amber-600 shrink-0' : 'text-sky-600 shrink-0'
                    }
                  >
                    <IdCard size={20} strokeWidth={1.75} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-slate-900 truncate">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-semibold mr-1.5 ${
                          m.kind === 'phone'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {m.prefix}
                      </span>
                      {name}
                    </div>
                    <div className="bv2-num text-[12px] text-slate-600 truncate">
                      {c.phone || c.phoneNumber || '-'} · {c.role || 'ทั่วไป'}
                      {cWallet > 0
                        ? ` · Wallet ฿${cWallet.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`
                        : ''}
                    </div>
                  </div>
                  <span className="text-[12px] font-medium text-slate-700 shrink-0 inline-flex items-center gap-0.5">
                    เลือกคนนี้ <ChevronRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Collapsible Create Form (Hidden by default per R22) */}
          {formExpanded && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  ชื่อร้าน / ชื่อลูกค้า <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="เช่น ร้านสมชายคอมพิวเตอร์"
                  className="w-full h-9 px-3 text-[13.5px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12.5px] font-medium text-slate-700">เบอร์โทรศัพท์</label>
                    <button
                      type="button"
                      onClick={() => setPhone('สงวนสิทธิ์')}
                      className="text-[11.5px] text-blue-600 hover:underline cursor-pointer"
                    >
                      สงวนสิทธิ์
                    </button>
                  </div>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="bv2-num w-full h-9 px-3 text-[13.5px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                    ระดับลูกค้า
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13.5px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                  >
                    <option value="ร้านช่าง">ร้านช่าง (ราคาส่ง)</option>
                    <option value="ลูกค้ารายใหญ่">ลูกค้ารายใหญ่</option>
                    <option value="VIP Enterprise Partner">VIP Enterprise Partner</option>
                    <option value="Member / General">ลูกค้าทั่วไป</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  ที่อยู่จัดส่ง (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="เลขที่ / ซอย / เขต / จังหวัด / รหัสไปรษณีย์"
                  className="w-full h-9 px-3 text-[13.5px] bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFormExpanded(false)}
                  className="px-3 h-8 rounded-md text-[12.5px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  พับเก็บ
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveNewCustomer}
                  className="px-3.5 h-8 rounded-md text-[12.5px] font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? 'กำลังบันทึก...' : 'บันทึกและใช้ในบิลนี้'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
