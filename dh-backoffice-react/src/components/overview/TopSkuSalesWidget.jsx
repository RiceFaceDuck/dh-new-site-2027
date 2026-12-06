import React from 'react';
import { TrendingUp, Search, RefreshCw, Package } from 'lucide-react';
import { useTopSkuSales } from './hooks/useTopSkuSales';
import { SortableWidgetCard } from './SortableWidgetCard';

const getRankBadgeClass = (rank) => {
  if (rank === 1) return 'bg-amber-400 text-slate-950 font-bold';
  if (rank === 2) return 'bg-slate-300 text-slate-900 font-bold';
  if (rank === 3) return 'bg-amber-700/90 text-amber-50 font-bold';
  return 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 font-semibold';
};

/**
 * วิดเจ็ต Top 20 SKU ขายดี (30 วันล่าสุด) — ขนาดกะทัดรัด 1 คอลัมน์ (Pure UI)
 */
export const TopSkuSalesWidget = ({ id = 'top_20_sku' }) => {
  const {
    items,
    totalCount,
    loading,
    error,
    sortBy,
    setSortBy,
    searchTerm,
    setSearchTerm,
    maxMetric,
    refresh,
  } = useTopSkuSales();

  return (
    <SortableWidgetCard
      id={id}
      title="Top 20 SKU ขายดี (30 วัน)"
      icon={TrendingUp}
      iconColor="text-emerald-400"
      headerRight={
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded-[4px]">
            {loading ? '...' : `${totalCount} อันดับ`}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            title="รีเฟรชข้อมูลยอดขาย 30 วันล่าสุด"
            className="p-1 rounded-[4px] bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      }
    >
      {/* Compact Filter & Sort Strip */}
      <div className="px-3 py-2 bg-slate-50/80 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/60">
        <div className="relative flex-1 min-w-[140px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="กรอง SKU หรือชื่อสินค้า..."
            className="w-full pl-8 pr-2.5 py-1 rounded-[6px] bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50"
          />
        </div>

        <div className="inline-flex rounded-[6px] bg-slate-200/80 dark:bg-slate-700/70 p-0.5">
          <button
            type="button"
            onClick={() => setSortBy('qty')}
            className={`px-2.5 py-1 rounded-[5px] text-[11px] font-medium transition-colors ${
              sortBy === 'qty'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            จำนวนชิ้น
          </button>
          <button
            type="button"
            onClick={() => setSortBy('revenue')}
            className={`px-2.5 py-1 rounded-[5px] text-[11px] font-medium transition-colors ${
              sortBy === 'revenue'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            ยอดขาย (฿)
          </button>
        </div>
      </div>

      {/* Scrollable Compact 20-Item List */}
      <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
            กำลังสรุปยอดขาย 30 วันล่าสุด...
          </div>
        ) : error ? (
          <div className="py-8 px-4 text-center text-xs text-rose-500">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
            {searchTerm
              ? `ไม่พบ SKU ที่ตรงกับ "${searchTerm}"`
              : 'ยังไม่มีข้อมูลการขายในช่วง 30 วันล่าสุด'}
          </div>
        ) : (
          items.map((item) => {
            const metricVal = Number(item[sortBy] || 0);
            const barPct = Math.max(8, Math.round((metricVal / maxMetric) * 100));

            return (
              <div
                key={item.sku}
                className="px-2.5 py-2 flex items-center gap-2 hover:bg-slate-50/90 dark:hover:bg-slate-700/30 transition-colors"
              >
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-[5px] text-[10px] font-mono tabular-nums shrink-0 ${getRankBadgeClass(
                    item.rank
                  )}`}
                >
                  {item.rank}
                </span>

                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.sku}
                    loading="lazy"
                    className="w-9 h-9 rounded-[6px] object-cover shrink-0 bg-slate-100 dark:bg-slate-700"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-[6px] bg-slate-100 dark:bg-slate-700/70 text-slate-400 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <span className="block font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-400 truncate">
                    {item.sku}
                  </span>
                  <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate leading-tight">
                    {item.name}
                  </p>
                </div>

                <div className="w-20 sm:w-24 shrink-0 flex flex-col items-end gap-1">
                  <span className="text-[11px] font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {sortBy === 'qty'
                      ? `${Number(item.qty).toLocaleString()} ชิ้น`
                      : `฿${Number(item.revenue).toLocaleString()}`}
                  </span>
                  <div className="w-full h-1.5 rounded-[4px] bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-[4px] ${
                        sortBy === 'qty' ? 'bg-sky-500' : 'bg-emerald-500'
                      }`}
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
