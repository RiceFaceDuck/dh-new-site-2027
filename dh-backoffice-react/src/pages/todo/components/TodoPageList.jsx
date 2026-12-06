import { useState } from 'react';
import {
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Clock,
  CreditCard,
  RotateCcw,
  AlertTriangle,
  FileText,
  Boxes,
  ShieldCheck,
  ClipboardList
} from 'lucide-react';
import WholesaleCard from '../../../components/todo/WholesaleCard';
import PaymentCard from '../../../components/todo/PaymentCard';
import TaxInvoiceCard from '../../../components/todo/TaxInvoiceCard';
import TodoItem from '../../../components/todo/TodoItem';
import { auth } from '../../../firebase/config';
import { formatDate } from 'dh-shared';

// -------------------------------------------------------------
// Safe Timestamp & Metadata Helpers (Zero Crash on Cache/JSON)
// -------------------------------------------------------------
export const toSafeDateMs = (ts) => {
  if (!ts) return null;
  if (typeof ts === 'number') return ts;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  const parsed = new Date(ts).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

export const getUrgencyLevel = (todo) => {
  const status = String(todo?.status || '').toLowerCase();
  if (['completed', 'done', 'rejected', 'cancelled'].includes(status)) return 'low';
  if (String(todo?.priority || '').toLowerCase() === 'high') return 'high';
  const ms = toSafeDateMs(todo?.createdAt || todo?.requestedAt);
  if (!ms) return 'low';
  const hours = (Date.now() - ms) / (1000 * 60 * 60);
  if (hours > 24) return 'high';
  if (hours > 12) return 'medium';
  return 'low';
};

export const getTaskCategory = (todo) => {
  const t = String(todo?.type || todo?.taskType || '').toUpperCase();
  if (t === 'VERIFY_SLIP' || t.includes('PAYMENT')) return 'PAYMENT';
  if (t === 'REFUND_MANUAL' || t.includes('REFUND')) return 'REFUND';
  if (t === 'ISSUE_TAX_INVOICE' || t.includes('TAX')) return 'TAX';
  if (
    t.includes('CLAIM') ||
    t.includes('RETURN') ||
    t.includes('EXCHANGE') ||
    t.includes('WHOLESALE') ||
    t.includes('AD') ||
    t.includes('PARTNER') ||
    t.includes('APPROVAL')
  ) {
    return 'APPROVAL';
  }
  return 'SYSTEM';
};

const getTaskTypeMeta = (todo) => {
  const t = String(todo?.type || todo?.taskType || '').toUpperCase();
  if (t === 'VERIFY_SLIP' || t.includes('PAYMENT')) {
    return {
      label: 'ตรวจสอบสลิปโอนเงิน',
      iconFile: 'payment',
      FallbackIcon: CreditCard,
      pillClass: 'bg-blue-50 text-blue-700'
    };
  }
  if (t === 'REFUND_MANUAL' || t.includes('REFUND')) {
    return {
      label: 'โอนเงินคืนลูกค้า',
      iconFile: 'refund',
      FallbackIcon: RotateCcw,
      pillClass: 'bg-amber-50 text-amber-800'
    };
  }
  if (t === 'ISSUE_TAX_INVOICE' || t.includes('TAX')) {
    return {
      label: 'ออกใบกำกับภาษี',
      iconFile: 'credit',
      FallbackIcon: FileText,
      pillClass: 'bg-teal-50 text-teal-700'
    };
  }
  if (t.includes('WHOLESALE')) {
    return {
      label: 'อนุมัติราคาส่ง',
      iconFile: 'pricing',
      FallbackIcon: Boxes,
      pillClass: 'bg-emerald-50 text-emerald-700'
    };
  }
  if (t.includes('CLAIM') || t.includes('RETURN') || t.includes('EXCHANGE')) {
    return {
      label: 'อนุมัติเคลม / คืนสินค้า',
      iconFile: 'warranty_checker',
      FallbackIcon: AlertTriangle,
      pillClass: 'bg-rose-50 text-rose-700'
    };
  }
  if (t.includes('AD') || t.includes('PARTNER')) {
    return {
      label: 'อนุมัติร้าน / โฆษณา',
      iconFile: 'ads',
      FallbackIcon: ClipboardList,
      pillClass: 'bg-indigo-50 text-indigo-700'
    };
  }
  if (t === 'WARRANTY_SETUP') {
    return {
      label: 'ตั้งค่ากติการับประกัน',
      iconFile: 'warranty',
      FallbackIcon: ShieldCheck,
      pillClass: 'bg-slate-100 text-slate-700'
    };
  }
  return {
    label: 'งานปฏิบัติการทั่วไป',
    iconFile: 'history',
    FallbackIcon: ClipboardList,
    pillClass: 'bg-indigo-50 text-indigo-700'
  };
};

// 3D Clay Cutout Icon with Lucide Fallback (1:1 parity with ManagersOverview)
function TaskIcon3D({ iconFile, FallbackIcon, alt, className = 'w-11 h-11' }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const IconComp = FallbackIcon || ClipboardList;
    return (
      <div className={`${className} rounded-[12px] bg-slate-100 text-blue-600 flex items-center justify-center shrink-0`}>
        <IconComp className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={`/assets/manager-icons/${iconFile}.png`}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0 select-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.10)]`}
    />
  );
}

export const getTaskRefCode = (todo) => {
  const rawOrder = todo?.orderId || todo?.payload?.orderId || todo?.referenceId || '';
  if (rawOrder) {
    if (/^DH-\d{2}-\d+/.test(rawOrder)) return rawOrder;
    if (/^DH-TEMP-\d{6}-\d{6}-(\d{4})$/.test(rawOrder)) {
      return rawOrder.replace(/^DH-TEMP-\d{6}-\d{6}-(\d{4})$/, 'DH-TEMP-$1');
    }
    if (rawOrder.length > 14) return `#${rawOrder.slice(-8).toUpperCase()}`;
    return rawOrder.startsWith('#') ? rawOrder : `#${rawOrder}`;
  }
  return `#${(todo?.id || '').slice(-6).toUpperCase()}`;
};

const getTaskAmountText = (todo) => {
  const amt =
    todo?.amount ??
    todo?.totalAmount ??
    todo?.netTotal ??
    todo?.payload?.refundAmount ??
    todo?.payload?.amount ??
    todo?.payload?.totalAmount;
  if (typeof amt === 'number' && !Number.isNaN(amt) && amt > 0) {
    return `฿${amt.toLocaleString()}`;
  }
  return null;
};

const getAgeLabel = (todo) => {
  const status = String(todo?.status || '').toLowerCase();
  if (['completed', 'done'].includes(status)) return { text: 'เสร็จแล้ว', overdue: false };
  if (status === 'rejected') return { text: 'ปฏิเสธ', overdue: false };
  if (status === 'cancelled') return { text: 'ยกเลิก', overdue: false };

  const ms = toSafeDateMs(todo?.createdAt || todo?.requestedAt);
  if (!ms) return { text: 'ล่าสุด', overdue: false };
  const diffHours = Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60)));
  if (diffHours >= 24) {
    const days = Math.floor(diffHours / 24);
    return { text: `ค้าง ${days} วัน`, overdue: true };
  }
  if (diffHours >= 1) {
    return { text: `ค้าง ${diffHours} ชม.`, overdue: diffHours >= 12 };
  }
  return { text: 'เมื่อสักครู่', overdue: false };
};

const getStatusBadge = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'todo':
      return <span className="bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">รอเริ่มงาน</span>;
    case 'in_progress':
      return <span className="bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">กำลังดำเนินการ</span>;
    case 'pending_manager':
      return <span className="bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full text-[11px] font-bold">รอผู้จัดการอนุมัติ</span>;
    case 'pending':
      return <span className="bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full text-[11px] font-bold">รอดำเนินการ</span>;
    case 'completed':
    case 'done':
      return <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">เสร็จแล้ว</span>;
    case 'rejected':
      return <span className="bg-rose-50 text-rose-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">ปฏิเสธ</span>;
    case 'cancelled':
      return <span className="bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded-full text-[11px] font-bold">ยกเลิก</span>;
    default:
      return <span className="bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">{status}</span>;
  }
};

// -------------------------------------------------------------
// Helper: Render Active Task Card (Single Source of Truth)
// -------------------------------------------------------------
const renderTodoCard = (todo, { isProcessing, urgencyLevel, handleAction }) => {
  if (todo.type === 'WHOLESALE_APPROVAL' || todo.type === 'wholesale_request') {
    return (
      <WholesaleCard
        todo={todo}
        isProcessing={isProcessing}
        urgencyLevel={urgencyLevel}
        handleAction={handleAction}
        formatDate={formatDate}
        getStatusBadge={getStatusBadge}
        embedded
      />
    );
  }
  if (todo.type === 'verify_slip') {
    return <PaymentCard task={todo} currentUser={auth.currentUser} urgencyLevel={urgencyLevel} embedded />;
  }
  if (todo.type === 'issue_tax_invoice') {
    return <TaxInvoiceCard task={todo} currentUser={auth.currentUser} urgencyLevel={urgencyLevel} embedded />;
  }

  const normalizedType = String(todo?.type || todo?.taskType || '').toUpperCase();
  const normalizedStatus = String(todo?.status || '').toLowerCase();
  const isApprovalTask =
    normalizedType !== 'REFUND_MANUAL' &&
    normalizedType !== 'WARRANTY_SETUP' &&
    (
      normalizedStatus === 'pending_manager' ||
      [
        'CLAIM_APPROVAL', 'RETURN_APPROVAL', 'EXCHANGE_APPROVAL',
        'AD_APPROVAL', 'USER_SKU_APPROVAL', 'BILLBOARD_APPROVAL',
        'APPROVE_PARTNER_AD', 'APPROVE_BILLBOARD_AD', 'BUSINESS_CARD_AD_APPROVAL',
        'STAFF_APPROVAL', 'LEAVE_APPROVAL', 'PRODUCT_KNOWLEDGE_APPROVAL',
        'PRODUCT_DELETE_APPROVAL', 'CUSTOMER_DELETE_APPROVAL'
      ].includes(normalizedType) ||
      normalizedType.startsWith('CANCEL_')
    );

  return (
    <TodoItem
      todo={todo}
      isProcessing={isProcessing}
      isManagerTab={isApprovalTask}
      urgencyLevel={urgencyLevel}
      handleAction={handleAction}
      embedded
    />
  );
};

// -------------------------------------------------------------
// Component 1: Left Queue List (Floating Pure White Cards)
// -------------------------------------------------------------
export const TodoQueueList = ({
  loading,
  displayTodos,
  searchQuery,
  selectedTaskId,
  onSelectTask
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <p className="text-sm text-slate-500 font-medium">กำลังโหลดคิวงานศูนย์ปฏิบัติการ...</p>
      </div>
    );
  }

  if (displayTodos.length === 0) {
    return (
      <div className="m-3.5 flex flex-col items-center justify-center py-16 px-6 text-center bg-white/80 dark:bg-slate-800/80 rounded-[16px]">
        <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mb-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
          {searchQuery ? 'ไม่พบรายการที่ค้นหา' : 'ไม่มีงานค้างในหมวดนี้'}
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-xs">
          {searchQuery
            ? `ไม่พบข้อมูลที่ตรงกับคำว่า "${searchQuery}"`
            : 'เคลียร์งานเรียบร้อยแล้ว หรือลองสลับตัวกรองเพื่อดูประวัติงาน'}
        </p>
      </div>
    );
  }

  return (
    <div className="p-3.5 space-y-2.5">
      {displayTodos.map((todo) => {
        const isSelected = todo.id === selectedTaskId;
        const urgency = getUrgencyLevel(todo);
        const typeMeta = getTaskTypeMeta(todo);
        const refCode = getTaskRefCode(todo);
        const amountText = getTaskAmountText(todo);
        const age = getAgeLabel(todo);
        const isHigh = String(todo.priority || '').toLowerCase() === 'high' || urgency === 'high';
        const isDone = ['completed', 'done', 'rejected', 'cancelled'].includes(
          String(todo.status || '').toLowerCase()
        );
        const customerName =
          todo.customerName ||
          todo.payload?.customer?.name ||
          todo.payload?.taxInvoice?.companyName ||
          todo.taxInvoiceSummary?.companyName ||
          todo.payload?.name ||
          'ระบบอัตโนมัติ';

        return (
          <button
            key={todo.id}
            type="button"
            onClick={() => onSelectTask(todo.id)}
            className={`group w-full text-left bg-white dark:bg-slate-800 rounded-[16px] p-4 transition-all duration-200 cursor-pointer flex items-center gap-3.5 ${
              isSelected
                ? 'ring-2 ring-blue-500 shadow-[0_12px_28px_-8px_rgba(37,99,235,0.22)]'
                : 'shadow-[0_6px_18px_-6px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_24px_-6px_rgba(15,23,42,0.13)] hover:-translate-y-0.5'
            }`}
          >
            <TaskIcon3D
              iconFile={typeMeta.iconFile}
              FallbackIcon={typeMeta.FallbackIcon}
              alt={typeMeta.label}
              className="w-11 h-11 transition-transform duration-300 group-hover:scale-105"
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                    {refCode}
                  </span>
                  {isHigh && !isDone && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700">
                      ด่วนมาก
                    </span>
                  )}
                </div>
                {age.text && (
                  <span className={`text-[11px] font-semibold shrink-0 ${age.overdue ? 'text-rose-600' : 'text-slate-400'}`}>
                    {age.text}
                  </span>
                )}
              </div>

              <p className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug mt-1.5 line-clamp-2">
                {todo.title || typeMeta.label}
              </p>

              <div className="flex items-center justify-between gap-2 mt-1.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400 truncate">{customerName}</span>
                {amountText && (
                  <span className="font-black text-slate-900 dark:text-white tabular-nums shrink-0">
                    {amountText}
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};

// -------------------------------------------------------------
// Component 2: Right Active Workspace (Bright Formal White Sheet)
// -------------------------------------------------------------
export const TodoDetailWorkspace = ({
  todo,
  processingId,
  handleAction,
  onBackMobile
}) => {
  if (!todo) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <TaskIcon3D iconFile="warranty_checker" FallbackIcon={CheckCircle2} alt="ว่าง" className="w-14 h-14 mb-3 opacity-80" />
        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">ALL CAUGHT UP</p>
        <p className="text-xs text-slate-500 mt-1">เลือกรายการทางซ้ายเพื่อดูรายละเอียดใบงาน</p>
      </div>
    );
  }

  const isProcessing = processingId === todo.id;
  const urgencyLevel = getUrgencyLevel(todo);
  const typeMeta = getTaskTypeMeta(todo);
  const refCode = getTaskRefCode(todo);
  const amountText = getTaskAmountText(todo);
  const age = getAgeLabel(todo);
  const customerName =
    todo.customerName ||
    todo.payload?.customer?.name ||
    todo.payload?.taxInvoice?.companyName ||
    todo.taxInvoiceSummary?.companyName ||
    todo.payload?.name ||
    'ระบบอัตโนมัติ';

  return (
    <div className="h-full flex flex-col">
      {/* Mobile Back Bar */}
      {onBackMobile && (
        <div className="lg:hidden px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackMobile}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> กลับไปคิวงาน
          </button>
        </div>
      )}

      {/* Bright Formal White Header */}
      <div className="px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div className="flex items-start gap-4 min-w-0">
          <TaskIcon3D
            iconFile={typeMeta.iconFile}
            FallbackIcon={typeMeta.FallbackIcon}
            alt={typeMeta.label}
            className="w-12 h-12 mt-0.5"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${typeMeta.pillClass}`}>
                {typeMeta.label}
              </span>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {refCode}
              </span>
              {getStatusBadge(todo.status)}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug mt-1.5">
              {todo.title || typeMeta.label}
            </h2>
          </div>
        </div>

        {amountText && (
          <div className="sm:text-right shrink-0 bg-[#f4f7fb] dark:bg-slate-800 px-4 py-2.5 rounded-[14px]">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              ยอดเงินที่เกี่ยวข้อง
            </span>
            <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
              {amountText}
            </span>
          </div>
        )}
      </div>

      {/* Clean Flat-First Body */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#fafcff] dark:bg-slate-950/60">
        <div className="bg-[#eef2f8]/70 dark:bg-slate-800/70 rounded-[14px] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">ลูกค้า / ผู้เกี่ยวข้อง</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">{customerName}</span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">ระยะเวลา / สถานะ</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-500" /> {age.text}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">ผู้รับผิดชอบ</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
              {todo.staffNickname ? `คุณ${todo.staffNickname}` : 'รอรับงาน'}
            </span>
          </div>
        </div>

        <div className="w-full">
          {renderTodoCard(todo, { isProcessing, urgencyLevel, handleAction })}
        </div>
      </div>
    </div>
  );
};

// Default export preserved for backward compatibility if imported elsewhere
const TodoPageList = ({
  loading,
  displayTodos,
  searchQuery,
  processingId,
  handleAction,
  selectedTaskId,
  onSelectTask
}) => (
  <TodoQueueList
    loading={loading}
    displayTodos={displayTodos}
    searchQuery={searchQuery}
    selectedTaskId={selectedTaskId}
    onSelectTask={onSelectTask || (() => {})}
    processingId={processingId}
    handleAction={handleAction}
  />
);

export default TodoPageList;
