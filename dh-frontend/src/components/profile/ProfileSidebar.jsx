 
import React from 'react';
import { 
  Store, History, 
  LogOut, Megaphone, Heart, ShoppingCart, ChevronRight, Loader2, Sparkles, Wrench, Copy, Check, ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// ⚡ นำเข้า Service จัดการการเงินแบบ Real-time
import { useUserCredit, formatCredit } from '../../firebase/creditService';
import { useWalletBalance } from '../../firebase/walletService';
import { useUserOrderCount } from '../../firebase/user/useUserOrderCount';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

/**
 * 🎨 Premium Menu Button Component
 * อัปเกรด UI: ใช้ Gradient สมูทๆ เวลา Active แทนสีทึบ ให้ความรู้สึกพรีเมียม
 */
const MenuButton = ({ icon, label, active, onClick, badge, highlight }) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center justify-between px-3 py-2.5 text-[12.5px] font-medium rounded-[7px] transition-colors cursor-pointer ${
      active 
        ? 'bg-[#EDF4FB] text-[#0870B8] font-semibold' 
        : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`}
  >
    <div className={`flex items-center gap-2.5 ${active ? 'text-[#0870B8]' : 'text-slate-500'} ${highlight && !active ? 'text-amber-500' : ''}`}>
      {icon} 
      <span className="flex items-center gap-2">
        {label}
        {highlight && !active && <Sparkles size={12} className="text-amber-400" />}
      </span>
    </div>
    <div className="flex items-center gap-2">
      {badge && (
        <span className="inline-flex rounded-full h-2 w-2 bg-amber-500" />
      )}
      {active && <ChevronRight size={15} className="text-[#0870B8] stroke-[2.5]" />}
    </div>
  </button>
);

const ProfileSidebar = ({ user, activeTab, setActiveTab, handleLogout }) => {
  const navigate = useNavigate();

  // ⚡ ดึงข้อมูลเครดิตพอยต์ปัจจุบัน (และ Wallet) แบบ Real-time
  const { balance, tier, loading: creditLoading } = useUserCredit(user?.uid);
  const { walletBalance, pendingWithdrawal, loading: walletLoading } = useWalletBalance(user?.uid);
  const { count: totalOrders, loading: ordersLoading } = useUserOrderCount(user);

  const [copied, setCopied] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);
  const accountId = user?.accountId || user?.uid?.substring(0,8)?.toUpperCase() || 'SYS-ADMIN';

  React.useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  const handleCopyId = () => {
    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(accountId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.warn('Clipboard write error:', err);
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 sticky top-6">
      
      {/* 1. Partner ID Badge (Profile Card Summary) */}
      <div className="relative">
        <div className="bg-[#132642] rounded-[10px] shadow-sm border border-slate-800/80 p-5 text-center relative overflow-hidden group">
          
          {/* ✨ Background Premium Effects */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none transition-transform group-hover:scale-110 duration-700"></div>
          <div className="absolute -left-10 -top-10 w-32 h-32 bg-slate-400/10 blur-2xl rounded-full pointer-events-none"></div>
          <div className="absolute inset-0 bg-linear-to-b from-white/5 to-transparent pointer-events-none"></div>

          <div className="relative z-10 flex flex-col items-center">
            
            {/* Avatar Icon */}
            <div className="w-20 h-20 rounded-md bg-slate-800/80 border border-slate-700/50 p-1 flex items-center justify-center shadow-lg mb-4 transition-transform hover:scale-105 backdrop-blur-xs">
                {user?.photoURL && !avatarError ? (
                  <img 
                    src={user.photoURL} 
                    alt="Profile" 
                    className="w-full h-full object-contain rounded-md"  
                    loading="lazy" 
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <Store size={36} className="text-indigo-400" />
                )}
            </div>

            <h2 className="text-base md:text-lg font-bold text-white tracking-wide truncate w-full px-2 drop-shadow-md">
              {getCustomerDisplayName(user, 'DH Partner')}
            </h2>
            
            <button 
              onClick={handleCopyId}
              title="คัดลอก Account ID"
              className={`flex items-center gap-2 text-[10px] font-mono mt-1 mb-5 uppercase tracking-widest px-2.5 py-1 rounded-md border shadow-xs transition-all duration-300 ${
                copied 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.3)]' 
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-300'
              }`}
            >
              ID: {accountId}
              {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} className="opacity-70 group-hover:opacity-100" />}
            </button>

          {/* Partner Stats Grid */}
          <div className="grid grid-cols-4 gap-1 w-full border-t border-slate-700/80 pt-4">
            
            {/* 💎 ระดับ Tier */}
            <div className="flex flex-col items-center justify-center transition-transform hover:scale-105">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest mb-1">Tier</p>
              {creditLoading ? (
                 <Loader2 size={12} className="animate-spin text-slate-400 mx-auto mt-1" />
              ) : (
                 <p className={`text-[10px] font-bold ${tier?.color ? tier.color.replace('text-', 'text-') : 'text-indigo-400'} uppercase truncate w-full drop-shadow-xs`}>
                   {tier?.name || user?.stats?.level || 'MEMBER'}
                 </p>
              )}
            </div>

            {/* 🪙 เครดิตพอยต์ (เน้นให้เด่น) */}
            <div className="border-l border-slate-700/80 px-1 flex flex-col items-center justify-center transition-transform hover:scale-105">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest mb-1">
                Points

              </p>
              {creditLoading ? (
                 <Loader2 size={14} className="animate-spin text-indigo-400 mx-auto mt-1" />
              ) : (
                 <p className={`text-xs font-medium tracking-wider ${balance > 0 ? 'text-indigo-100' : 'text-slate-400'} drop-shadow-xs`}>
                   {Math.floor(balance || 0).toLocaleString('th-TH')}
                 </p>
              )}
            </div>

            {/* 🏦 Wallet */}
            <div className="border-l border-slate-700/80 px-1 flex flex-col items-center justify-center transition-transform hover:scale-105">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest mb-1">Wallet</p>
              {walletLoading ? (
                 <Loader2 size={14} className="animate-spin text-emerald-400 mx-auto mt-1" />
              ) : (
                 <p className={`text-xs font-black tracking-wider ${walletBalance > 0 ? 'text-emerald-400' : 'text-slate-400'} drop-shadow-xs`}>
                   {formatCredit(walletBalance)}
                 </p>
              )}
            </div>

            {/* 📦 ออเดอร์ */}
            <div className="border-l border-slate-700/80 px-1 flex flex-col items-center justify-center transition-transform hover:scale-105">
              <p className="text-[8px] text-slate-500 uppercase tracking-widest mb-1">Orders</p>
              {ordersLoading ? (
                <Loader2 size={12} className="animate-spin text-slate-400 mx-auto mt-1" />
              ) : (
                <p className="text-xs font-bold text-white drop-shadow-xs">
                  {totalOrders.toLocaleString()}
                </p>
              )}
            </div>

          </div>
        </div>
        </div>
      </div>

      {/* 2. Control Menu Navigation */}
      <div className="bg-white rounded-[10px] shadow-xs border border-slate-200 p-1.5 flex flex-col gap-0.5">
        <MenuButton 
          icon={<Store size={16} strokeWidth={2} />} 
          label="OVERVIEW" 
          active={activeTab === 'overview'} 
          onClick={() => setActiveTab('overview')} 
        />

        <MenuButton 
          icon={<History size={16} strokeWidth={2} />} 
          label="ORDER HISTORY" 
          active={activeTab === 'history'} 
          onClick={() => setActiveTab('history')} 
        />

        <MenuButton 
          icon={<ShoppingCart size={16} strokeWidth={2} />} 
          label="ACTIVE CART" 
          active={false} 
          onClick={() => navigate('/cart')} 
        />

        <MenuButton 
          icon={<Heart size={16} strokeWidth={2} />} 
          label="FAVORITES" 
          active={activeTab === 'favorites'} 
          onClick={() => setActiveTab('favorites')} 
        />

        <MenuButton 
          icon={<Wrench size={16} strokeWidth={2} />} 
          label="CLAIMS & RETURNS" 
          active={activeTab === 'claims'} 
          onClick={() => setActiveTab('claims')} 
        />

        {/* 🚀 [UPGRADED]: เปลี่ยนชื่อเมนูเป็น จัดการร้านของฉัน พร้อมไอคอน Store */}
        <MenuButton 
          icon={<Store size={16} strokeWidth={2} />} 
          label="จัดการร้านของฉัน" 
          active={activeTab === 'ads'} 
          onClick={() => setActiveTab('ads')} 
          highlight={false} 
        />
        
        <MenuButton 
          icon={<ShieldCheck size={16} strokeWidth={2} />} 
          label="PRIVACY & SECURITY" 
          active={activeTab === 'privacy'} 
          onClick={() => setActiveTab('privacy')} 
        />

        {/* Divider & Action Buttons */}
        <div className="border-t border-slate-200 my-1 mx-2"></div>

        <button 
          onClick={handleLogout} 
          className="w-full flex items-center px-3 py-2.5 text-[12.5px] font-medium rounded-[7px] transition-colors bg-transparent text-rose-600 hover:bg-rose-50 cursor-pointer group"
        >
          <div className="flex items-center gap-2.5">
            <LogOut size={16} strokeWidth={2} className="group-hover:-translate-x-0.5 transition-transform" /> 
            <span>LOGOUT</span>
          </div>
        </button>
      </div>

    </div>
  );
};

export default ProfileSidebar;