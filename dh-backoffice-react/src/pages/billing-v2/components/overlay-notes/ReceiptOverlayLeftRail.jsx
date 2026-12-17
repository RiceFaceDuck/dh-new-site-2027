import { Bold, Check, Minus, Plus, Save, Trash2, Type } from 'lucide-react';
import { OVERLAY_NOTE_COLORS, OVERLAY_NOTE_LIMITS } from '../../utils/receiptOverlayNoteUtils';

/**
 * Pure UI Left Rail placed beside the A5 receipt canvas.
 * Houses the primary "+ เพิ่มข้อความ" pill button and compact contextual controls
 * when a note is selected (color, font size, bold, delete, save).
 */
export default function ReceiptOverlayLeftRail({
  notesCount = 0,
  selectedNote = null,
  isDirty = false,
  isSaving = false,
  canSave = true,
  onAddNote,
  onUpdateSelectedNote,
  onDeleteSelectedNote,
  onSaveNotes
}) {
  const reachedLimit = notesCount >= OVERLAY_NOTE_LIMITS.maxNotesPerOrder;

  return (
    <div className="w-[184px] shrink-0 flex flex-col gap-2.5 select-none">
      {/* Primary Action Pill (positioned at top-left of A5 paper per user reference) */}
      <button
        type="button"
        disabled={reachedLimit}
        onClick={() => onAddNote?.(0)}
        title={reachedLimit ? 'เพิ่มข้อความครบจำนวนสูงสุดแล้ว' : 'วางข้อความโน๊ตลงในโซนรายการสินค้า'}
        className="w-full h-10 px-4 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-[13px] font-semibold shadow-sm hover:shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Type size={16} strokeWidth={2.2} />
        <span>เพิ่มข้อความ</span>
      </button>

      {/* Contextual Style & Size Panel (single flat surface, shown only when a note is active) */}
      {selectedNote && (
        <div className="bg-white rounded-[10px] shadow-sm p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-slate-700">ปรับแต่งข้อความ</span>
            <button
              type="button"
              onClick={() => onDeleteSelectedNote?.(selectedNote.id)}
              title="ลบข้อความนี้"
              className="p-1 rounded-[6px] text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>

          {/* Font Size Stepper + Bold */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center bg-slate-100 rounded-[6px] p-0.5">
              <button
                type="button"
                aria-label="ลดขนาดตัวอักษร"
                disabled={selectedNote.fontSize <= OVERLAY_NOTE_LIMITS.minFontSize}
                onClick={() =>
                  onUpdateSelectedNote?.(selectedNote.id, {
                    fontSize: selectedNote.fontSize - 2
                  })
                }
                className="w-7 h-7 rounded-[5px] flex items-center justify-center text-slate-700 hover:bg-white transition-colors cursor-pointer disabled:opacity-35"
              >
                <Minus size={13} />
              </button>
              <span className="w-8 text-center text-[12px] font-semibold text-slate-800 bv2-num">
                {selectedNote.fontSize}
              </span>
              <button
                type="button"
                aria-label="เพิ่มขนาดตัวอักษร"
                disabled={selectedNote.fontSize >= OVERLAY_NOTE_LIMITS.maxFontSize}
                onClick={() =>
                  onUpdateSelectedNote?.(selectedNote.id, {
                    fontSize: selectedNote.fontSize + 2
                  })
                }
                className="w-7 h-7 rounded-[5px] flex items-center justify-center text-slate-700 hover:bg-white transition-colors cursor-pointer disabled:opacity-35"
              >
                <Plus size={13} />
              </button>
            </div>

            <button
              type="button"
              aria-label="ตัวหนา"
              onClick={() =>
                onUpdateSelectedNote?.(selectedNote.id, {
                  bold: !selectedNote.bold
                })
              }
              className={`h-8 px-2.5 rounded-[6px] text-[12px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                selectedNote.bold
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bold size={13} />
              <span>หนา</span>
            </button>
          </div>

          {/* Color Swatches */}
          <div>
            <div className="text-[11px] font-medium text-slate-500 mb-1.5">สีข้อความ</div>
            <div className="grid grid-cols-6 gap-1.5">
              {OVERLAY_NOTE_COLORS.map((swatch) => {
                const active = selectedNote.color?.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    aria-label={`เปลี่ยนสีเป็น${swatch.label}`}
                    onClick={() => onUpdateSelectedNote?.(selectedNote.id, { color: swatch.hex })}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      active ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'hover:scale-105'
                    }`}
                  >
                    {active && <Check size={12} className="text-white" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[10.5px] leading-snug text-slate-400">
            ลากขยับหรือดึงมุมขวาล่างเพื่อย่อ/ขยาย (ล็อกในโซนรายการสินค้า)
          </p>
        </div>
      )}

      {/* Save Button (only when changes exist and persistence is enabled) */}
      {canSave && isDirty && (
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onSaveNotes?.()}
          className="w-full h-10 px-4 rounded-[10px] bg-gradient-to-b from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:via-yellow-300 hover:to-amber-400 active:scale-[0.99] text-slate-950 border border-slate-900/25 text-[13.5px] font-bold shadow-[0_3px_10px_rgba(15,23,42,0.18)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-55"
        >
          <Save size={15} strokeWidth={2.4} />
          <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึก'}</span>
        </button>
      )}
    </div>
  );
}
