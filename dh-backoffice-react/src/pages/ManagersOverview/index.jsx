import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, CreditCard, History, Search, SlidersHorizontal } from 'lucide-react';

// 📦 นำเข้า Components ดั้งเดิม
import QuickAccessTools from './QuickAccessTools';
import StaffApprovalModal from './StaffApprovalModal';
import VipManagementModal from './VipManagementModal';

// 🌟 THE FIX [Clean Architecture]: นำเข้า Component To-do ที่แยกส่วนไว้
import ManagerTaskSection from './components/ManagerTaskSection';
import EmailSetupModal from './components/EmailSetupModal';
import ManagerDrivePanel from './components/ManagerDrivePanel';
import MenuLayoutManager from './components/MenuLayoutManager';
import ManagerQRGeneratorModal from './components/ManagerQRGeneratorModal';

// 🌟 นำเข้า Hook ของ Dashboard
import { useManagerDashboard } from './useManagerDashboard';
import { useAuth } from '../../contexts/AuthContext';

export default function ManagersOverview() {
  const navigate = useNavigate();

  // 🌟 เรียกใช้งานข้อมูล Dashboard ดั้งเดิม
  const dashboardLogic = useManagerDashboard() || {};
  const { isManagerOrOwner } = useAuth();

  // 🔍 Search State + Keyboard Shortcut (/ หรือ Ctrl+K)
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 🌟 States สำหรับ Modals
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);
  const [isEmailSetupOpen, setIsEmailSetupOpen] = useState(false);
  const [isDrivePanelOpen, setIsDrivePanelOpen] = useState(false);
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);

  // 🌟 States สำหรับ Drag & Drop Layout
  const [isLayoutManagerOpen, setIsLayoutManagerOpen] = useState(false);
  const [menuRefreshTrigger, setMenuRefreshTrigger] = useState(0);

  // 🌟 ฟังก์ชันดั้งเดิมสำหรับจัดการหน้าต่าง Staff
  const handleApproveStaff = async (staffId) => {
    if (dashboardLogic.approveStaff) {
      const result = await dashboardLogic.approveStaff(staffId);
      if (result.success) {
        alert('อนุมัติพนักงานเรียบร้อยแล้ว');
        setIsStaffModalOpen(false);
      } else {
        alert('เกิดข้อผิดพลาด: ' + result.error?.message);
      }
    }
  };

  // 🌟 ฟังก์ชันดั้งเดิมสำหรับจัดการหน้าต่าง VIP
  const handleRevokeVip = async (userId) => {
    if (dashboardLogic.revokeVipStatus) {
      const result = await dashboardLogic.revokeVipStatus(userId);
      if (!result.success) {
        alert('เกิดข้อผิดพลาด: ' + result.error?.message);
      }
    }
  };

  const handleOpenMasterSheet = () => {
    if (isManagerOrOwner) {
      window.open('https://docs.google.com/spreadsheets/d/1f3ZyfZM6nwE3OSNeseMqlqElDqv7Kxt_UL3H1IPTLos/edit?usp=sharing', '_blank');
    } else {
      alert('คุณไม่สามารถใช้งานได้\nต้องใช้ตำแหน่ง ผู้จัดการ หรือสูงกว่า หรือ ตำแหน่งที่อนุมัติ ให้ใช้งานได้');
    }
  };

  return (
    <div className="w-full max-w-[1780px] mx-auto p-3 sm:p-4 lg:p-5 h-[calc(100vh-16px)] flex flex-col overflow-hidden gap-4 bg-[radial-gradient(ellipse_at_top_left,#e5ebf3_0%,#d6dfec_55%,#cbd6e6_100%)] dark:bg-slate-950/90 text-slate-900 dark:text-slate-100">
      {/* 🏛️ Dark Obsidian Executive Command Bar (Visual Anchor) */}
      <header className="shrink-0 relative overflow-hidden bg-gradient-to-r from-[#0f172a] via-[#16213a] to-[#1d2b4f] text-white rounded-[18px] px-5 py-3.5 border border-white/10 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.38)]">
        <div className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Identity with 3D Shield */}
          <div className="flex items-center gap-3.5 shrink-0">
            <img
              src="/assets/manager-icons/rbac.png"
              alt="แผงควบคุมผู้จัดการ"
              className="w-11 h-11 object-contain drop-shadow-[0_6px_14px_rgba(59,130,246,0.4)] shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-[17px] font-bold tracking-tight text-white">
                  แผงควบคุมผู้จัดการ
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/20 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-300/80">DH Notebook • ศูนย์สั่งการและตั้งค่าระบบ</p>
            </div>
          </div>

          {/* Frosted Glass Search Input */}
          <div className="flex-1 max-w-md w-full">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-300/80 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเมนูหรือการตั้งค่า... (กด / หรือ Ctrl+K)"
                className="w-full pl-10 pr-16 py-2 bg-white/10 hover:bg-white/15 focus:bg-white/15 border border-white/15 focus:border-blue-400/60 focus:ring-3 focus:ring-blue-400/20 text-sm text-white placeholder:text-slate-300/70 rounded-[12px] outline-none transition-all"
              />
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-xs text-slate-200 hover:text-white px-2 py-0.5 rounded-[8px] bg-white/15 cursor-pointer"
                >
                  ล้าง
                </button>
              ) : (
                <kbd className="absolute right-3 text-[10px] font-mono text-slate-300 bg-white/10 px-1.5 py-0.5 rounded-md border border-white/10">
                  Ctrl+K
                </kbd>
              )}
            </div>
          </div>

          {/* Harmonized Action Cluster */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleOpenMasterSheet}
              title="เปิดฐานข้อมูล Google Sheet"
              className="px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Master DB</span>
            </button>
            <button
              onClick={() => navigate('/managers/payment')}
              title="ตั้งค่าวิธีชำระเงินและบัญชีธนาคาร"
              className="px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5 text-sky-300" />
              <span>บัญชีรับเงิน</span>
            </button>
            <button
              onClick={() => navigate('/managers/audit-ledger')}
              className="px-3.5 py-2 rounded-[10px] bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-400 hover:to-indigo-400 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-blue-500/30 transition-all cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit Ledger</span>
            </button>
            <button
              onClick={() => setIsLayoutManagerOpen(true)}
              className="p-2.5 rounded-[10px] bg-white/10 hover:bg-white/18 border border-white/10 text-slate-200 transition-all cursor-pointer"
              title="ตั้งค่าแผงเมนู (Layout Manager)"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* --- 🗂️ Grid Layout: ซ้ายเครื่องมือ (2/3) ขวา To-do (1/3) --- */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 items-stretch overflow-hidden">
        {/* 👈 ฝั่งซ้าย: แผงเมนูเครื่องมือด่วน */}
        <section className="w-full lg:w-7/12 xl:w-8/12 h-full bg-[#eef2f8] dark:bg-slate-900 rounded-[18px] border border-white/80 dark:border-slate-700 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] flex flex-col overflow-hidden">
          <QuickAccessTools
            searchQuery={searchQuery}
            onNavigatePricing={() => navigate('/managers/pricing')}
            onNavigateStaff={() => navigate('/managers/staff')}
            onNavigateHistory={() => navigate('/history')}
            onNavigateAds={() => navigate('/managers/ads')}
            onNavigateCredit={() => navigate('/managers/credit-dashboard')}
            onOpenEmailSetup={() => setIsEmailSetupOpen(true)}
            onOpenDrivePanel={() => setIsDrivePanelOpen(true)}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            onOpenLayoutManager={() => setIsLayoutManagerOpen(true)}
            onOpenScannerModal={() => setIsScannerModalOpen(true)}
            refreshTrigger={menuRefreshTrigger}
            pendingStaffCount={dashboardLogic.pendingStaffs?.length || 0}
            vipCount={dashboardLogic.stats?.vipCount || 0}
          />
        </section>

        {/* 👉 ฝั่งขวา: รายการรออนุมัติของผู้จัดการ */}
        <aside className="w-full lg:w-5/12 xl:w-4/12 h-full bg-white dark:bg-slate-900 rounded-[18px] border border-white/80 dark:border-slate-700 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] flex flex-col overflow-hidden">
          <ManagerTaskSection />
        </aside>
      </div>

      {/* --- 🧩 Modals --- */}
      <StaffApprovalModal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        pendingStaffs={dashboardLogic.pendingStaffs || []}
        isLoading={dashboardLogic.isLoadingStaffs}
        onApprove={handleApproveStaff}
      />

      <VipManagementModal
        isOpen={isVipModalOpen}
        onClose={() => setIsVipModalOpen(false)}
        vipUsers={dashboardLogic.vipUsers || []}
        isLoading={dashboardLogic.isLoadingVips}
        onFetchVips={dashboardLogic.fetchVipUsers}
        onRevokeVip={handleRevokeVip}
      />

      <EmailSetupModal
        isOpen={isEmailSetupOpen}
        onClose={() => setIsEmailSetupOpen(false)}
      />

      <ManagerDrivePanel
        isOpen={isDrivePanelOpen}
        onClose={() => setIsDrivePanelOpen(false)}
      />

      <MenuLayoutManager
        isOpen={isLayoutManagerOpen}
        onClose={() => setIsLayoutManagerOpen(false)}
        onSaved={() => setMenuRefreshTrigger((prev) => prev + 1)}
      />

      <ManagerQRGeneratorModal
        isOpen={isScannerModalOpen}
        onClose={() => setIsScannerModalOpen(false)}
      />
    </div>
  );
}
