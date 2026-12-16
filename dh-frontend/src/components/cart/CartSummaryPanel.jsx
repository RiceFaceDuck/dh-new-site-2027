import { ArrowRight, ShieldCheck, MessageCircle, MessageSquare, ExternalLink, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

  const CartSummaryPanel = ({ 
    cartData, 
    currentUser, 
    subTotal, 
    netTotal, 
    earnedPoints,
    isValidCart = true,
    onCheckout,
    promotionsElement,
    promoDiscount = 0,
    isValidating = false
  }) => {
    const navigate = useNavigate();
  
    return (
      <div className="bg-white rounded-md shadow-xs border border-slate-200 p-6 sticky top-24 transition-all duration-300 hover:shadow-md">
        <h2 className="text-lg font-bold text-gray-800 mb-6 pb-4 border-b border-slate-200">สรุปคำสั่งซื้อ</h2>
        
        <div className="space-y-4 mb-6 relative">
          <div className="flex justify-between text-sm text-gray-600">
            <span>ยอดรวมสินค้า ({cartData.totalQty || 0} ชิ้น)</span>
            <span className="font-bold text-gray-800 font-tech text-base">฿{subTotal.toLocaleString()}</span>
          </div>
          
          {promotionsElement && (
            <div className="my-4 border-y border-dashed border-slate-200 py-4">
              {promotionsElement}
            </div>
          )}

          {promoDiscount > 0 && (
            <div className="flex justify-between items-center text-emerald-600 mt-3 mb-1">
              <span className="text-sm font-medium flex items-center gap-1.5">
                <span className="bg-emerald-100 text-emerald-600 rounded-full w-5 h-5 flex items-center justify-center text-xs">🏷️</span>
                ส่วนลดโปรโมชัน
              </span>
              <span className="font-bold text-base font-tech">-฿{promoDiscount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
            </div>
          )}

          <div className="flex justify-between text-sm text-gray-600 mt-3">
            <span>ค่าจัดส่ง</span>
            <span className="font-bold text-gray-400">คำนวณถัดไป</span>
          </div>
        </div>
  
        <div className="border-t border-dashed border-gray-200 pt-5 mb-6">
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-bold text-gray-800">ยอดสุทธิ</span>
            <div className="text-right flex flex-col items-end">
               {promoDiscount > 0 && (
                 <span className="text-xs text-gray-400 line-through font-tech mb-0.5">฿{subTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
               )}
               <span className="text-3xl font-black text-rose-600 font-tech tracking-tight">฿{netTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
          
          {promoDiscount > 0 && (
            <div className="w-full text-right mt-1 mb-2">
              <p className="text-[13px] font-bold text-gray-500 tracking-wide">
                คุณประหยัดเงินได้ <span className="text-base text-emerald-600 ml-0.5 font-black">฿{promoDiscount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
              </p>
            </div>
          )}

          {earnedPoints > 0 && (
            <div className="w-full text-right mt-3">
              <p className="text-xs text-indigo-700 font-bold bg-indigo-50/80 inline-block px-3 py-1.5 rounded-full shadow-xs border border-indigo-100">
                รับแต้มสะสม {earnedPoints.toLocaleString()} แต้ม
              </p>
            </div>
          )}
          
          <p className="text-[10px] text-gray-400 text-right mt-3">ราคานี้ยังไม่รวมค่าจัดส่งและส่วนลด (ถ้ามี)</p>
        </div>
  
        <div className="bg-emerald-50/80 border border-emerald-100 rounded-md p-3.5 mb-6 flex items-start gap-2.5 shadow-xs">
          <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-[10px] text-emerald-800 leading-relaxed">
            <strong className="text-xs">รับประกันความปลอดภัย</strong><br/>
            คุณสามารถชำระเงิน ตัดยอด Wallet ขอราคาส่ง หรือขอใบกำกับภาษีได้ในขั้นตอนต่อไป
          </p>
        </div>
  
        {!isValidCart && cartData.totalQty > 0 ? (
          <div className="flex flex-col gap-3 animate-fade-in">
            <p className="text-[11px] text-center font-bold text-red-500 mb-1">
              มีสินค้าจำนวนจำกัด กรุณาติดต่อพนักงาน
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => window.open('https://line.me/R/ti/p/@dhnotebook', '_blank')}
                className="w-full font-bold py-3.5 rounded-md text-sm transition-all duration-300 flex items-center justify-center gap-2 bg-[#00B900] hover:bg-[#009900] text-white shadow-xs hover:shadow-md active:scale-95"
              >
                <img src="/images/line_logo.webp" alt="LINE" className="w-4.5 h-4.5 object-contain shrink-0" />
                <span>LINE</span>
              </button>
              <button 
                onClick={() => window.open('https://m.me/dhnotebook', '_blank')}
                className="w-full font-bold py-3.5 rounded-md text-sm transition-all duration-300 flex items-center justify-center gap-2 bg-[#0084FF] hover:bg-[#0070D6] text-white shadow-xs hover:shadow-md active:scale-95"
              >
                <img src="/images/messenger_logo.webp" alt="Messenger" className="w-4.5 h-4.5 object-contain shrink-0" />
                <span>Messenger</span>
              </button>
            </div>
          </div>
        ) : (
          <button 
            onClick={() => {
              if (isValidCart && !isValidating) {
                if (onCheckout) onCheckout();
                else navigate('/checkout');
              }
            }}
            disabled={cartData.totalQty === 0 || isValidating}
            className={`w-full font-bold py-4 rounded-md text-sm transition-all duration-300 flex items-center justify-center gap-2 group overflow-hidden relative ${
              (cartData.totalQty === 0 || isValidating)
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md hover:shadow-lg active:scale-[0.98]'
            }`}
          >
            <span className="relative z-10 flex items-center gap-2">
              {isValidating ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  กำลังตรวจสอบ...
                </>
              ) : (
                <>
                  ดำเนินการสั่งซื้อ <ArrowRight size={18} className={`${cartData.totalQty > 0 ? 'group-hover:translate-x-1.5' : ''} transition-transform`} />
                </>
              )}
            </span>
            {cartData.totalQty > 0 && !isValidating && (
              <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
            )}
          </button>
        )}

        {/* ทางเลือกสั่งซื้อผ่านแชต & บริการช่าง (แสดงค้างไว้เสมอทั้งเข้าสู่ระบบและยังไม่เข้าสู่ระบบ) */}
        {cartData.totalQty > 0 && isValidCart && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col gap-2 animate-fade-in">
            <p className="text-[11px] text-slate-400 font-medium text-center">
              {currentUser ? 'หรือ สั่งซื้อผ่านแชต' : 'หรือ สั่งซื้อผ่านแชต (ไม่ต้องเข้าสู่ระบบ)'}
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => window.open('https://line.me/R/ti/p/@dhnotebook', '_blank', 'noopener,noreferrer')}
                className="flex-1 py-2.5 px-3 rounded-full bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs hover:shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <img src="/images/line_logo.webp" alt="LINE" className="w-3.5 h-3.5 object-contain shrink-0" />
                <span className="whitespace-nowrap">LINE Official</span>
                <ExternalLink size={11} strokeWidth={2.5} className="shrink-0 opacity-80" />
              </button>
              <button 
                onClick={() => window.open('https://m.me/dhnotebook', '_blank', 'noopener,noreferrer')}
                className="flex-1 py-2.5 px-3 rounded-full bg-[#0084FF] hover:bg-[#0073e6] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs hover:shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <img src="/images/messenger_logo.webp" alt="Messenger" className="w-3.5 h-3.5 object-contain shrink-0" />
                <span className="whitespace-nowrap">Messenger</span>
                <ExternalLink size={11} strokeWidth={2.5} className="shrink-0 opacity-80" />
              </button>
            </div>
            <button
              onClick={() => navigate('/providers')}
              className="w-full py-2 px-3 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer mt-1"
            >
              <Wrench size={13} className="text-brand" />
              <span>ค้นหาบริการช่าง (SERVICE PROVIDERS)</span>
            </button>
          </div>
        )}
      </div>
    );
  };

export default CartSummaryPanel;
