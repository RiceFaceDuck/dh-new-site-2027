import React from 'react';
import { Globe, Clock } from 'lucide-react';
import { useWebTrafficStats } from './hooks/useWebTrafficStats';
import { SortableWidgetCard } from './SortableWidgetCard';

/**
 * วิดเจ็ตแสดงสถิติการเข้าชมหน้าเว็บขนาดกะทัดรัด (2x2 Compact Tile)
 * ป้ายเวลาอัปเดตเป็น Static Badge (Calm UI Invariant)
 */
export const WebTrafficCard = ({ id = 'web_traffic' }) => {
  const { stats, loading } = useWebTrafficStats();

  const items = [
    { label: 'เมื่อวาน', value: stats.yesterday },
    { label: '7 วันล่าสุด', value: stats.last7Days },
    { label: '30 วันล่าสุด', value: stats.last30Days },
    { label: 'ตั้งแต่ต้น', value: stats.allTime },
  ];

  return (
    <SortableWidgetCard
      id={id}
      title="สถิติเข้าชมเว็บ"
      icon={Globe}
      iconColor="text-sky-400"
      headerRight={
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-300">
          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{loading ? 'กำลังโหลด...' : stats.lastUpdatedText}</span>
        </span>
      }
    >
      <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 dark:divide-slate-700/60">
        {items.map((item) => (
          <div key={item.label} className="px-3.5 py-2.5 flex flex-col justify-center">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </span>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {loading ? '-' : Number(item.value).toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400">ครั้ง</span>
            </div>
          </div>
        ))}
      </div>
    </SortableWidgetCard>
  );
};
