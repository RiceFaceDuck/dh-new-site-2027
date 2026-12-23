import React from 'react';
import { Eye } from 'lucide-react';

/**
 * ป้ายแสดงยอดการเข้าชมหน้าร้านพาร์ทเนอร์ (All-time & Today Views)
 * Calm UI Static Pill — ไม่มีแอนิเมชันรบกวนสายตา
 */
const StoreViewBadge = ({
  viewCount = 0,
  todayViewCount = 0,
  views = null,
  className = ''
}) => {
  const allTimeVal = Number(views?.allTime ?? viewCount ?? 0);
  const todayVal = Number(views?.today ?? todayViewCount ?? 0);

  const formattedViews = allTimeVal.toLocaleString('th-TH');
  const formattedToday = todayVal.toLocaleString('th-TH');

  return (
    <div
      title={`ยอดเข้าชมหน้าร้านทั้งหมด: ${formattedViews} ครั้ง (วันนี้: ${formattedToday} ครั้ง)`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-normal text-[#2E3440] bg-white/90 border border-[#1C1917]/15 rounded-md select-none tabular-nums shadow-2xs ${className}`}
    >
      <Eye size={14} className="text-stone-500 shrink-0" aria-hidden="true" />
      <span>
        เข้าชม <strong className="font-semibold text-[#14171C]">{formattedViews}</strong>
        <span className="text-stone-300 mx-1.5">·</span>
        <span>
          วันนี้ <strong className="font-semibold text-[#14171C]">{formattedToday}</strong>
        </span>
      </span>
    </div>
  );
};

export default React.memo(StoreViewBadge);
