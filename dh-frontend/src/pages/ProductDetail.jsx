import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, FileText } from 'lucide-react';
import { useProductDetail } from './hooks/useProductDetail';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../utils/seoConfig';
import useMediaQuery from '../hooks/useMediaQuery';
import ProductPreviewGallery from './ProductDetailPreview/components/ProductPreviewGallery';
import ProductPreviewBuyBox from './ProductDetailPreview/components/ProductPreviewBuyBox';
import ProductPreviewKnowledge from './ProductDetailPreview/components/ProductPreviewKnowledge';
import ProductPreviewReviews from './ProductDetailPreview/components/ProductPreviewReviews';
import ProductPreviewPartnerBar from './ProductDetailPreview/components/ProductPreviewPartnerBar';
import ProductPreviewRelated from './ProductDetailPreview/components/ProductPreviewRelated';
import ProductPreviewStickyBar from './ProductDetailPreview/components/ProductPreviewStickyBar';
import { FormattedDescriptionView } from '../components/product/ProductDescriptionSection';
import ProductVideoSection from '../components/product/ProductVideoSection';

const PORCELAIN_CARD_CLASS =
  'bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]';

const ProductDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const {
    product,
    loading,
    error,
    quantity,
    increaseQuantity,
    decreaseQuantity,
    isAdding,
    addSuccess,
    showVariantError,
    footerConfig,
    selectedVariant,
    setSelectedVariant,
    currentProductInfo,
    handleAddToCart
  } = useProductDetail(id, location.state?.product);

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
        <div className="relative z-10 w-full pb-12 mt-2">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className={`lg:col-span-5 p-6 ${PORCELAIN_CARD_CLASS} animate-pulse`}>
              <div className="aspect-square bg-[#F4F1EB] rounded-[10px]" />
            </div>
            <div className={`lg:col-span-7 p-6 space-y-4 ${PORCELAIN_CARD_CLASS} animate-pulse`}>
              <div className="h-6 bg-stone-200 rounded-sm w-1/3" />
              <div className="h-8 bg-stone-200 rounded-sm w-5/6" />
              <div className="h-32 bg-[#F4F1EB] rounded-[10px] w-full mt-6" />
              <div className="h-12 bg-stone-200 rounded-md w-2/3" />
            </div>
          </div>
        </div>
      </>
    );
  }

  if (error || !product) {
    return (
      <>
        {canvasLayer}
        <div className="relative z-10 w-full py-6">
          <Helmet>
            <title>ไม่พบสินค้า | DH-Servicehub</title>
            <meta name="robots" content="noindex" />
          </Helmet>
          <div
            className={`${PORCELAIN_CARD_CLASS} min-h-[56vh] py-14 px-6 flex flex-col items-center justify-center text-center`}
          >
            <ShieldAlert size={56} className="mb-3 text-stone-300" />
            <h1 className="font-heading text-xl sm:text-2xl font-bold mb-2 text-[#1C1917]">
              อ๊ะ! ไม่พบสินค้าที่คุณตามหา
            </h1>
            <p className="text-sm text-stone-500 mb-7 max-w-md leading-relaxed">
              สินค้านี้อาจถูกลบไปแล้ว หรือลิงก์ที่คุณเข้าชมอาจไม่ถูกต้อง
              <br />
              ลองค้นหาสินค้าอื่นๆ ที่น่าสนใจแทนไหมคะ?
            </p>
            <div className="flex gap-3 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="min-h-[44px] px-5 bg-white border border-[#D8D2C8] text-[#1C1917] font-heading text-sm font-semibold rounded-md hover:bg-[#FAF9F7] transition-colors cursor-pointer"
              >
                ย้อนกลับ
              </button>
              <Link
                to="/categories"
                className="min-h-[44px] px-5 bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold rounded-md inline-flex items-center transition-colors"
              >
                เลือกดูสินค้าทั้งหมด
              </Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  const productId = product?.id || id;
  const canonicalUrl = buildCanonicalUrl(`/product/${encodeURIComponent(productId || '')}`);
  const productTitle = `${product?.name || 'รายละเอียดสินค้า'} | DH Notebook`;
  const productDesc =
    product?.shortDescription ||
    product?.name ||
    'รายละเอียดอะไหล่โน๊ตบุ๊คคุณภาพจาก DH Notebook';
  const productOgImage =
    typeof product?.imageUrl === 'string' && product.imageUrl.startsWith('http')
      ? product.imageUrl
      : DEFAULT_OG_IMAGE;

  const productJsonLd = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product?.name || 'อะไหล่โน๊ตบุ๊ค',
    image: product?.imageUrl ? [product.imageUrl] : [DEFAULT_OG_IMAGE],
    description: productDesc,
    sku: currentProductInfo?.sku || currentProductInfo?.id || product?.id,
    mpn: product?.model || product?.partNumber || currentProductInfo?.sku || product?.id,
    brand: {
      '@type': 'Brand',
      name: product?.brand || 'OEM'
    },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'THB',
      price: currentProductInfo?.salePrice || currentProductInfo?.price || 0,
      priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
      itemCondition: 'https://schema.org/NewCondition',
      availability: currentProductInfo?.isOutOfStock
        ? 'https://schema.org/OutOfStock'
        : 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: 'DH Notebook'
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: ['cooling', 'fan', 'built in audio', 'speaker', 'ลำโพง', 'cable', 'hinge'].includes(
            String(product?.category || '').trim().toLowerCase()
          )
            ? 40
            : 60,
          currency: 'THB'
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'TH'
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' }
        }
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'TH',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility'
      }
    },
    ...(product?.reviewCount > 0 && product?.averageRating > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.averageRating,
            reviewCount: product.reviewCount
          }
        }
      : {})
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าแรก', path: '/' },
    ...(product?.category
      ? [
          {
            name: product.category,
            path: `/category/${encodeURIComponent(product.category.toLowerCase())}`
          }
        ]
      : []),
    { name: product?.name || 'รายละเอียดสินค้า', path: `/product/${encodeURIComponent(productId || '')}` }
  ]);

  const hasSpecs = Boolean(product?.specs && Object.keys(product.specs).length > 0);

  return (
    <>
      {canvasLayer}

      <div className="relative z-10 w-full pb-24 lg:pb-12">
        <Helmet>
          <title>{productTitle}</title>
          <meta name="description" content={productDesc} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="product" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={productTitle} />
          <meta property="og:description" content={productDesc} />
          <meta property="og:image" content={productOgImage} />
          <script type="application/ld+json">{JSON.stringify(productJsonLd)}</script>
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        <div className="space-y-6">
          {/* Clean Breadcrumb */}
          <nav
            aria-label="เส้นทางหน้าเว็บ"
            className="flex items-center flex-wrap gap-1.5 text-xs text-stone-500"
          >
            <Link to="/" className="hover:text-[#C2410C] transition-colors py-1">
              หน้าหลัก
            </Link>
            <span className="text-stone-400">/</span>
            {product?.category && (
              <>
                <Link
                  to={`/category/${encodeURIComponent(product.category.toLowerCase())}`}
                  className="hover:text-[#C2410C] transition-colors py-1"
                >
                  {product.category}
                </Link>
                <span className="text-stone-400">/</span>
              </>
            )}
            <span className="text-[#9A3412] font-medium truncate max-w-[220px] sm:max-w-[420px]">
              {currentProductInfo?.sku || product?.name || 'รายละเอียดสินค้า'}
            </span>
          </nav>

          {/* Line-Free Bento Porcelain Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Gallery Card + Reviews Card (Side-by-Side on Desktop) */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className={PORCELAIN_CARD_CLASS}>
                <ProductPreviewGallery
                  product={product}
                  imageUrl={product.imageUrl}
                  name={product.name}
                  isOutOfStock={Boolean(currentProductInfo?.isOutOfStock)}
                  category={product.category}
                />
              </div>

              {isDesktop && (
                <ProductPreviewReviews
                  productId={product.id}
                  reviewCount={product.reviewCount || 0}
                  averageRating={product.averageRating || 0}
                />
              )}
            </div>

            {/* Right Column: Buy Box + Recessed Knowledge Well + Partner + Specs */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className={PORCELAIN_CARD_CLASS}>
                <ProductPreviewBuyBox
                  product={product}
                  currentProductInfo={currentProductInfo}
                  quantity={quantity}
                  increaseQuantity={increaseQuantity}
                  decreaseQuantity={decreaseQuantity}
                  isAdding={isAdding}
                  addSuccess={addSuccess}
                  showVariantError={showVariantError}
                  selectedVariant={selectedVariant}
                  setSelectedVariant={setSelectedVariant}
                  handleAddToCart={handleAddToCart}
                  lineAddFriendUrl={footerConfig?.company?.lineAddFriendUrl}
                >
                  <ProductPreviewKnowledge
                    product={product}
                    compatibleModels={product.compatibleModels}
                    compatiblePartNumbers={product.compatiblePartNumbers}
                  />

                  {product.fullDescription && (
                    <div className="pt-5 text-sm sm:text-base text-stone-700 leading-relaxed">
                      <h3 className="font-heading text-sm sm:text-base font-bold text-[#1C1917] mb-2.5">
                        รายละเอียดสินค้า
                      </h3>
                      <FormattedDescriptionView text={product.fullDescription} />
                    </div>
                  )}
                </ProductPreviewBuyBox>

                {/* Partner Card Inside Right Column */}
                <div className="px-5 sm:px-7 pb-5 sm:pb-6">
                  <ProductPreviewPartnerBar />
                </div>

                {/* YouTube Video Review (If present) */}
                {product.videoId && (
                  <div className="px-5 sm:px-7 pb-6">
                    <ProductVideoSection videoId={product.videoId} />
                  </div>
                )}
              </div>

              {/* Technical Specs Porcelain Card (If present) */}
              {hasSpecs && (
                <div className={`${PORCELAIN_CARD_CLASS} p-5 sm:p-6`}>
                  <h2 className="font-heading text-sm sm:text-base font-bold text-[#1C1917] mb-4 flex items-center gap-2">
                    <FileText size={16} className="text-[#EA580C]" />
                    <span>ข้อมูลจำเพาะทางเทคนิค (Technical Specifications)</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 rounded-[10px] bg-[#F4F1EB] p-4 shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)]">
                    {Object.entries(product.specs).map(([key, value]) => (
                      <div
                        key={key}
                        className="flex justify-between gap-4 border-b border-[#E5DFD5] pb-2"
                      >
                        <span className="text-stone-500 text-sm capitalize">
                          {key
                            .replace(/([a-z])([A-Z])/g, '$1 $2')
                            .replace(/_/g, ' ')
                            .trim()}
                        </span>
                        <span className="text-[#1C1917] text-sm font-medium text-right">
                          {String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile/Tablet Comments & Reviews (Single Mount) */}
          {!isDesktop && (
            <ProductPreviewReviews
              productId={product.id}
              reviewCount={product.reviewCount || 0}
              averageRating={product.averageRating || 0}
            />
          )}

          {/* 5-Block Related Products Row (4 Products + 1 Partner Card) */}
          <ProductPreviewRelated currentProductId={product.id} category={product.category} />

          {/* Mobile Sticky Purchase Bar */}
          <ProductPreviewStickyBar
            product={product}
            currentProductInfo={currentProductInfo}
            isAdding={isAdding}
            addSuccess={addSuccess}
            handleAddToCart={handleAddToCart}
            lineAddFriendUrl={footerConfig?.company?.lineAddFriendUrl}
          />
        </div>
      </div>
    </>
  );
};

export default ProductDetail;
