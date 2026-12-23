import { AlertCircle, MapPin, Headphones, ChevronRight } from 'lucide-react';
import btnLine from './assets/btn-line.webp';
import btnMessenger from './assets/btn-messenger.webp';

const MessengerMenu = ({ error, handleFindNearestPartner }) => {
  return (
    <div className="space-y-3.5">
      {error && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium p-3 rounded-[8px] flex items-start gap-2"
        >
          <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
          <span className="leading-snug">{error}</span>
        </div>
      )}

      <div className="px-0.5">
        <p className="font-heading text-xs font-semibold text-stone-600">
          คุณต้องการติดต่อเรื่องใด?
        </p>
      </div>

      {/* Primary CTA: Find Nearby Partner (Burnt Copper Tactile Button) */}
      <button
        type="button"
        onClick={() => handleFindNearestPartner(false)}
        className="w-full min-h-[68px] p-3.5 rounded-[10px] bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#EA580C] text-white border border-[#C2410C]/40 border-b-[3px] border-b-[#9A3412] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_10px_-4px_rgba(234,88,12,0.45)] active:translate-y-[1px] flex items-center gap-3.5 transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2"
      >
        <div className="w-11 h-11 rounded-[8px] bg-white/15 border border-white/20 text-white flex items-center justify-center shrink-0">
          <MapPin size={21} strokeWidth={2.2} />
        </div>
        <div className="text-left flex-1 min-w-0">
          <div className="font-heading font-bold text-[14.5px] text-white leading-snug">
            ติดต่อช่างใกล้คุณ
          </div>
          <div className="text-xs text-orange-50/95 mt-0.5 leading-snug">
            ค้นหาร้านซ่อมใกล้ตำแหน่ง GPS จริง
          </div>
        </div>
        <ChevronRight
          size={18}
          className="text-white/90 shrink-0 group-hover:translate-x-0.5 transition-transform"
        />
      </button>

      {/* Thai Divider */}
      <div className="relative flex py-1 items-center">
        <div className="grow border-t border-[#E5DFD5]" />
        <span className="shrink-0 mx-3 text-[11px] text-stone-500 font-medium">
          หรือติดต่อร้านโดยตรง
        </span>
        <div className="grow border-t border-[#E5DFD5]" />
      </div>

      {/* Admin Card: Recessed Warm Matte Stone Well */}
      <div className="w-full bg-[#F4F1EB] rounded-[10px] p-3.5 border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] bg-[#23272E] text-white flex items-center justify-center shrink-0 shadow-2xs">
            <Headphones size={18} />
          </div>
          <div className="text-left flex-1 min-w-0">
            <h4 className="font-heading font-bold text-[13.5px] text-[#1C1917] leading-snug">
              ติดต่อแอดมิน DH Notebook
            </h4>
            <p className="text-[11.5px] text-stone-600 line-clamp-1 mt-0.5">
              สอบถามอะไหล่ / สั่งซื้อ / เคลมประกัน
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-3">
          <a
            href={import.meta.env.VITE_LINE_OA_URL || 'https://lin.ee/qvpMIb6'}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ติดต่อแอดมินผ่าน LINE Official"
            title="ติดต่อผ่าน LINE Official"
            className="min-h-[44px] h-[46px] flex items-center justify-center rounded-[8px] overflow-hidden transition-transform hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <img
              src={btnLine}
              alt="LINE Official"
              className="w-full h-full object-contain select-none"
            />
          </a>

          <a
            href={import.meta.env.VITE_FB_MESSENGER_URL || 'https://m.me/420556081419367'}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ติดต่อแอดมินผ่าน Messenger"
            title="ติดต่อผ่าน Messenger"
            className="min-h-[44px] h-[46px] flex items-center justify-center rounded-[8px] overflow-hidden transition-transform hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <img
              src={btnMessenger}
              alt="Messenger"
              className="w-full h-full object-contain select-none"
            />
          </a>
        </div>
      </div>
    </div>
  );
};

export default MessengerMenu;
