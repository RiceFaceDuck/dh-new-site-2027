import React from 'react';
import { Gift, Check, Lock, Loader2 } from 'lucide-react';

/**
 * 🎁 MonthlyCreditClaimBar (Pure Presentation Component)
 * Displays live credit balance alongside the Monthly Free Credit Claim button
 * in the Unified Command Header of TabAdManager.
 * Strictly adheres to Calm UI (no blinking/pulsing on static claimed/locked states).
 */
const MonthlyCreditClaimBar = ({
  userCredit = 0,
  claimEnabled = true,
  claimAmount = 35,
  isEligiblePartner = false,
  isClaimed = false,
  isOutOfCredit = false,
  claiming = false,
  nextResetLabel = '',
  onClaim
}) => {
  const formattedCredit = Math.floor(Number(userCredit || 0)).toLocaleString('th-TH');
  const formattedAmount = Number(claimAmount || 35).toLocaleString('th-TH');

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3.5 bg-white/[0.07] border border-white/15 rounded-[10px] p-2.5 sm:py-2 sm:px-2.5 sm:pl-3.5 w-full md:w-auto">
      {/* Credit Readout */}
      <div className="flex flex-row sm:flex-col items-baseline justify-between sm:justify-center sm:pr-3 sm:border-r sm:border-white/15 border-b sm:border-b-0 border-white/10 pb-2 sm:pb-0">
        <span className="text-[11px] text-slate-400 font-normal">เครดิตคงเหลือ</span>
        <span className={`text-lg sm:text-[19px] font-semibold tabular-nums flex items-baseline gap-1.5 ${isOutOfCredit ? 'text-amber-400' : 'text-white'}`}>
          <span>{formattedCredit}</span>
          <span className="text-[11px] text-sky-300 font-medium">Pts</span>
        </span>
      </div>

      {/* Monthly Claim Button */}
      {claimEnabled && (
        <button
          type="button"
          onClick={onClaim}
          disabled={claiming}
          className={`inline-flex items-center justify-center sm:justify-start gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 ${
            isClaimed
              ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 cursor-default'
              : !isEligiblePartner
                ? 'bg-slate-400/15 border border-slate-400/30 text-slate-300 hover:bg-slate-400/20 cursor-pointer'
                : 'bg-[#FFC107] hover:bg-[#F5B400] border border-amber-500 text-[#422006] cursor-pointer active:scale-[0.98]'
          } ${claiming ? 'opacity-85 cursor-wait' : ''}`}
        >
          {claiming ? (
            <Loader2 size={18} className="animate-spin shrink-0" />
          ) : isClaimed ? (
            <Check size={18} className="shrink-0 text-emerald-300" />
          ) : !isEligiblePartner ? (
            <Lock size={16} className="shrink-0 text-slate-300" />
          ) : (
            <Gift size={18} className="shrink-0" />
          )}

          <span className="leading-tight">
            <span className="block text-[13px] font-semibold whitespace-nowrap">
              {claiming
                ? 'กำลังรับสิทธิ์...'
                : isClaimed
                  ? `รับสิทธิ์เดือนนี้แล้ว (+${formattedAmount})`
                  : !isEligiblePartner
                    ? `รับฟรี +${formattedAmount} เครดิต/เดือน`
                    : `รับฟรี +${formattedAmount} เครดิต`}
            </span>
            <span
              className={`block text-[10.5px] font-medium mt-0.5 whitespace-nowrap ${
                isClaimed
                  ? 'text-emerald-300/90'
                  : !isEligiblePartner
                    ? 'text-slate-400'
                    : 'text-[#713F12]'
              }`}
            >
              {isClaimed
                ? `รอบใหม่ ${nextResetLabel}`
                : !isEligiblePartner
                  ? 'ปลดล็อกเมื่อร้านผ่านการอนุมัติ'
                  : isOutOfCredit
                    ? 'ปลดล็อกโฆษณากลับมาทำงานทันที'
                    : 'สิทธิ์ประจำเดือน · รีเซ็ตวันที่ 1'}
            </span>
          </span>
        </button>
      )}
    </div>
  );
};

export default MonthlyCreditClaimBar;
