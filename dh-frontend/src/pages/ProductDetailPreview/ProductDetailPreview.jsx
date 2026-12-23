import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeftRight, FileText } from 'lucide-react';
import { useProductDetail } from '../hooks/useProductDetail';
import useMediaQuery from '../../hooks/useMediaQuery';
import ProductPreviewGallery from './components/ProductPreviewGallery';
import ProductPreviewBuyBox from './components/ProductPreviewBuyBox';
import ProductPreviewKnowledge from './components/ProductPreviewKnowledge';
import ProductPreviewReviews from './components/ProductPreviewReviews';
import ProductPreviewPartnerBar from './components/ProductPreviewPartnerBar';
import ProductPreviewRelated from './components/ProductPreviewRelated';
import ProductPreviewStickyBar from './components/ProductPreviewStickyBar';
import { FormattedDescriptionView } from '../../components/product/ProductDescriptionSection';
import ProductVideoSection from '../../components/product/ProductVideoSection';

const PORCELAIN_CARD_CLASS =
  'bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]';

const ProductDetailPreview = () => {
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

  const hasSpecs = Boolean(product?.specs && Object.keys(product.specs).length > 0);

  return (
    <>
      {/* Warm Matte Stone Studio Canvas */}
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

      <div className="relative z-10 w-full min-h-screen pb-[148px] lg:pb-14">
        <Helmet>
          <title>
            {product?.name ? `[Preview] ${product.name} | DH-Servicehub` : 'Product Detail Preview'}
          </title>
          <meta name="robots" content="noindex" />
        </Helmet>

        {/* Compact Dev Preview Banner */}
        <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#23272E] text-white flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-heading">
            <span className="px-2 py-0.5 rounded-sm bg-[#EA580C] text-white font-bold uppercase tracking-wider text-[10px]">
              Dev Preview
            </span>
            <span className="text-stone-200">Product Detail Redesign</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-heading">
            <Link
              to="/dev-preview/product-redesign/ADAC010"
              className={`px-2.5 py-1 rounded-sm border transition-colors ${
                id === 'ADAC010'
                  ? 'bg-white text-[#1C1917] border-white font-semibold'
                  : 'border-white/20 text-stone-300 hover:text-white'
              }`}
            >
              ADAC010
            </Link>
            <Link
              to="/dev-preview/product-redesign/LED14022"
              className={`px-2.5 py-1 rounded-sm border transition-colors ${
                id === 'LED14022'
                  ? 'bg-white text-[#1C1917] border-white font-semibold'
                  : 'border-white/20 text-stone-300 hover:text-white'
              }`}
            >
              LED14022
            </Link>
            <Link
              to={`/product/${encodeURIComponent(id || '')}`}
              className="px-2.5 py-1 rounded-sm bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeftRight size={12} />
              <span>เทียบหน้าเดิม</span>
            </Link>
          </div>
        </div>

        {loading ? (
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
        ) : error || !product ? (
          <div className={`${PORCELAIN_CARD_CLASS} py-14 px-6 flex flex-col items-center justify-center text-center`}>
            <ShieldAlert size={56} className="text-stone-300 mb-3" />
            <h1 className="font-heading text-xl font-bold text-[#1C1917] mb-1.5">
              ไม่พบข้อมูลสินค้านี้
            </h1>
            <p className="text-sm text-stone-500 mb-6 max-w-md">
              สินค้านี้อาจถูกลบไปแล้ว หรือรหัสสินค้าไม่ถูกต้อง
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="min-h-[44px] px-5 rounded-md bg-white border border-[#D8D2C8] font-heading text-sm font-semibold text-[#1C1917] cursor-pointer"
              >
                ย้อนกลับ
              </button>
              <Link
                to="/categories"
                className="min-h-[44px] px-5 rounded-md bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold inline-flex items-center transition-colors"
              >
                เลือกดูหมวดหมู่อะไหล่
              </Link>
            </div>
          </div>
        ) : (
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
              {product.category && (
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
                {currentProductInfo?.sku || product.name}
              </span>
            </nav>

            {/* Line-Free Bento Porcelain Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Gallery Card + Reviews Card (Side-by-Side on Desktop, Zero Divider Lines) */}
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
        )}
      </div>
    </>
  );
};

export default ProductDetailPreview;
