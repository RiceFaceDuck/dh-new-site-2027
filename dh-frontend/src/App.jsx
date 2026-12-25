import React, { Suspense, useLayoutEffect, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home/Home';

import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartProvider';
import { ToastProvider } from './context/ToastContext';
import { FavoritesProvider } from './context/FavoritesProvider';
import { HelmetProvider } from 'react-helmet-async';

// 🚀 Code Splitting: โหลดเฉพาะหน้าที่จำเป็นเมื่อผู้ใช้เรียกใช้ เพื่อลด Bundle Size และเพิ่มความเร็วหน้าแรก
const CategoryPage = React.lazy(() => import('./pages/CategoryPage'));
const CategoriesMain = React.lazy(() => import('./pages/Categories/CategoriesMain'));
const SearchPage = React.lazy(() => import('./pages/SearchPage'));
const ProductDetail = React.lazy(() => import('./pages/ProductDetail'));
const Profile = React.lazy(() => import('./pages/Profile'));
const StoreProfilePage = React.lazy(() => import('./pages/StoreProfile/StoreProfilePage'));
const AdProductDetail = React.lazy(() => import('./pages/AdProductDetail/AdProductDetail'));

const Cart = React.lazy(() => import('./pages/Cart'));
const Checkout = React.lazy(() => import('./pages/Checkout'));
const HardwareScanner = React.lazy(() => import('./pages/HardwareScanner/HardwareScanner'));
const ProvidersPage = React.lazy(() => import('./pages/Providers/ProvidersPage'));
const ResetPasswordPage = React.lazy(() => import('./pages/ResetPassword/ResetPasswordPage'));

// 📜 นำเข้าระบบจัดการ PDPA และ Legal Pages แบบ Lazy เพื่อเร่งการเปิดหน้าแรก
const PrivacyPolicy = React.lazy(() => import('./pages/legal/PrivacyPolicy'));
const TermsOfService = React.lazy(() => import('./pages/legal/TermsOfService'));
const CookiePolicy = React.lazy(() => import('./pages/legal/CookiePolicy'));
const InfoHelpPage = React.lazy(() => import('./pages/info/InfoHelpPage'));
const GuidesIndexPage = React.lazy(() => import('./pages/Guides/GuidesIndexPage'));
const GuideDetailPage = React.lazy(() => import('./pages/Guides/GuideDetailPage'));
const CommunityFeedPage = React.lazy(() => import('./pages/Community/CommunityFeedPage'));
const CommunityPostDetailPage = React.lazy(() => import('./pages/Community/CommunityPostDetailPage'));
const PromotionsPage = React.lazy(() => import('./pages/Promotions/PromotionsPage'));
const NotFound = React.lazy(() => import('./pages/NotFound'));

import CookieConsentBanner from './components/common/CookieConsentBanner';
import LineBrowserWarning from './components/common/LineBrowserWarning';
import TopLoadingBar from './components/common/TopLoadingBar';
import { analytics } from './firebase/config';
import { logEvent } from 'firebase/analytics';

// ==========================================
// 🌟 Smart UX Feature: Auto Scroll to Top & GA4 Route Telemetry
// ==========================================
// ฮุกอัจฉริยะสำหรับ React Router: เมื่อลูกค้าคลิกเปลี่ยนหน้าต่าง 
// ระบบจะทำการสมูทหน้าจอเลื่อนกลับขึ้นบนสุดอัตโนมัติ และส่ง telemetry page_view ไปยัง GA4
const ScrollToTop = () => {
  const location = useLocation();
  const { pathname, search } = location;
  
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  useEffect(() => {
    try {
      if (analytics && typeof window !== 'undefined') {
        logEvent(analytics, 'page_view', {
          page_path: pathname + (search || ''),
          page_location: window.location.href,
          page_title: typeof document !== 'undefined' ? document.title : ''
        });
      }
    } catch (e) {
      // Analytics offline / AdBlocker safe
    }
  }, [pathname, search]);

  return null;
};


function App() {

  return (
    <AuthProvider>
      <ToastProvider>
      <FavoritesProvider>
      <CartProvider>
        <HelmetProvider>
          <Router>
            <LineBrowserWarning />
            {/* ฝังลูกเล่น ScrollToTop ทำงานเงียบๆ ทุกครั้งที่ Route เปลี่ยน */}
            <ScrollToTop />
            
            <Suspense fallback={<TopLoadingBar />}>
              <Routes>
                {/* Routes ที่ใช้โครงสร้างหลัก (มี Header, Footer) */}
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/categories" element={<CategoriesMain />} />
                  {/* 🛡️ Smart Route Redirection: ป้องกัน Dead Route จากลิงก์เก่า /category/all ให้ส่งต่อไปยังศูนย์รวมหมวดหมู่อะไหล่ /categories */}
                  <Route path="/category/all" element={<Navigate to="/categories" replace />} />
                  <Route path="/category/:type/:brand" element={<CategoryPage />} />
                  <Route path="/category/:type" element={<CategoryPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/product/:id" element={<ProductDetail />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/store/:id" element={<StoreProfilePage />} />
                  
                  <Route path="/ad/product/:id" element={<AdProductDetail />} />
                  
                  {/* 🚀 ลงทะเบียน Route สำหรับ E-Commerce Core */}
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/checkout" element={<Checkout />} />
                  
                  {/* 🚀 ลงทะเบียน Route สำหรับ Hardware Scanner */}
                  <Route path="/hardware-scanner" element={<HardwareScanner />} />
                  
                  {/* 🚀 ลงทะเบียน Route สำหรับ Service Providers */}
                  <Route path="/providers" element={<ProvidersPage />} />
                  <Route path="/providers/province/:province/:district" element={<ProvidersPage />} />
                  <Route path="/providers/province/:province" element={<ProvidersPage />} />
                  
                  {/* 📜 ลงทะเบียน Route สำหรับหน้า PDPA / Legal และศูนย์ข้อมูล & ช่วยเหลือ */}
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/terms-of-service" element={<TermsOfService />} />
                  <Route path="/cookie-policy" element={<CookiePolicy />} />
                  <Route path="/info" element={<Navigate to="/info/help-center" replace />} />
                  <Route path="/info/:slug" element={<InfoHelpPage />} />
                  {/* 🔐 ลงทะเบียน Route สำหรับการตั้งรหัสผ่านใหม่ (Password Reset) */}
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/guides" element={<GuidesIndexPage />} />
                  <Route path="/guides/:slug" element={<GuideDetailPage />} />
                  <Route path="/community" element={<CommunityFeedPage />} />
                  <Route path="/community/:postId" element={<CommunityPostDetailPage />} />
                  <Route path="/promotions" element={<PromotionsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
            
            {/* 🛡️ แบนเนอร์ยอมรับคุกกี้ (แสดงทุกหน้า) */}
            <CookieConsentBanner />
          </Router>
        </HelmetProvider>
      </CartProvider>
      </FavoritesProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;