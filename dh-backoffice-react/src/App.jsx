import { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Clock, Loader2 } from 'lucide-react' 

import { AuthProvider, useAuth } from './contexts/AuthContext'
import ManagerRoute from './components/routing/ManagerRoute'

// 🚀 Lazy Load Layout & Pages for Performance
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const Overview = lazy(() => import('./pages/dashboard/Overview'))
const Search = lazy(() => import('./pages/dashboard/Search'))
const Login = lazy(() => import('./pages/auth/Login'))
const ProfileSetup = lazy(() => import('./pages/settings/ProfileSetup'))
const Inventory = lazy(() => import('./pages/inventory/InventoryMain'))
const Todo = lazy(() => import('./pages/Todo'))
const TodoArchive = lazy(() => import('./pages/todo/TodoArchive'))
const ManagersOverview = lazy(() => import('./pages/ManagersOverview/index'))
const Customers = lazy(() => import('./pages/Customers')) 
const HistoryPage = lazy(() => import('./pages/History/index.jsx')) 
const BillingV2Main = lazy(() => import('./pages/billing-v2/BillingV2Main'))
const ClaimMain = lazy(() => import('./pages/claims/ClaimMain'))
const GalleryMain = lazy(() => import('./pages/gallery/GalleryMain')) 
const EmailMain = lazy(() => import('./pages/emails/EmailMain'))
const CalendarPage = lazy(() => import('./pages/Calendar'))

// 🔒 Managers Lazy Components
const StockAdjustment = lazy(() => import('./pages/managers/inventory/StockAdjustment'))
const PromotionManagement = lazy(() => import('./pages/managers/PromotionManagement'))
const PricingSettings = lazy(() => import('./pages/managers/PricingSettings'))
const StaffManagement = lazy(() => import('./pages/managers/StaffManagement'))
const FreebieManagement = lazy(() => import('./pages/managers/FreebieManagement'))
const CreditDashboard = lazy(() => import('./pages/managers/CreditDashboard/index.jsx'))
const WalletManagement = lazy(() => import('./pages/managers/WalletManagement'))
const ShippingManagement = lazy(() => import('./pages/managers/settings/shipping/ShippingManagement'))
const AdManagement = lazy(() => import('./pages/managers/AdManagement'))
const PartnerSettings = lazy(() => import('./pages/managers/PartnerSettings'))
const RefundManagement = lazy(() => import('./pages/managers/RefundManagement'))

// ⚙️ Global Settings Lazy Components
const GlobalBufferSettings = lazy(() => import('./pages/managers/settings/inventory/GlobalBufferSettings'))
const GlobalCategorySettings = lazy(() => import('./pages/managers/GlobalCategorySettings'))
const GlobalRegexSettings = lazy(() => import('./pages/managers/GlobalRegexSettings'))
const GlobalWarrantySettings = lazy(() => import('./pages/managers/warranty/GlobalWarrantySettings'))
const GlobalAdsConfig = lazy(() => import('./pages/managers/settings/ads/GlobalAdsConfig'))
const GlobalThemeSettings = lazy(() => import('./pages/managers/GlobalThemeSettings'))
const GlobalKnowledgeSettings = lazy(() => import('./pages/managers/GlobalKnowledgeSettings'))
const GlobalFooterSettings = lazy(() => import('./pages/managers/GlobalFooterSettings'))
const InfoHelpSettings = lazy(() => import('./pages/managers/InfoHelpSettings'))
const OfficialGuidesCms = lazy(() => import('./pages/managers/OfficialGuidesCms'))
const CommunityModeration = lazy(() => import('./pages/managers/CommunityModeration'))
const PrivacyCookiesSettings = lazy(() => import('./pages/managers/PrivacyCookiesSettings/index.jsx'))
const RedirectURLsSettings = lazy(() => import('./pages/managers/RedirectURLsSettings/index.jsx'))
const RbacSettings = lazy(() => import('./pages/managers/settings/rbac/index.jsx'))
const RoleTierSettings = lazy(() => import('./pages/managers/RoleTierSettings/RoleTierSettingsPage'))

const SystemCoreSettings = lazy(() => import('./pages/managers/settings/core/SystemCoreSettings'))
const PaymentSettingsPage = lazy(() => import('./pages/managers/settings/payment/PaymentSettingsPage'))
const DataRepairPage = lazy(() => import('./pages/managers/settings/data_repair/DataRepairPage'))
const AuditLedger = lazy(() => import('./pages/managers/AuditLedger'))
const YearlyArchivePage = lazy(() => import('./pages/managers/yearly_archive/YearlyArchivePage'))
const GenerateSyncLayout = lazy(() => import('./pages/GenerateSync/GenerateSyncLayout'))
const GenerateSync = lazy(() => import('./pages/GenerateSync/index.jsx'))
const GenerateSyncDetails = lazy(() => import('./pages/GenerateSync/GenerateSyncDetails'))
const CommandPalette = lazy(() => import('./components/CommandPalette'))


const Placeholder = ({ title }) => (
  <div className="flex flex-col items-center justify-center h-full gap-4 text-gray-500">
    <div className="p-4 bg-gray-100 rounded-full animate-pulse">
      <Loader2 size={32} className="animate-spin text-gray-400" />
    </div>
    <h2 className="text-2xl font-semibold">{title} (กำลังพัฒนา)</h2>
  </div>
)

const PageLoader = () => (
  <div className="flex items-center justify-center h-full w-full bg-slate-50/50 backdrop-blur-xs">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
      <span className="text-slate-500 font-medium">กำลังโหลด...</span>
    </div>
  </div>
)

import { useAutoCleanup } from './hooks/useAutoCleanup'

// 🟢 แยกเนื้อหาการทำงานออกมาเป็น AppContent
function AppContent() {
  useAutoCleanup();
  
  const { 
    user, 
    loading, 
    isCheckingAuth, 
    isPendingApproval, 
    isProfileSetupRequired, 
    setIsProfileSetupRequired,
    logout 
  } = useAuth();

  if (loading || isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-dh-accent border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-dh-muted font-medium">กำลังตรวจสอบข้อมูลผู้ใช้งาน...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Login />
      </Suspense>
    )
  }

  if (isProfileSetupRequired) {
    return (
      <Suspense fallback={<PageLoader />}>
        <ProfileSetup user={user} onComplete={() => setIsProfileSetupRequired(false)} />
      </Suspense>
    )
  }

  if (isPendingApproval) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 p-4 relative overflow-hidden">
        {/* Background decorative elements */}
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-amber-400/20 blur-[100px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none"></div>

        <div className="max-w-md w-full bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl p-8 sm:p-10 rounded-[2rem] shadow-2xl border border-white/50 dark:border-slate-700/50 text-center relative z-10 animate-in zoom-in-95 duration-500">
           
           <div className="relative w-24 h-24 mx-auto mb-6">
             <div className="absolute inset-0 bg-amber-100 dark:bg-amber-500/20 rounded-full animate-ping opacity-75"></div>
             <div className="relative w-full h-full bg-gradient-to-tr from-amber-400 to-amber-300 text-white rounded-full flex items-center justify-center shadow-lg shadow-amber-500/30">
               <Clock size={40} className="drop-shadow-sm" strokeWidth={2.5} />
             </div>
           </div>

           <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-3 tracking-tight">รอการอนุมัติสิทธิ์</h2>
           <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-8">
             บัญชีของคุณกำลังรอการตรวจสอบจากผู้จัดการระบบ<br className="hidden sm:block"/>
             กรุณารอการติดต่อกลับเพื่อเข้าใช้งาน Backoffice
           </p>

           {/* User Profile Card */}
           <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/50 flex items-center gap-4 text-left mb-8 transition-transform hover:scale-[1.02]">
             {user?.photoURL ? (
               <img src={user.photoURL} alt="Profile" className="w-14 h-14 rounded-full object-cover shadow-sm border-2 border-white dark:border-slate-700" />
             ) : (
               <div className="w-14 h-14 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xl shadow-sm border-2 border-white dark:border-slate-700">
                 {user?.email?.charAt(0).toUpperCase() || 'U'}
               </div>
             )}
             <div className="flex-1 min-w-0">
               <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.displayName || 'พนักงานใหม่'}</p>
               <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
             </div>
             <div className="px-3 py-1 bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 rounded-full text-[10px] font-bold tracking-wide uppercase border border-amber-200 dark:border-amber-500/30 shadow-xs">
               Pending
             </div>
           </div>

           <button
             onClick={logout}
             className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-white font-bold rounded-xl transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 active:shadow-md"
           >
             ออกจากระบบ
           </button>
        </div>
      </div>
    )
  }

  return (
    <Suspense fallback={<PageLoader />}>
      
      <Routes>
        <Route path="/" element={<AdminLayout />}>
          <Route index element={<Navigate to="/overview" replace />} />
          <Route path="overview" element={<Overview />} />
          <Route path="search" element={<Search />} /> 
          <Route path="todo" element={<Todo />} />
          <Route path="todo/archive" element={<TodoArchive />} />
          <Route path="claims" element={<ClaimMain />} />
          <Route path="billing" element={<Navigate to="/billing-v2" replace />} />
          <Route path="billing-v2" element={<BillingV2Main />} />
          
          {/* 🔒 พื้นที่สำหรับ Manager เท่านั้น */}
          <Route element={<ManagerRoute />}>
            <Route path="managers" element={<ManagersOverview />} />
            <Route path="managers/promotions" element={<PromotionManagement />} />
            <Route path="managers/pricing" element={<PricingSettings />} />
            <Route path="managers/staff" element={<StaffManagement />} />
            <Route path="managers/freebie" element={<FreebieManagement />} />
            <Route path="managers/credit-dashboard" element={<CreditDashboard />} />
            <Route path="managers/inventory-adjustment" element={<StockAdjustment />} />
            <Route path="managers/wallet" element={<WalletManagement />} />
            <Route path="managers/shipping" element={<ShippingManagement />} />
            <Route path="managers/payment" element={<PaymentSettingsPage />} />
            <Route path="managers/ads" element={<AdManagement />} />
            <Route path="managers/partners" element={<PartnerSettings />} />
            <Route path="managers/refund" element={<RefundManagement />} />

            {/* ⚙️ Global Settings Pages */}
            <Route path="managers/buffer" element={<GlobalBufferSettings />} />
            <Route path="managers/category" element={<GlobalCategorySettings />} />
            <Route path="managers/regex" element={<GlobalRegexSettings />} />
            <Route path="managers/warranty" element={<GlobalWarrantySettings />} />
            <Route path="managers/ads-config" element={<GlobalAdsConfig />} />
            <Route path="managers/theme" element={<GlobalThemeSettings />} />
            <Route path="managers/knowledge" element={<GlobalKnowledgeSettings />} />
            <Route path="managers/footer-settings" element={<GlobalFooterSettings />} />
            <Route path="managers/info-help" element={<InfoHelpSettings />} />
            <Route path="managers/guides" element={<OfficialGuidesCms />} />
            <Route path="managers/community" element={<CommunityModeration />} />
            <Route path="managers/privacy-cookies" element={<PrivacyCookiesSettings />} />
            <Route path="managers/redirect" element={<RedirectURLsSettings />} />
            <Route path="managers/rbac" element={<RbacSettings />} />
            <Route path="managers/role-tier-settings" element={<RoleTierSettings />} />
            <Route path="managers/role-tier" element={<RoleTierSettings />} />
            
            <Route path="managers/core-settings" element={<SystemCoreSettings />} />
            <Route path="managers/data-repair" element={<DataRepairPage />} />
            <Route path="managers/audit-ledger" element={<AuditLedger />} />
            <Route path="managers/yearly-archive" element={<YearlyArchivePage />} />
          </Route>
          
          <Route path="history" element={<HistoryPage />}/>
          <Route path="gallery" element={<GalleryMain />}/>
          <Route path="inventory" element={<Inventory/>}/>
          <Route path="generate" element={<GenerateSyncLayout />}>
            <Route index element={<GenerateSync />} />
            <Route path="details" element={<GenerateSyncDetails />} />
            <Route path="details/:referenceId" element={<GenerateSyncDetails />}/>
          </Route>
          
          <Route path="customers" element={<Customers />}/>
          <Route path="emails" element={<EmailMain />}/>
          <Route path="calendar" element={<CalendarPage />}/>
          <Route path="config" element={<Placeholder title="Config"/>}/>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

import { Toaster } from 'react-hot-toast';

// 🟢 App Component หลักที่ทำหน้าที่ครอบ Router ให้ครอบคลุมการทำงานทั้งระบบ
function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 3000, style: { fontWeight: 'bold' } }} />
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppContent />
      </Router>
    </AuthProvider>
  )
}

export default App
