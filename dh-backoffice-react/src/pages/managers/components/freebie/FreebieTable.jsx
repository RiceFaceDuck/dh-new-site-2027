import { Calendar, Edit2, Gift, Layers, Package, Trash2, Users } from 'lucide-react';

const CUSTOMER_LABEL_MAP = {
  ALL: { label: 'ลูกค้าทุกคน', cls: 'bg-slate-100 text-slate-700' },
  RETAIL: { label: 'ลูกค้าปลีก', cls: 'bg-sky-100 text-sky-800' },
  WHOLESALE: { label: 'ลูกค้าส่ง', cls: 'bg-emerald-100 text-emerald-800' },
  VIP: { label: 'VIP เท่านั้น', cls: 'bg-amber-100 text-amber-800' }
};

export default function FreebieTable({
  freebies,
  loading,
  handleToggleActive,
  handleOpenModal,
  handleDelete
}) {
  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
        <div className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-500">
          <span className="w-4 h-4 rounded-full border-2 border-pink-600 border-t-transparent animate-spin" />
          กำลังโหลดข้อมูลกฎของแถม...
        </div>
      </div>
    );
  }

  if (!freebies || freebies.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center shadow-[0_4px_20px_-4px_rgba(15,23,42,0.08)]">
        <div className="w-12 h-12 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center mx-auto mb-3">
          <Gift size={24} />
        </div>
        <div className="text-base font-bold text-slate-800">ไม่พบกฎของแถมที่ตรงเงื่อนไข</div>
        <p className="text-xs text-slate-500 mt-1">ลองปรับคำค้นหาหรือกดสร้างกฎของแถมใหม่</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {freebies.map((item) => {
        const isExpired = Boolean(item.endDate && new Date(item.endDate) < new Date());
        const quotaUsed = Number(item.quotaUsed || 0);
        const quotaLimit = Number(item.quotaLimit || 0);
        const isQuotaFull = Boolean(quotaLimit > 0 && quotaUsed >= quotaLimit);
        const quotaPct = quotaLimit > 0 ? Math.min(100, Math.round((quotaUsed / quotaLimit) * 100)) : 0;
        const isInactive = !item.isActive || isExpired || isQuotaFull;
        const customerMeta = CUSTOMER_LABEL_MAP[item.customerType] || CUSTOMER_LABEL_MAP.ALL;

        return (
          <div
            key={item.id}
            className={`bg-white rounded-2xl p-4 md:p-5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
              isInactive ? 'opacity-75 bg-slate-50/90' : ''
            }`}
          >
            {/* Col 1: Campaign & Item Info */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                    isInactive ? 'bg-slate-200 text-slate-600' : 'bg-pink-600 text-white shadow-xs shadow-pink-600/20'
                  }`}
                >
                  <Gift size={13} />
                  {item.itemName} × {item.qty}
                </span>

                <h3 className="text-base font-bold text-slate-900 truncate">{item.title}</h3>

                {item.distributionMode === 'per_item' ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                    <Layers size={11} /> ต่อชิ้นสินค้า
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    <Package size={11} /> ต่อบิล
                  </span>
                )}

                {isExpired && (
                  <span className="text-[11px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md">
                    หมดอายุ
                  </span>
                )}
                {isQuotaFull && (
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                    โควต้าเต็ม
                  </span>
                )}
              </div>

              {/* Sub-details row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  {item.minSpend > 0
                    ? `ยอดซื้อขั้นต่ำ ${Number(item.minSpend).toLocaleString()} ฿`
                    : 'แจกทุกบิล (ไม่มีขั้นต่ำ)'}
                </span>

                {Number(item.minQty) > 0 && (
                  <span className="text-slate-600">ขั้นต่ำ {item.minQty} ชิ้น</span>
                )}

                {Number(item.maxPerBill) > 1 && (
                  <span className="text-slate-500">สูงสุด {item.maxPerBill} ชิ้น/บิล</span>
                )}

                {(item.applicableSkus?.length > 0 || item.applicableTypes?.length > 0) && (
                  <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                    เฉพาะ:{' '}
                    {[
                      ...(item.applicableSkus || []),
                      ...(item.applicableTypes || [])
                    ].join(', ')}
                  </span>
                )}

                {(item.startDate || item.endDate) && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Calendar size={12} />
                    {item.startDate ? new Date(item.startDate).toLocaleDateString('th-TH') : 'เริ่มทันที'}
                    {' – '}
                    {item.endDate ? new Date(item.endDate).toLocaleDateString('th-TH') : 'ไม่มีกำหนด'}
                  </span>
                )}
              </div>
            </div>

            {/* Col 2: Audience, Quota & Actions */}
            <div className="flex flex-wrap items-center gap-4 lg:gap-6 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg ${customerMeta.cls}`}>
                <Users size={12} />
                {customerMeta.label}
              </span>

              <div className="min-w-[110px]">
                {quotaLimit > 0 ? (
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-slate-500">โควต้า</span>
                      <span className={isQuotaFull ? 'text-rose-600' : 'text-emerald-700'}>
                        {quotaUsed}/{quotaLimit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isQuotaFull ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-slate-400">ไม่จำกัดโควต้า</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleActive(item)}
                  aria-label={item.isActive ? 'ปิดการใช้งาน' : 'เปิดการใช้งาน'}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    item.isActive ? 'bg-pink-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                      item.isActive ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenModal(item)}
                  className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                  title="แก้ไขกฎของแถม"
                >
                  <Edit2 size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    item.deletedAt
                      ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                      : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                  }`}
                  title={item.deletedAt ? 'ลบถาวร' : 'ลบชั่วคราว'}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
