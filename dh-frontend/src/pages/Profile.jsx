import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getAuth, signOut } from 'firebase/auth';

// 📦 นำเข้า Components
import ProfileSidebar from '../components/profile/ProfileSidebar';
import TabOverview from '../components/profile/tabs/TabOverview';
import TabWallet from '../components/profile/tabs/TabWallet';
import TabAdManager from '../components/profile/tabs/TabAdManager'; // 🚀 ศูนย์รวมโฆษณาใหม่
import TabHistory from '../components/profile/tabs/TabHistory';
import TabFavorites from '../components/profile/tabs/TabFavorites';
import TabClaims from '../components/profile/tabs/TabClaims';
import TabPrivacy from '../components/profile/tabs/TabPrivacy';
import AuthForm from '../components/profile/AuthForm';
import { useAuth } from '../context/AuthContext';

const Profile = () => {
  const { currentUser: effectiveUser, loading: authLoading, logout: authLogout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  
  const navigate = useNavigate();
  const location = useLocation();
  const auth = getAuth();

  // 2. 🧠 Smart URL Routing
  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const tab = queryParams.get('tab');
    if (tab) {
      // 🚀 HOTFIX: ป้องกันแอปล่มจากบุ๊กมาร์กเก่า (เปลี่ยน usersku เป็น ads)
      if (tab === 'usersku') {
        setActiveTab('ads');
        navigate('/profile?tab=ads', { replace: true }); // เขียนทับ URL เก่าทันที
      } else {
        setActiveTab(tab);
      }
    }
  }, [location, navigate]);

  // 3. 🔄 Smart Redirect to returnUrl if logged in
  useEffect(() => {
    if (effectiveUser && !authLoading) {
      const queryParams = new URLSearchParams(location.search);
      const returnUrl = location.state?.returnUrl || queryParams.get('returnUrl');
      if (returnUrl && returnUrl !== '/profile') {
        navigate(returnUrl, { replace: true });
      } else if (queryParams.get('tab') === 'login') {
        setActiveTab('overview');
        navigate('/profile', { replace: true });
      }
    }
  }, [effectiveUser, authLoading, location, navigate]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    navigate(`/profile?tab=${tab}`, { replace: true });
  };

  const handleLogout = async () => {
    try {
      if (authLogout) {
        await authLogout();
      } else {
        await signOut(auth);
      }
      navigate('/');
    } catch (error) {
      console.error('🔥 Error signing out:', error);
    }
  };

  const isScreenLoading = authLoading && !effectiveUser;

  // 🌀 Loading State
  if (isScreenLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Skeleton */}
          <div className="w-full lg:w-64 shrink-0 flex flex-col gap-4">
            <div className="bg-slate-200 h-32 rounded-md w-full"></div>
            <div className="bg-slate-200 h-10 rounded-md w-full"></div>
            <div className="bg-slate-200 h-10 rounded-md w-full"></div>
            <div className="bg-slate-200 h-10 rounded-md w-full"></div>
            <div className="bg-slate-200 h-10 rounded-md w-full mt-8"></div>
          </div>
          {/* Main Content Skeleton */}
          <div className="flex-1 bg-white border border-slate-200/90 rounded-md p-6 md:p-8 shadow-md">
            <div className="h-8 bg-slate-200 rounded-md w-1/3 mb-8"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="h-24 bg-slate-200 rounded-md w-full"></div>
              <div className="h-24 bg-slate-200 rounded-md w-full"></div>
            </div>
            <div className="h-40 bg-slate-200 rounded-md w-full"></div>
          </div>
        </div>
      </div>
    );
  }

  // 🔒 Not Logged In State
  if (!effectiveUser) {
    return (
      <div className="max-w-md mx-auto mt-10 animate-in fade-in zoom-in-95 duration-500">
        <AuthForm />
      </div>
    );
  }

  // 🎮 Render Content ตามเมนูที่เลือก
  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <TabOverview user={effectiveUser} />;
      case 'wallet':
        return <TabWallet user={effectiveUser} type="wallet" />;
      case 'credit':
        return <TabWallet user={effectiveUser} type="credit" />;
      case 'ads':
        // 🚀 เรียกใช้ Unified Ad Manager แทนที่ระบบ My SKU เก่าทั้งหมด
        return <TabAdManager user={effectiveUser} />;
      case 'history':
        return <TabHistory user={effectiveUser} />;
      case 'claims':
        return <TabClaims user={effectiveUser} />;
      case 'favorites':
        return <TabFavorites user={effectiveUser} />;
      case 'privacy':
        return <TabPrivacy user={effectiveUser} />;
      default:
        return <TabOverview user={effectiveUser} />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-500">
      {effectiveUser?.status === 'merged' && (
        <div className="mb-6 rounded-[8px] bg-amber-50 border border-amber-200 px-4 py-3.5 text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold">
              บัญชีนี้ถูกรวมข้อมูลไปยังบัญชีหลักเรียบร้อยแล้ว
            </p>
            <p className="text-xs text-amber-800">
              {effectiveUser?.mergedIntoEmail
                ? `กรุณาออกจากระบบและเข้าสู่ระบบด้วยอีเมลหลัก (${effectiveUser.mergedIntoEmail}) เพื่อใช้งานแต้ม ประวัติบิล และข้อมูลร้านทั้งหมด`
                : 'กรุณาออกจากระบบและเข้าสู่ระบบด้วยอีเมลบัญชีหลักของคุณ เพื่อใช้งานแต้มและประวัติทั้งหมด'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-[6px] bg-amber-900 hover:bg-amber-800 text-white text-xs font-bold shrink-0 transition-colors"
          >
            ออกจากระบบเพื่อสลับบัญชี
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8">
        
        {/* 📚 Sidebar Navigation */}
        <div className="w-full lg:w-1/4">
          <ProfileSidebar 
            user={effectiveUser} 
            activeTab={activeTab} 
            setActiveTab={handleTabChange} 
            handleLogout={handleLogout}
          />
        </div>
        
        {/* 📺 Main Content Area */}
        <div className="w-full lg:w-3/4">
          {renderTabContent()}
        </div>
        
      </div>
    </div>
  );
};

export default Profile;