import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

/**
 * กรอบวิดเจ็ตแบบลากสลับตำแหน่งได้ (Pure UI Component)
 */
export const SortableWidgetCard = ({
  id,
  title,
  icon: Icon,
  iconColor = 'text-sky-400',
  headerRight,
  colSpanClass = '',
  children,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${colSpanClass} rounded-[10px] overflow-hidden bg-white dark:bg-slate-800 transition-shadow ${
        isDragging
          ? 'z-30 shadow-2xl opacity-90 scale-[1.01] ring-2 ring-sky-400/70'
          : 'shadow-[0_4px_20px_rgba(15,23,42,0.08)]'
      }`}
    >
      {/* Dark Obsidian Widget Header */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            title="ลากเพื่อสลับตำแหน่งวิดเจ็ต"
            className="p-1 -ml-1 rounded-[6px] text-slate-400 hover:text-white hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none shrink-0"
          >
            <GripVertical className="w-4 h-4" />
          </button>
          {Icon && <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />}
          <span className="text-xs font-semibold tracking-wide truncate">{title}</span>
        </div>

        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>

      {/* Widget Body */}
      <div>{children}</div>
    </div>
  );
};
