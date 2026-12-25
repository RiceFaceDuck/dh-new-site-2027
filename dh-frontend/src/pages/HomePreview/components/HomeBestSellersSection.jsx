import { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame } from 'lucide-react';
import { useCartDispatch } from '../../../context/CartProvider';
import { useToast } from '../../../context/ToastContext';
import HomePreviewProductCard from './HomePreviewProductCard';
import { getRenderableImageUrl } from '../../../utils/imageUtils';

/**
 * Pure Presentational Section: Best Sellers / อะไหล่ยอดนิยม
 * - Desktop (PC): 5-column full row
 * - Mobile (< lg): Horizontal snap carousel showing ~2.15 cards to signal swipeability
 * - Zero extra Firestore reads (derived from already-cached home_showcase bundle)
 */
const HomeBestSellersSection = ({ products = [], loading = false }) => {
  const { addToCart } = useCartDispatch();
  const { showToast } = useToast();
  const [addingState, setAddingState] = useState({});

  const mappedProducts = useMemo(() => {
    return (Array.isArray(products) ? products : []).slice(0, 5).map((product) => {
      const rawImage =
        (Array.isArray(product.images) && product.images[0]) ||
        product.imageUrl ||
        product.image ||
        product.img ||
        '';
      const imageUrl = getRenderableImageUrl(
        typeof rawImage === 'string' && rawImage.includes(',')
          ? rawImage.split(',')[0].trim()
          : rawImage,
        500
      );

      // Strict Retail Price Guard
      const hasWholesaleKey = product.Price !== undefined || product.wholesalePrice !== undefined;
      const rawPrice =
        product.retailPrice !== undefined && product.retailPrice !== null
          ? product.retailPrice
          : !hasWholesaleKey
            ? product.price
            : 0;
      const parsedPrice = Number(String(rawPrice ?? 0).replace(/[^0-9.-]+/g, ''));
      const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 0;

      // Numeric stock parser (boolean-safe)
      const rawStock = product.stockQuantity ?? product.stock ?? product.qty ?? 0;
      const stock =
        typeof rawStock === 'boolean'
          ? rawStock ? 1 : 0
          : Number.isFinite(Number(rawStock))
            ? Number(rawStock)
            : 0;

      return {
        ...product,
        id: product.id || product.sku,
        name: product.name || product.productName || 'อะไหล่โน๊ตบุ๊ค',
        brand: product.brand || 'OEM',
        category: product.category || '',
        sku: product.sku || product.id?.substring(0, 8) || '',
        price,
        stock,
        imageUrl
      };
    });
  }, [products]);

  const handleAddToCart = useCallback(
    (e, product) => {
      e.stopPropagation();
      try {
        addToCart(product, 1);
        showToast('เพิ่มสินค้าลงตะกร้าเรียบร้อยแล้ว!', 'success');
        setAddingState((prev) => ({ ...prev, [product.id]: 'success' }));
        setTimeout(() => {
          setAddingState((prev) => ({ ...prev, [product.id]: null }));
        }, 2000);
      } catch (err) {
        console.error('Error add to cart:', err);
        showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        setAddingState((prev) => ({ ...prev, [product.id]: null }));
      }
    },
    [addToCart, showToast]
  );

  if (!loading && mappedProducts.length === 0) {
    return null;
  }

  return (
    <section aria-label="อะไหล่ยอดนิยม" className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-3.5 md:mb-4 gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-heading text-lg md:text-xl font-bold text-slate-900 leading-tight">
              อะไหล่ยอดนิยม
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-heading font-semibold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
              <Flame size={12} className="text-[#EA580C] shrink-0" />
              <span>ยอดนิยม</span>
            </span>
          </div>
          <p className="text-xs md:text-[13px] text-slate-500 font-light mt-0.5">
            สินค้าขายดีพร้อมส่ง 5 อันดับแรก กดดูรายละเอียดรุ่นที่รองรับได้ทันที
          </p>
        </div>

        <Link
          to="/categories"
          className="group inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors active:scale-95 whitespace-nowrap"
        >
          <span>ดูหมวดหมู่ทั้งหมด</span>
          <ArrowRight size={15} className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {loading ? (
        <div className="flex lg:grid lg:grid-cols-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-3 xl:gap-3.5 pb-2 lg:pb-0 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden items-stretch">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="w-[44%] sm:w-[31%] lg:w-auto shrink-0 snap-start bg-white rounded-md p-3 border border-slate-200 flex flex-col shadow-xs animate-pulse"
            >
              <div className="w-full aspect-square bg-slate-100 rounded-sm mb-3" />
              <div className="h-3 bg-slate-100 rounded-sm w-1/3 mb-2" />
              <div className="h-4 bg-slate-100 rounded-sm w-5/6 mb-auto" />
              <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100">
                <div className="h-5 bg-slate-100 rounded-sm w-16" />
                <div className="h-8 bg-slate-100 rounded-md w-16" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex lg:grid lg:grid-cols-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-3 xl:gap-3.5 pb-2 lg:pb-0 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden items-stretch">
          {mappedProducts.map((item, index) => {
            const hasStock = item.stock > 0 && item.price > 0 && !item.isOutOfStock;
            return (
              <div
                key={item.id || index}
                className="w-[44%] sm:w-[31%] lg:w-auto shrink-0 snap-start"
              >
                <HomePreviewProductCard
                  product={item}
                  hasStock={hasStock}
                  addingState={addingState[item.id]}
                  onAddToCart={handleAddToCart}
                  eagerImage={index < 5}
                  rankBadge={`#${index + 1}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default HomeBestSellersSection;
