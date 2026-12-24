import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Barcode, Gift, GripVertical, PackagePlus, Plus, X } from 'lucide-react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formatMoney, NOTE_COLORS } from '../../utils/billingV2Formatters';
import { buildProductSearchIndex, getRankedProductMatches } from '../../utils/productSearchRanker';
import LineItemNoteEditor from './LineItemNoteEditor';
import NumericInput from './NumericInput';
import ProductSearchPortal from './ProductSearchPortal';
import TaxModeDropdown from './TaxModeDropdown';

const renderStockBadge = (row) => {
  if (row.stock === null || row.stock === undefined) {
    return <span className="text-slate-400 text-[12px]">-</span>;
  }
  const stk = Number(row.stock);
  if (stk <= 0) return <span className="text-red-600 font-semibold text-[12px]">หมด (0)</span>;
  if (stk < Number(row.qty || 1)) {
    return <span className="text-red-600 font-semibold text-[12px]">ไม่พอ ({stk})</span>;
  }
  if (stk <= 3) return <span className="text-amber-600 font-semibold text-[12px]">เหลือ {stk}</span>;
  return <span className="text-emerald-600 font-medium text-[12px]">{stk} ชิ้น</span>;
};

function SortableLineItemRow({ id, disabled, className, children }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`${className} ${
        isDragging ? 'relative z-20 shadow-md ring-1 ring-blue-300 !bg-blue-50/90' : ''
      }`}
    >
      <td className="py-2.5 pl-2 pr-0.5 pt-3.5 text-center align-top w-[32px]">
        <button
          type="button"
          {...attributes}
          {...listeners}
          disabled={disabled}
          aria-label="ลากเพื่อสลับตำแหน่งรายการ"
          title={disabled ? 'มีรายการเดียว' : 'กดค้างลากขึ้น-ลงเพื่อสลับตำแหน่ง'}
          className={`p-1 rounded inline-flex items-center justify-center touch-none select-none ${
            disabled
              ? 'text-slate-300 cursor-default'
              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-grab active:cursor-grabbing'
          }`}
        >
          <GripVertical size={15} />
        </button>
      </td>
      {children}
    </tr>
  );
}

export default function LineItemsTable({
  draft,
  calc,
  products,
  firstItemInputRef,
  onUpdateDraft,
  onPickProduct,
  onUpdateRow,
  onAddRow,
  onRemoveRow,
  onReorderRows,
  onBarcodeMatch,
  onToggleFreebieItem,
  onOpenFreebieModal,
  onOpenQuickSku
}) {
  const [openRowDropdown, setOpenRowDropdown] = useState(null);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [dropdownRect, setDropdownRect] = useState(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [showBarcodeBox, setShowBarcodeBox] = useState(false);

  const rowInputRefs = useRef({});
  const priceInputRefs = useRef({});
  const blurTimerRef = useRef(null);
  const focusPriceTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      if (focusPriceTimerRef.current) clearTimeout(focusPriceTimerRef.current);
    };
  }, []);

  const handleCommitCustomItem = useCallback(
    (rowIdx, rawName) => {
      const cleanName = String(rawName || '').trim();
      if (!cleanName) return;
      onUpdateRow(rowIdx, {
        sku: '',
        name: cleanName,
        stock: null,
        baseWholesale: 0,
        baseRetail: 0,
        isCustom: true
      });
      setOpenRowDropdown(null);
      if (focusPriceTimerRef.current) clearTimeout(focusPriceTimerRef.current);
      focusPriceTimerRef.current = setTimeout(() => {
        focusPriceTimerRef.current = null;
        const priceEl = priceInputRefs.current[rowIdx];
        if (priceEl) {
          priceEl.focus();
          priceEl.select?.();
        }
      }, 30);
    },
    [onUpdateRow]
  );

  const indexedProducts = useMemo(() => buildProductSearchIndex(products), [products]);
  const defaultTopProducts = useMemo(
    () => getRankedProductMatches(indexedProducts, ''),
    [indexedProducts]
  );

  const activeRowQuery =
    openRowDropdown !== null ? draft.items?.[openRowDropdown]?.name || '' : '';

  const activeMatches = useMemo(() => {
    if (openRowDropdown === null) return [];
    if (!String(activeRowQuery || '').trim()) return defaultTopProducts;
    return getRankedProductMatches(indexedProducts, activeRowQuery);
  }, [openRowDropdown, indexedProducts, activeRowQuery, defaultTopProducts]);

  const updateDropdownPosition = useCallback((rowIdx) => {
    const el = rowInputRefs.current[rowIdx];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const width = Math.min(Math.max(rect.width, 480), window.innerWidth - 24);
    const left = Math.min(rect.left, window.innerWidth - width - 12);

    setDropdownRect({
      openUpward,
      top: openUpward ? undefined : rect.bottom + 4,
      bottom: openUpward ? Math.max(12, window.innerHeight - rect.top + 4) : undefined,
      left: Math.max(12, left),
      width,
      maxHeight: openUpward
        ? Math.min(320, Math.max(140, rect.top - 64))
        : Math.min(340, Math.max(180, spaceBelow))
    });
  }, []);

  useEffect(() => {
    if (openRowDropdown === null) {
      setDropdownRect(null);
      return;
    }
    setHighlightIdx(0);
    updateDropdownPosition(openRowDropdown);

    const handleReposition = () => updateDropdownPosition(openRowDropdown);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [openRowDropdown, updateDropdownPosition]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const items = draft.items || [];
  const itemIds = useMemo(
    () => items.map((row, idx) => String(row.rowKey ?? idx)),
    [items]
  );

  const handleDragStart = useCallback(() => {
    setOpenRowDropdown(null);
  }, []);

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = itemIds.indexOf(String(active.id));
      const newIndex = itemIds.indexOf(String(over.id));
      if (oldIndex >= 0 && newIndex >= 0) {
        onReorderRows?.(oldIndex, newIndex);
      }
    },
    [itemIds, onReorderRows]
  );

  return (
    <section className="bv2-sheet">
      {/* Sheet Header: Title + Tax Mode + Quick Barcode Bar */}
      <div className="bv2-sheet-head">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
            <span className="bv2-step-dot">2</span>
            <span>ตารางของรายการ</span>
          </div>
          <TaxModeDropdown
            value={draft.vatType}
            onChange={(val) => onUpdateDraft({ vatType: val })}
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="hidden xl:inline text-[11.5px] text-slate-500">
            0 Read Cache · กด F3
          </span>
          {showBarcodeBox && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (onBarcodeMatch(barcodeInput)) setBarcodeInput('');
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                className="bv2-input bv2-num"
                style={{ width: '210px', height: '32px' }}
                placeholder="ยิง SKU แล้วกด Enter..."
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                autoFocus
              />
            </form>
          )}
          <button
            type="button"
            className="bv2-btn bv2-btn-soft-blue bv2-btn-sm"
            onClick={() => setShowBarcodeBox((v) => !v)}
          >
            <Barcode size={15} /> สแกนบาร์โค้ด / ยิง SKU ด่วน
          </button>
        </div>
      </div>

      {/* Deep Slate Header Line Items Table */}
      <div className="overflow-x-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-[var(--bv2-table-head)] text-slate-50 text-[12px]">
                <th className="py-2.5 px-1 w-[32px]" aria-label="เรียงลำดับ" />
                <th className="py-2.5 px-3 text-left font-semibold">รายละเอียดรายการ</th>
                <th className="py-2.5 px-2 text-center font-semibold w-[86px]">คงเหลือ</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[84px]">ปริมาณ</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[112px]">อัตรา (฿)</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[98px]">ส่วนลด/ชิ้น</th>
                <th className="py-2.5 px-2 text-center font-semibold w-[112px]">ภาษี</th>
                <th className="py-2.5 px-3 text-right font-semibold w-[116px]">จำนวนเงิน</th>
                <th className="py-2.5 px-2 w-[38px]" />
              </tr>
            </thead>
            <tbody>
              <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
                {items.map((row, idx) => {
                  const lineTotal = row.isFreebie
                    ? 0
                    : Math.max(
                        0,
                        (Number(row.qty) || 0) * (Number(row.price) || 0) -
                          (Number(row.discount) || 0) * (Number(row.qty) || 0)
                      );
                  const activeColorObj =
                    NOTE_COLORS.find((c) => c.key === row.noteColor) || NOTE_COLORS[0];
                  const hasSavedNote = Boolean(row.note && row.note.trim());
                  const rowId = itemIds[idx];

                  return (
                    <SortableLineItemRow
                      key={rowId}
                      id={rowId}
                      disabled={items.length <= 1}
                      className={`border-b border-slate-200 align-top ${
                        idx % 2 === 0 ? 'bg-[#f8fafc]' : 'bg-[#f1f5f9]'
                      }`}
                    >
                    <td className="p-2.5">
                      <input
                        ref={(el) => {
                          rowInputRefs.current[idx] = el;
                          if (idx === 0 && firstItemInputRef) {
                            firstItemInputRef.current = el;
                          }
                        }}
                        type="text"
                        className="bv2-input"
                        placeholder="พิมพ์รหัส SKU หรือชื่อสินค้า (พิมพ์เองได้แม้ไม่มีในคลัง)..."
                        value={row.name}
                        onFocus={() => {
                          if (blurTimerRef.current) {
                            clearTimeout(blurTimerRef.current);
                            blurTimerRef.current = null;
                          }
                          if (!row.sku) {
                            setOpenRowDropdown(idx);
                          }
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          if (row.sku) {
                            if (!nextVal.trim()) {
                              onUpdateRow(idx, {
                                name: '',
                                sku: '',
                                stock: null,
                                baseWholesale: 0,
                                baseRetail: 0,
                                isCustom: false
                              });
                              setOpenRowDropdown(idx);
                              setHighlightIdx(0);
                            } else {
                              // Preserve bound SKU, stock, and custom price when staff tweaks display name
                              onUpdateRow(idx, { name: nextVal });
                            }
                            return;
                          }
                          onUpdateRow(idx, { name: nextVal, isCustom: Boolean(nextVal.trim()) });
                          setOpenRowDropdown(idx);
                          setHighlightIdx(0);
                        }}
                        onBlur={() => {
                          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
                          blurTimerRef.current = setTimeout(() => {
                            blurTimerRef.current = null;
                            setOpenRowDropdown((prev) => (prev === idx ? null : prev));
                          }, 160);
                        }}
                        onKeyDown={(e) => {
                          if (openRowDropdown !== idx) return;
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setHighlightIdx((prev) =>
                              activeMatches.length > 0 ? (prev + 1) % activeMatches.length : 0
                            );
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setHighlightIdx((prev) =>
                              activeMatches.length > 0
                                ? (prev - 1 + activeMatches.length) % activeMatches.length
                                : 0
                            );
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setOpenRowDropdown(null);
                          } else if (e.key === 'Enter') {
                            if (activeMatches.length > 0) {
                              e.preventDefault();
                              const chosen = activeMatches[highlightIdx] || activeMatches[0];
                              if (chosen) {
                                onPickProduct(idx, chosen);
                                setOpenRowDropdown(null);
                              }
                            } else if (activeRowQuery.trim()) {
                              e.preventDefault();
                              handleCommitCustomItem(idx, activeRowQuery);
                            }
                          }
                        }}
                        autoComplete="off"
                      />

                      {/* R19: SKU + Custom Item Badge + Collapsible Inline Item Note */}
                      <div className="flex items-center gap-2 flex-wrap mt-1.5">
                        {row.sku ? (
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 bv2-num">
                            <span>SKU: {row.sku}</span>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateRow(idx, {
                                  sku: '',
                                  name: '',
                                  stock: null,
                                  baseWholesale: 0,
                                  baseRetail: 0,
                                  isCustom: false
                                });
                                setOpenRowDropdown(idx);
                                setHighlightIdx(0);
                                setTimeout(() => rowInputRefs.current[idx]?.focus(), 0);
                              }}
                              className="text-[11px] font-sans font-medium text-blue-600 hover:underline cursor-pointer"
                              title="ปลดรหัส SKU เดิมเพื่อค้นหาและเลือกสินค้าตัวใหม่"
                            >
                              เปลี่ยนสินค้า
                            </button>
                          </span>
                        ) : row.name && row.name.trim() ? (
                          <>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium border border-slate-200">
                              รายการพิมพ์เอง (ไม่ตัดสต็อก)
                            </span>
                            {onOpenQuickSku && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenQuickSku({
                                    rowIdx: idx,
                                    initialText: row.name,
                                    initialPrice: row.price,
                                    initialQty: row.qty
                                  })
                                }
                                className="text-[11.5px] font-medium text-blue-600 hover:underline cursor-pointer inline-flex items-center gap-1"
                              >
                                <PackagePlus size={12} /> ตั้งเป็น SKU
                              </button>
                            )}
                          </>
                        ) : null}

                        {!row.noteOpen && hasSavedNote ? (
                          <button
                            type="button"
                            onClick={() => onUpdateRow(idx, { noteOpen: true })}
                            className="text-[11.5px] font-semibold hover:underline cursor-pointer"
                            style={{ color: activeColorObj.hex }}
                            title="คลิกเพื่อแก้ไขหมายเหตุ"
                          >
                            {row.note} <span className="opacity-55 text-[10px]">✎</span>
                          </button>
                        ) : !row.noteOpen ? (
                          <button
                            type="button"
                            onClick={() => onUpdateRow(idx, { noteOpen: true })}
                            className="text-[11.5px] text-slate-400 hover:text-blue-600 cursor-pointer"
                          >
                            + หมายเหตุ
                          </button>
                        ) : null}

                        {row.isFreebie && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200">
                            ของแถม (ตัดสต็อกจริง · ฿0)
                          </span>
                        )}
                      </div>

                      {row.noteOpen && (
                        <LineItemNoteEditor
                          row={row}
                          onUpdate={(patch) => onUpdateRow(idx, patch)}
                        />
                      )}
                    </td>

                    <td className="p-2.5 text-center align-middle">{renderStockBadge(row)}</td>

                    <td className="p-2.5">
                      <NumericInput
                        allowDecimal={false}
                        min={1}
                        emptyFallback={1}
                        className="bv2-input bv2-input-num"
                        value={row.qty}
                        onChange={(val) => onUpdateRow(idx, { qty: val })}
                      />
                    </td>

                    <td className="p-2.5">
                      <NumericInput
                        ref={(el) => {
                          priceInputRefs.current[idx] = el;
                        }}
                        min={0}
                        disabled={row.isFreebie}
                        className="bv2-input bv2-input-num disabled:bg-slate-50"
                        value={row.isFreebie ? 0 : row.price}
                        onChange={(val) => onUpdateRow(idx, { price: val })}
                      />
                    </td>

                    <td className="p-2.5">
                      <NumericInput
                        min={0}
                        disabled={row.isFreebie}
                        className="bv2-input bv2-input-num disabled:bg-slate-50"
                        value={row.isFreebie ? 0 : row.discount}
                        onChange={(val) => onUpdateRow(idx, { discount: val })}
                      />
                    </td>

                    <td className="p-2.5">
                      <select
                        disabled={row.isFreebie}
                        className={`bv2-select text-[12px] transition-colors disabled:bg-slate-50 ${
                          row.isFreebie || Number(row.taxRate ?? 0) === 0
                            ? '!text-slate-400 !border-slate-200'
                            : draft.vatType === 'excluded'
                              ? '!bg-blue-50 !border-blue-300 !text-blue-700 font-semibold'
                              : '!bg-violet-50 !border-violet-300 !text-violet-700 font-semibold'
                        }`}
                        style={{ height: '34px', padding: '0 6px' }}
                        value={row.isFreebie ? 0 : Number(row.taxRate ?? 0)}
                        onChange={(e) => onUpdateRow(idx, { taxRate: Number(e.target.value) || 0 })}
                        aria-label="ภาษีรายการสินค้า"
                      >
                        <option value={0}>ไม่มีภาษี</option>
                        <option value={7}>Vat [7%]</option>
                      </select>
                    </td>

                    <td className="p-2.5 pt-4 text-right font-semibold text-slate-900 bv2-num whitespace-nowrap">
                      {formatMoney(lineTotal)}
                    </td>

                    <td className="p-2.5 pt-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => onRemoveRow(idx)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        title="ลบแถวนี้"
                      >
                        <X size={15} />
                      </button>
                    </td>
                  </SortableLineItemRow>
                );
              })}
              </SortableContext>

              {/* Auto-Freebie Rows */}
              {(calc.activeAutoFreebies || []).map((fb) => (
                <tr key={fb.id} className="bg-emerald-50/60 border-b border-emerald-100">
                  <td className="p-2.5 w-[32px]" />
                  <td className="p-2.5">
                    <div className="font-medium text-slate-800">
                      {fb.productName || fb.title || fb.itemName}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[11px] font-medium">
                        ของแถมอัตโนมัติ · ฿0 (ตัดสต็อกจริง)
                      </span>
                      <span className="text-[11.5px] text-slate-500 bv2-num">
                        SKU: {fb.itemName}
                      </span>
                    </div>
                  </td>
                  <td className="p-2.5 text-center text-[12px] text-emerald-700 font-medium">
                    พร้อมแจก
                  </td>
                  <td className="p-2.5 text-right bv2-num font-medium">{fb.calculatedQty || 1}</td>
                  <td className="p-2.5 text-right bv2-num text-emerald-700">0.00</td>
                  <td className="p-2.5 text-right text-slate-400">-</td>
                  <td className="p-2.5 text-center text-slate-400">-</td>
                  <td className="p-2.5 text-right bv2-num font-semibold text-emerald-700">0.00</td>
                  <td className="p-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => onToggleFreebieItem(fb.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="ไม่รับของแถมชิ้นนี้"
                    >
                      <X size={15} />
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        </DndContext>
      </div>

      <ProductSearchPortal
        openRowDropdown={openRowDropdown}
        dropdownRect={dropdownRect}
        activeRowQuery={activeRowQuery}
        activeMatches={activeMatches}
        highlightIdx={highlightIdx}
        priceMode={draft.priceMode}
        currentRow={openRowDropdown !== null ? draft.items?.[openRowDropdown] : null}
        onHighlightIdx={setHighlightIdx}
        onPickProduct={onPickProduct}
        onCommitCustomItem={handleCommitCustomItem}
        onOpenQuickSku={onOpenQuickSku}
        onCloseDropdown={() => setOpenRowDropdown(null)}
      />

      {/* Table Footer Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-2.5 bg-[var(--bv2-subtle)] border-t border-slate-200">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            className="bv2-btn bv2-btn-secondary bv2-btn-sm"
            onClick={() => onAddRow(false)}
          >
            <Plus size={14} /> เพิ่มแถวใหม่
          </button>

          <button
            type="button"
            className={`bv2-btn bv2-btn-sm ${
              draft.autoFreebieEnabled ? 'bv2-btn-freebie-active' : 'bv2-btn-secondary'
            }`}
            onClick={onOpenFreebieModal}
          >
            <Gift size={14} />
            ของแถม ({draft.autoFreebieEnabled ? 'Auto: เปิด' : 'Auto: ปิด'}
            {calc.activeAutoFreebies.length > 0 ? ` · ได้รับ ${calc.activeAutoFreebies.length}` : ''})
          </button>

          <button
            type="button"
            className="bv2-btn bv2-btn-ghost bv2-btn-sm"
            onClick={() => onAddRow(true)}
          >
            + เพิ่มของแถมเอง
          </button>
        </div>

        <span className="text-[12px] text-slate-500">
          {calc.activeAutoFreebies.length > 0
            ? `จัดวางของแถมอัตโนมัติแล้ว ${calc.activeAutoFreebies.length} รายการ`
            : 'ของแถมอัตโนมัติปิดเป็นค่าเริ่มต้น (กดปุ่มของแถมเพื่อเปิดหรือเลือกเอง)'}
        </span>
      </div>
    </section>
  );
}
