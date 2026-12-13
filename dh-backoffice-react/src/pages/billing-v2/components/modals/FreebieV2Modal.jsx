import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Edit2, ExternalLink, Gift, Plus, Settings2, Trash2, X } from 'lucide-react';
import { evaluateFreebieRule } from '../../utils/billingV2Calculations';
import { useQuickFreebieRules } from '../../hooks/useQuickFreebieRules';
import FreebieModal from '../../../managers/components/freebie/FreebieModal';

export default function FreebieV2Modal({
  isOpen,
  draft,
  calc,
  freebies = [],
  hasManagerAccess = false,
  onRulesChanged,
  onClose,
  onUpdateDraft,
  onToggleFreebie
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('bill'); // 'bill' | 'rules'

  useEffect(() => {
    if (isOpen) setActiveTab('bill');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const quickRules = useQuickFreebieRules({
    isOpen,
    enabled: activeTab === 'rules' && hasManagerAccess,
    onChanged: onRulesChanged
  });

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
    <>
      <div
        className="bv2-portal-root fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-[600px] bg-[#e8eff8] rounded-2xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.45)] overflow-hidden flex flex-col max-h-[88vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Dark Obsidian Header + Tabs */}
          <div className="bg-gradient-to-r from-[#0f172a] via-[#172544] to-[#1d2b4f] text-white px-5 pt-4 pb-3 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-md shadow-pink-500/30">
                  <Gift size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="text-[15.5px] font-bold leading-tight">
                    จัดการของแถมอัตโนมัติ (Auto-Freebie)
                  </h3>
                  <p className="text-[11.5px] text-slate-300">
                    เลือกใช้ของแถมในบิลนี้ หรือปรับตั้งค่ากฎให้ซิงก์กับหน้าผู้จัดการทันที
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer transition-colors"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex items-center gap-2 mt-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('bill')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'bill'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Gift size={13} /> ของแถมในบิลนี้ ({evaluatedFreebies.length})
              </button>

              {hasManagerAccess && (
                <button
                  type="button"
                  onClick={() => setActiveTab('rules')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'rules'
                      ? 'bg-pink-500 text-white shadow-xs'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Settings2 size={13} /> ตั้งค่ากฎของแถมด่วน
                </button>
              )}
            </div>
          </div>

          {/* Tab Body */}
          <div className="p-4 space-y-3 flex-1 overflow-y-auto custom-scrollbar">
            {activeTab === 'bill' ? (
              <>
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white shadow-xs">
                  <div>
                    <div className="text-[13px] font-bold text-slate-900">
                      จัดวางของแถมอัตโนมัติในบิลนี้
                    </div>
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
                    className={`px-3.5 py-1.5 rounded-lg text-[12px] font-bold cursor-pointer transition-colors ${
                      draft.autoFreebieEnabled
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                    }`}
                  >
                    {draft.autoFreebieEnabled ? 'Auto: เปิด' : 'Auto: ปิด'}
                  </button>
                </div>

                {evaluatedFreebies.length === 0 ? (
                  <div className="bg-white rounded-xl py-10 text-center text-[13px] text-slate-400 shadow-xs">
                    ยังไม่มีรายการของแถมที่เปิดใช้งานในขณะนี้
                  </div>
                ) : (
                  evaluatedFreebies.map(({ freebie: fb, evalRes }) => {
                    const isActive = (calc.activeAutoFreebies || []).some((x) => x.id === fb.id);

                    return (
                      <div
                        key={fb.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl shadow-xs transition-all ${
                          isActive
                            ? 'bg-emerald-50 ring-2 ring-emerald-400/60'
                            : evalRes.eligible
                              ? 'bg-white'
                              : 'bg-white/65 opacity-70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-slate-900 truncate">
                            {fb.productName || fb.title || fb.itemName}
                          </div>
                          <div className="text-[12px] text-slate-500 mt-0.5">
                            SKU: <span className="font-semibold text-slate-700">{fb.itemName}</span> ·{' '}
                            {evalRes.eligible ? (
                              <span className="text-emerald-700 font-bold">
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
                              className={`px-3.5 py-1.5 rounded-lg text-[12px] font-bold cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-white text-slate-700 hover:bg-slate-100 shadow-xs'
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                            >
                              {isActive ? 'เอาออก' : 'รับของแถม'}
                            </button>
                          ) : (
                            <span className="text-[11.5px] font-medium text-slate-400">ยังไม่ครบ</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 bg-[#d8e2f0] p-3 rounded-xl">
                  <div className="text-xs font-bold text-slate-700">
                    กฎทั้งหมด ({quickRules.rules.length}) — ซิงก์กับหน้าผู้จัดการทันที
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        navigate('/managers/freebie');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <ExternalLink size={12} /> หน้าเต็ม
                    </button>
                    <button
                      type="button"
                      onClick={() => quickRules.handleOpenRuleForm()}
                      className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <Plus size={13} /> สร้างกฎใหม่
                    </button>
                  </div>
                </div>

                {quickRules.isLoading ? (
                  <div className="bg-white rounded-xl py-10 text-center text-xs font-semibold text-slate-500">
                    กำลังโหลดกฎของแถม...
                  </div>
                ) : quickRules.rules.length === 0 ? (
                  <div className="bg-white rounded-xl py-10 text-center text-xs text-slate-400">
                    ยังไม่มีกฎของแถม กด &quot;สร้างกฎใหม่&quot; เพื่อเริ่มต้น
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {quickRules.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`bg-white rounded-xl p-3.5 shadow-xs flex items-center justify-between gap-3 ${
                          !rule.isActive ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-pink-600 text-white text-[11px] font-bold">
                              {rule.itemName} × {rule.qty}
                            </span>
                            <span className="text-[13px] font-bold text-slate-900 truncate">
                              {rule.title}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-slate-500 mt-1 flex flex-wrap gap-x-3">
                            <span>
                              {rule.minSpend > 0
                                ? `ขั้นต่ำ ${Number(rule.minSpend).toLocaleString()} ฿`
                                : 'แจกทุกบิล'}
                            </span>
                            {rule.applicableTypes?.length > 0 && (
                              <span>หมวด: {rule.applicableTypes.join(', ')}</span>
                            )}
                            {rule.applicableSkus?.length > 0 && (
                              <span>SKU: {rule.applicableSkus.join(', ')}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={quickRules.isSaving}
                            onClick={() => quickRules.handleToggleRule(rule)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                              rule.isActive ? 'bg-pink-600' : 'bg-slate-300'
                            }`}
                            title={rule.isActive ? 'ปิดการใช้งาน' : 'เปิดการใช้งาน'}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                rule.isActive ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={quickRules.isSaving}
                            onClick={() => quickRules.handleOpenRuleForm(rule)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title="แก้ไข"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={quickRules.isSaving}
                            onClick={() => quickRules.handleDeleteRule(rule)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="ลบ"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end px-5 py-3 bg-white/80 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-8 rounded-lg text-[13px] font-bold bg-[#0f172a] text-white hover:bg-slate-800 cursor-pointer transition-colors"
            >
              เสร็จสิ้น
            </button>
          </div>
        </div>
      </div>

      {/* Reuse FreebieModal for creating/editing rules right from billing-v2 */}
      <FreebieModal
        isOpen={quickRules.isRuleFormOpen}
        onClose={() => quickRules.setIsRuleFormOpen(false)}
        formData={quickRules.formData}
        setFormData={quickRules.setFormData}
        categories={quickRules.categories}
        handleSave={quickRules.handleSaveRule}
        isProcessing={quickRules.isSaving}
      />
    </>,
    document.body
  );
}
