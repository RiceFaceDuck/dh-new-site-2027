import { useState } from 'react';
import { AlertCircle, Trash2, Edit3 } from 'lucide-react';

export default function ShippingRuleList({
  rules,
  loading,
  editingRuleId,
  handleEditRule,
  toggleActive,
  deleteRule
}) {
  const [activeTab, setActiveTab] = useState('all');

  const filteredRules = rules.filter((rule) => {
    if (activeTab === 'shipping') return rule.ruleType !== 'insurance';
    if (activeTab === 'insurance') return rule.ruleType === 'insurance';
    return true;
  });

  const shippingCount = rules.filter((r) => r.ruleType !== 'insurance').length;
  const insuranceCount = rules.filter((r) => r.ruleType === 'insurance').length;

  const formatConditionText = (rule) => {
    if (rule.matchType === 'combo') return null;
    if (rule.matchType === 'sku') return `SKU: ${rule.sku}`;
    if (rule.ruleType === 'insurance' && rule.matchType === 'all') return 'ทุกรายการสินค้า';
    return rule.productType === 'All' ? 'สินค้าทั้งหมด (All)' : `หมวด: ${rule.productType}`;
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Header Filter Strip */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 rounded text-[12.5px] font-medium cursor-pointer transition-colors ${
              activeTab === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            ทั้งหมด ({rules.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shipping')}
            className={`px-3 py-1 rounded text-[12.5px] font-medium cursor-pointer transition-colors ${
              activeTab === 'shipping'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            เฉพาะค่าจัดส่ง ({shippingCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('insurance')}
            className={`px-3 py-1 rounded text-[12.5px] font-medium cursor-pointer transition-colors ${
              activeTab === 'insurance'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            เฉพาะค่าประกัน ({insuranceCount})
          </button>
        </div>

        <span className="text-[12px] text-slate-500">
          แสดง {filteredRules.length} จาก {rules.length} รายการ
        </span>
      </div>

      {/* Content */}
      <div className="min-h-[300px]">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-center">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-slate-500 text-[13px] font-medium">กำลังโหลดข้อมูล...</p>
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center justify-center">
            <AlertCircle size={28} className="text-slate-300 mb-2" />
            <p className="text-slate-500 text-[13px] font-medium">ไม่พบเงื่อนไขที่ตรงตามตัวกรอง</p>
            <p className="text-[12px] text-slate-400 mt-0.5">กรุณาเพิ่มเงื่อนไขจากฟอร์มด้านซ้าย</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRules.map((rule) => {
              const isInsurance = rule.ruleType === 'insurance';
              const isCombo = rule.matchType === 'combo';
              const isEditing = editingRuleId === rule.id;

              return (
                <div
                  key={rule.id}
                  className={`px-4 py-3 flex items-center justify-between gap-4 transition-colors ${
                    isEditing
                      ? 'bg-blue-50/60'
                      : rule.isActive
                        ? 'hover:bg-slate-50/70'
                        : 'opacity-55 bg-slate-50/40'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          isInsurance
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : isCombo
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {isInsurance ? 'ค่าประกัน' : isCombo ? 'Combo' : 'ค่าจัดส่ง'}
                      </span>
                      <span className="text-[13.5px] font-semibold text-slate-900">
                        {isInsurance ? 'ประกันภัยจัดส่ง' : rule.company}
                      </span>
                      {isEditing && (
                        <span className="text-[11px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                          กำลังแก้ไข
                        </span>
                      )}
                    </div>

                    {isCombo ? (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(rule.conditions || []).map((cond, cIdx) => (
                          <span
                            key={cIdx}
                            className="text-[11.5px] px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                          >
                            {cond.type === 'category' ? 'หมวด' : 'SKU'}: {cond.value} ({cond.minQty}–{cond.maxQty} ชิ้น)
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[12px] text-slate-500 flex items-center gap-2 flex-wrap">
                        <span>{formatConditionText(rule)}</span>
                        <span className="text-slate-300">•</span>
                        <span>จำนวน {rule.minQty}–{rule.maxQty} ชิ้น</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[14px] font-semibold text-slate-900 tabular-nums min-w-[64px] text-right">
                      ฿{Number(rule.shippingFee || 0).toLocaleString()}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleActive(rule)}
                      className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                        rule.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {rule.isActive ? 'เปิดใช้งาน' : 'ปิดไว้'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEditRule(rule)}
                      className={`p-1.5 rounded cursor-pointer ${
                        isEditing ? 'text-blue-600 bg-blue-100/70' : 'text-slate-400 hover:text-blue-600'
                      }`}
                      title="แก้ไขเงื่อนไขนี้"
                    >
                      <Edit3 size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteRule(rule)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      title="ลบเงื่อนไขนี้"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
