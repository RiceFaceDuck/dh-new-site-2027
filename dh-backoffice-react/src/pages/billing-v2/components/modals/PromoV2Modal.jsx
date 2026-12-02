import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { evaluatePromotion } from '../../utils/billingV2Calculations';
import { formatMoney } from '../../utils/billingV2Formatters';

export default function PromoV2Modal({
  isOpen,
  draft,
  calc,
  promotions = [],
  onClose,
  onUpdateDraft
}) {
  const evaluatedPromos = useMemo(() => {
    if (!isOpen) return [];
    const now = new Date();
    return (promotions || []).map((p) => ({
      promo: p,
      evalRes: evaluatePromotion(p, draft.items, draft.customer, draft.priceMode, now)
    }));
  }, [isOpen, promotions, draft.items, draft.customer, draft.priceMode]);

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
            จัดการโปรโมชันท้ายบิล (Single Best Promo)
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
              <div className="text-[13px] font-semibold text-slate-900">
                เลือกโปรอัตโนมัติ (Auto-Promotion)
              </div>
              <div className="text-[12px] text-slate-500">
                ระบบเลือกโปรที่ลดให้ลูกค้ามากที่สุด 1 โปร (ค่าเริ่มต้นปิดไว้)
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateDraft({
                  autoPromoEnabled: !draft.autoPromoEnabled,
                  manualPromoId: null,
                  appliedPromoDetails: null
                });
                onClose();
              }}
              className={`px-3 py-1 rounded-md text-[12px] font-semibold border cursor-pointer ${
                draft.autoPromoEnabled
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
            >
              {draft.autoPromoEnabled ? 'Auto: เปิด' : 'Auto: ปิด'}
            </button>
          </div>

          {evaluatedPromos.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              ยังไม่มีโปรโมชันที่เปิดใช้งานในขณะนี้
            </div>
          ) : (
            evaluatedPromos.map(({ promo: p, evalRes }) => {
              const isSelected = calc.appliedPromo?.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${
                    isSelected
                      ? 'border-blue-300 bg-blue-50/50'
                      : evalRes.eligible
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-100 bg-slate-50/60 opacity-70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900">{p.title}</div>
                    <div className="text-[12px] mt-0.5">
                      {evalRes.eligible ? (
                        <span className="text-emerald-600 font-semibold">
                          เข้าเกณฑ์ · ลด ฿{formatMoney(evalRes.discount)}
                        </span>
                      ) : (
                        <span className="text-slate-500">{evalRes.reason}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="text-[12px] font-semibold text-emerald-600">กำลังใช้งาน</span>
                    ) : evalRes.eligible ? (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDraft({
                            autoPromoEnabled: false,
                            manualPromoId: p.id,
                            appliedPromoDetails: { ...p }
                          });
                          onClose();
                        }}
                        className="px-3 py-1 rounded-md text-[12px] font-medium bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        เลือกโปรนี้
                      </button>
                    ) : (
                      <span className="text-[11.5px] text-slate-400">ไม่เข้าเกณฑ์</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              onUpdateDraft({
                autoPromoEnabled: false,
                manualPromoId: null,
                appliedPromoDetails: null
              });
              onClose();
            }}
            className="text-[12.5px] text-slate-500 hover:text-red-600 cursor-pointer"
          >
            ไม่ใช้โปรโมชัน
          </button>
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
