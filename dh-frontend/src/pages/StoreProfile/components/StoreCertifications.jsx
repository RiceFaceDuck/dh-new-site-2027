import React from 'react';
import { ShieldCheck, Check } from 'lucide-react';
import brushedSilverSteel from '../../HomePreview/assets/textures/brushed-silver-steel.webp';

const StoreCertifications = ({ partner = {} }) => {
  const hasGoodCredit = Number(partner.points || 0) > 0;

  return (
    <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_14px_28px_-10px_rgba(15,23,42,0.26),0_4px_10px_-2px_rgba(15,23,42,0.14)]">
      {/* Compact Brushed Silver Steel Header */}
      <div className="relative overflow-hidden bg-[#F1F3F6] border-b border-[#1C1917]/18 shadow-[inset_0_-1px_0_rgba(15,23,42,0.12)] px-5 py-3 flex items-center gap-2">
        <img
          src={brushedSilverSteel}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover select-none opacity-60 brightness-[1.10] contrast-[0.82]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(255,255,255,0.36) 0%, rgba(248,250,252,0.14) 42%, rgba(255,255,255,0.54) 76%, rgba(248,250,252,0.70) 100%)'
          }}
        />
        <ShieldCheck size={18} className="relative z-10 text-[#EA580C] shrink-0" />
        <h3 className="relative z-10 font-heading text-base font-bold text-[#14171C]">
          การรับรองระบบ
        </h3>
      </div>

      <div className="p-4 sm:p-5">
        <ul className="space-y-2">
          <li className="flex items-center gap-2.5 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] px-3 py-2.5">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check size={12} strokeWidth={2.8} />
            </span>
            <span className="text-[13.5px] font-medium text-[#1C1917]">
              ยืนยันตัวตนกับระบบแล้ว
            </span>
          </li>

          {hasGoodCredit && (
            <li className="flex items-center gap-2.5 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] px-3 py-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Check size={12} strokeWidth={2.8} />
              </span>
              <span className="text-[13.5px] font-medium text-[#1C1917]">
                ช่างเครดิตดีเยี่ยม
              </span>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
};

export default React.memo(StoreCertifications);
