import { Plus, Save, Loader2, ShieldCheck, Truck, Trash2, Layers, Edit3, X } from 'lucide-react';

const companies = [
  'KEX (Kerry Express)',
  'Flash Express',
  'J&T Express',
  'SPX Express',
  'ไปรษณีย์ไทย (EMS)',
  'Lalamove',
  'ผู้ขายจัดส่งเอง',
  'อื่นๆ'
];

export default function ShippingRuleForm({
  form,
  setForm,
  categories = [],
  editingRuleId,
  handleCancelEdit,
  handleSaveRule,
  isProcessing,
  handleAddCondition,
  handleRemoveCondition,
  handleConditionChange
}) {
  const isShipping = form.ruleType === 'shipping';
  const isInsurance = form.ruleType === 'insurance';

  // Dynamic category options merged with base categories
  const categoryOptions = [
    'All',
    'Notebook',
    'Spare Parts',
    'Accessories',
    ...categories
      .map((c) => (typeof c === 'object' ? (c.type || c.name) : String(c)))
      .filter((name) => name && !['All', 'Notebook', 'Spare Parts', 'Accessories'].includes(name))
  ];

  return (
    <section
      className={`bg-white rounded-lg border overflow-hidden ${
        editingRuleId ? 'border-amber-300' : 'border-slate-200'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between ${
          editingRuleId ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <h3
          className={`text-[13.5px] font-semibold flex items-center gap-1.5 ${
            editingRuleId ? 'text-amber-800' : 'text-slate-800'
          }`}
        >
          {editingRuleId ? (
            <Edit3 size={15} className="text-amber-600" />
          ) : (
            <Plus size={15} className="text-blue-600" />
          )}
          {editingRuleId
            ? isShipping
              ? 'แก้ไขเงื่อนไขจัดส่ง'
              : 'แก้ไขประกันภัยจัดส่ง'
            : isShipping
              ? 'เพิ่มเงื่อนไขจัดส่งใหม่'
              : 'เพิ่มประกันภัยใหม่'}
        </h3>
        {editingRuleId && (
          <button
            type="button"
            onClick={handleCancelEdit}
            className="text-[12px] font-medium text-amber-800 hover:text-amber-950 inline-flex items-center gap-1 cursor-pointer"
          >
            <X size={13} /> ยกเลิก
          </button>
        )}
      </div>

      <form onSubmit={handleSaveRule} className="p-4 space-y-3.5">
        {/* Rule Type Switcher */}
        <div>
          <label className="block text-[12px] font-medium text-slate-600 mb-1.5">ประเภทเงื่อนไข</label>
          <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setForm({ ...form, ruleType: 'shipping', matchType: 'category', conditions: [] })}
              className={`h-[30px] rounded text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isShipping
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck size={13} />
              ค่าจัดส่งสินค้า
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, ruleType: 'insurance', matchType: 'all', conditions: [] })}
              className={`h-[30px] rounded text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isInsurance
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck size={13} />
              ค่าประกันขนส่ง
            </button>
          </div>
        </div>

        {/* Shipping Form Fields */}
        {isShipping && (
          <>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">บริษัทขนส่ง</label>
              <select
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full h-[34px] px-2.5 text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
              >
                {companies.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {form.company === 'อื่นๆ' && (
              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                  ชื่อบริษัทขนส่งอื่น (ระบุเอง)
                </label>
                <input
                  type="text"
                  placeholder="กรอกชื่อบริษัทขนส่งที่ต้องการ..."
                  value={form.customCompany || ''}
                  onChange={(e) => setForm({ ...form, customCompany: e.target.value })}
                  className="w-full h-[34px] px-2.5 text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1.5">เงื่อนไขอ้างอิงตาม</label>
              <div className="grid grid-cols-3 p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-[12px]">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, matchType: 'category', conditions: [] })}
                  className={`h-[28px] rounded font-medium cursor-pointer transition-colors ${
                    form.matchType === 'category'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ประเภทสินค้า
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, matchType: 'sku', conditions: [] })}
                  className={`h-[28px] rounded font-medium cursor-pointer transition-colors ${
                    form.matchType === 'sku'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รหัส SKU
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, matchType: 'combo' });
                    if (!form.conditions || form.conditions.length === 0) {
                      handleAddCondition();
                    }
                  }}
                  className={`h-[28px] rounded font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    form.matchType === 'combo'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers size={11} />
                  Combo
                </button>
              </div>
            </div>

            {form.matchType === 'category' && (
              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                  ประเภทสินค้า / หมวดหมู่
                </label>
                <select
                  value={form.productType}
                  onChange={(e) => setForm({ ...form, productType: e.target.value })}
                  className="w-full h-[34px] px-2.5 text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {form.matchType === 'sku' && (
              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1">รหัสสินค้า (SKU)</label>
                <input
                  type="text"
                  placeholder="ระบุรหัส SKU ที่ต้องการ (เช่น CPU-INTEL-I5)..."
                  value={form.sku || ''}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full h-[34px] px-2.5 text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 font-mono uppercase focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {form.matchType === 'combo' && (
              <div className="space-y-2.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-slate-600">เงื่อนไขผสมย่อย</span>
                  <button
                    type="button"
                    onClick={handleAddCondition}
                    className="text-[11.5px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 px-2 py-0.5 rounded cursor-pointer"
                  >
                    + เพิ่มข้อกำหนด
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {(form.conditions || []).map((cond, idx) => (
                    <div key={idx} className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <select
                          value={cond.type}
                          onChange={(e) => handleConditionChange(idx, 'type', e.target.value)}
                          className="text-[11.5px] font-medium bg-white border border-slate-300 rounded px-1.5 py-1 text-slate-700"
                        >
                          <option value="category">หมวดหมู่</option>
                          <option value="sku">รหัส SKU</option>
                        </select>

                        {cond.type === 'category' ? (
                          <select
                            value={cond.value}
                            onChange={(e) => handleConditionChange(idx, 'value', e.target.value)}
                            className="flex-1 text-[11.5px] font-medium bg-white border border-slate-300 rounded px-1.5 py-1 text-slate-700"
                          >
                            {categoryOptions.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            placeholder="กรอก SKU..."
                            value={cond.value || ''}
                            onChange={(e) => handleConditionChange(idx, 'value', e.target.value)}
                            className="flex-1 text-[11.5px] font-medium bg-white border border-slate-300 rounded px-2 py-1 text-slate-700 font-mono uppercase"
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveCondition(idx)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                          title="ลบเงื่อนไขย่อย"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500">ชิ้นต่ำสุด</label>
                          <input
                            type="number"
                            min="1"
                            value={cond.minQty}
                            onChange={(e) => handleConditionChange(idx, 'minQty', e.target.value)}
                            className="w-full text-[11.5px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-slate-800 text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500">ชิ้นสูงสุด</label>
                          <input
                            type="number"
                            min="1"
                            value={cond.maxQty}
                            onChange={(e) => handleConditionChange(idx, 'maxQty', e.target.value)}
                            className="w-full text-[11.5px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-slate-800 text-center"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Insurance Form Fields */}
        {isInsurance && (
          <>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1.5">ขอบเขตเงื่อนไขประกัน</label>
              <div className="grid grid-cols-2 p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-[12px]">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, matchType: 'all', conditions: [] })}
                  className={`h-[28px] rounded font-medium cursor-pointer transition-colors ${
                    form.matchType === 'all'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ทุกรายการสินค้า
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, matchType: 'sku', conditions: [] })}
                  className={`h-[28px] rounded font-medium cursor-pointer transition-colors ${
                    form.matchType === 'sku'
                      ? 'bg-white text-blue-700 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เจาะจง SKU
                </button>
              </div>
            </div>

            {form.matchType === 'sku' && (
              <div>
                <label className="block text-[12px] font-medium text-slate-600 mb-1">รหัสสินค้า (SKU)</label>
                <input
                  type="text"
                  placeholder="ระบุรหัส SKU ที่ต้องการคิดค่าประกัน..."
                  value={form.sku || ''}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full h-[34px] px-2.5 text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 font-mono uppercase focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </>
        )}

        {/* Qty Range */}
        {form.matchType !== 'combo' && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">จำนวน (ขั้นต่ำ)</label>
              <input
                type="number"
                min="1"
                value={form.minQty}
                onChange={(e) => setForm({ ...form, minQty: e.target.value })}
                className="w-full h-[34px] px-2.5 text-right text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-600 mb-1">จำนวน (สูงสุด)</label>
              <input
                type="number"
                min="1"
                value={form.maxQty}
                onChange={(e) => setForm({ ...form, maxQty: e.target.value })}
                className="w-full h-[34px] px-2.5 text-right text-[13px] bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* Fee */}
        <div>
          <label className="block text-[12px] font-medium text-slate-600 mb-1">
            {isShipping ? 'ค่าจัดส่ง (บาท)' : 'ค่าประกันจัดส่ง (บาท)'}
          </label>
          <input
            type="number"
            min="0"
            value={form.shippingFee}
            onChange={(e) => setForm({ ...form, shippingFee: e.target.value })}
            className="w-full h-[36px] px-3 text-right text-[14px] font-semibold text-blue-700 bg-blue-50/40 border border-blue-200 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={isProcessing}
            className={`w-full h-[36px] text-white text-[13px] font-semibold rounded inline-flex justify-center items-center gap-1.5 cursor-pointer disabled:bg-slate-300 ${
              editingRuleId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isProcessing ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {editingRuleId ? 'อัปเดตเงื่อนไขที่เลือก' : 'บันทึกเงื่อนไข'}
          </button>

          {editingRuleId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="w-full h-[32px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded text-[12.5px] cursor-pointer"
            >
              ยกเลิกการแก้ไข
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
