import { X } from 'lucide-react';
import { NOTE_COLORS } from '../../utils/billingV2Formatters';

const QUICK_NOTE_CHIPS = [
  'เทสก่อนส่ง',
  'ประกัน 3 เดือน',
  'ประกัน 6 เดือน',
  'ห่อกันกระแทกพิเศษ'
];

export default function LineItemNoteEditor({ row, onUpdate }) {
  const activeColorObj = NOTE_COLORS.find((c) => c.key === row.noteColor) || NOTE_COLORS[0];

  return (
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
          onChange={(e) => onUpdate({ note: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onUpdate({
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
              onClick={() => onUpdate({ noteColor: c.key })}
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
            onUpdate({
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
          onClick={() => onUpdate({ note: '', noteOpen: false })}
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
              const next = cur ? (cur.includes(chip) ? cur : `${cur} / ${chip}`) : chip;
              onUpdate({ note: next });
            }}
            className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600 hover:border-blue-400 hover:text-blue-600 cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
