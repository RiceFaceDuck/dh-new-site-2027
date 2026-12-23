import { Helmet } from 'react-helmet-async';
import HomeCommandHero from '../HomePreview/components/HomeCommandHero';
import HomeTopPartnerStrip from '../HomePreview/components/HomeTopPartnerStrip';
import HomeCategoryStrip from '../HomePreview/components/HomeCategoryStrip';
import HomeFeaturedSparesSection from '../HomePreview/components/HomeFeaturedSparesSection';
import HomeProvidersHub from '../HomePreview/components/HomeProvidersHub';
import { usePreviewHeroConfig } from '../HomePreview/hooks/usePreviewHeroConfig';
import { usePreviewNearbyPartners } from '../HomePreview/hooks/usePreviewNearbyPartners';
import { useHomeProducts } from './hooks/useHomeProducts';
import {
  DEFAULT_OG_IMAGE,
  buildCanonicalUrl,
  buildHomeFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd
} from '../../utils/seoConfig';

const HOME_TITLE = 'DH-Servicehub (DH Notebook) | รวมร้านซ่อมคอม โน๊ตบุ๊คใกล้ฉัน และอะไหล่โน๊ตบุ๊คครบวงจร';
const HOME_DESC =
  'ค้นหาร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คใกล้คุณทั่วไทย พร้อมคลังอะไหล่โน๊ตบุ๊ค หน้าจอ คีย์บอร์ด สายชาร์จ พัดลม คุณภาพสูง จัดส่งทั่วประเทศ';

const Home = () => {
  const { banners, loading: heroLoading, autoplay, autoplaySpeed } = usePreviewHeroConfig();
  const partnersState = usePreviewNearbyPartners();
  const { products, loading, error, isActive, isSlowConnection } = useHomeProducts(12);
  const canonicalUrl = buildCanonicalUrl('/');

  return (
    <>
      {/* Warm Matte Stone / Alabaster Studio Canvas */}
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

      <div className="relative z-10 w-full flex flex-col space-y-6 md:space-y-8 pb-16">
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

        <HomeCommandHero
          banners={banners}
          loading={heroLoading}
          autoplay={autoplay}
          autoplaySpeed={autoplaySpeed}
        />

        {partnersState.isActive && (
          <HomeTopPartnerStrip
            partners={partnersState.filteredPartners}
            loading={partnersState.loading}
            locating={partnersState.locating}
            userLocation={partnersState.userLocation}
            requestLocation={partnersState.requestLocation}
            allPartnersCount={partnersState.allPartnersCount}
          />
        )}

        <HomeCategoryStrip />

        {isActive && (
          <HomeFeaturedSparesSection
            products={products}
            loading={loading}
            error={error}
            isSlowConnection={isSlowConnection}
          />
        )}

        <HomeProvidersHub partnersState={partnersState} />
      </div>
    </>
  );
};

export default Home;
