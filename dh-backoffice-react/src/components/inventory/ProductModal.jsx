import { useState } from 'react';
import { X, Save, Trash2, Loader2, Package, FileText, Layers } from 'lucide-react';
import { auth } from '../../firebase/config';
import { todoService } from '../../firebase/todoService';
import toast from 'react-hot-toast';

import ProductImageUpload from './modal/ProductImageUpload';
import ProductBasicInfo from './modal/ProductBasicInfo';
import ProductLinks from './modal/ProductLinks';
import ProductPricingStock from './modal/ProductPricingStock';
import ProductCompatibility from './modal/ProductCompatibility';
import ProductDescriptionEditor from './modal/ProductDescriptionEditor';
import ProductVariants from './modal/ProductVariants';
import useProductForm from './hooks/useProductForm';

export default function ProductModal({ isOpen, onClose, onSave, productData, globalBufferStock = 2, categoriesData }) {
  const [bottomTab, setBottomTab] = useState('description'); // 'description' | 'variants'

  const {
    form, setForm,
    isUploading, setIsUploading,
    isImageHealing,
    uploadProgress, setUploadProgress,
    activeImageUrl, setActiveImageUrl,
    categories,
    isAutoCalc, setIsAutoCalc, handleToggleAutoCalc,
    linkValidation,
    isManagerOrOwner,
    handlePriceChange,
    handleCategoryChange,
    handleAddCategory,
    addArrayItem,
    removeArrayItem,
    handleLinkChange
  } = useProductForm(productData, isOpen, categoriesData);

  const handleRequestDelete = async () => {
    if (!productData) return;
    toast((t) => (
      <div className="flex flex-col gap-2 p-1 text-slate-800">
        <div className="text-sm font-bold">ยืนยันขออนุมัติลบสินค้า {form.sku}?</div>
        <div className="text-xs text-slate-500">ข้อมูลจะไม่หายไปทันที แต่จะถูกส่งไปให้ผู้จัดการอนุมัติในระบบ</div>
        <div className="flex gap-2 justify-end mt-1">
          <button
            type="button"
            onClick={() => toast.dismiss(t.id)}
            className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={async () => {
              toast.dismiss(t.id);
              try {
                await todoService.requestProductDeletion(form, auth.currentUser?.uid);
                toast.success('ส่งคำร้องขออนุมัติลบสำเร็จ แจ้งเตือนไปยังผู้จัดการแล้ว');
                onClose();
              } catch (error) {
                console.error('🔥 Error:', error);
                toast.error(error?.message || 'เกิดข้อผิดพลาด');
              }
            }}
            className="px-2.5 py-1 text-xs font-semibold rounded bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            ยืนยันขออนุมัติลบ
          </button>
        </div>
      </div>
    ), { duration: 6000 });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const dataToSave = { ...form };
    const rawBuffer = dataToSave.bufferStock;
    if (rawBuffer === '' || rawBuffer === null || rawBuffer === undefined) {
      dataToSave.bufferStock = null;
    } else {
      const num = Number(rawBuffer);
      dataToSave.bufferStock = !Number.isNaN(num) ? Math.max(0, Math.floor(num)) : null;
    }

    // 🛡️ Description Parity: Ensure fullDescription and description stay in sync
    const resolvedDesc = dataToSave.description || dataToSave.fullDescription || '';
    dataToSave.description = resolvedDesc;
    dataToSave.fullDescription = resolvedDesc;

    // 🛡️ Strip synthetic UI fields before passing to onSave
    delete dataToSave.sales30D;
    delete dataToSave.stockIn30D;
    delete dataToSave.claims30D;
    delete dataToSave.adjustment30D;
    delete dataToSave.stats;
    delete dataToSave.totalSold;
    delete dataToSave.id;

    // 🛡️ Preserve explicit auto-calc lock flag
    dataToSave.isAutoCalc = Boolean(isAutoCalc);

    // Create randomSeed only for new product (avoid breaking Smart Write diff on updates)
    if (!productData && !dataToSave.randomSeed) {
      dataToSave.randomSeed = Math.random();
    }

    onSave(dataToSave);
  };

  if (!isOpen) return null;

  const scrollToZone = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const identityReady = Boolean(form.sku?.trim() && form.name?.trim());
  const retailNum = Number(form.retailPrice) || 0;
  const connectedMarketplaces = ['shopee', 'lazada', 'tiktok', 'facebook'].filter(k => {
    const val = (form.externalLinks?.[k] || '').trim();
    return val.length > 0 && linkValidation?.[k] !== false;
  }).length;
  const compatCount = (form.compatibleModels?.length || 0) + (form.compatiblePartNumbers?.length || 0) + (form.tags?.length || 0);
  const variantsCount = form.variants?.length || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#eef2f7] dark:bg-slate-950 rounded-2xl shadow-2xl shadow-slate-900/25 w-full max-w-5xl overflow-hidden flex flex-col max-h-[95vh] animate-in zoom-in-95 duration-200">

        {/* 1. Clean Bright Executive Header + Light Cool-Slate Zone Jump Strip */}
        <header className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-sky-500/15 text-blue-600 dark:text-sky-300 ring-1 ring-blue-200/70 dark:ring-sky-400/20 flex items-center justify-center shrink-0">
                <Package size={21} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg font-extrabold tracking-tight truncate">
                    {productData ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่'}
                  </h2>
                  {productData && form.sku && (
                    <span className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-sky-200 ring-1 ring-slate-200 dark:ring-slate-700 font-mono text-xs font-bold">
                      {form.sku}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {productData
                    ? (form.name || 'ปรับปรุงรายละเอียด ราคา สต๊อก และช่องทางขาย')
                    : 'กรอกข้อมูลหลัก ตั้งราคา และเชื่อมลิงก์ช่องทางขาย'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <label className="flex items-center gap-2.5 cursor-pointer select-none bg-slate-100/90 hover:bg-slate-200/80 dark:bg-white/8 dark:hover:bg-white/12 px-3 py-1.5 rounded-xl transition-colors">
                <span className={`text-xs font-bold ${form.isActive ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>
                  {form.isActive ? 'เปิดขายหน้าร้าน' : 'ซ่อนสินค้า'}
                </span>
                <div className="relative">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={Boolean(form.isActive)}
                    onChange={e => setForm(prev => ({ ...prev, isActive: e.target.checked }))}
                  />
                  <div className={`w-10 h-5 rounded-full transition-colors ${form.isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                  <div className={`absolute left-0.5 top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.isActive ? 'translate-x-5' : ''}`} />
                </div>
              </label>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-500 text-slate-600 dark:text-slate-200 hover:text-white transition-colors cursor-pointer"
                title="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Color-Coded Zone Jump Strip */}
          <div className="bg-slate-100/90 dark:bg-slate-800/80 border-t border-slate-200/70 dark:border-slate-700/70 px-6 py-2 flex items-center gap-2 overflow-x-auto custom-scrollbar">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 shrink-0 mr-1">
              โซนข้อมูล:
            </span>
            {[
              { id: 'zone-identity', label: '1. ข้อมูลหลัก', dot: 'bg-sky-500', meta: identityReady ? 'ครบ' : 'รอระบุ', metaCls: identityReady ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400' },
              { id: 'zone-pricing', label: '2. ราคา & สต๊อก', dot: 'bg-emerald-500', meta: `฿${retailNum.toLocaleString()}`, metaCls: 'text-emerald-600 dark:text-emerald-300 font-mono' },
              { id: 'zone-marketplace', label: '3. ช่องทางขาย', dot: 'bg-orange-500', meta: `${connectedMarketplaces}/4`, metaCls: 'text-orange-600 dark:text-orange-300 font-mono' },
              { id: 'zone-compat', label: '4. รุ่น & ขายแทน', dot: 'bg-indigo-500', meta: `${compatCount}`, metaCls: 'text-indigo-600 dark:text-indigo-300 font-mono' },
              { id: 'zone-details', label: '5. รายละเอียด & รุ่นย่อย', dot: 'bg-slate-400', meta: `${variantsCount} รุ่น`, metaCls: 'text-slate-500 dark:text-slate-300 font-mono' }
            ].map(z => (
              <button
                key={z.id}
                type="button"
                onClick={() => scrollToZone(z.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs ring-1 ring-slate-200/70 dark:ring-slate-700/60 transition-colors cursor-pointer shrink-0"
              >
                <span className={`w-2 h-2 rounded-full ${z.dot}`} />
                <span>{z.label}</span>
                <span className={`text-[10px] font-bold ${z.metaCls}`}>· {z.meta}</span>
              </button>
            ))}
          </div>
        </header>

        {/* 2. Recessed Cool Slate Canvas */}
        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 text-slate-800 dark:text-slate-100">
          <form id="productForm" onSubmit={handleSubmit} className="space-y-5">

            {/* Zone 1: Media Studio Bay + Core Identity */}
            <section id="zone-identity" className="grid grid-cols-1 lg:grid-cols-12 gap-5 scroll-mt-4">
              <div className="lg:col-span-5">
                <ProductImageUpload
                  form={form} setForm={setForm}
                  activeImageUrl={activeImageUrl} setActiveImageUrl={setActiveImageUrl}
                  isUploading={isUploading} setIsUploading={setIsUploading}
                  uploadProgress={uploadProgress} setUploadProgress={setUploadProgress}
                  isImageHealing={isImageHealing}
                />
              </div>

              <div className="lg:col-span-7">
                <ProductBasicInfo
                  form={form} setForm={setForm}
                  productData={productData}
                  categories={categories}
                  isManagerOrOwner={isManagerOrOwner}
                  handleCategoryChange={handleCategoryChange}
                  handleAddCategory={handleAddCategory}
                />
              </div>
            </section>

            {/* Zone 2: Financial Focus Band (Pricing & Stock) */}
            <ProductPricingStock
              form={form} setForm={setForm}
              isAutoCalc={isAutoCalc} setIsAutoCalc={setIsAutoCalc}
              handleToggleAutoCalc={handleToggleAutoCalc}
              handlePriceChange={handlePriceChange}
              isManagerOrOwner={isManagerOrOwner}
              globalBufferStock={globalBufferStock}
            />

            {/* Zone 3: Brand-Coded Marketplace Hub */}
            <ProductLinks
              form={form}
              handleLinkChange={handleLinkChange}
              linkValidation={linkValidation}
            />

            {/* Zone 4: Indigo Technical Compatibility & Warm Amber Substitutes */}
            <ProductCompatibility
              form={form}
              addArrayItem={addArrayItem}
              removeArrayItem={removeArrayItem}
            />

            {/* Zone 5: Unified Tabbed Full Description & Variants */}
            <section id="zone-details" className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-[0_4px_16px_-4px_rgba(15,23,42,0.1)] scroll-mt-4">
              <div className="px-5 py-3 bg-slate-100/80 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setBottomTab('description')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      bottomTab === 'description'
                        ? 'bg-slate-900 text-white dark:bg-orange-600'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText size={13} /> รายละเอียดเชิงลึก (Description)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBottomTab('variants')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      bottomTab === 'variants'
                        ? 'bg-slate-900 text-white dark:bg-orange-600'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Layers size={13} /> ตัวเลือกสินค้า (Variants)
                    {variantsCount > 0 && (
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                        bottomTab === 'variants' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}>
                        {variantsCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-5">
                {bottomTab === 'description' ? (
                  <ProductDescriptionEditor
                    value={form.description || form.fullDescription || ''}
                    onChange={val => setForm(prev => ({ ...prev, description: val, fullDescription: val }))}
                  />
                ) : (
                  <ProductVariants form={form} setForm={setForm} />
                )}
              </div>
            </section>

          </form>
        </div>

        {/* 3. Clean Footer */}
        <footer className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap justify-between items-center gap-3 shrink-0">
          <div>
            {productData && (
              <button
                type="button"
                onClick={handleRequestDelete}
                className="px-4 py-2.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-600 dark:hover:text-white font-bold transition-colors flex items-center gap-1.5 text-xs cursor-pointer active:scale-95"
              >
                <Trash2 size={15} /> ขออนุมัติลบสินค้า
              </button>
            )}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading || isImageHealing}
              className="px-5 py-2.5 text-slate-700 dark:text-slate-200 font-bold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-sm disabled:opacity-50 cursor-pointer active:scale-95"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="productForm"
              disabled={isUploading || isImageHealing}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-500 text-white rounded-lg font-bold flex items-center gap-2 shadow-md transition-all active:scale-95 text-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {(isUploading || isImageHealing) ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {isUploading ? 'กำลังอัปโหลด...' : (isImageHealing ? 'กำลังโหลดรูปเดิม...' : 'บันทึกข้อมูล')}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
