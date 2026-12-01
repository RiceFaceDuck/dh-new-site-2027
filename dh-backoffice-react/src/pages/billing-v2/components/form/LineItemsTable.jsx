import { useState } from 'react';
import { Barcode, Gift, Plus, X } from 'lucide-react';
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
  onOpenFreebieModal
}) {
  const [openRowDropdown, setOpenRowDropdown] = useState(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [showBarcodeBox, setShowBarcodeBox] = useState(false);

  const getProductMatches = (query) => {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return (products || []).slice(0, 12);
    return (products || [])
      .filter(
        (p) =>
          String(p.sku || '').toLowerCase().includes(q) ||
          String(p.name || '').toLowerCase().includes(q)
      )
      .slice(0, 15);
  };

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
          className="bv2-select"
          style={{ width: '260px' }}
          value={draft.vatType}
          onChange={(e) => onUpdateDraft({ vatType: e.target.value })}
          aria-label="รูปแบบภาษี"
        >
          <option value="exempt">ไม่รวมภาษี (ไม่มี VAT)</option>
          <option value="excluded">แยกภาษีมูลค่าเพิ่ม (VAT +7%)</option>
          <option value="included">รวมภาษีมูลค่าเพิ่มแล้ว (VAT ใน)</option>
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
      <div className="border border-slate-200 rounded-md overflow-visible bg-white">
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
                const matches = openRowDropdown === idx ? getProductMatches(row.name) : [];
                const activeColorObj =
                  NOTE_COLORS.find((c) => c.key === row.noteColor) || NOTE_COLORS[0];
                const hasSavedNote = Boolean(row.note && row.note.trim());

                return (
                  <tr key={row.rowKey || idx} className="border-b border-slate-100 align-top">
                    <td className="p-2.5">
                      <div className="relative">
                        <input
                          ref={idx === 0 ? firstItemInputRef : undefined}
                          type="text"
                          className="bv2-input"
                          placeholder="พิมพ์รหัส SKU หรือชื่ออะไหล่..."
                          value={row.name}
                          onFocus={() => setOpenRowDropdown(idx)}
                          onChange={(e) => {
                            onUpdateRow(idx, { name: e.target.value });
                            setOpenRowDropdown(idx);
                          }}
                          onBlur={() => setTimeout(() => setOpenRowDropdown(null), 160)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && matches.length > 0 && openRowDropdown === idx) {
                              e.preventDefault();
                              onPickProduct(idx, matches[0]);
                              setOpenRowDropdown(null);
                            }
                          }}
                          autoComplete="off"
                        />

                        {openRowDropdown === idx && (
                          <div className="bv2-combo-dropdown">
                            {matches.length === 0 ? (
                              <div className="px-3 py-2 text-[12px] text-slate-400">
                                ไม่พบสินค้าในคลัง (พิมพ์ชื่อกำหนดเองได้)
                              </div>
                            ) : (
                              matches.map((p) => {
                                const pPrice =
                                  draft.priceMode === 'wholesale'
                                    ? Number(p.Price ?? p.retailPrice ?? 0)
                                    : Number(p.retailPrice ?? p.Price ?? 0);
                                const pStock = Number(
                                  p.stockQuantity ?? p.stock ?? p.availableStock ?? 0
                                );
                                return (
                                  <div
                                    key={p.sku || p.id}
                                    className="bv2-combo-option"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      onPickProduct(idx, p);
                                      setOpenRowDropdown(null);
                                    }}
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[12.5px] font-medium text-slate-900 line-clamp-1">
                                        {p.name}
                                      </div>
                                      <div className="text-[11px] text-slate-500 bv2-num">
                                        {p.sku}
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <div className="text-[12.5px] font-semibold text-slate-900 bv2-num">
                                        ฿{formatMoney(pPrice)}
                                      </div>
                                      <div
                                        className={`text-[11px] font-medium ${
                                          pStock <= 0
                                            ? 'text-red-600'
                                            : pStock <= 3
                                              ? 'text-amber-600'
                                              : 'text-emerald-600'
                                        }`}
                                      >
                                        {pStock <= 0 ? 'สินค้าหมด' : `เหลือ ${pStock}`}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>

                      {/* R19: SKU + Collapsible Inline Item Note */}
                      <div className="flex items-center gap-2 flex-wrap mt-1.5">
                        {row.sku && (
                          <span className="text-[11.5px] text-slate-500 bv2-num">
                            SKU: {row.sku}
                          </span>
                        )}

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
