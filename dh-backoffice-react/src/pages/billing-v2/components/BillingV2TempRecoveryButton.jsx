import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { formatMoney } from '../utils/billingV2Formatters';

function formatSavedTimeLabel(savedAt) {
  const ts = Number(savedAt || 0);
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';

  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (isToday) {
    return `${hh}:${mm} น.`;
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mm} น.`;
}

export default function BillingV2TempRecoveryButton({
  tempDrafts = [],
  onRecoverTemp,
  onDeleteTemp,
  onClearAllTemps
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onMouseDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!Array.isArray(tempDrafts) || tempDrafts.length === 0) {
    return null;
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        title="กู้คืนบิลที่พิมพ์ค้างไว้ในเครื่อง (ไม่ได้บันทึกขึ้นระบบ)"
        className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[6px] bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 border border-amber-300/35 text-[13px] font-medium transition-colors cursor-pointer"
      >
        <RotateCcw size={14} />
        <span>กู้คืน ({tempDrafts.length})</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-[360px] max-w-[92vw] bg-white rounded-[8px] shadow-xl border border-slate-200/80 z-50 overflow-hidden text-slate-800">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200/70">
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-slate-800">
                งานพิมพ์ค้างในเครื่อง ({tempDrafts.length})
              </div>
              <div className="text-[11px] text-slate-500">
                เก็บเฉพาะเครื่องนี้ • ไม่กินโควต้า
              </div>
            </div>
            {tempDrafts.length > 1 && onClearAllTemps && (
              <button
                type="button"
                onClick={() => {
                  onClearAllTemps();
                  setOpen(false);
                }}
                className="text-[11.5px] text-slate-500 hover:text-rose-600 font-medium cursor-pointer shrink-0"
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
            {tempDrafts.map((entry) => {
              const isEdit = entry.mode === 'edit';
              const modeLabel = isEdit
                ? `แก้ไข ${entry.orderId || ''}`.trim()
                : 'บิลใหม่';
              const timeLabel = formatSavedTimeLabel(entry.savedAt);

              return (
                <div
                  key={entry.tempId}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[13px] font-semibold text-slate-800 truncate">
                        {entry.customerName || 'ยังไม่ระบุลูกค้า'}
                      </span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-medium ${
                          isEdit
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {modeLabel}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-slate-500 mt-0.5 bv2-num">
                      {entry.itemCount || 0} รายการ • ฿{formatMoney(entry.netTotal || 0)}
                      {timeLabel ? ` • เซฟเมื่อ ${timeLabel}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onRecoverTemp?.(entry);
                      }}
                      className="px-2.5 py-1 rounded-[5px] bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium cursor-pointer transition-colors"
                    >
                      กู้คืน
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTemp?.(entry.tempId)}
                      title="ลบทิ้ง"
                      className="p-1.5 rounded-[5px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
