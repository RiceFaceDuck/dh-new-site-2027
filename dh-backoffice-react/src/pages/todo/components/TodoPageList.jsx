import { Loader2, CheckCircle2, ArrowLeft } from 'lucide-react';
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
    return { label: 'ตรวจสอบสลิป', pillClass: 'bg-blue-50 text-blue-700 border-blue-200' };
  }
  if (t === 'REFUND_MANUAL' || t.includes('REFUND')) {
    return { label: 'โอนเงินคืนลูกค้า', pillClass: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  if (t === 'ISSUE_TAX_INVOICE' || t.includes('TAX')) {
    return { label: 'ใบกำกับภาษี', pillClass: 'bg-teal-50 text-teal-700 border-teal-200' };
  }
  if (t.includes('WHOLESALE')) {
    return { label: 'ขอราคาส่ง', pillClass: 'bg-orange-50 text-orange-700 border-orange-200' };
  }
  if (t.includes('CLAIM') || t.includes('RETURN') || t.includes('EXCHANGE')) {
    return { label: 'เคลม / คืนสินค้า', pillClass: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  if (t.includes('AD') || t.includes('PARTNER')) {
    return { label: 'อนุมัติร้าน / โฆษณา', pillClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  }
  if (t === 'WARRANTY_SETUP') {
    return { label: 'ตั้งค่าระบบ', pillClass: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  return { label: 'งานทั่วไป', pillClass: 'bg-slate-100 text-slate-700 border-slate-200' };
};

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
  if (!ms) return { text: '', overdue: false };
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
  switch (status) {
    case 'todo':
      return <span className="bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded text-xs font-bold border border-slate-200">รอเริ่มงาน</span>;
    case 'in_progress':
      return <span className="bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded text-xs font-bold border border-blue-200">กำลังดำเนินการ</span>;
    case 'pending_manager':
      return <span className="bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded text-xs font-bold border border-amber-200">รอผู้จัดการอนุมัติ</span>;
    case 'pending':
      return <span className="bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded text-xs font-bold border border-amber-200">รอดำเนินการ</span>;
    case 'completed':
    case 'done':
      return <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded text-xs font-bold border border-emerald-200">เสร็จแล้ว</span>;
    case 'rejected':
      return <span className="bg-rose-50 text-rose-700 px-2.5 py-0.5 rounded text-xs font-bold border border-rose-200">ปฏิเสธ</span>;
    case 'cancelled':
      return <span className="bg-slate-100 text-slate-500 px-2.5 py-0.5 rounded text-xs font-bold border border-slate-200">ยกเลิก</span>;
    default:
      return <span className="bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded text-xs font-bold border border-slate-200">{status}</span>;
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
      />
    );
  }
  if (todo.type === 'verify_slip') {
    return <PaymentCard task={todo} currentUser={auth.currentUser} urgencyLevel={urgencyLevel} />;
  }
  if (todo.type === 'issue_tax_invoice') {
    return <TaxInvoiceCard task={todo} currentUser={auth.currentUser} urgencyLevel={urgencyLevel} />;
  }
  return (
    <TodoItem
      todo={todo}
      isProcessing={isProcessing}
      isManagerTab={false}
      urgencyLevel={urgencyLevel}
      handleAction={handleAction}
    />
  );
};

// -------------------------------------------------------------
// Component 1: Left Queue List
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
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-3">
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
    <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
      {displayTodos.map((todo) => {
        const isSelected = todo.id === selectedTaskId;
        const urgency = getUrgencyLevel(todo);
        const typeMeta = getTaskTypeMeta(todo);
        const refCode = getTaskRefCode(todo);
        const amountText = getTaskAmountText(todo);
        const age = getAgeLabel(todo);
        const isHigh = String(todo.priority || '').toLowerCase() === 'high';
        const isDone = ['completed', 'done', 'rejected', 'cancelled'].includes(
          String(todo.status || '').toLowerCase()
        );
        const customerName =
          todo.customerName ||
          todo.payload?.customer?.name ||
          todo.payload?.taxInvoice?.companyName ||
          todo.payload?.name ||
          'ระบบอัตโนมัติ';

        const leftStripe = isSelected
          ? 'border-l-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
          : isDone
            ? 'border-l-transparent bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            : urgency === 'high'
              ? 'border-l-rose-500 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              : urgency === 'medium'
                ? 'border-l-amber-500 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                : 'border-l-transparent bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60';

        return (
          <button
            key={todo.id}
            type="button"
            onClick={() => onSelectTask(todo.id)}
            className={`w-full text-left px-4 py-3.5 border-l-[3px] transition-colors cursor-pointer flex flex-col gap-1.5 ${leftStripe}`}
          >
            {/* Top Meta Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded">
                  {refCode}
                </span>
                <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded border ${typeMeta.pillClass}`}>
                  {typeMeta.label}
                </span>
                {isHigh && !isDone && (
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200">
                    ด่วนมาก
                  </span>
                )}
              </div>
              {age.text && (
                <span className={`text-[11px] shrink-0 font-semibold ${age.overdue ? 'text-rose-600' : 'text-slate-500'}`}>
                  {age.text}
                </span>
              )}
            </div>

            {/* Title */}
            <div className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
              {todo.title || typeMeta.label}
            </div>

            {/* Bottom Customer & Amount */}
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{customerName}</span>
              {amountText && (
                <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                  {amountText}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};

// -------------------------------------------------------------
// Component 2: Right Active Workspace (Full-Width Card Inspector)
// -------------------------------------------------------------
export const TodoDetailWorkspace = ({
  todo,
  processingId,
  handleAction,
  onBackMobile
}) => {
  if (!todo) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">เลือกรายการงานทางซ้ายเพื่อดูรายละเอียด</p>
        <p className="text-xs text-slate-400 mt-1">คลิกงานที่ต้องการจัดการเพื่อเปิดใบงานฉบับเต็ม</p>
      </div>
    );
  }

  const isProcessing = processingId === todo.id;
  const urgencyLevel = getUrgencyLevel(todo);

  return (
    <div className="h-full flex flex-col">
      {/* Mobile Back Bar */}
      {onBackMobile && (
        <div className="lg:hidden px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2">
          <button
            type="button"
            onClick={onBackMobile}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> กลับไปคิวงาน
          </button>
        </div>
      )}

      {/* Spacious Card Container */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto">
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
