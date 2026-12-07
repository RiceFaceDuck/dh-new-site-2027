import { useMemo } from 'react';
import { AlertTriangle, Shield, TrendingUp } from 'lucide-react';

const DEFAULT_UNITS = ['ชิ้น', 'คู่ (L+R)', 'เมตร', 'แผ่น', 'ชุด', 'อื่นๆ'];

export default function ProductPricingStock({
  form, setForm,
  isAutoCalc, setIsAutoCalc, handleToggleAutoCalc,
  handlePriceChange,
  isManagerOrOwner,
  globalBufferStock
}) {
  // 🛡️ Preserve custom unit if existing product has one outside DEFAULT_UNITS
  const unitOptions = useMemo(() => {
    if (form.unit && !DEFAULT_UNITS.includes(form.unit)) {
      return [form.unit, ...DEFAULT_UNITS];
    }
    return DEFAULT_UNITS;
  }, [form.unit]);

  const wholesaleNum = Number(form.Price) || 0;
  const retailNum = Number(form.retailPrice) || 0;
  const profit = retailNum - wholesaleNum;
  const marginPct = retailNum > 0 ? Math.round((profit / retailNum) * 100) : 0;
  const clampedBarPct = Math.max(0, Math.min(100, marginPct));
  const activeBuffer = Number(
    form.bufferStock !== '' && form.bufferStock !== null && form.bufferStock !== undefined
      ? form.bufferStock
      : (globalBufferStock ?? 2)
  );
  const isLowStock = Number(form.stockQuantity || 0) <= activeBuffer;

  return (
    <section id="zone-pricing" className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-[0_6px_20px_-6px_rgba(15,23,42,0.14)] scroll-mt-16">
      {/* Soft Emerald-Tinted Financial Header Bar */}
      <div className="bg-emerald-50/85 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-100 border-b border-emerald-100 dark:border-emerald-900/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h3 className="text-sm font-extrabold tracking-tight">
              ราคาและสต๊อก (Pricing & Stock)
            </h3>
          </div>

          {retailNum > 0 && wholesaleNum > 0 && (
            <div className="flex items-center gap-2.5 px-3 py-1 rounded-lg bg-white/90 dark:bg-slate-900/70 ring-1 ring-emerald-200/80 dark:ring-emerald-800/50">
              <TrendingUp size={13} className={profit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-300'} />
              <span className={`text-xs font-extrabold tabular-nums ${profit < 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                {profit < 0 ? `ขาดทุน ฿${Math.abs(profit).toLocaleString()}` : `กำไร +฿${profit.toLocaleString()} (${marginPct}%)`}
              </span>
              <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden hidden sm:block">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    profit < 0 ? 'bg-rose-500' : marginPct >= 20 ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${profit < 0 ? 100 : clampedBarPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-lg bg-white/90 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-800 ring-1 ring-emerald-200/70 dark:ring-emerald-800/50 transition-colors">
          <input
            type="checkbox"
            checked={isAutoCalc}
            onChange={e => (handleToggleAutoCalc ? handleToggleAutoCalc(e.target.checked) : setIsAutoCalc(e.target.checked))}
            className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            คำนวณราคาปลีกอัตโนมัติ
          </span>
        </label>
      </div>

      <div className="p-5 space-y-4">
        {/* 3 High-Contrast KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {/* Wholesale KPI */}
          <div className="lg:col-span-2 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 ring-1 ring-blue-200/80 dark:ring-blue-800/60 p-3.5 transition-all focus-within:ring-2 focus-within:ring-blue-500">
            <div className="flex items-center justify-between text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider mb-1">
              <span>ราคาส่ง ฐาน (Price) *</span>
              <span className="px-1.5 py-0.5 rounded bg-blue-600/10 text-[10px]">เฉพาะแอดมิน</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-blue-600 dark:text-blue-400">฿</span>
              <input
                type="number"
                required
                min="0"
                value={form.Price}
                onChange={e => handlePriceChange(e.target.value, 'Price')}
                className="w-full bg-transparent outline-none text-2xl font-black tabular-nums text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Retail KPI */}
          <div className="lg:col-span-2 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 ring-1 ring-emerald-200/80 dark:ring-emerald-800/60 p-3.5 transition-all focus-within:ring-2 focus-within:ring-emerald-500">
            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider mb-1">
              <span>ราคาปลีก (Retail) *</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-600/10 text-[10px]">แสดงหน้าเว็บ</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">฿</span>
              <input
                type="number"
                required
                min="0"
                value={form.retailPrice}
                onChange={e => handlePriceChange(e.target.value, 'retailPrice')}
                className="w-full bg-transparent outline-none text-2xl font-black tabular-nums text-slate-900 dark:text-white"
              />
            </div>
            {retailNum > 0 && wholesaleNum > 0 && retailNum < wholesaleNum && (
              <div className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                <AlertTriangle size={12} />
                <span>ราคาปลีกต่ำกว่าราคาส่งฐาน (อาจขาดทุน)</span>
              </div>
            )}
          </div>

          {/* Stock KPI */}
          <div className={`lg:col-span-1 rounded-xl p-3.5 transition-all focus-within:ring-2 focus-within:ring-slate-900/30 ${
            isLowStock
              ? 'bg-amber-50/90 dark:bg-amber-950/35 ring-1 ring-amber-300/80 dark:ring-amber-700/60'
              : 'bg-slate-100/90 dark:bg-slate-800/90 ring-1 ring-slate-200/80 dark:ring-slate-700/60'
          }`}>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider mb-1">
              <span className={isLowStock ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}>
                สต๊อกจริง *
              </span>
              {isLowStock && (
                <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400">ใกล้หมด</span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5">
              <input
                type="number"
                required
                min="0"
                value={form.stockQuantity}
                onChange={e => setForm(prev => ({ ...prev, stockQuantity: Number(e.target.value) }))}
                className="w-full bg-transparent outline-none text-2xl font-black tabular-nums text-slate-900 dark:text-white"
              />
              <span className="text-xs font-bold text-slate-500 shrink-0">{form.unit || 'ชิ้น'}</span>
            </div>
          </div>
        </div>

        {/* Quiet Recessed Logistics Tray */}
        <div className="rounded-xl bg-slate-100/90 dark:bg-slate-800/60 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
              หน่วยนับ
            </label>
            <select
              value={form.unit}
              onChange={e => setForm(prev => ({ ...prev, unit: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-slate-900/15 cursor-pointer"
            >
              {unitOptions.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
              ตำแหน่งจัดเก็บ (Location)
            </label>
            <input
              type="text"
              value={form.warehouseLocation}
              placeholder="เช่น ล็อก A2-04"
              onChange={e => setForm(prev => ({ ...prev, warehouseLocation: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="sm:col-span-2 flex items-end">
            {isManagerOrOwner ? (
              <div className="w-full">
                <label className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Shield size={12} /> บัฟเฟอร์พิเศษ (Override)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.bufferStock === null || form.bufferStock === undefined ? '' : form.bufferStock}
                  onChange={e => setForm(prev => ({ ...prev, bufferStock: e.target.value }))}
                  placeholder={`ปล่อยว่าง = ใช้ค่าพื้นฐาน (${globalBufferStock ?? 2})`}
                  className="w-full h-9 px-3 rounded-lg bg-amber-50/90 dark:bg-amber-950/30 text-sm font-semibold text-amber-900 dark:text-amber-200 placeholder:text-amber-600/60 outline-none focus:ring-2 focus:ring-amber-500/40"
                />
              </div>
            ) : (
              <div className="w-full bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400 text-[11px] uppercase tracking-wider font-bold px-3 rounded-lg flex items-center justify-center gap-2 h-9">
                <Shield size={14} /> บัฟเฟอร์สต๊อกถูกจัดการโดยส่วนกลาง
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
