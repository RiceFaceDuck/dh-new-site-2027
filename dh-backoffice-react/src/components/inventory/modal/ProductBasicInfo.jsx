import { useState } from 'react';
import { Plus, X, Copy, Check, ExternalLink, Lock } from 'lucide-react';

export default function ProductBasicInfo({
  form, setForm,
  productData,
  categories,
  isManagerOrOwner,
  handleCategoryChange,
  handleAddCategory
}) {
  const [copiedSku, setCopiedSku] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const handleCopySku = () => {
    if (!form.sku) return;
    navigator.clipboard.writeText(form.sku);
    setCopiedSku(true);
    setTimeout(() => setCopiedSku(false), 1800);
  };

  const autoUrl = form.sku ? `https://dh-servicehub.com/product/${form.sku}` : '';
  const displayUrl = form.landingPageUrl || autoUrl;

  const handleCopyUrl = () => {
    if (!displayUrl) return;
    navigator.clipboard.writeText(displayUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const inputBase =
    'w-full h-10 px-3 rounded-lg bg-slate-100/90 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-orange-500/40 transition-all';

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-5 shadow-[0_4px_16px_-4px_rgba(15,23,42,0.1)] flex flex-col gap-4 h-full">
      {/* Sky-Tinted Priority-1 Hero Band */}
      <div className="rounded-xl bg-sky-50/75 dark:bg-sky-950/25 p-4 space-y-3.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900 dark:text-sky-200">
            ข้อมูลระบุตัวตนหลัก (Identity)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* SKU */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                SKU *
              </label>
              {!!productData && form.sku && (
                <button
                  type="button"
                  onClick={handleCopySku}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-colors ${
                    copiedSku
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {copiedSku ? <Check size={10} /> : <Copy size={10} />}
                  {copiedSku ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                disabled={!!productData}
                required
                value={form.sku}
                onChange={e => setForm(prev => ({ ...prev, sku: e.target.value.replace(/\//g, '-').toUpperCase() }))}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-bold font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-500/40 disabled:opacity-75 disabled:cursor-not-allowed shadow-2xs"
                placeholder="เช่น SCR-001"
              />
              {!!productData && (
                <Lock size={13} className="absolute right-3 top-3.5 text-slate-400 pointer-events-none" />
              )}
            </div>
          </div>

          {/* Category (Single '+' button — duplicate removed) */}
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
              หมวดหมู่ *
            </label>
            {!showAddCat ? (
              <div className="flex gap-1.5">
                <select
                  value={form.category}
                  onChange={e => handleCategoryChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-sky-500/40 cursor-pointer shadow-2xs"
                >
                  {categories.map(cat => {
                    const val = cat.type || cat.name;
                    return <option key={cat.id || val} value={val}>{cat.name || val}</option>;
                  })}
                </select>
                {isManagerOrOwner && (
                  <button
                    type="button"
                    onClick={() => setShowAddCat(true)}
                    className="h-10 w-10 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    title="เพิ่มหมวดหมู่ใหม่"
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-1.5 items-center">
                <input
                  type="text"
                  placeholder="ชื่อหมวดหมู่..."
                  value={newCatName}
                  autoFocus
                  onChange={e => setNewCatName(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newCatName.trim()) {
                        await handleAddCategory(newCatName.trim());
                        setNewCatName('');
                        setShowAddCat(false);
                      }
                    } else if (e.key === 'Escape') {
                      setShowAddCat(false);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none ring-2 ring-sky-500/40"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (newCatName.trim()) {
                      await handleAddCategory(newCatName.trim());
                      setNewCatName('');
                      setShowAddCat(false);
                    }
                  }}
                  className="h-10 px-3 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer"
                >
                  เพิ่ม
                </button>
                <button
                  type="button"
                  onClick={() => { setNewCatName(''); setShowAddCat(false); }}
                  className="h-10 px-2.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Brand */}
          <div>
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
              แบรนด์
            </label>
            <input
              type="text"
              value={form.brand}
              placeholder="เช่น ASUS, Acer, BOE"
              onChange={e => setForm(prev => ({ ...prev, brand: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-500/40 shadow-2xs"
            />
          </div>
        </div>

        {/* Enlarged Priority-1 Product Name */}
        <div>
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
            ชื่อสินค้า (รุ่น / ชนิด) *
          </label>
          <input
            type="text"
            required
            value={form.name}
            placeholder="ระบุชื่อสินค้าแบบชัดเจนเพื่อให้พนักงานและลูกค้าค้นหาง่าย..."
            onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
            className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-slate-900 text-base font-extrabold text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-medium outline-none focus:ring-2 focus:ring-sky-500/50 shadow-2xs"
          />
        </div>
      </div>

      {/* Model & Landing Page URL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
            Model (ที่กำลังขายอยู่)
          </label>
          <input
            type="text"
            value={form.sellingModel}
            placeholder="เช่น NV156FHM-N48"
            onChange={e => setForm(prev => ({ ...prev, sellingModel: e.target.value }))}
            className={inputBase}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Landing Page URL (เว็บ)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!displayUrl}
                onClick={handleCopyUrl}
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                  copiedUrl
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {copiedUrl ? <Check size={11} /> : <Copy size={11} />}
                {copiedUrl ? 'คัดลอกแล้ว' : 'คัดลอก'}
              </button>
              {displayUrl && (
                <a
                  href={displayUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-sky-600 transition-colors"
                  title="เปิดหน้าเว็บสินค้า"
                >
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
          <input
            type="url"
            readOnly
            value={displayUrl}
            placeholder="สร้างอัตโนมัติเมื่อกรอก SKU..."
            onClick={handleCopyUrl}
            className={`${inputBase} text-slate-500 dark:text-slate-400 ${displayUrl ? 'cursor-pointer' : 'cursor-default'}`}
          />
        </div>
      </div>

      {/* Short Description + Spacious Package Size */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-7">
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
            Short Description (จุดเด่น)
          </label>
          <input
            type="text"
            value={form.shortDescription}
            placeholder="คุณสมบัติเด่น 1-2 บรรทัด..."
            onChange={e => setForm(prev => ({ ...prev, shortDescription: e.target.value }))}
            className={inputBase}
          />
        </div>

        <div className="md:col-span-5">
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
            ขนาดแพ็คเกจ (ซม.)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'w', label: 'ก', title: 'ความกว้าง (ซม.)' },
              { key: 'l', label: 'ย', title: 'ความยาว (ซม.)' },
              { key: 'h', label: 'ส', title: 'ความสูง (ซม.)' }
            ].map(dim => (
              <div key={dim.key} className="relative flex items-center">
                <span className="absolute left-2.5 text-xs font-bold text-slate-400 pointer-events-none select-none">
                  {dim.label}
                </span>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  title={dim.title}
                  value={form.packageSize?.[dim.key] || ''}
                  onChange={e =>
                    setForm(prev => ({
                      ...prev,
                      packageSize: { ...(prev.packageSize || {}), [dim.key]: e.target.value }
                    }))
                  }
                  className="w-full h-10 pl-7 pr-2 rounded-lg bg-slate-100/90 dark:bg-slate-800 text-sm font-bold text-right tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-slate-900/15 transition-all"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
