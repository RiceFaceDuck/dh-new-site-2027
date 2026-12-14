import React from 'react';
import { Users, Search, RefreshCw } from 'lucide-react';
import { useTopCustomers } from './hooks/useTopCustomers';
import { SortableWidgetCard } from './SortableWidgetCard';

const TABS = [
  { id: 'sales30d', label: '30D ยอดเงิน', barColor: 'bg-emerald-500' },
  { id: 'bills30d', label: '30D จำนวนบิล', barColor: 'bg-sky-500' },
  { id: 'points', label: 'Credit Point', barColor: 'bg-amber-500' },
];

const getRankBadgeClass = (rank) => {
  if (rank === 1) return 'bg-amber-400 text-slate-950 font-bold';
  if (rank === 2) return 'bg-slate-300 text-slate-900 font-bold';
  if (rank === 3) return 'bg-amber-700/90 text-amber-50 font-bold';
  return 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 font-semibold';
};

const getMetricDisplay = (item, activeTab) => {
  if (activeTab === 'bills30d') {
    return {
      value: item.orderCount30Days,
      text: `${Number(item.orderCount30Days).toLocaleString()} บิล`,
      barColor: 'bg-sky-500',
    };
  }
  if (activeTab === 'points') {
    return {
      value: item.creditPoints,
      text: `${Math.round(item.creditPoints).toLocaleString()} แต้ม`,
      barColor: 'bg-amber-500',
    };
  }
  return {
    value: item.sales30Days,
    text: `฿${Math.round(item.sales30Days).toLocaleString()}`,
    barColor: 'bg-emerald-500',
  };
};

/**
 * วิดเจ็ต Top 20 ลูกค้า (30D Paid Out ยอดเงิน / จำนวนบิล / Credit Point) — Pure UI
 */
export const TopCustomersWidget = ({ id = 'top_20_customers' }) => {
  const {
    items,
    totalCount,
    loading,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    maxMetric,
    refresh,
  } = useTopCustomers();

  return (
    <SortableWidgetCard
      id={id}
      title="Top 20 ลูกค้า"
      icon={Users}
      iconColor="text-amber-400"
      headerRight={
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded-[4px]">
            {loading ? '...' : `${totalCount} อันดับ`}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            title="รีเฟรชข้อมูลลูกค้าล่าสุด"
            className="p-1 rounded-[4px] bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      }
    >
      {/* 3 Tabs + Search Strip */}
      <div className="px-3 py-2 bg-slate-50/80 dark:bg-slate-900/40 space-y-2 border-b border-slate-100 dark:border-slate-700/60">
        <div className="grid grid-cols-3 gap-1 rounded-[6px] bg-slate-200/80 dark:bg-slate-700/70 p-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 py-1 rounded-[5px] text-[11px] font-medium transition-colors truncate ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="กรองชื่อลูกค้า, รหัส หรือเบอร์โทร..."
            className="w-full pl-8 pr-2.5 py-1 rounded-[6px] bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
          />
        </div>
      </div>

      {/* Scrollable Compact 20-Item List */}
      <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
            กำลังโหลดสถิติลูกค้า Top 20...
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
            {searchTerm
              ? `ไม่พบลูกค้าที่ตรงกับ "${searchTerm}"`
              : 'ยังไม่มีข้อมูลลูกค้าในหมวดนี้'}
          </div>
        ) : (
          items.map((item) => {
            const metric = getMetricDisplay(item, activeTab);
            const barPct = Math.max(8, Math.round((metric.value / maxMetric) * 100));

            return (
              <div
                key={item.id || item.rank}
                className="px-2.5 py-2 flex items-center gap-2 hover:bg-slate-50/90 dark:hover:bg-slate-700/30 transition-colors"
              >
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-[5px] text-[10px] font-mono tabular-nums shrink-0 ${getRankBadgeClass(
                    item.rank
                  )}`}
                >
                  {item.rank}
                </span>

                <div className="flex-1 min-w-0">
                  <span className="block font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-400 truncate">
                    {item.displayCode}
                  </span>
                  <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate leading-tight">
                    {item.displayName}
                  </p>
                </div>

                <div className="w-24 sm:w-28 shrink-0 flex flex-col items-end gap-1">
                  <span className="text-[11px] font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {metric.text}
                  </span>
                  <div className="w-full h-1.5 rounded-[4px] bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-[4px] ${metric.barColor}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </SortableWidgetCard>
  );
};
