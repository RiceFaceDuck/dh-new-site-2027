import { Clock, CheckCircle2, XCircle, Ban, Flame, Zap, Package, Settings } from 'lucide-react';

// ✨ อัปเกรดลูกเล่นที่ 1: ระบบคำนวณหลอดประกัน (Warranty Progress)
export const getWarrantyInfo = (purchaseDateStr, createdAt, warrantyPeriodDays = 365) => {
  if (!purchaseDateStr) return null;
  const pDate = new Date(purchaseDateStr);
  if (isNaN(pDate)) return null;
  
  // ผู้ใช้ต้องการให้นับจนถึงปัจจุบันเสมอ (ซื้อมาแล้วกี่วัน/เหลือเวลาเคลมกี่วัน)
  const cDate = new Date();
  
  // ปรับการคำนวณให้เป็น Calendar Days (ไม่สนใจเศษชั่วโมง)
  const pDateOnly = new Date(pDate.getFullYear(), pDate.getMonth(), pDate.getDate());
  const cDateOnly = new Date(cDate.getFullYear(), cDate.getMonth(), cDate.getDate());
  const diffTime = cDateOnly - pDateOnly;
  const usedDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
  
  const warrantyPeriod = warrantyPeriodDays > 0 ? warrantyPeriodDays : 365;
  const remainingDays = warrantyPeriod - usedDays;
  
  let label;
  let color;
  let textColor;
  let percentUsed = Math.min((usedDays / warrantyPeriod) * 100, 100);
  let percentRemaining = 100 - percentUsed;

  if (remainingDays < 0) {
    label = `หมดอายุแล้ว`;
    color = 'bg-slate-300';
    textColor = 'text-slate-400';
  } else if (remainingDays === 0) {
    label = `🚨 วันสุดท้าย!`;
    color = 'bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.6)]';
    textColor = 'text-red-600';
  } else if (remainingDays <= 3) {
    label = `⚠️ โค้งสุดท้าย (${remainingDays} วัน)`;
    color = 'bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]';
    textColor = 'text-red-500';
  } else if (remainingDays <= 7 || percentRemaining <= 15) {
    label = `ใกล้หมด (${remainingDays} วัน)`;
    color = 'bg-orange-500';
    textColor = 'text-orange-500';
  } else if (percentRemaining >= 70) {
    label = `🟢 เหลือ ${remainingDays} วัน`;
    color = 'bg-emerald-500';
    textColor = 'text-emerald-500';
  } else {
    label = `เหลือ ${remainingDays} วัน`;
    color = 'bg-amber-400';
    textColor = 'text-amber-500';
  }

  return { label, color, textColor, percentUsed, usedDays, remainingDays, warrantyPeriod };
};

// ✨ อัปเกรดลูกเล่นที่ 2: ระบบตรวจจับความล่าช้า (SLA Tracker — Calm UI)
export const getSLAIndicator = (createdAt, status) => {
  if (status !== 'pending_manager') return null;
  const cDate = createdAt?.toDate ? new Date(createdAt.toDate()) : new Date();
  const hoursDiff = (new Date() - cDate) / (1000 * 60 * 60);

  if (hoursDiff > 48) {
    return (
      <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
        <Flame className="w-3 h-3" /> ล่าช้า!
      </span>
    );
  }
  if (hoursDiff > 24) {
    return (
      <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
        <Zap className="w-3 h-3" /> เร่งด่วน
      </span>
    );
  }
  return null;
};

export const getStatusDisplay = (req) => {
  if (req.type?.startsWith('CANCEL_') && req.status === 'pending_manager') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 whitespace-nowrap">
        <Clock className="w-3 h-3" /> รออนุมัติยกเลิก
      </span>
    );
  }
  switch (req.status) {
    case 'pending':
    case 'pending_manager':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 whitespace-nowrap">
          <Clock className="w-3 h-3" /> รอรับเรื่อง
        </span>
      );
    case 'waiting_item': {
      const isSwap = !!req.payload?.isSwapSku || req.type === 'EXCHANGE_APPROVAL';
      const isReturn = req.type === 'RETURN_APPROVAL' || req.originalType === 'RETURN_APPROVAL';
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 whitespace-nowrap">
          <Package className="w-3 h-3" /> {isSwap ? 'รอรับของเปลี่ยน' : isReturn ? 'รอรับของคืน' : 'รอรับของเคลม'}
        </span>
      );
    }
    case 'arrived':
    case 'processing':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 whitespace-nowrap">
          <Settings className="w-3 h-3" /> กำลังตรวจ
        </span>
      );
    case 'completed':
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" /> เสร็จสิ้น
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-rose-700 dark:bg-slate-800 dark:text-rose-400 whitespace-nowrap">
          <XCircle className="w-3 h-3" /> ไม่อนุมัติ
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
          <Ban className="w-3 h-3" /> ยกเลิก
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 whitespace-nowrap">
          {req.status}
        </span>
      );
  }
};
