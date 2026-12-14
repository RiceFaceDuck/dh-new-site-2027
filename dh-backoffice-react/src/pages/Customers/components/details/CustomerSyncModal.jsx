import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  GitMerge,
  ArrowRight,
  ArrowLeftRight,
  Search,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  Wallet,
  Loader2
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { syncCustomerAccount } from '../../../../firebase/customerAdminService';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

const resolveCustomerName = (c) => {
  if (!c) return 'ไม่ระบุชื่อ';
  return (
    (typeof getCustomerDisplayName === 'function' ? getCustomerDisplayName(c, c) : null) ||
    c.storeName ||
    c.accountName ||
    c.displayName ||
    'ไม่ระบุชื่อ'
  );
};

const resolveAccountCode = (c) =>
  c?.accountId || c?.customerCode || (c?.id || c?.uid || '').substring(0, 8).toUpperCase();

const resolvePoints = (c) =>
  Number(c?.totalAccumulatedPoints ?? c?.creditPoints ?? c?.stats?.rewardPoints ?? 0);

const resolveWallet = (c) => Number(c?.walletBalance ?? c?.dhWallet ?? 0);

const formatAddressSummary = (addr) => {
  if (!addr) return '-';
  if (typeof addr === 'string') return addr;
  return [addr.addressLine || addr.address, addr.province].filter(Boolean).join(' ') || '-';
};

export default function CustomerSyncModal({
  isOpen,
  onClose,
  customer,
  allCustomers = [],
  onSyncComplete
}) {
  const [mergeMode, setMergeMode] = useState('full_merge'); // 'full_merge' | 'transfer_stats_only'
  const [profileStrategy, setProfileStrategy] = useState('keep_target_fill_empty'); // 'keep_target_fill_empty' | 'prefer_source'
  const [sourceUid, setSourceUid] = useState('');
  const [targetUid, setTargetUid] = useState('');
  const [manualTargetCode, setManualTargetCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && customer) {
      setSourceUid(customer.id || customer.uid || '');
      setTargetUid('');
      setManualTargetCode('');
      setSearchTerm('');
      setMergeMode('full_merge');
      setProfileStrategy('keep_target_fill_empty');
      setIsConfirmed(false);
      setError(null);
    }
  }, [isOpen, customer]);

  const activeSource = useMemo(() => {
    const found = allCustomers.find((c) => (c.id || c.uid) === sourceUid);
    return found || customer;
  }, [allCustomers, sourceUid, customer]);

  const activeTarget = useMemo(() => {
    if (targetUid) {
      return allCustomers.find((c) => (c.id || c.uid) === targetUid) || null;
    }
    return null;
  }, [allCustomers, targetUid]);

  const candidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    const activeSourceId = activeSource?.id || activeSource?.uid;

    return allCustomers
      .filter((c) => (c.id || c.uid) !== activeSourceId)
      .filter((c) => {
        if (!q) return true;
        const name = resolveCustomerName(c).toLowerCase();
        const code = resolveAccountCode(c).toLowerCase();
        const phone = (c.phone || c.phoneNumber || '').replace(/\D/g, '');
        const email = (c.email || '').toLowerCase();
        return (
          name.includes(q) ||
          code.includes(q) ||
          email.includes(q) ||
          (qDigits.length >= 3 && phone.includes(qDigits))
        );
      })
      .slice(0, 40);
  }, [allCustomers, activeSource, searchTerm]);

  if (!isOpen || !activeSource) return null;

  const hasTargetSelected = Boolean(activeTarget || manualTargetCode.trim().length >= 5);
  const resolvedTargetCode = activeTarget
    ? resolveAccountCode(activeTarget)
    : manualTargetCode.trim().toUpperCase();

  const handleSwapSides = () => {
    if (!activeTarget) return;
    const prevSource = activeSource.id || activeSource.uid;
    const prevTarget = activeTarget.id || activeTarget.uid;
    setSourceUid(prevTarget);
    setTargetUid(prevSource);
    setManualTargetCode('');
    setIsConfirmed(false);
    setError(null);
  };

  const combinedPoints = resolvePoints(activeSource) + resolvePoints(activeTarget);
  const combinedWallet = resolveWallet(activeSource) + resolveWallet(activeTarget);

  const handleSubmit = async () => {
    if (!hasTargetSelected || !isConfirmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const srcId = activeSource.id || activeSource.uid;
      const res = await syncCustomerAccount(srcId, resolvedTargetCode, {
        mergeMode,
        profileStrategy
      });
      toast.success(res.message || 'โอนย้ายข้อมูลสำเร็จ');
      onSyncComplete?.();
    } catch (err) {
      const msg = err?.message || 'เกิดข้อผิดพลาดในการโอนย้ายบัญชี';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-100 flex items-center justify-center p-3 md:p-5">
      <div className="bg-[#e8eff8] rounded-[12px] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-[0_24px_60px_-12px_rgba(15,23,42,0.45)] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* 1. Dark Obsidian Executive Header */}
        <div className="bg-[#0f172a] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
              <GitMerge size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                รวบและโอนย้ายบัญชีลูกค้า (Smart Account Merge)
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                ตรวจสอบทั้ง 2 ฝั่งให้ชัดเจนก่อนกดยืนยัน เพื่อป้องกันการย้ายผิดบัญชี
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-[8px] bg-white/10 hover:bg-white/20 text-slate-300 transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* 2. Scrollable Body on Recessed Slate Canvas */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
          {/* Step 1: เลือกวัตถุประสงค์ */}
          <div className="bg-white rounded-[10px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              ขั้นตอนที่ 1 • เลือกรูปแบบการจัดการข้อมูล
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => setMergeMode('full_merge')}
                className={`text-left p-3 rounded-[8px] transition-all flex items-start gap-2.5 ${
                  mergeMode === 'full_merge'
                    ? 'bg-[#0f172a] text-white shadow-sm'
                    : 'bg-[#f4f7fb] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    mergeMode === 'full_merge' ? 'bg-sky-400 text-[#0f172a]' : 'bg-slate-300'
                  }`}
                >
                  {mergeMode === 'full_merge' && <CheckCircle2 size={12} />}
                </span>
                <div>
                  <div className="text-xs font-bold">รวบเป็นบัญชีเดียวถาวร (แนะนำ)</div>
                  <p className={`text-[11px] mt-0.5 ${mergeMode === 'full_merge' ? 'text-slate-300' : 'text-slate-500'}`}>
                    ย้ายบิล + แต้ม + ยอดค้างไปปลายทางทั้งหมด แล้วปิดบัญชีต้นทาง
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => setMergeMode('transfer_stats_only')}
                className={`text-left p-3 rounded-[8px] transition-all flex items-start gap-2.5 ${
                  mergeMode === 'transfer_stats_only'
                    ? 'bg-[#0f172a] text-white shadow-sm'
                    : 'bg-[#f4f7fb] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    mergeMode === 'transfer_stats_only' ? 'bg-sky-400 text-[#0f172a]' : 'bg-slate-300'
                  }`}
                >
                  {mergeMode === 'transfer_stats_only' && <CheckCircle2 size={12} />}
                </span>
                <div>
                  <div className="text-xs font-bold">โอนเฉพาะบิล & แต้ม (คงบัญชีเดิมไว้)</div>
                  <p className={`text-[11px] mt-0.5 ${mergeMode === 'transfer_stats_only' ? 'text-slate-300' : 'text-slate-500'}`}>
                    ย้ายยอดเงิน/แต้ม/บิลไปรวมที่ปลายทาง แต่ยังไม่ลบบัญชีต้นทาง
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Step 2: เปรียบเทียบ 2 ฝั่งชัดเจน */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
            {/* Left: บัญชีต้นทาง */}
            <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex flex-col">
              <div className="px-4 py-2.5 bg-amber-50 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">
                  บัญชีต้นทาง ({mergeMode === 'full_merge' ? 'จะถูกปิดหลังย้าย' : 'โอนข้อมูลออก'})
                </span>
                <span className="px-2 py-0.5 rounded-[6px] bg-amber-200/70 text-amber-950 text-[10px] font-bold">
                  SOURCE
                </span>
              </div>

              <div className="p-4 space-y-3 flex-1">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {resolveCustomerName(activeSource)}
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="px-2 py-0.5 rounded-[6px] bg-slate-100 text-slate-800 font-mono text-[11px] font-bold">
                      ID: {resolveAccountCode(activeSource)}
                    </span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      {activeSource.role || activeSource.rank || 'ทั่วไป'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold ${
                        activeSource.email
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {activeSource.email ? `เว็บ: ${activeSource.email}` : 'ยังไม่เชื่อมบัญชีเว็บ'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-[#f4f7fb] rounded-[8px] p-2.5">
                    <span className="text-[10px] text-slate-500 block">DH มียอดค้างลูกค้า (WALLET)</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      ฿{resolveWallet(activeSource).toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="bg-[#f4f7fb] rounded-[8px] p-2.5">
                    <span className="text-[10px] text-slate-500 block">คะแนนสะสม</span>
                    <span className="text-sm font-bold tabular-nums text-amber-600">
                      {resolvePoints(activeSource).toLocaleString('th-TH')} แต้ม
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-600 space-y-1 bg-[#f4f7fb] rounded-[8px] p-2.5">
                  <div>
                    <span className="text-slate-400">เบอร์โทร:</span>{' '}
                    <span className="font-semibold text-slate-800">{activeSource.phone || activeSource.phoneNumber || '-'}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-slate-400">ที่อยู่:</span>{' '}
                    <span>{formatAddressSummary(activeSource.address)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Center: Direction + Swap Button */}
            <div className="flex lg:flex-col items-center justify-center gap-2 py-1">
              <div className="w-9 h-9 rounded-full bg-[#0f172a] text-white flex items-center justify-center shadow-sm">
                <ArrowRight size={16} className="rotate-90 lg:rotate-0" />
              </div>
              {activeTarget && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSwapSides}
                  title="สลับต้นทาง / ปลายทาง"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold shadow-xs transition-colors"
                >
                  <ArrowLeftRight size={12} />
                  <span>สลับฝั่ง</span>
                </button>
              )}
            </div>

            {/* Right: บัญชีปลายทาง */}
            <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex flex-col">
              <div className="px-4 py-2.5 bg-emerald-50 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">
                  บัญชีปลายทาง (บัญชีหลักที่จะเก็บไว้)
                </span>
                <span className="px-2 py-0.5 rounded-[6px] bg-emerald-200/70 text-emerald-950 text-[10px] font-bold">
                  TARGET
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-3">
                {/* ค้นหาด้วย ชื่อ / เบอร์ / ID */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    disabled={loading}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setError(null);
                    }}
                    placeholder="ค้นหาชื่อร้าน, เบอร์โทร, อีเมล หรือ Account ID..."
                    className="w-full pl-8 pr-3 py-2 bg-[#f4f7fb] rounded-[8px] text-xs text-slate-800 placeholder-slate-400 focus:outline-2 focus:outline-[#0f172a]"
                  />
                </div>

                {!activeTarget ? (
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {candidates.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-4">
                          ไม่พบบัญชีในแคช — สามารถกรอก Account ID ปลายทางด้านล่างได้โดยตรง
                        </p>
                      ) : (
                        candidates.map((cand) => {
                          const cid = cand.id || cand.uid;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                setTargetUid(cid);
                                setManualTargetCode('');
                                setIsConfirmed(false);
                                setError(null);
                              }}
                              className="w-full text-left p-2.5 rounded-[8px] bg-[#f4f7fb] hover:bg-sky-50 transition-colors flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {resolveCustomerName(cand)}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                  <span className="font-mono font-semibold">{resolveAccountCode(cand)}</span>
                                  <span>• {cand.phone || cand.phoneNumber || 'ไม่มีเบอร์'}</span>
                                  {cand.email && (
                                    <span className="text-emerald-700 font-semibold">• เชื่อมเว็บแล้ว</span>
                                  )}
                                </div>
                              </div>
                              <span className="px-2 py-1 rounded-[6px] bg-white text-[11px] font-bold text-[#0f172a] shrink-0 shadow-2xs">
                                เลือก
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {/* Fallback กรอก ID ตรง กรณีบัญชีใหม่ยังไม่อยู่ในแคช */}
                    <div className="pt-2 border-t border-slate-100">
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">
                        หรือกรอก Account ID ปลายทางโดยตรง (กรณีลูกค้าเพิ่งสมัครเว็บ):
                      </label>
                      <input
                        type="text"
                        value={manualTargetCode}
                        disabled={loading}
                        onChange={(e) => {
                          setManualTargetCode(e.target.value.toUpperCase());
                          setIsConfirmed(false);
                        }}
                        placeholder="เช่น 8RP6WHIM"
                        className="w-full px-3 py-1.5 rounded-[8px] bg-[#f4f7fb] font-mono text-xs text-slate-900 uppercase placeholder-slate-400 focus:outline-2 focus:outline-[#0f172a]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">
                          {resolveCustomerName(activeTarget)}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="px-2 py-0.5 rounded-[6px] bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold">
                            ID: {resolveAccountCode(activeTarget)}
                          </span>
                          <span className="px-2 py-0.5 rounded-[6px] bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            {activeTarget.role || activeTarget.rank || 'ทั่วไป'}
                          </span>
                          {activeTarget.email && (
                            <span className="px-2 py-0.5 rounded-[6px] bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                              เว็บ: {activeTarget.email}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setTargetUid('');
                          setIsConfirmed(false);
                        }}
                        className="text-[11px] font-bold text-indigo-600 hover:underline shrink-0"
                      >
                        เปลี่ยนบัญชี
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#f4f7fb] rounded-[8px] p-2.5">
                        <span className="text-[10px] text-slate-500 block">ยอดค้างเดิม</span>
                        <span className="text-sm font-bold tabular-nums text-slate-900">
                          ฿{resolveWallet(activeTarget).toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="bg-[#f4f7fb] rounded-[8px] p-2.5">
                        <span className="text-[10px] text-slate-500 block">แต้มเดิม</span>
                        <span className="text-sm font-bold tabular-nums text-amber-600">
                          {resolvePoints(activeTarget).toLocaleString('th-TH')} แต้ม
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 bg-[#f4f7fb] rounded-[8px] p-2.5">
                      <div>
                        <span className="text-slate-400">เบอร์โทร:</span>{' '}
                        <span className="font-semibold text-slate-800">{activeTarget.phone || activeTarget.phoneNumber || '-'}</span>
                      </div>
                      <div className="truncate">
                        <span className="text-slate-400">ที่อยู่:</span>{' '}
                        <span>{formatAddressSummary(activeTarget.address)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Step 3: พรีวิวผลลัพธ์หลังรวบ + ตัวเลือกข้อมูลโปรไฟล์ */}
          {hasTargetSelected && (
            <div className="bg-white rounded-[10px] p-4 shadow-[0_2px_10px_rgba(15,23,42,0.06)] space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
                  <ShieldCheck size={16} className="text-emerald-600" />
                  <span>ผลลัพธ์ที่จะเกิดขึ้นทันทีหลังกดยืนยัน</span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  ปลายทาง: {activeTarget ? resolveCustomerName(activeTarget) : 'รหัสที่กรอก'} ({resolvedTargetCode})
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="bg-[#f4f7fb] rounded-[8px] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Wallet size={12} className="text-emerald-600" />
                    <span>{activeTarget ? 'ยอดค้างรวมใหม่' : 'ยอดค้างที่จะโอนไป'}</span>
                  </div>
                  <p className="text-base font-bold tabular-nums text-slate-900 mt-0.5">
                    ฿{combinedWallet.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </p>
                </div>

                <div className="bg-[#f4f7fb] rounded-[8px] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Sparkles size={12} className="text-amber-500" />
                    <span>{activeTarget ? 'คะแนนสะสมรวมใหม่' : 'แต้มที่จะโอนไป'}</span>
                  </div>
                  <p className="text-base font-bold tabular-nums text-amber-600 mt-0.5">
                    {combinedPoints.toLocaleString('th-TH')} แต้ม
                  </p>
                </div>

                <div className="bg-amber-50 rounded-[8px] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-amber-800 font-semibold">
                    <AlertTriangle size={12} />
                    <span>บัญชีต้นทาง ({resolveAccountCode(activeSource)})</span>
                  </div>
                  <p className="text-xs font-bold text-amber-950 mt-1">
                    {mergeMode === 'full_merge'
                      ? 'ย้ายบิล/เคลม/Todo ทั้งหมด และปิดบัญชีต้นทาง'
                      : 'ย้ายบิล/เคลม/Todo/แต้ม แต่คงบัญชีต้นทางไว้'}
                  </p>
                </div>
              </div>

              {/* ตัวเลือกกรณีชื่อ/ที่อยู่ไม่ตรงกัน */}
              <div className="bg-[#f4f7fb] rounded-[8px] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700">ข้อมูลชื่อร้าน / ที่อยู่ / เลขภาษี:</span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="profileStrategy"
                      checked={profileStrategy === 'keep_target_fill_empty'}
                      onChange={() => setProfileStrategy('keep_target_fill_empty')}
                    />
                    <span>ยึดข้อมูลปลายทาง (เติมเฉพาะช่องที่ว่าง)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="profileStrategy"
                      checked={profileStrategy === 'prefer_source'}
                      onChange={() => setProfileStrategy('prefer_source')}
                    />
                    <span>ใช้ชื่อ/ที่อยู่จากต้นทางแทน</span>
                  </label>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-[8px] bg-rose-50 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Checkbox ยืนยันกันพลาด */}
              <label className="flex items-center gap-2.5 p-3 rounded-[8px] bg-rose-50/70 text-xs font-semibold text-rose-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isConfirmed}
                  disabled={loading}
                  onChange={(e) => setIsConfirmed(e.target.checked)}
                  className="w-4 h-4 accent-[#0f172a]"
                />
                <span>
                  ฉันตรวจสอบชื่อร้านและ Account ID ทั้ง 2 ฝั่งแล้ว ({resolveAccountCode(activeSource)} ➔ {resolvedTargetCode}) ยืนยันดำเนินการ
                </span>
              </label>
            </div>
          )}
        </div>

        {/* 3. Footer */}
        <div className="px-5 py-3.5 bg-white flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] bg-[#f4f7fb] hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={!hasTargetSelected || !isConfirmed || loading}
            onClick={handleSubmit}
            className="px-5 py-2 rounded-[8px] bg-[#0f172a] hover:bg-[#1e293b] disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <GitMerge size={14} />}
            <span>
              {loading
                ? 'กำลังโอนย้ายข้อมูล...'
                : mergeMode === 'full_merge'
                ? 'ยืนยันรวบเป็นบัญชีเดียว'
                : 'ยืนยันโอนเฉพาะบิล & แต้ม'}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
