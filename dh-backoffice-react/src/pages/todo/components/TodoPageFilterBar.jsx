import { RotateCcw, X } from 'lucide-react';

const CATEGORY_CHIPS = [
  { id: 'ALL', label: 'ทุกหมวด' },
  { id: 'URGENT', label: 'ด่วน' },
  { id: 'PAYMENT', label: 'ตรวจสลิป' },
  { id: 'REFUND', label: 'โอนคืน' },
  { id: 'TAX', label: 'ภาษี' },
  { id: 'APPROVAL', label: 'เคลม/อนุมัติ' },
  { id: 'SYSTEM', label: 'ทั่วไป' }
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
    if (setSearchQuery) setSearchQuery('');
    if (setCategoryFilter) setCategoryFilter('ALL');
  };

  const tabs = [
    { id: 'PENDING', label: 'ค้างอยู่', count: counts.pending },
    { id: 'COMPLETED', label: 'เสร็จแล้ว', count: counts.completed },
    { id: 'ALL', label: 'ทั้งหมด', count: counts.all }
  ];

  return (
    <div className="bg-white dark:bg-slate-900 px-4 py-3 border-b border-slate-200/70 dark:border-slate-800 shrink-0 space-y-2.5">
      {/* Row 1: Pill Status Tabs + Count + Refresh */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {tabs.map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`tabular-nums text-[11px] ${active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-400 tabular-nums">
            {displayCount} รายการ
          </span>
          {(filterType === 'COMPLETED' || filterType === 'ALL') && onRefreshCompleted && (
            <button
              type="button"
              onClick={onRefreshCompleted}
              disabled={isRefreshing}
              title="รีเฟรชดึงข้อมูลงานเสร็จล่าสุดจากเซิร์ฟเวอร์ (1 Read)"
              className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Compact Single-Line Category Pills */}
      {setCategoryFilter && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORY_CHIPS.map((chip) => {
            const active = categoryFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategoryFilter(chip.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 whitespace-nowrap cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" /> ล้าง
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default TodoPageFilterBar;
