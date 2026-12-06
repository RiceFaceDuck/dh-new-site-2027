import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, AlertCircle, CheckCircle2, UserPlus, ArrowLeft, Briefcase } from 'lucide-react';
import StaffTable from './components/staff/StaffTable';
import StaffAddModal from './components/staff/StaffAddModal';
import StaffEditModal from './components/staff/StaffEditModal';
import StaffDetailModal from './components/staff/StaffDetailModal';
import { useStaffManagement } from './hooks/useStaffManagement';
import { STAFF_ROLE_OPTIONS as DISPLAY_ROLES } from '../../firebase/userStaffService';
import GuideModal from '../../components/common/GuideModal';

export default function StaffManagement() {
  const navigate = useNavigate();
  const {
    loading,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    statusTab,
    setStatusTab,
    statusCounts,
    emailCounts,
    toast,
    modalConfig,
    closeModal,
    editingStaff,
    setEditingStaff,
    viewingStaff,
    setViewingStaff,
    showAddModal,
    setShowAddModal,
    filteredStaff,
    handleRoleChange,
    handleToggleStatus,
    handleDeleteStaff,
    fetchStaff,
    showToast
  } = useStaffManagement();

  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const statusTabs = [
    { key: 'all', label: 'ทั้งหมด', count: statusCounts.all },
    { key: 'active', label: 'ใช้งานปกติ', count: statusCounts.active },
    { key: 'pending', label: 'รออนุมัติ', count: statusCounts.pending },
    { key: 'suspended', label: 'ถูกระงับ', count: statusCounts.suspended }
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 relative h-full overflow-y-auto custom-scrollbar">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/managers')}
          className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors w-fit group cursor-pointer"
        >
          <div className="p-1.5 rounded-[6px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs group-hover:border-indigo-300 dark:group-hover:border-indigo-700 transition-colors">
            <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
          </div>
          ย้อนกลับไปหน้าผู้จัดการ (Overview)
        </button>
        <button
          onClick={() => setIsGuideOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-[6px] transition-colors cursor-pointer"
        >
          <AlertCircle size={16} /> คู่มือการใช้งาน
        </button>
      </div>

      {toast && (
        <div
          className={`fixed top-6 right-6 z-100 flex items-center gap-3 px-4 py-3 rounded-[10px] shadow-2xl animate-fade-in-down border backdrop-blur-md ${
            toast.type === 'success'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800 dark:bg-emerald-900/80 dark:border-emerald-700/50 dark:text-emerald-300'
              : 'bg-red-50/90 border-red-200 text-red-800 dark:bg-red-900/80 dark:border-red-700/50 dark:text-red-300'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span className="text-sm font-bold tracking-wide">{toast.message}</span>
        </div>
      )}

      {modalConfig && modalConfig.isOpen && (
        <div className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-800 rounded-[10px] shadow-2xl max-w-md w-full p-6 sm:p-8 animate-in zoom-in-95 border border-slate-100 dark:border-slate-700">
            <div className="flex items-start gap-4 mb-8">
              <div
                className={`p-4 rounded-[6px] shrink-0 shadow-inner ${
                  modalConfig.type === 'danger'
                    ? 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400'
                    : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                }`}
              >
                <AlertCircle size={28} strokeWidth={2.5} />
              </div>
              <div className="pt-1">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {modalConfig.title}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  {modalConfig.desc}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <button
                onClick={closeModal}
                className="px-5 py-2.5 rounded-[6px] text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => {
                  modalConfig.action();
                  closeModal();
                }}
                className={`px-5 py-2.5 rounded-[6px] text-sm font-bold text-white shadow-xs transition-all active:scale-95 cursor-pointer ${
                  modalConfig.type === 'danger'
                    ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                    : 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20'
                }`}
              >
                ยืนยันดำเนินการ
              </button>
            </div>
          </div>
        </div>
      )}

      <StaffAddModal
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        showToast={showToast}
        fetchStaff={fetchStaff}
      />

      <StaffEditModal
        editingStaff={editingStaff}
        setEditingStaff={setEditingStaff}
        showToast={showToast}
        fetchStaff={fetchStaff}
      />

      <StaffDetailModal viewingStaff={viewingStaff} setViewingStaff={setViewingStaff} />

      {/* Plane 1: Header + Clickable Status Summary Strip + Search */}
      <div className="bg-white dark:bg-slate-900 rounded-[10px] shadow-[0_1px_3px_rgba(15,23,42,0.06),0_6px_18px_-6px_rgba(15,23,42,0.08)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[6px] bg-[#1e3a8a] text-white flex items-center justify-center shrink-0">
              <Users size={20} />
            </div>
            <div>
              <h1 className="text-[19px] font-bold text-slate-900 dark:text-white tracking-tight">
                ทะเบียนเจ้าหน้าที่ (Staff Management)
              </h1>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                แสดงชื่อเล่นชัด ค้นหาได้ทั้งชื่อเล่น/ชื่อจริง/อีเมล พร้อมแจ้งเตือนเมื่อพบอีเมลซ้ำ
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 h-9 rounded-[6px] bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium transition-colors cursor-pointer shrink-0"
          >
            <UserPlus size={16} /> แต่งตั้งพนักงานใหม่
          </button>
        </div>

        {/* Status Summary Strip + Search Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {statusTabs.map((t) => {
              const active = statusTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStatusTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1e3a8a] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-[4px] text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อเล่น, ชื่อ, อีเมล..."
                className="w-full h-9 pl-9 pr-3 rounded-[6px] bg-slate-50 dark:bg-slate-800 text-[13px] text-slate-800 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/25"
              />
            </div>

            <div className="relative flex items-center bg-slate-50 dark:bg-slate-800 rounded-[6px] px-2.5 h-9">
              <Briefcase size={14} className="text-slate-500 mr-1.5 shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-transparent text-[12.5px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all">ทุกตำแหน่ง</option>
                <option value="owner">Owner</option>
                {DISPLAY_ROLES.map((r) => (
                  <option key={r} value={r.toLowerCase()}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Plane 2: Clean Single-Surface Staff Table */}
      <StaffTable
        loading={loading}
        filteredStaff={filteredStaff}
        emailCounts={emailCounts}
        setViewingStaff={setViewingStaff}
        setEditingStaff={setEditingStaff}
        handleRoleChange={handleRoleChange}
        handleToggleStatus={handleToggleStatus}
        handleDeleteStaff={handleDeleteStaff}
      />

      <GuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="คู่มือ: ทะเบียนเจ้าหน้าที่ (Staff Management)"
        config={{
          description:
            'ระบบสำหรับบริหารจัดการพนักงานทั้งหมดในระบบ คุณสามารถแต่งตั้งพนักงานใหม่ กำหนดสิทธิ์การเข้าถึง (Roles) และระงับบัญชีเมื่อพนักงานลาออกหรือทำผิดกฎ',
          howTo: [
            '<strong>การเพิ่มพนักงานใหม่:</strong> คลิกปุ่ม <code>แต่งตั้งพนักงานใหม่</code> กรอกข้อมูล ชื่อ, อีเมล และเลือกระดับสิทธิ์ที่เหมาะสม',
            '<strong>การค้นหาและกรอง:</strong> ใช้ช่องค้นหาเพื่อหาชื่อเล่น/ชื่อ/อีเมล และคลิกแท็บสถานะด้านบน (ใช้งานปกติ / รออนุมัติ / ถูกระงับ) เพื่อกรองทันที',
            '<strong>การระงับบัญชี (Suspend):</strong> หากพนักงานพ้นสภาพ ให้กดไอคอนรูปลูกกุญแจ/แบน เพื่อระงับการเข้าถึงระบบชั่วคราวหรือถาวร',
            '<strong>การลบบัญชี:</strong> ควรกระทำเมื่อมั่นใจว่าไม่มีความเกี่ยวข้องกับเอกสารสำคัญ เนื่องจากอาจมีผลกับ History Log ของพนักงานคนนั้น'
          ],
          tips: [
            'แนะนำให้ <strong>ระงับบัญชี (Suspend)</strong> แทนการ <strong>ลบ (Delete)</strong> เพื่อให้ระบบสามารถอ้างอิงชื่อพนักงานกับบิลการขายเดิมได้',
            'สามารถดูบัญชีที่ถูกระงับหรือรออนุมัติได้ทันทีจากแท็บสถานะด้านบน'
          ],
          expectedResults:
            'เมื่อคุณปรับเปลี่ยนสถานะหรือระดับสิทธิ์พนักงาน ระบบจะบันทึกประวัติการกระทำของคุณ (Audit Log) และมีผลบังคับใช้กับการเข้าสู่ระบบของพนักงานคนนั้นทันที'
        }}
      />
    </div>
  );
}
