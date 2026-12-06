import { useState, useEffect, useRef } from 'react';
import { Calendar, Search, X, Download, HelpCircle, ShieldCheck } from 'lucide-react';
import WarrantyCheckModal from '../../../components/common/WarrantyCheckModal';

export default function ClaimHeader({
  startDate, setStartDate,
  endDate, setEndDate,
  searchTerm, setSearchTerm,
  onExport,
  onOpenGuide
}) {
  const [isWarrantyModalOpen, setIsWarrantyModalOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <header className="shrink-0 relative overflow-hidden bg-gradient-to-r from-[#0f172a] via-[#16213a] to-[#1d2b4f] text-white rounded-[18px] px-5 py-3.5 border border-white/10 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.38)]">
        <div className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          {/* Left Identity with 3D Clay Icon */}
          <div className="flex items-center gap-3.5 shrink-0">
            <img
              src="/assets/manager-icons/warranty_checker.png"
              alt="รับเคลม / เปลี่ยน / คืนสินค้า"
              className="w-11 h-11 object-contain drop-shadow-[0_6px_14px_rgba(59,130,246,0.4)] shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-[17px] font-bold tracking-tight text-white flex items-center gap-1.5">
                  รับเคลม / เปลี่ยน / คืนสินค้า
                  {onOpenGuide && (
                    <button
                      type="button"
                      onClick={onOpenGuide}
                      className="text-slate-300/80 hover:text-white transition-colors cursor-pointer"
                      title="คู่มือการใช้งาน"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                  )}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/20 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-300/80">
                DH Notebook • จัดการคำร้องบริการหลังการขาย (CLM / EXC / RTN)
              </p>
            </div>
          </div>

          {/* Center Frosted Glass Search Input (Ctrl+K) */}
          <div className="flex-1 max-w-md w-full">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-300/80 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหา CLM / EXC / RTN, เลขบิล, SKU, ลูกค้า... (Ctrl+K)"
                className="w-full pl-10 pr-16 py-2 bg-white/10 hover:bg-white/15 focus:bg-white/15 border border-white/15 focus:border-blue-400/60 focus:ring-3 focus:ring-blue-400/20 text-sm text-white placeholder:text-slate-300/70 rounded-[12px] outline-none transition-all"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 text-xs text-slate-200 hover:text-white px-2 py-0.5 rounded-[8px] bg-white/15 cursor-pointer"
                >
                  ล้าง
                </button>
              ) : (
                <kbd className="absolute right-3 text-[10px] font-mono text-slate-300 bg-white/10 px-1.5 py-0.5 rounded-md border border-white/10">
                  Ctrl+K
                </kbd>
              )}
            </div>
          </div>

          {/* Right Harmonized Action Cluster */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="h-[36px] px-2.5 rounded-[10px] bg-white/10 border border-white/10 flex items-center gap-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent outline-none text-xs text-white [color-scheme:dark] w-[112px]"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent outline-none text-xs text-white [color-scheme:dark] w-[112px]"
              />
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => { setStartDate(''); setEndDate(''); }}
                  className="text-slate-300 hover:text-white cursor-pointer"
                  title="ล้างวันที่"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsWarrantyModalOpen(true)}
              className="h-[36px] px-3.5 rounded-[10px] bg-blue-500/90 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>ตรวจสอบประกัน</span>
            </button>

            {onExport && (
              <button
                type="button"
                onClick={onExport}
                className="h-[36px] px-3.5 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                title="Export เป็นไฟล์ CSV"
              >
                <Download className="w-3.5 h-3.5 text-sky-300" />
                <span>Export</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <WarrantyCheckModal
        isOpen={isWarrantyModalOpen}
        onClose={() => setIsWarrantyModalOpen(false)}
      />
    </>
  );
}
