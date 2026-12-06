import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

import NewTaskModal from '../components/todo/forms/NewTaskModal';
import GuideModal from '../components/common/GuideModal';
import PremiumDialog from '../components/common/PremiumDialog';
import { useCentralTodo } from './todo/hooks/useCentralTodo';
import { useTodoActionDispatcher } from './todo/hooks/useTodoActionDispatcher';
import TodoPageHeader from './todo/components/TodoPageHeader';
import TodoPageFilterBar from './todo/components/TodoPageFilterBar';
import {
  TodoQueueList,
  TodoDetailWorkspace,
  getTaskCategory,
  getUrgencyLevel,
  getTaskRefCode
} from './todo/components/TodoPageList';
import NonExistingProducts from './todo/NonExistingProducts';

export default function Todo() {
  const navigate = useNavigate();

  const [filterType, setFilterType] = useState('PENDING');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  const {
    todos,
    activeTodos,
    completedTodos,
    loading,
    completedLoading,
    error: fetchError,
    isSubmitting: isHookSubmitting,
    addManualTodo,
    updateTodoStatus,
    refreshCompletedTodos
  } = useCentralTodo(filterType);

  const {
    processingId,
    dialogConfig,
    handleAction
  } = useTodoActionDispatcher({ todos, activeTodos, updateTodoStatus });

  const [showHelp, setShowHelp] = useState(false);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [showSourcingModal, setShowSourcingModal] = useState(false);

  const handleCreateTask = async (formData) => {
    const success = await addManualTodo(formData);
    if (success) {
      setShowNewTaskModal(false);
    }
  };

  const pendingCount = activeTodos.length;
  const completedCount = completedTodos.length > 0 ? completedTodos.length : undefined;
  const filterCounts = {
    pending: pendingCount,
    completed: completedCount,
    all: completedTodos.length > 0 ? activeTodos.length + completedTodos.length : undefined
  };

  const displayTodos = useMemo(() => {
    const baseList =
      filterType === 'PENDING'
        ? activeTodos
        : filterType === 'COMPLETED'
          ? completedTodos
          : todos;

    const searchLower = searchQuery.trim().toLowerCase();

    return baseList.filter((todo) => {
      // Category filter (0 Firestore Reads - client-side)
      if (categoryFilter === 'URGENT') {
        const urgency = getUrgencyLevel(todo);
        if (urgency !== 'high' && urgency !== 'medium') return false;
      } else if (categoryFilter !== 'ALL') {
        if (getTaskCategory(todo) !== categoryFilter) return false;
      }

      if (!searchLower) return true;
      const refCode = getTaskRefCode(todo).toLowerCase();
      return (
        todo.id?.toLowerCase().includes(searchLower) ||
        refCode.includes(searchLower) ||
        todo.customerName?.toLowerCase().includes(searchLower) ||
        todo.shippingAddress?.fullName?.toLowerCase().includes(searchLower) ||
        todo.orderId?.toLowerCase().includes(searchLower) ||
        todo.referenceId?.toLowerCase().includes(searchLower) ||
        todo.title?.toLowerCase().includes(searchLower)
      );
    });
  }, [filterType, activeTodos, completedTodos, todos, categoryFilter, searchQuery]);

  // Auto-select first task when current selection is missing or cleared
  const activeTask = useMemo(() => {
    if (displayTodos.length === 0) return null;
    return displayTodos.find((t) => t.id === selectedTaskId) || displayTodos[0];
  }, [displayTodos, selectedTaskId]);

  const handleSelectTask = (id) => {
    setSelectedTaskId(id);
    setMobileShowDetail(true);
  };

  return (
    <div className="w-full max-w-[1780px] mx-auto p-3 sm:p-4 lg:p-5 h-[calc(100vh-16px)] flex flex-col overflow-hidden gap-4 bg-[radial-gradient(ellipse_at_top_left,#e5ebf3_0%,#d6dfec_55%,#cbd6e6_100%)] dark:bg-slate-950/90 text-slate-900 dark:text-slate-100 relative font-sans">
      <TodoPageHeader
        navigate={navigate}
        setShowHelp={setShowHelp}
        setShowNewTaskModal={setShowNewTaskModal}
        setShowSourcingModal={setShowSourcingModal}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        pendingCount={pendingCount}
        filterType={filterType}
        onRefreshCompleted={refreshCompletedTodos}
        isRefreshing={completedLoading}
      />

      {/* Operations Inbox: Formal Bright 3D Clay Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 items-stretch overflow-hidden">
        {/* Left Pane: Soft Cool Surface Rail (#eef2f8) */}
        <section
          className={`${
            mobileShowDetail ? 'hidden lg:flex' : 'flex'
          } w-full lg:w-[44%] xl:w-[42%] h-full bg-[#eef2f8] dark:bg-slate-900 rounded-[18px] border border-white/80 dark:border-slate-700 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] flex-col overflow-hidden`}
        >
          {fetchError && (
            <div className="mx-4 mt-3 bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2.5 rounded-[12px] flex items-start gap-2.5 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{fetchError}</p>
            </div>
          )}

          <TodoPageFilterBar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            filterType={filterType}
            setFilterType={setFilterType}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            displayCount={displayTodos.length}
            counts={filterCounts}
            onRefreshCompleted={refreshCompletedTodos}
            isRefreshing={completedLoading}
          />

          <div className="flex-1 overflow-y-auto">
            <TodoQueueList
              loading={loading}
              displayTodos={displayTodos}
              searchQuery={searchQuery}
              selectedTaskId={activeTask?.id || null}
              onSelectTask={handleSelectTask}
            />
          </div>
        </section>

        {/* Right Pane: Bright Formal White Detail Sheet */}
        <main
          className={`${
            mobileShowDetail ? 'flex' : 'hidden lg:flex'
          } flex-1 h-full bg-white dark:bg-slate-900 rounded-[18px] border border-white/80 dark:border-slate-700 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] flex-col overflow-hidden min-w-0`}
        >
          <TodoDetailWorkspace
            todo={activeTask}
            processingId={processingId}
            handleAction={handleAction}
            onBackMobile={() => setMobileShowDetail(false)}
          />
        </main>
      </div>

      <NewTaskModal
        isOpen={showNewTaskModal}
        onClose={() => setShowNewTaskModal(false)}
        onSubmit={handleCreateTask}
        isSubmitting={isHookSubmitting}
      />

      {/* Sourcing Demand Modal */}
      {showSourcingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-purple-50/50 dark:bg-purple-950/20">
              <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-extrabold text-base">
                <span>📦 รายการบันทึกสินค้ายังไม่มีจำหน่าย (Sourcing Demand)</span>
              </div>
              <button
                onClick={() => setShowSourcingModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-3 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-bold text-xs cursor-pointer"
              >
                ✕ ปิด
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <NonExistingProducts />
            </div>
          </div>
        </div>
      )}

      <GuideModal
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title="คู่มือศูนย์ปฏิบัติการ (Todo Tasks)"
        config={{
          description: "ระบบกระดานงานแบบ Operations Inbox สำหรับจัดการงานต่างๆ แบบรวมศูนย์ ไม่ว่าจะเป็นการตรวจสอบสลิป, โอนเงินคืนลูกค้า, ออกใบกำกับภาษี หรือคำร้องต่างๆ",
          howTo: [
            "<b>1. เลือกคิวงานฝั่งซ้าย:</b> ใช้ตัวกรองสถานะและหมวดหมู่ด้านบนเพื่อหาคิวงานที่ต้องการ",
            "<b>2. ตรวจรายละเอียดฝั่งขวา:</b> คลิกงานทางซ้ายเพื่อเปิดใบงานฉบับเต็ม พร้อมรูปสลิปและรายละเอียดลูกค้า",
            "<b>3. กดดำเนินการให้จบ:</b> กดปุ่มหลักด้านล่างใบงาน เช่น 'ไปที่งาน', 'ยืนยันโอนเงินคืนและปิดงาน', หรือ 'เริ่มงาน / เสร็จสิ้น'"
          ],
          tips: [
            "งานตรวจสอบสลิป: กด 'ไปที่งาน' ระบบจะลงชื่อผู้รับผิดชอบและเปิดหน้าบิลนั้นให้อัตโนมัติ",
            "งานโอนเงินคืน: กด 'ดูบิลต้นทาง' เพื่อตรวจยอด หรือกด 'ยืนยันโอนเงินคืนและปิดงาน' เมื่อโอนเสร็จ"
          ],
          expectedResults: "<b>เมื่อจัดการงานสำเร็จ:</b> งานจะถูกย้ายออกจากคิวค้างและบันทึกลงประวัติ (Snapshot Bundle) โดยอัตโนมัติ"
        }}
      />

      <PremiumDialog {...dialogConfig} />
    </div>
  );
}
