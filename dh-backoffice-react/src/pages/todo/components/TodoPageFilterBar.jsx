import { Search, RotateCcw, X } from 'lucide-react';

const CATEGORY_CHIPS = [
  { id: 'ALL', label: 'ทุกหมวด' },
  { id: 'URGENT', label: 'ด่วน / ค้างนาน' },
  { id: 'PAYMENT', label: 'ตรวจสลิป' },
  { id: 'REFUND', label: 'โอนเงินคืน' },
  { id: 'TAX', label: 'ใบกำกับภาษี' },
  { id: 'APPROVAL', label: 'เคลม / อนุมัติ' },
  { id: 'SYSTEM', label: 'ตั้งค่า / ทั่วไป' }
];

const TodoPageFilterBar = ({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  categoryFilter = 'ALL',
  setCategoryFilter,
  displayCount,
  counts = {},
  onRefreshCompleted,
  isRefreshing = false
}) => {
  const hasActiveFilter = searchQuery.trim() !== '' || categoryFilter !== 'ALL';

  const handleReset = () => {
    setSearchQuery('');
    if (setCategoryFilter) setCategoryFilter('ALL');
  };

  return (
    <div className="bg-white dark:bg-slate-900 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 shrink-0">
      {/* Search Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="ค้นหาเลขออเดอร์, ชื่อลูกค้า, ชื่องาน..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-md text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 transition-colors"
          />
        </div>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> ล้าง
          </button>
        )}
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setFilterType('PENDING')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
            filterType === 'PENDING'
              ? 'bg-amber-600 text-white border-amber-600'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>ยังไม่ดำเนินการ</span>
          {counts.pending !== undefined && (
            <span className={`px-1.5 py-0.2 rounded text-[11px] font-bold tabular-nums ${
              filterType === 'PENDING' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            }`}>
              {counts.pending}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFilterType('COMPLETED')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
            filterType === 'COMPLETED'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>เสร็จแล้ว</span>
          {counts.completed !== undefined && (
            <span className={`px-1.5 py-0.2 rounded text-[11px] font-bold tabular-nums ${
              filterType === 'COMPLETED' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            }`}>
              {counts.completed}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFilterType('ALL')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
            filterType === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-700 dark:border-slate-600'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          <span>ทั้งหมด</span>
          {counts.all !== undefined && (
            <span className={`px-1.5 py-0.2 rounded text-[11px] font-bold tabular-nums ${
              filterType === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
            }`}>
              {counts.all}
            </span>
          )}
        </button>

        {/* Refresh Snapshot Bundle (1 Read = 250 items) */}
        {(filterType === 'COMPLETED' || filterType === 'ALL') && onRefreshCompleted && (
          <button
            type="button"
            onClick={onRefreshCompleted}
            disabled={isRefreshing}
            title="รีเฟรชดึงข้อมูลงานเสร็จล่าสุดจากเซิร์ฟเวอร์ (1 Read)"
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'กำลังโหลด...' : 'รีเฟรช'}</span>
          </button>
        )}
      </div>

      {/* Quick Category Chips (0 Firestore Reads - Client Side) */}
      {setCategoryFilter && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_CHIPS.map((chip) => {
            const isActive = categoryFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategoryFilter(chip.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800'
                    : 'bg-slate-100/80 text-slate-600 border-transparent hover:border-slate-300 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
          {hasActiveFilter && (
            <span className="ml-auto text-[11px] font-semibold text-blue-600">
              พบ {displayCount} รายการ
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default TodoPageFilterBar;
