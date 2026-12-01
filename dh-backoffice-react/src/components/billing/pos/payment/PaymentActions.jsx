import { Printer } from 'lucide-react';

export default function PaymentActions({
    handleCheckout, isProcessing, isCashShort
}) {
    return (
        <div className="flex flex-col gap-2 mt-auto">
            <div className="flex items-center justify-center gap-1.5 text-[10px] text-emerald-600 font-bold bg-emerald-50 py-1 rounded-xs border border-emerald-100">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                Secure Checkout &amp; Auto-Sync
            </div>
            <button 
                type="button"
                onClick={() => handleCheckout('Confirm')} 
                disabled={isProcessing || isCashShort} 
                title="สามารถกดปุ่มลัด Ctrl + Enter เพื่อยืนยันและพิมพ์บิลได้"
                className={`w-full py-3 rounded-md font-black text-sm transition-all flex items-center justify-center gap-2 cursor-pointer
                    ${isCashShort ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm hover:shadow-md active:scale-[0.98] disabled:opacity-70 border-none'}
                `}
            >
                {isProcessing ? <span className="animate-spin text-sm">⏳</span> : <Printer size={17}/>} 
                {isProcessing ? 'กำลังบันทึกบิล...' : 'ยืนยัน'}
            </button>
        </div>
    );
}
