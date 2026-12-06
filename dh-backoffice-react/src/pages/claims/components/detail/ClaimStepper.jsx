import { CheckCircle2, Clock, Package, AlertCircle, Ban, ArrowLeftRight, Undo2, Wrench } from 'lucide-react';

export default function ClaimStepper({ status, isCancel, type = '', isSwapSku = false }) {
  if (status === 'cancelled') {
    return (
      <div className="bg-slate-200/70 dark:bg-slate-800/70 px-4 py-3 rounded-[14px] flex items-center gap-3">
        <Ban className="w-5 h-5 text-slate-500 shrink-0" />
        <div>
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">คำร้องนี้ถูกยกเลิกแล้ว</h4>
          <p className="text-xs text-slate-500">กระบวนการดำเนินการถูกยกเลิกเรียบร้อย</p>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="bg-rose-50 dark:bg-rose-900/20 px-4 py-3 rounded-[14px] flex items-center gap-3">
        <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
        <div>
          <h4 className="text-sm font-bold text-rose-700 dark:text-rose-400">คำร้องนี้ไม่ผ่านการอนุมัติ</h4>
          <p className="text-xs text-rose-600/80 dark:text-rose-500">ผู้จัดการได้ปฏิเสธคำร้องขอนี้</p>
        </div>
      </div>
    );
  }

  if (isCancel || type?.startsWith('CANCEL_')) {
    return (
      <div className="bg-amber-50 dark:bg-amber-900/20 px-4 py-3 rounded-[14px] flex items-center gap-3">
        <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
        <div>
          <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300">คำร้องขอยกเลิก (รอผู้จัดการพิจารณา)</h4>
          <p className="text-xs text-amber-700/80 dark:text-amber-400">อยู่ระหว่างรอผู้จัดการอนุมัติคำขอยกเลิกรายการ</p>
        </div>
      </div>
    );
  }

  const isExchange = type === 'EXCHANGE_APPROVAL' || isSwapSku;
  const isReturn = type === 'RETURN_APPROVAL';

  const steps = [
    { id: 'pending_manager', label: 'รับเรื่อง', icon: Clock },
    {
      id: 'waiting_item',
      label: isExchange ? 'รอรับของเดิม' : isReturn ? 'รอรับของคืน' : 'รอรับของเคลม',
      icon: Package
    },
    { id: 'processing', label: 'กำลังตรวจ', icon: isExchange ? ArrowLeftRight : isReturn ? Undo2 : Wrench },
    {
      id: 'completed',
      label: isExchange ? 'เปลี่ยนของใหม่' : isReturn ? 'คืนเงินสำเร็จ' : 'เสร็จสิ้น',
      icon: CheckCircle2
    }
  ];

  const statusStepMap = {
    pending: 0,
    pending_manager: 0,
    waiting_item: 1,
    arrived: 2,
    processing: 2,
    approved: 3,
    completed: 3
  };

  const activeIndex = statusStepMap[status] !== undefined ? statusStepMap[status] : 0;
  const isAllCompleted = status === 'completed' || status === 'approved';

  return (
    <div className="bg-white dark:bg-slate-800 rounded-[14px] px-6 py-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]">
      <div className="relative flex justify-between">
        <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-700 z-0" />
        <div
          className="absolute top-4 left-6 h-0.5 bg-slate-900 dark:bg-blue-500 z-0 transition-all duration-300"
          style={{ width: `calc(${(activeIndex / (steps.length - 1)) * 100}% - 12px)` }}
        />

        {steps.map((step, index) => {
          const Icon = step.icon;
          const isCompleted = index < activeIndex || (index === activeIndex && isAllCompleted);
          const isActive = index === activeIndex && !isAllCompleted;

          return (
            <div key={step.id} className="relative z-10 flex flex-col items-center gap-1.5 w-24">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isCompleted
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : isActive
                      ? 'bg-white text-slate-900 ring-2 ring-slate-900 dark:bg-slate-900 dark:text-blue-400 dark:ring-blue-500'
                      : 'bg-slate-100 text-slate-400 dark:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={`text-[11px] font-bold text-center ${
                  isCompleted || isActive ? 'text-slate-900 dark:text-white' : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
