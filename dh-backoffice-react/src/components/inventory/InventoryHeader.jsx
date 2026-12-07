import { useState, useEffect, useRef } from 'react';
import {
  Boxes,
  Filter,
  CalendarClock,
  Search,
  X,
  FileUp,
  RefreshCw,
  FileSpreadsheet,
  HelpCircle,
  Plus,
  ChevronDown,
  DatabaseZap,
} from 'lucide-react';

const CATEGORY_MAP = {
  Panel: '💻',
  Screen: '💻',
  Battery: '🔋',
  Keyboard: '⌨️',
  Adapter: '🔌',
  Hinge: '⛓️',
  Cable: '🪢',
  'Cooling Fan': '❄️',
  Speaker: '🔊',
  Other: '📦',
};

export default function InventoryHeader({
  searchTerm,
  setSearchTerm,
  filterCategory,
  setFilterCategory,
  salesPeriod,
  setSalesPeriod,
  categories = [],
  totalCount,
  filteredCount,
  onAddProduct,
  onImportProduct,
  onExportProduct,
  onGuideOpen,
  onRecalculateStats,
  isRecalculating = false,
}) {
  const [localSearch, setLocalSearch] = useState(searchTerm);
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const syncMenuRef = useRef(null);

  useEffect(() => {
    setLocalSearch(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (syncMenuRef.current && !syncMenuRef.current.contains(event.target)) {
        setSyncMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const hasTotalCount = typeof totalCount === 'number' && totalCount > 0;
  const isFiltered = Boolean((localSearch || '').trim()) || filterCategory !== 'All';
  const displayFilteredCount = typeof filteredCount === 'number' ? filteredCount : totalCount;

  return (
    <header className="relative z-40 shrink-0 rounded-xl bg-gradient-to-r from-[#0f172a] via-[#172542] to-[#1d2b4f] px-3.5 py-2.5 shadow-[0_10px_28px_-10px_rgba(15,23,42,0.55)]">
      {/* Subtle directional metallic sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.14),transparent_50%)]"
      />

      <div className="relative z-10 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-3">
        {/* Zone 1: Identity + Live SKU Count Pill */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400/25 to-cyan-500/10 text-sky-300 shadow-inner ring-1 ring-white/15">
              <Boxes size={18} strokeWidth={2.25} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight leading-none text-white whitespace-nowrap">
                  Inventory
                </h1>
                {hasTotalCount && (
                  <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-sky-200 whitespace-nowrap">
                    {isFiltered
                      ? `${displayFilteredCount.toLocaleString()} / ${totalCount.toLocaleString()} SKU`
                      : `${totalCount.toLocaleString()} SKU`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-slate-300/90 truncate">
                ระบบจัดการคลังสินค้า สต๊อก และราคาขาย
              </p>
            </div>
          </div>

          {/* Mobile Primary CTA */}
          <button
            type="button"
            onClick={onAddProduct}
            className="flex xl:hidden h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-500 px-3 text-xs font-bold text-white shadow-md shadow-cyan-500/25 hover:from-cyan-400 hover:to-sky-400 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span>เพิ่มสินค้า</span>
          </button>
        </div>

        {/* Zone 2: Center Search + Category & Period Filters */}
        <div className="flex flex-1 flex-wrap items-center gap-2 xl:flex-nowrap xl:justify-center xl:max-w-2xl">
          {/* Hero Focal Point #1: Crisp White Search Input */}
          <div className="relative flex-1 min-w-[200px] xl:max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => {
                const val = e.target.value;
                setLocalSearch(val);
                setSearchTerm(val);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setSearchTerm(localSearch);
                } else if (e.key === 'Escape') {
                  setLocalSearch('');
                  setSearchTerm('');
                }
              }}
              placeholder="ค้นหา SKU, ชื่อรุ่น, แท็ก..."
              className="h-9 w-full rounded-lg bg-white pl-9 pr-14 text-xs font-medium text-slate-900 placeholder:text-slate-400 shadow-sm outline-none ring-2 ring-transparent focus:ring-cyan-400 transition-all"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {localSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setSearchTerm('');
                  }}
                  title="ล้างคำค้นหา (ESC)"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 select-none">
                  ESC
                </kbd>
              )}
            </div>
          </div>

          {/* Category Filter */}
          <div className="relative flex h-9 items-center rounded-lg bg-white/10 hover:bg-white/15 focus-within:bg-white/15 focus-within:ring-2 focus-within:ring-cyan-400/70 transition-colors">
            <Filter size={13} className="pointer-events-none ml-2.5 text-sky-300 shrink-0" />
            <select
              aria-label="กรองตามหมวดหมู่"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-full appearance-none bg-transparent pl-2 pr-7 text-xs font-bold text-white outline-none cursor-pointer [&>option]:bg-slate-800 [&>option]:text-slate-100"
            >
              <option value="All">ทุกหมวดหมู่</option>
              {categories.map((cat) => {
                const catType = cat.type || cat.name;
                const emoji = CATEGORY_MAP[catType] || '📦';
                return (
                  <option key={cat.id || catType} value={catType}>
                    {emoji} {cat.name} {cat.type && cat.name !== cat.type ? `(${cat.type})` : ''}
                  </option>
                );
              })}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-300"
            />
          </div>

          {/* Sales Period Filter */}
          <div className="relative hidden sm:flex h-9 items-center rounded-lg bg-white/10 hover:bg-white/15 focus-within:bg-white/15 focus-within:ring-2 focus-within:ring-cyan-400/70 transition-colors">
            <CalendarClock size={13} className="pointer-events-none ml-2.5 text-amber-300 shrink-0" />
            <select
              aria-label="ช่วงเวลาสถิติ"
              value={salesPeriod}
              onChange={(e) => setSalesPeriod(e.target.value)}
              className="h-full appearance-none bg-transparent pl-2 pr-7 text-xs font-bold text-white outline-none cursor-pointer [&>option]:bg-slate-800 [&>option]:text-slate-100"
            >
              <option value="7">สถิติ: 7 วัน</option>
              <option value="30">สถิติ: 30 วัน</option>
              <option value="90">สถิติ: 90 วัน</option>
              <option value="365">สถิติ: 1 ปี</option>
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-300"
            />
          </div>
        </div>

        {/* Zone 3: Secondary Tool Cluster + Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 xl:flex-nowrap xl:justify-end shrink-0">
          <div className="flex items-center gap-0.5 rounded-lg bg-white/[0.08] p-1">
            <button
              type="button"
              onClick={onImportProduct}
              title="นำเข้าสินค้าจากไฟล์ Excel"
              className="flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-slate-100 hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileUp size={13} className="text-cyan-300 shrink-0" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={onExportProduct}
              title="ส่งออกข้อมูลสินค้าเป็น Excel"
              className="flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-slate-100 hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet size={13} className="text-emerald-300 shrink-0" />
              <span>Export</span>
            </button>

            {onRecalculateStats && (
              <div ref={syncMenuRef} className="relative flex items-center">
                <button
                  type="button"
                  disabled={isRecalculating}
                  onClick={() => onRecalculateStats({ bypassShards: false })}
                  title="ซิงค์สถิติและข้อมูลคลังสินค้า (0-8 Reads)"
                  className="flex h-7 items-center gap-1.5 rounded-l-md px-2.5 text-xs font-bold text-slate-100 hover:bg-white/15 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw
                    size={13}
                    className={`text-sky-300 shrink-0 ${isRecalculating ? 'animate-spin' : ''}`}
                  />
                  <span>{isRecalculating ? 'กำลังคำนวณ...' : '5D Sync'}</span>
                </button>
                <button
                  type="button"
                  disabled={isRecalculating}
                  onClick={() => setSyncMenuOpen((prev) => !prev)}
                  aria-label="ตัวเลือกการซิงค์เพิ่มเติม"
                  title="ตัวเลือกการซิงค์ขั้นสูง"
                  className="flex h-7 items-center rounded-r-md px-1 text-slate-300 hover:bg-white/15 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <ChevronDown size={12} />
                </button>

                {syncMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-60 rounded-xl bg-slate-900 p-1.5 text-left shadow-2xl ring-1 ring-white/15 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setSyncMenuOpen(false);
                        onRecalculateStats({ bypassShards: false });
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <RefreshCw size={14} className="mt-0.5 text-sky-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">ซิงค์ปกติ (แนะนำ)</div>
                        <div className="text-[10px] text-slate-400">
                          อัปเดตสถิติ + แคชกลาง (0-8 Reads)
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSyncMenuOpen(false);
                        onRecalculateStats({ bypassShards: true });
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-amber-500/15 transition-colors cursor-pointer"
                    >
                      <DatabaseZap size={14} className="mt-0.5 text-amber-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-amber-200">
                          ดึงข้อมูลสด 100% (Bypass Cache)
                        </div>
                        <div className="text-[10px] text-slate-400">
                          ล้างแคชในเครื่องแล้วโหลดสดจากฐานข้อมูล
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onGuideOpen}
              title="คู่มือการใช้งาน"
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <HelpCircle size={13} className="shrink-0" />
              <span className="hidden 2xl:inline">คู่มือ</span>
            </button>
          </div>

          <div className="hidden xl:block h-5 w-px bg-white/15" />

          {/* Hero Focal Point #2: Primary CTA */}
          <button
            type="button"
            onClick={onAddProduct}
            className="hidden xl:flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-sky-500 px-3.5 text-xs font-bold text-white shadow-lg shadow-cyan-500/25 ring-1 ring-inset ring-white/25 hover:from-cyan-400 hover:to-sky-400 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span>เพิ่มสินค้าใหม่</span>
          </button>
        </div>
      </div>
    </header>
  );
}
