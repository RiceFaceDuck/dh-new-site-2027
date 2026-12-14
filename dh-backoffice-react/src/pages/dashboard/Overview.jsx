import React from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { LayoutGrid, RotateCcw } from 'lucide-react';
import { WebTrafficCard } from '../../components/overview/WebTrafficCard';
import { TopSkuSalesWidget } from '../../components/overview/TopSkuSalesWidget';
import { TopCustomersWidget } from '../../components/overview/TopCustomersWidget';
import { useOverviewWidgetOrder } from '../../components/overview/hooks/useOverviewWidgetOrder';

const Overview = () => {
  const { widgetOrder, reorderWidgets, resetOrder } = useOverviewWidgetOrder();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderWidgets(active.id, over.id);
    }
  };

  const renderWidget = (id) => {
    if (id === 'web_traffic') return <WebTrafficCard key={id} id={id} />;
    if (id === 'top_20_sku') return <TopSkuSalesWidget key={id} id={id} />;
    if (id === 'top_20_customers') return <TopCustomersWidget key={id} id={id} />;
    return null;
  };

  return (
    <div
      className="min-h-screen p-4 sm:p-5 bg-[#e8eef6] dark:bg-slate-900"
      style={{
        backgroundImage:
          'radial-gradient(rgba(15, 23, 42, 0.08) 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      }}
    >
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Compact Board Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-white/85 dark:bg-slate-800/85 backdrop-blur-xs shadow-xs">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <LayoutGrid className="w-4 h-4 text-slate-900 dark:text-sky-400 shrink-0" />
            <span className="font-semibold">ภาพรวมระบบ (Widget Board)</span>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              จับไอคอน ⋮⋮ ที่หัววิดเจ็ตเพื่อลากสลับตำแหน่ง (จำตำแหน่งตามบัญชี)
            </span>
          </div>

          <button
            type="button"
            onClick={resetOrder}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-slate-900 text-white hover:bg-slate-800 text-[11px] font-medium transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            รีเซ็ตตำแหน่ง
          </button>
        </div>

        {/* Draggable Widget Board */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={widgetOrder} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
              {widgetOrder.map((id) => renderWidget(id))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
};

export default Overview;
