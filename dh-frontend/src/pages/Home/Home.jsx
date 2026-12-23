import { Helmet } from 'react-helmet-async';
import HeroSection from './components/HeroSection';
import QuickActions from './components/QuickActions';
import FeaturedSpares from './components/FeaturedSpares';
import SquadHighlight from './components/SquadHighlight';
import { useHomeProducts } from './hooks/useHomeProducts';
import {
  DEFAULT_OG_IMAGE,
  buildCanonicalUrl,
  buildHomeFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd
} from '../../utils/seoConfig';

// นำเข้า Component ป้ายแบนเนอร์โฆษณา (BILLBOARD) แบบเดิม
import ScrollReveal from '../../components/common/ScrollReveal';

const HOME_TITLE = 'DH-Servicehub (DH Notebook) | รวมร้านซ่อมคอม โน๊ตบุ๊คใกล้ฉัน และอะไหล่โน๊ตบุ๊คครบวงจร';
const HOME_DESC =
  'ค้นหาร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คใกล้คุณทั่วไทย พร้อมคลังอะไหล่โน๊ตบุ๊ค หน้าจอ คีย์บอร์ด สายชาร์จ พัดลม คุณภาพสูง จัดส่งทั่วประเทศ';

const Home = () => {
  // 🚀 ดึงข้อมูลผ่าน Hook ที่แยกออกมา (SRP) พร้อมสถานะความเร็วเน็ต
  const { products, loading, error, isActive, isSlowConnection } = useHomeProducts(12);
  const canonicalUrl = buildCanonicalUrl('/');

  return (
    <div className="w-full flex flex-col animate-fade-in pb-16">
      <Helmet>
        <title>{HOME_TITLE}</title>
        <meta name="description" content={HOME_DESC} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={HOME_TITLE} />
        <meta property="og:description" content={HOME_DESC} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
        <script type="application/ld+json">{JSON.stringify(buildOrganizationJsonLd())}</script>
        <script type="application/ld+json">{JSON.stringify(buildWebSiteJsonLd())}</script>
        <script type="application/ld+json">{JSON.stringify(buildHomeFaqJsonLd())}</script>
      </Helmet>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 md:pt-8 space-y-8 md:space-y-12">
        
        {/* ========================================================
            Section 1: Hero Banner Ad (จำลอง)
            ======================================================= */}
        <HeroSection />

        {/* ========================================================
            Section 2: Quick Actions (UI/UX ลูกเล่นใหม่ เน้น Mobile)
            ======================================================= */}
        <ScrollReveal direction="up" delay={100}>
          <QuickActions />
        </ScrollReveal>

        {/* ========================================================
            Section 3: Squad Highlight (ร้านช่าง ใกล้คุณ)
            ======================================================= */}
        <ScrollReveal direction="up" delay={200}>
          <SquadHighlight />
        </ScrollReveal>

        {/* ========================================================
            Section 4: Featured Spares (อะไหล่แนะนำ) - แสดงทันที ไม่ต้องรอ Effect โหลด
            ======================================================= */}
        {isActive && (
          <FeaturedSpares 
            products={products} 
            loading={loading} 
            error={error} 
            isSlowConnection={isSlowConnection} 
          />
        )}

      </div>
    </div>
  );
};

export default Home;
