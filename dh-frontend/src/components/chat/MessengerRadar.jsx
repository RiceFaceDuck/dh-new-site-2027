import { Navigation } from 'lucide-react';

const MessengerRadar = ({ onCancel }) => {
  return (
    <div className="bg-[#F4F1EB] rounded-[10px] p-5 border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] flex-1 flex flex-col items-center justify-center text-center gap-4 min-h-[240px]">
      <div className="relative flex items-center justify-center w-24 h-24">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#D8D2C8]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full border-2 border-[#EA580C]/25 border-t-[#EA580C] animate-spin [animation-duration:2.4s] motion-reduce:animate-none"
        />
        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center z-10 border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] shadow-xs">
          <Navigation size={20} className="text-[#EA580C]" />
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-heading text-sm font-bold text-[#1C1917]">
          กำลังค้นหาพิกัด GPS...
        </p>
        <p className="text-xs text-stone-600">
          เรียงลำดับร้านซ่อมใกล้ตำแหน่งของคุณ
        </p>
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 rounded-[8px] bg-white hover:bg-stone-50 text-[#1C1917] border border-[#D8D2C8] border-b-[2px] border-b-[#C6BEB2] font-heading text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
        >
          ยกเลิกและกลับเมนู
        </button>
      )}
    </div>
  );
};

export default MessengerRadar;
