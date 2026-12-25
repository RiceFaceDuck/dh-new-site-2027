import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, BookOpen, ArrowLeft, Save } from 'lucide-react';
import { useShippingManagement } from './hooks/useShippingManagement';
import ShippingRuleForm from './components/ShippingRuleForm';
import ShippingRuleList from './components/ShippingRuleList';
import GuideModal from '../../../../components/common/GuideModal';

export default function ShippingManagement() {
  const navigate = useNavigate();
  const {
    rules,
    categories,
    loading,
    form,
    setForm,
    isProcessing,
    editingRuleId,
    handleSaveRule,
    handleEditRule,
    handleCancelEdit,
    toggleActive,
    deleteRule,
    handleAddCondition,
    handleRemoveCondition,
    handleConditionChange,
    defaultShippingFee,
    isSavingDefaultFee,
    handleSaveDefaultFee,
    isSeedingBaseline,
    handleSeedBaselineRules
  } = useShippingManagement();

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [localDefaultFee, setLocalDefaultFee] = useState(defaultShippingFee);

  // Sync local default fee when loaded from db
  useEffect(() => {
    setLocalDefaultFee(defaultShippingFee);
  }, [defaultShippingFee]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f1f5f9]">
      {/* Sticky Navy Topbar (Design System v2 Standard) */}
      <header className="sticky top-0 z-30 bg-[#12263f] border-b border-slate-800 px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Truck size={18} className="text-white" strokeWidth={1.85} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16.5px] font-semibold text-white tracking-tight truncate">
              จัดการเงื่อนไขค่าจัดส่ง (Shipping Rules)
            </h1>
            <p className="text-[11.5px] text-slate-300 truncate">
              ตั้งค่าเรทราคาจัดส่งอัตโนมัติ เพื่อให้หน้าเปิดบิลและหน้าร้านประเมินราคาได้ทันที
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            className="h-[32px] px-3 rounded text-[12.5px] font-medium bg-white/10 text-white border border-white/20 hover:bg-white/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen size={14} /> คู่มือการใช้งาน
          </button>
          <button
            type="button"
            onClick={() => navigate('/managers')}
            className="h-[32px] px-3 rounded text-[12.5px] font-medium bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={14} /> กลับไปแผงควบคุม
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-5 space-y-4">
        {/* Compact Default Shipping Fee Strip */}
        <section className="bg-white rounded-lg border border-slate-200 px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-[13.5px] font-semibold text-slate-900">
              ค่าจัดส่งเริ่มต้น (Default Shipping Fee)
            </h2>
            <p className="text-[12px] text-slate-500">
              หากสินค้าในบิลไม่ตรงกับเงื่อนไขจัดส่งใดๆ เลย ระบบ POS และหน้าเว็บจะคิดค่าส่งเริ่มต้นนี้ให้อัตโนมัติ (แนะนำ: 60 บาท)
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {rules.length === 0 && !loading && (
              <button
                type="button"
                onClick={handleSeedBaselineRules}
                disabled={isSeedingBaseline}
                className="h-[34px] px-3.5 rounded text-[12.5px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Truck size={14} /> {isSeedingBaseline ? 'กำลังติดตั้งเรท...' : 'ติดตั้งเรทพื้นฐาน (24 เงื่อนไข)'}
              </button>
            )}
            <input
              type="number"
              min="0"
              value={localDefaultFee}
              onChange={(e) => setLocalDefaultFee(e.target.value)}
              className="w-[92px] h-[34px] px-2.5 text-right text-[13.5px] font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              placeholder="60"
            />
            <span className="text-[13px] text-slate-600">บาท</span>
            <button
              type="button"
              onClick={() => handleSaveDefaultFee(localDefaultFee)}
              disabled={isSavingDefaultFee || Number(localDefaultFee) === defaultShippingFee}
              className="h-[34px] px-4 rounded text-[12.5px] font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={14} /> {isSavingDefaultFee ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </section>

        {/* Split Workspace: Form (Left) + Rules List (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
          <div>
            <ShippingRuleForm
              form={form}
              setForm={setForm}
              categories={categories}
              editingRuleId={editingRuleId}
              handleCancelEdit={handleCancelEdit}
              handleSaveRule={handleSaveRule}
              isProcessing={isProcessing}
              handleAddCondition={handleAddCondition}
              handleRemoveCondition={handleRemoveCondition}
              handleConditionChange={handleConditionChange}
            />
          </div>

          <div>
            <ShippingRuleList
              rules={rules}
              loading={loading}
              editingRuleId={editingRuleId}
              handleEditRule={handleEditRule}
              toggleActive={toggleActive}
              deleteRule={deleteRule}
            />
          </div>
        </div>
      </main>

      <GuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="คู่มือ: จัดการเงื่อนไขค่าจัดส่ง"
        icon={Truck}
        config={{
          description: 'หน้าจอนี้ใช้สำหรับกำหนดกฎเกณฑ์ค่าจัดส่งสินค้า โดยระบบจะนำไปคำนวณในหน้าตะกร้าสินค้า (Checkout) และหน้าเปิดบิลให้อัตโนมัติ',
          howTo: [
            '<strong>เพิ่มเงื่อนไข:</strong> เลือกบริษัทขนส่ง, ประเภทสินค้า, จำนวนชิ้นขั้นต่ำ-สูงสุด, และระบุค่าส่ง จากนั้นกดบันทึก',
            '<strong>เปิด/ปิด:</strong> สามารถใช้ปุ่ม เปิดใช้งาน/ปิดไว้ เพื่อระงับการใช้งานเงื่อนไขนั้นชั่วคราวได้โดยไม่ต้องลบ',
            '<strong>การลบ:</strong> กดรูปถังขยะเพื่อลบเงื่อนไขทิ้ง (จะถูกบันทึกลงใน History Log เพื่อตรวจสอบด้วย)'
          ],
          tips: [
            'กฎจะถูกเรียงลำดับความสำคัญโดยอิงจาก จำนวนชิ้นที่น้อยกว่า จะถูกนำมาพิจารณาก่อน',
            'หากต้องการตั้งค่าให้สินค้าชิ้นที่ 6 ขึ้นไปคิดราคาเหมา ให้ตั้งค่า จำนวนสูงสุด เป็นตัวเลขเยอะๆ (เช่น 9999)'
          ],
          expectedResults: 'เมื่อลูกค้ากดสั่งซื้อหรือพนักงานเปิดโหมดคำนวณอัตโนมัติในหน้าบิล ระบบจะค้นหาเงื่อนไขที่ตรงกันและบวกค่าจัดส่งให้อัตโนมัติ'
        }}
      />
    </div>
  );
}
