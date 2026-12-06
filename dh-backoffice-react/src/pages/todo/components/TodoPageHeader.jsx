import { useEffect, useRef } from 'react';
import { HelpCircle, History, Plus, PackageSearch, Search, RotateCcw } from 'lucide-react';

const TodoPageHeader = ({
  navigate,
  setShowHelp,
  setShowNewTaskModal,
  setShowSourcingModal,
  searchQuery = '',
  setSearchQuery,
  pendingCount = 0,
  filterType = 'PENDING',
  onRefreshCompleted,
  isRefreshing = false
}) => {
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
    <header className="shrink-0 relative overflow-hidden bg-gradient-to-r from-[#0f172a] via-[#16213a] to-[#1d2b4f] text-white rounded-[18px] px-5 py-3.5 border border-white/10 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.38)]">
      <div className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Left Identity with 3D Clay Icon */}
        <div className="flex items-center gap-3.5 shrink-0">
          <img
            src="/assets/manager-icons/history.png"
            alt="ศูนย์ปฏิบัติการ"
            className="w-11 h-11 object-contain drop-shadow-[0_6px_14px_rgba(59,130,246,0.4)] shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-[17px] font-bold tracking-tight text-white flex items-center gap-1.5">
                ศูนย์ปฏิบัติการ (Operations)
                <button
                  type="button"
                  onClick={() => setShowHelp(true)}
                  className="text-slate-300/80 hover:text-white transition-colors cursor-pointer"
                  title="คู่มือการใช้งาน"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/20 text-[11px] font-semibold tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {pendingCount > 0 ? `ค้างอยู่ ${pendingCount}` : 'เรียบร้อย'}
              </span>
            </div>
            <p className="text-xs text-slate-300/80">
              DH Notebook • คิวงานเอกสาร สลิป และคำร้องอนุมัติ
            </p>
          </div>
        </div>

        {/* Center Frosted Glass Search Input (Ctrl+K) */}
        {setSearchQuery && (
          <div className="flex-1 max-w-md w-full">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-300/80 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเลขออเดอร์, ลูกค้า หรือชื่องาน... (กด / หรือ Ctrl+K)"
                className="w-full pl-10 pr-16 py-2 bg-white/10 hover:bg-white/15 focus:bg-white/15 border border-white/15 focus:border-blue-400/60 focus:ring-3 focus:ring-blue-400/20 text-sm text-white placeholder:text-slate-300/70 rounded-[12px] outline-none transition-all"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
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
        )}

        {/* Right Harmonized Action Cluster */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSourcingModal(true)}
            className="px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <PackageSearch className="w-3.5 h-3.5 text-amber-300" />
            <span>สินค้าไม่มีขาย</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/todo/archive')}
            className="px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-sky-300" />
            <span>ประวัติ</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewTaskModal(true)}
            className="px-3.5 py-2 rounded-[10px] bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-blue-500/30 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>สร้างงาน</span>
          </button>
          {(filterType === 'COMPLETED' || filterType === 'ALL') && onRefreshCompleted && (
            <button
              type="button"
              onClick={onRefreshCompleted}
              disabled={isRefreshing}
              title="รีเฟรชดึงข้อมูลงานเสร็จล่าสุดจากเซิร์ฟเวอร์ (1 Read)"
              className="p-2.5 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-200 transition-all disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-300' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default TodoPageHeader;
