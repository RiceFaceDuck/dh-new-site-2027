export default function ClaimStatsRow({
  stats,
  activeTab,
  setActiveTab,
  divisionFilter = 'ALL',
  setDivisionFilter
}) {
  const statusTabs = [
    { id: 'all', label: 'ทั้งหมด', count: stats.all || 0 },
    { id: 'pending', label: 'รอรับเรื่อง', count: stats.pending || 0 },
    { id: 'waiting', label: 'รอรับของ', count: stats.waiting || 0 },
    { id: 'processing', label: 'กำลังตรวจ', count: stats.processing || 0 },
    { id: 'completed', label: 'เสร็จสิ้น', count: stats.completed || stats.approved || 0 },
    { id: 'rejected', label: 'ไม่อนุมัติ', count: stats.rejected || 0 },
    { id: 'cancelled', label: 'ยกเลิก', count: stats.cancelled || 0 }
  ];

  const divisionTabs = [
    { id: 'ALL', label: 'ทุกประเภท' },
    { id: 'CLM', label: 'เคลม (CLM)' },
    { id: 'EXC', label: 'เปลี่ยน (EXC)' },
    { id: 'RTN', label: 'คืน (RTN)' }
  ];

  return (
    <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div className="flex items-center gap-1.5 flex-wrap">
        {statusTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-slate-900 text-white dark:bg-blue-600 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`tabular-nums text-[11px] ${active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {setDivisionFilter && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {divisionTabs.map((d) => {
            const active = divisionFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDivisionFilter(d.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
