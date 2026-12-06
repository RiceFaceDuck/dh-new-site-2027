import { Ban, Check, X, Package, CheckCircle2 } from 'lucide-react';

export default function ModalFooter({ 
  selectedRequest, 
  isManager, 
  isProcessing, 
  handleRequestCancel, 
  handleApprove, 
  handleMarkArrived,
  handleComplete,
  handleReject, 
  setSelectedRequest 
}) {
  const isPending = selectedRequest.status === 'pending_manager';
  const isWaitingItem = selectedRequest.status === 'waiting_item';
  const isProcessingItem = selectedRequest.status === 'processing';
  const isCancelTask = selectedRequest.type.startsWith('CANCEL_');

  return (
    <div className="px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap justify-between items-center gap-2 shrink-0 relative z-10">
      <div className="flex items-center gap-2 flex-wrap">
        {(!isCancelTask && (isPending || isWaitingItem || isProcessingItem)) && (
          <button 
            disabled={isProcessing} 
            onClick={handleRequestCancel} 
            className="px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-[10px] transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" /> ขอยกเลิก
          </button>
        )}

        {/* Manager Actions */}
        <div className="flex items-center gap-2 ml-2">
          
          {/* 1. Pending -> Approve */}
          {isPending && (
            <>
              <button 
                disabled={isProcessing || !isManager} 
                onClick={handleApprove} 
                className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors flex items-center gap-1.5 disabled:opacity-50 ${isManager ? 'text-white bg-slate-900 hover:bg-slate-800 cursor-pointer' : 'bg-slate-200 text-slate-500 cursor-not-allowed'}`}
                title={!isManager ? 'สงวนสิทธิ์เฉพาะระดับผู้จัดการขึ้นไป' : 'อนุมัติคำร้อง'}
              >
                <Check className="w-3.5 h-3.5" /> อนุมัติคำร้อง
              </button>
              <button 
                disabled={isProcessing || !isManager} 
                onClick={handleReject} 
                className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors flex items-center gap-1.5 disabled:opacity-50 ${isManager ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
                title={!isManager ? 'สงวนสิทธิ์เฉพาะระดับผู้จัดการขึ้นไป' : 'ไม่อนุมัติ'}
              >
                <X className="w-3.5 h-3.5" /> ไม่อนุมัติ
              </button>
            </>
          )}

          {/* 2. Waiting Item -> Mark Arrived */}
          {isWaitingItem && !isCancelTask && (
            <button 
              disabled={isProcessing || !isManager} 
              onClick={handleMarkArrived} 
              className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors flex items-center gap-1.5 disabled:opacity-50 ${isManager ? 'text-white bg-amber-500 hover:bg-amber-600 cursor-pointer' : 'bg-slate-200 text-slate-500 cursor-not-allowed'}`}
              title={!isManager ? 'สงวนสิทธิ์เฉพาะระดับผู้จัดการขึ้นไป' : 'รับสินค้าเรียบร้อย'}
            >
              <Package className="w-3.5 h-3.5" /> ได้รับสินค้าจากลูกค้าแล้ว
            </button>
          )}

          {/* 3. Processing -> Complete */}
          {isProcessingItem && !isCancelTask && (
            <button 
              disabled={isProcessing || !isManager} 
              onClick={handleComplete} 
              className={`px-4 py-2 text-xs font-bold rounded-[10px] transition-colors flex items-center gap-1.5 disabled:opacity-50 ${isManager ? 'text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer' : 'bg-slate-200 text-slate-500 cursor-not-allowed'}`}
              title={!isManager ? 'สงวนสิทธิ์เฉพาะระดับผู้จัดการขึ้นไป' : 'เสร็จสิ้นกระบวนการ'}
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> เสร็จสิ้นกระบวนการ (คืนเงิน/เบิกของใหม่)
            </button>
          )}
        </div>
      </div>

      <button 
        onClick={setSelectedRequest} 
        className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-[10px] transition-colors cursor-pointer ml-auto"
      >
        ปิด
      </button>
    </div>
  );
}
