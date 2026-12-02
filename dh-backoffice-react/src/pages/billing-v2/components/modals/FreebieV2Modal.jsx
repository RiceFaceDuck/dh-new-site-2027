import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { evaluateFreebieRule } from '../../utils/billingV2Calculations';

export default function FreebieV2Modal({
  isOpen,
  draft,
  calc,
  freebies = [],
  onClose,
  onUpdateDraft,
  onToggleFreebie
}) {
  const evaluatedFreebies = useMemo(() => {
    if (!isOpen) return [];
    const now = new Date();
    return (freebies || []).map((fb) => ({
      freebie: fb,
      evalRes: evaluateFreebieRule(fb, draft.items, draft.customer, draft.priceMode, now)
    }));
  }, [isOpen, freebies, draft.items, draft.customer, draft.priceMode]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[100] bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-[15.5px] font-semibold text-slate-900">
            จัดการของแถมอัตโนมัติ (Auto-Freebie)
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="text-[13px] font-semibold text-slate-900">จัดวางของแถมอัตโนมัติ</div>
              <div className="text-[12px] text-slate-500">
                แทรกแถวของแถมท้ายตารางสินค้าทันทีเมื่อเข้าเกณฑ์ (ค่าเริ่มต้นปิดไว้)
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateDraft({
                  autoFreebieEnabled: !draft.autoFreebieEnabled,
                  disabledFreebieIds: []
                });
                onClose();
              }}
              className={`px-3 py-1 rounded-md text-[12px] font-semibold border cursor-pointer ${
                draft.autoFreebieEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
            >
              {draft.autoFreebieEnabled ? 'Auto: เปิด' : 'Auto: ปิด'}
            </button>
          </div>

          {evaluatedFreebies.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              ยังไม่มีรายการของแถมที่เปิดใช้งานในขณะนี้
            </div>
          ) : (
            evaluatedFreebies.map(({ freebie: fb, evalRes }) => {
              const isActive = (calc.activeAutoFreebies || []).some((x) => x.id === fb.id);

              return (
                <div
                  key={fb.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${
                    isActive
                      ? 'border-emerald-300 bg-emerald-50/50'
                      : evalRes.eligible
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-100 bg-slate-50/60 opacity-70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900">
                      {fb.productName || fb.title || fb.itemName}
                    </div>
                    <div className="text-[12px] text-slate-500 mt-0.5">
                      SKU: <span className="font-medium">{fb.itemName}</span> ·{' '}
                      {evalRes.eligible ? (
                        <span className="text-emerald-600 font-semibold">
                          เข้าเกณฑ์ (ได้รับ {evalRes.qty} ชิ้น)
                        </span>
                      ) : (
                        <span>{evalRes.reason}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {evalRes.eligible ? (
                      <button
                        type="button"
                        onClick={() => onToggleFreebie(fb.id)}
                        className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer ${
                          isActive
                            ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {isActive ? 'เอาออก' : 'รับของแถม'}
                      </button>
                    ) : (
                      <span className="text-[11.5px] text-slate-400">ยังไม่ครบ</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end px-5 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-8 rounded-md text-[13px] font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
