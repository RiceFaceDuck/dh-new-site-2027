import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, Link } from 'react-router-dom';
import PartnerAds from './components/PartnerAds';
import StoreProfileHero from './components/StoreProfileHero';
import StoreProfileInfo from './components/StoreProfileInfo';
import StoreRecommendedProducts from './components/StoreRecommendedProducts';
import StoreMobileStickyBar from './components/StoreMobileStickyBar';
import useStoreProfilePage from './hooks/useStoreProfilePage';
import {
  DEFAULT_OG_IMAGE,
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildStoreJsonLd
} from '../../utils/seoConfig';

/**
 * Pure Layout Component for Partner Store Profile Page (/store/:id)
 * Clean Architecture & SRP: State & data orchestration extracted to useStoreProfilePage hook.
 */
const StoreProfilePage = () => {
  const { id } = useParams();
  const { partner, loading, currentUser } = useStoreProfilePage(id);

  const canvasLayer = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
      style={{
        backgroundColor: '#F1EFEA',
        backgroundImage: [
          'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(255, 255, 255, 0.72) 0%, rgba(241, 239, 234, 0) 72%)',
          'linear-gradient(180deg, #F5F3EF 0%, #ECE9E2 100%)'
        ].join(', ')
      }}
    />
  );

  if (loading) {
    return (
      <>
        {canvasLayer}
        <div className="relative z-10 w-full pb-20">
          <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[12px] p-6 grid grid-cols-1 md:grid-cols-[230px_1fr] gap-6">
            <div className="w-44 h-44 md:w-[230px] md:h-[230px] mx-auto md:mx-0 rounded-[10px] bg-[#F4F1EB]" />
            <div className="space-y-3 pt-2">
              <div className="h-7 bg-[#F4F1EB] rounded-sm w-2/3" />
              <div className="h-4 bg-[#F4F1EB] rounded-sm w-1/2" />
              <div className="h-16 bg-[#F4F1EB] rounded-lg w-full" />
              <div className="h-11 bg-[#F4F1EB] rounded-lg w-1/2" />
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!partner) {
    return (
      <>
        {canvasLayer}
        <div className="relative z-10 min-h-[60vh] flex flex-col items-center justify-center p-6 text-center bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[12px]">
          <Helmet>
            <title>ไม่พบข้อมูลร้านซ่อมคอม | DH-Servicehub</title>
            <meta name="robots" content="noindex" />
          </Helmet>
          <h2 className="font-heading text-2xl font-bold text-[#1C1917] mb-2">ไม่พบข้อมูลร้านค้า</h2>
          <p className="text-sm text-stone-600 mb-6">
            ขออภัย ไม่พบโปรไฟล์ร้านค้าที่คุณกำลังค้นหา อาจถูกลบหรือปิดรับงานชั่วคราว
          </p>
          <Link
            to="/providers"
            className="min-h-[44px] px-6 bg-[#23272E] hover:bg-[#EA580C] text-white rounded-lg font-heading text-sm font-semibold inline-flex items-center transition-colors"
          >
            กลับหน้ารวมร้านช่าง
          </Link>
        </div>
      </>
    );
  }

  const storeId = partner.id || id;
  const storeName = partner.storeName || partner.displayName || 'ร้านซ่อมคอมพาร์ทเนอร์';
  const storeTitle = `${storeName} - ร้านซ่อมคอม โน๊ตบุ๊ค | DH-Servicehub`;
  const storeDesc = [
    storeName,
    partner.services || partner.richDescription || 'บริการซ่อมคอมพิวเตอร์ โน๊ตบุ๊ค เปลี่ยนจอ ซ่อมบอร์ด',
    partner.address || partner.landmarks || ''
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 160);
  const canonicalUrl = buildCanonicalUrl(`/store/${encodeURIComponent(storeId)}`);
  const ogImage =
    typeof partner.storeImage === 'string' && partner.storeImage.startsWith('http')
      ? partner.storeImage
      : DEFAULT_OG_IMAGE;
  const storeJsonLd = buildStoreJsonLd(partner);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'ค้นหาช่างและร้านซ่อมคอม', path: '/providers' },
    { name: storeName, path: `/store/${encodeURIComponent(storeId)}` }
  ]);

  return (
    <>
      {canvasLayer}
      <div className="relative z-10 w-full pb-32 lg:pb-12">
        <Helmet>
          <title>{storeTitle}</title>
          <meta name="description" content={storeDesc} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="business.business" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={storeTitle} />
          <meta property="og:description" content={storeDesc} />
          <meta property="og:image" content={ogImage} />
          {storeJsonLd && <script type="application/ld+json">{JSON.stringify(storeJsonLd)}</script>}
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        <StoreProfileHero partner={partner} />
        <StoreProfileInfo partner={partner} currentUser={currentUser} />
        <PartnerAds partnerId={partner.id} partner={partner} />
        <StoreRecommendedProducts excludePartnerId={partner?.id || id} />
        <StoreMobileStickyBar partner={partner} />
      </div>
    </>
  );
};

export default StoreProfilePage;
