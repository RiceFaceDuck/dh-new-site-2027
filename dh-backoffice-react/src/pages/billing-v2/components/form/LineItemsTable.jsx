import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Barcode, Gift, PackagePlus, PenLine, Plus, X } from 'lucide-react';
import { formatMoney } from '../../utils/billingV2Formatters';

const NOTE_COLORS = [
  { key: 'rose', hex: '#e11d48', label: 'สีแดง' },
  { key: 'blue', hex: '#2563eb', label: 'สีน้ำเงิน' },
  { key: 'amber', hex: '#d97706', label: 'สีส้ม' },
  { key: 'slate', hex: '#0f172a', label: 'สีเทาเข้ม' }
];

const QUICK_NOTE_CHIPS = [
  'เทสก่อนส่ง',
  'ประกัน 3 เดือน',
  'ประกัน 6 เดือน',
  'ห่อกันกระแทกพิเศษ'
];

const resolveStockNum = (p) =>
  Number(p?.stockQuantity ?? p?.stock ?? p?.availableStock ?? p?.quantity ?? 0);

/**
 * Smart Multi-Token Product Search & Relevance Ranking (0 Read In-Memory, Pre-Indexed)
 * Priority: Exact SKU > SKU Prefix > Name Prefix > Full Query Hit > In-Stock First > SKU Asc
 */
function getRankedProductMatches(indexedProducts = [], rawQuery = '') {
  const q = String(rawQuery || '').trim().toLowerCase();
  const list = Array.isArray(indexedProducts) ? indexedProducts : [];

  if (!q) {
    return [...list]
      .sort((a, b) => {
        const stockDiff = (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
        if (stockDiff !== 0) return stockDiff;
        return a.sku.localeCompare(b.sku, undefined, { numeric: true });
      })
      .slice(0, 18)
      .map((item) => item.product);
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const { product: p, sku, name, barcode, haystack, stock: stk } = item;

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    if (sku === q || barcode === q) score += 2000;
    else if (sku.startsWith(q)) score += 600;
    else if (sku.includes(q)) score += 300;

    if (name.startsWith(q)) score += 180;
    else if (name.includes(q)) score += 80;

    if (stk > 0) score += 250;

    scored.push({ product: p, score, stock: stk, sku });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if ((b.stock > 0 ? 1 : 0) !== (a.stock > 0 ? 1 : 0)) {
      return (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
    }
    return a.sku.localeCompare(b.sku, undefined, { numeric: true });
  });

  return scored.slice(0, 20).map((s) => s.product);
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

  // Pre-build lowercase search index once per catalog load (avoids allocating strings on every keystroke)
  const indexedProducts = useMemo(() => {
    const list = Array.isArray(products) ? products : [];
    return list.map((p) => {
      const sku = String(p.sku || '').toLowerCase();
      const name = String(p.name || '').toLowerCase();
      const barcode = String(p.barcode || '').toLowerCase();
      const haystack = `${sku} ${name} ${barcode} ${String(p.category || '').toLowerCase()} ${String(p.brand || '').toLowerCase()}`;
      return { product: p, sku, name, barcode, haystack, stock: resolveStockNum(p) };
    });
  }, [products]);

  // Pre-sort top 18 products once per catalog load instead of re-sorting the entire catalog on every dropdown open
  const defaultTopProducts = useMemo(() => {
    return getRankedProductMatches(indexedProducts, '');
  }, [indexedProducts]);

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
    const openUpward = spaceBelow < 220 && rect.top > 260;
    const width = Math.min(Math.max(rect.width, 480), window.innerWidth - 24);
    const left = Math.min(rect.left, window.innerWidth - width - 12);

    setDropdownRect({
      top: openUpward ? Math.max(12, rect.top - 324) : rect.bottom + 4,
      left: Math.max(12, left),
      width,
      maxHeight: openUpward ? Math.min(320, rect.top - 18) : Math.min(340, Math.max(180, spaceBelow))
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

  return (
    <div className="space-y-3">
      {/* Tax Mode + Quick Barcode Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select
          className={`bv2-select font-semibold transition-colors ${
            draft.vatType === 'excluded'
              ? '!bg-blue-50 !border-blue-400 !text-blue-700'
              : draft.vatType === 'included'
                ? '!bg-violet-50 !border-violet-400 !text-violet-700'
                : 'text-slate-700'
          }`}
          style={{ width: '275px' }}
          value={draft.vatType}
          onChange={(e) => onUpdateDraft({ vatType: e.target.value })}
          aria-label="รูปแบบภาษี"
        >
          <option value="exempt">ไม่คิดภาษี (ไม่มี VAT)</option>
          <option value="excluded">แบบคิด บวกเพิ่ม Vat +7%</option>
          <option value="included">แบบรวม (Vat%) ในสินค้าแล้ว</option>
        </select>

        <div className="flex items-center gap-2">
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
            className="bv2-btn bv2-btn-ghost bv2-btn-sm"
            onClick={() => setShowBarcodeBox((v) => !v)}
          >
            <Barcode size={15} /> สแกนบาร์โค้ด / ยิง SKU ด่วน
          </button>
        </div>
      </div>

      {/* Bordered Line Items Table */}
      <div className="border border-slate-200 rounded-md overflow-hidden bg-white">
        <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 border-b border-slate-200">
          <span className="text-[13px] font-semibold text-slate-800">ตารางของรายการ</span>
          <span className="text-[12px] text-slate-400">
            พิมพ์ SKU หรือชื่ออะไหล่เพื่อเลือกจากคลัง DH (0 Read Cache · กด F3)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 text-[12px]">
                <th className="py-2.5 px-3 text-left font-semibold">รายละเอียดรายการ</th>
                <th className="py-2.5 px-2 text-center font-semibold w-[86px]">คงเหลือ</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[84px]">ปริมาณ</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[112px]">อัตรา (฿)</th>
                <th className="py-2.5 px-2 text-right font-semibold w-[98px]">ส่วนลด/ชิ้น</th>
                {draft.vatType !== 'exempt' && (
                  <th className="py-2.5 px-2 text-center font-semibold w-[112px]">ภาษี</th>
                )}
                <th className="py-2.5 px-3 text-right font-semibold w-[116px]">จำนวนเงิน</th>
                <th className="py-2.5 px-2 w-[38px]" />
              </tr>
            </thead>
            <tbody>
              {(draft.items || []).map((row, idx) => {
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

                return (
                  <tr key={row.rowKey || idx} className="border-b border-slate-100 align-top">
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
                          setOpenRowDropdown(idx);
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          const patch = row.sku
                            ? {
                                name: nextVal,
                                sku: '',
                                stock: null,
                                baseWholesale: 0,
                                baseRetail: 0,
                                isCustom: Boolean(nextVal.trim())
                              }
                            : { name: nextVal, isCustom: Boolean(nextVal.trim()) };
                          onUpdateRow(idx, patch);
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
                          <span className="text-[11.5px] text-slate-500 bv2-num">
                            SKU: {row.sku}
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

                      {/* Expanded Note Editor */}
                      {row.noteOpen && (
                        <div className="mt-2 p-2 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              className="bv2-input"
                              style={{
                                height: '28px',
                                fontSize: '12px',
                                color: activeColorObj.hex,
                                fontWeight: 600
                              }}
                              placeholder="พิมพ์หมายเหตุสินค้า (กด Enter เพื่อพับเก็บ)..."
                              value={row.note || ''}
                              onChange={(e) => onUpdateRow(idx, { note: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onUpdateRow(idx, {
                                    note: (row.note || '').trim(),
                                    noteOpen: false
                                  });
                                }
                              }}
                              autoFocus
                            />

                            <div className="flex items-center gap-1 shrink-0" title="เลือกสีข้อความบนบิล">
                              {NOTE_COLORS.map((c) => (
                                <button
                                  key={c.key}
                                  type="button"
                                  aria-label={c.label}
                                  onClick={() => onUpdateRow(idx, { noteColor: c.key })}
                                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                                    row.noteColor === c.key ? 'ring-2 ring-offset-1 ring-slate-400 scale-110' : ''
                                  }`}
                                  style={{ background: c.hex }}
                                />
                              ))}
                            </div>

                            <button
                              type="button"
                              className="bv2-btn bv2-btn-primary"
                              style={{ height: '26px', padding: '0 10px', fontSize: '11.5px' }}
                              onClick={() =>
                                onUpdateRow(idx, {
                                  note: (row.note || '').trim(),
                                  noteOpen: false
                                })
                              }
                            >
                              เสร็จ
                            </button>

                            <button
                              type="button"
                              className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                              onClick={() => onUpdateRow(idx, { note: '', noteOpen: false })}
                              title="ลบหมายเหตุ"
                            >
                              <X size={13} />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {QUICK_NOTE_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => {
                                  const cur = (row.note || '').trim();
                                  const next = cur
                                    ? cur.includes(chip)
                                      ? cur
                                      : `${cur} / ${chip}`
                                    : chip;
                                  onUpdateRow(idx, { note: next });
                                }}
                                className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600 hover:border-blue-400 hover:text-blue-600 cursor-pointer"
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="p-2.5 text-center align-middle">{renderStockBadge(row)}</td>

                    <td className="p-2.5">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        className="bv2-input bv2-input-num"
                        value={row.qty}
                        onChange={(e) =>
                          onUpdateRow(idx, { qty: Math.max(1, parseInt(e.target.value, 10) || 1) })
                        }
                      />
                    </td>

                    <td className="p-2.5">
                      <input
                        ref={(el) => {
                          priceInputRefs.current[idx] = el;
                        }}
                        type="number"
                        min={0}
                        step="any"
                        disabled={row.isFreebie}
                        className="bv2-input bv2-input-num disabled:bg-slate-50"
                        value={row.isFreebie ? 0 : row.price}
                        onChange={(e) =>
                          onUpdateRow(idx, { price: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </td>

                    <td className="p-2.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        disabled={row.isFreebie}
                        className="bv2-input bv2-input-num disabled:bg-slate-50"
                        value={row.isFreebie ? 0 : row.discount}
                        onChange={(e) =>
                          onUpdateRow(idx, { discount: Math.max(0, Number(e.target.value) || 0) })
                        }
                      />
                    </td>

                    {draft.vatType !== 'exempt' && (
                      <td className="p-2.5">
                        <select
                          disabled={row.isFreebie}
                          className={`bv2-select text-[12px] transition-colors disabled:bg-slate-50 ${
                            row.isFreebie || Number(row.taxRate ?? 7) === 0
                              ? '!text-slate-400 !border-slate-200'
                              : draft.vatType === 'excluded'
                                ? '!bg-blue-50 !border-blue-300 !text-blue-700 font-semibold'
                                : '!bg-violet-50 !border-violet-300 !text-violet-700 font-semibold'
                          }`}
                          style={{ height: '34px', padding: '0 6px' }}
                          value={row.isFreebie ? 0 : Number(row.taxRate ?? 7)}
                          onChange={(e) => onUpdateRow(idx, { taxRate: Number(e.target.value) || 0 })}
                          aria-label="ภาษีรายการสินค้า"
                        >
                          <option value={0}>ไม่มีภาษี</option>
                          <option value={7}>Vat [7%]</option>
                        </select>
                      </td>
                    )}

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
                  </tr>
                );
              })}

              {/* Auto-Freebie Rows */}
              {(calc.activeAutoFreebies || []).map((fb) => (
                <tr key={fb.id} className="bg-emerald-50/60 border-b border-emerald-100">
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
                  {draft.vatType !== 'exempt' && (
                    <td className="p-2.5 text-center text-slate-400">-</td>
                  )}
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
        </div>
      </div>

      {/* Portal Product Autocomplete Dropdown (Never clipped by table overflow) */}
      {openRowDropdown !== null &&
        dropdownRect &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: `${dropdownRect.top}px`,
              left: `${dropdownRect.left}px`,
              width: `${dropdownRect.width}px`,
              maxHeight: `${dropdownRect.maxHeight}px`,
              zIndex: 95,
              fontFamily: "'Prompt', sans-serif"
            }}
            className="bg-white border border-slate-200 rounded-lg shadow-2xl overflow-y-auto"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
              <span>
                {activeRowQuery.trim()
                  ? `พบ ${activeMatches.length} รายการ (เรียงตาม SKU ตรงสุด & มีสต็อกก่อน)`
                  : `รายการสินค้าพร้อมขาย (${activeMatches.length} รายการ)`}
              </span>
              <span>↑↓ เลือก · Enter ตกลง</span>
            </div>

            {activeMatches.length === 0 ? (
              <div className="p-3 space-y-2">
                <div className="text-[12px] text-slate-500 px-1">
                  ไม่พบ &ldquo;<span className="font-semibold text-slate-700">{activeRowQuery.trim()}</span>&rdquo; ในคลังสินค้าพร้อมขาย
                </div>

                {activeRowQuery.trim() && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleCommitCustomItem(openRowDropdown, activeRowQuery);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PenLine size={15} className="text-slate-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-slate-900 truncate">
                          ใช้ &ldquo;{activeRowQuery.trim()}&rdquo; ลงรายการขายเลย
                        </div>
                        <div className="text-[11.5px] text-slate-500">
                          ขายเป็นรายการพิมพ์เอง ไม่ตัดสต็อก (กรอกราคาต่อได้ทันที · กด Enter)
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {onOpenQuickSku && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const currentRow = draft.items?.[openRowDropdown] || {};
                      const targetRow = openRowDropdown;
                      setOpenRowDropdown(null);
                      onOpenQuickSku({
                        rowIdx: targetRow,
                        initialText: activeRowQuery.trim(),
                        initialPrice: currentRow.price || 0,
                        initialQty: currentRow.qty || 1
                      });
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PackagePlus size={15} className="text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-blue-800 truncate">
                          + สร้าง SKU ใหม่แบบเร็ว / เปิดขาย SKU เดิม
                        </div>
                        <div className="text-[11.5px] text-blue-600">
                          ตั้งรหัส SKU ลงคลังด่วน หรือเปิดขายรหัสเดิมที่ปิดอยู่แล้วแก้ไขทันที
                        </div>
                      </div>
                    </div>
                  </button>
                )}
              </div>
            ) : (
              <>
                {activeMatches.map((p, mIdx) => {
                  const pPrice =
                    draft.priceMode === 'wholesale'
                      ? Number(p.Price ?? p.retailPrice ?? 0)
                      : Number(p.retailPrice ?? p.Price ?? 0);
                  const pStock = resolveStockNum(p);
                  const isHighlighted = mIdx === highlightIdx;

                  return (
                    <div
                      key={p.sku || p.id}
                      onMouseEnter={() => setHighlightIdx(mIdx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onPickProduct(openRowDropdown, p);
                        setOpenRowDropdown(null);
                      }}
                      className={`flex items-start justify-between gap-3 px-3.5 py-2.5 border-b border-slate-100 last:border-none cursor-pointer transition-colors ${
                        isHighlighted ? 'bg-blue-50' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 shrink-0"
                            style={{
                              fontFamily: "'IBM Plex Sans Thai', sans-serif",
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {p.sku}
                          </span>
                          <span className="text-[13px] font-medium text-slate-900 line-clamp-2 leading-snug">
                            {p.name}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="text-[13.5px] font-bold text-slate-900 whitespace-nowrap"
                          style={{
                            fontFamily: "'IBM Plex Sans Thai', sans-serif",
                            fontVariantNumeric: 'tabular-nums'
                          }}
                        >
                          ฿{formatMoney(pPrice)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            pStock <= 0
                              ? 'text-red-500'
                              : pStock <= 3
                                ? 'text-amber-600'
                                : 'text-emerald-600'
                          }`}
                        >
                          {pStock <= 0 ? 'สินค้าหมด (0)' : `คงเหลือ ${pStock} ชิ้น`}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Sticky Bottom Quick Actions (Custom Item + Quick SKU) */}
                <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-t border-slate-200 flex-wrap">
                  {activeRowQuery.trim() ? (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleCommitCustomItem(openRowDropdown, activeRowQuery);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
                    >
                      <PenLine size={13} />
                      ขาย &ldquo;{activeRowQuery.trim()}&rdquo; แบบพิมพ์เอง
                    </button>
                  ) : (
                    <span className="text-[11.5px] text-slate-400">
                      พิมพ์ชื่อเองได้เลยแม้ไม่มีในคลัง
                    </span>
                  )}

                  {onOpenQuickSku && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const currentRow = draft.items?.[openRowDropdown] || {};
                        const targetRow = openRowDropdown;
                        setOpenRowDropdown(null);
                        onOpenQuickSku({
                          rowIdx: targetRow,
                          initialText: activeRowQuery.trim(),
                          initialPrice: currentRow.price || 0,
                          initialQty: currentRow.qty || 1
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                    >
                      <PackagePlus size={13} />
                      + สร้าง / เปิดขาย SKU ด่วน
                    </button>
                  )}
                </div>
              </>
            )}
          </div>,
          document.body
        )}

      {/* Table Footer Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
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

        <span className="text-[12px] text-slate-400">
          {calc.activeAutoFreebies.length > 0
            ? `จัดวางของแถมอัตโนมัติแล้ว ${calc.activeAutoFreebies.length} รายการ`
            : 'ของแถมอัตโนมัติปิดเป็นค่าเริ่มต้น (กดปุ่มของแถมเพื่อเปิดหรือเลือกเอง)'}
        </span>
      </div>
    </div>
  );
}
