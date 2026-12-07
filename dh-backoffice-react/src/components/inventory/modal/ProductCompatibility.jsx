import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import ProductTags from './ProductTags';

/**
 * 🧩 ProductCompatibility Component (Zone 4)
 * แยกฝั่ง Indigo Technical (Compatible Models/Parts + Tags) ออกจาก Warm Amber (สินค้าขายแทนกัน SKU)
 */
export default function ProductCompatibility({ form, addArrayItem, removeArrayItem }) {
  const [modelInput, setModelInput] = useState('');
  const [partInput, setPartInput] = useState('');
  const [substituteInput, setSubstituteInput] = useState('');
  const [isModelsExpanded, setIsModelsExpanded] = useState(false);
  const [isPartsExpanded, setIsPartsExpanded] = useState(false);

  const modelsList = form.compatibleModels || [];
  const partsList = form.compatiblePartNumbers || [];
  const substituteList = form.substituteSkus || [];

  return (
    <section id="zone-compat" className="grid grid-cols-1 lg:grid-cols-12 gap-5 scroll-mt-16">
      {/* Left (8 cols): Indigo Technical Compatibility + Full-Width Tags */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-[0_4px_16px_-4px_rgba(15,23,42,0.1)] flex flex-col">
        <div className="bg-indigo-50/75 dark:bg-indigo-950/30 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            <h3 className="text-sm font-extrabold text-indigo-950 dark:text-indigo-200">
              รุ่นที่รองรับ & คำค้นหา (Technical Compatibility)
            </h3>
          </div>
          <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
            ใช้จับคู่ค้นหาอะไหล่
          </span>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Compatible Models */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  Compatible Models
                  {modelsList.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-mono">
                      {modelsList.length}
                    </span>
                  )}
                </label>
                {modelsList.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setIsModelsExpanded(!isModelsExpanded)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                  >
                    {isModelsExpanded ? 'ย่อลง ▴' : `ดูทั้งหมด (${modelsList.length}) ▾`}
                  </button>
                )}
              </div>
              <span className="text-[11px] text-slate-400 mb-1.5">เช่น Acer Swift 3, VivoBook 15</span>
              <div className={`flex flex-wrap content-start gap-1.5 p-2.5 rounded-lg bg-slate-100/90 dark:bg-slate-800 transition-all custom-scrollbar ${
                isModelsExpanded ? 'min-h-[96px]' : 'h-[96px] overflow-y-auto'
              }`}>
                {modelsList.map(t => (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs">
                    {t}
                    <button
                      type="button"
                      onClick={() => removeArrayItem('compatibleModels', t)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="ลบรายการ"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="พิมพ์รุ่นแล้ว Enter..."
                  value={modelInput}
                  onChange={e => setModelInput(e.target.value)}
                  onKeyDown={e => addArrayItem(e, 'compatibleModels', modelInput, setModelInput)}
                  className="flex-1 min-w-[110px] bg-transparent text-xs outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 py-1"
                />
              </div>
            </div>

            {/* Compatible Part Number */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  Compatible Part No.
                  {partsList.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-mono">
                      {partsList.length}
                    </span>
                  )}
                </label>
                {partsList.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setIsPartsExpanded(!isPartsExpanded)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                  >
                    {isPartsExpanded ? 'ย่อลง ▴' : `ดูทั้งหมด (${partsList.length}) ▾`}
                  </button>
                )}
              </div>
              <span className="text-[11px] text-slate-400 mb-1.5">เช่น NV156FHM-N48 (พาร์ทโรงงาน)</span>
              <div className={`flex flex-wrap content-start gap-1.5 p-2.5 rounded-lg bg-slate-100/90 dark:bg-slate-800 transition-all custom-scrollbar ${
                isPartsExpanded ? 'min-h-[96px]' : 'h-[96px] overflow-y-auto'
              }`}>
                {partsList.map(t => (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs">
                    {t}
                    <button
                      type="button"
                      onClick={() => removeArrayItem('compatiblePartNumbers', t)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="ลบรายการ"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="พิมพ์ Part No. แล้ว Enter..."
                  value={partInput}
                  onChange={e => setPartInput(e.target.value)}
                  onKeyDown={e => addArrayItem(e, 'compatiblePartNumbers', partInput, setPartInput)}
                  className="flex-1 min-w-[110px] bg-transparent text-xs outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 py-1"
                />
              </div>
            </div>
          </div>

          <div className="h-px bg-slate-100 dark:bg-slate-800" />

          {/* Full-width Search Tags */}
          <ProductTags form={form} addArrayItem={addArrayItem} removeArrayItem={removeArrayItem} />
        </div>
      </div>

      {/* Right (4 cols): Warm Amber Substitute SKU Card */}
      <div className="lg:col-span-4 bg-amber-50/95 dark:bg-amber-950/25 ring-1 ring-amber-200/80 dark:ring-amber-800/50 rounded-xl p-5 shadow-[0_4px_16px_-4px_rgba(180,83,9,0.1)] flex flex-col">
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-extrabold text-amber-800 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle size={14} /> สินค้าขายแทนกัน (SKU)
          </label>
          {substituteList.length > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-mono font-bold">
              {substituteList.length}
            </span>
          )}
        </div>
        <p className="text-xs text-amber-700/80 dark:text-amber-400/80 mb-3">
          รหัสสินค้าอื่นที่พนักงานสามารถเสนอขายทดแทนได้ทันทีเมื่อตัวนี้หมด
        </p>
        <div className="flex-1 flex flex-wrap content-start gap-1.5 p-3 rounded-lg bg-white/80 dark:bg-slate-900/70 min-h-[140px] overflow-y-auto custom-scrollbar">
          {substituteList.map(t => (
            <span key={t} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-600 text-white text-xs font-bold shadow-2xs">
              {t}
              <button
                type="button"
                onClick={() => removeArrayItem('substituteSkus', t)}
                className="hover:text-amber-200 cursor-pointer"
                title="ลบรายการ"
              >
                <X size={12} />
              </button>
            </span>
          ))}
          <input
            type="text"
            placeholder="พิมพ์ SKU แล้ว Enter..."
            value={substituteInput}
            onChange={e => setSubstituteInput(e.target.value)}
            onKeyDown={e => addArrayItem(e, 'substituteSkus', substituteInput, setSubstituteInput)}
            className="flex-1 min-w-[120px] bg-transparent text-xs font-bold uppercase outline-none text-amber-900 dark:text-amber-200 placeholder:text-amber-500/70 py-1"
          />
        </div>
      </div>
    </section>
  );
}
