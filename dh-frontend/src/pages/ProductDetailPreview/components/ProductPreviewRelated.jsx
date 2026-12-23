import { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { useRelatedProducts } from '../../hooks/useRelatedProducts';
import { useCartDispatch } from '../../../context/CartProvider';
import { useToast } from '../../../context/ToastContext';
import useInView from '../../../hooks/useInView';
import useAdInjection from '../../../hooks/useAdInjection';
import HomePreviewProductCard from '../../HomePreview/components/HomePreviewProductCard';
import HomePreviewAdCard from '../../HomePreview/components/HomePreviewAdCard';

export default function ProductPreviewRelated({ currentProductId, category }) {
  const [inViewRef, inView] = useInView({ rootMargin: '300px 0px' });
  const { products, loading, error } = useRelatedProducts(currentProductId, category, inView);
  const { productsWithAds, loadingAds } = useAdInjection(products || [], 20);
  const { addToCart } = useCartDispatch();
  const { showToast } = useToast();
  const [addingState, setAddingState] = useState({});

  const isLoading = loading || loadingAds;

  // Build 5-block row: 4 related products + 1 Partner Business Card (0 Extra Firestore Reads)
  const displayItems = useMemo(() => {
    const source = productsWithAds && productsWithAds.length > 0 ? productsWithAds : products || [];
    const regularItems = source.filter((item) => !item?.isSponsoredAd).slice(0, 4);
    const adItems = source.filter((item) => item?.isSponsoredAd);
    const partnerAd =
      adItems.find((ad) => ad?.type === 'BUSINESS_CARD') || adItems[0] || null;

    return partnerAd ? [...regularItems, partnerAd] : regularItems;
  }, [productsWithAds, products]);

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
        showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        setAddingState((prev) => ({ ...prev, [product.id]: null }));
      }
    },
    [addToCart, showToast]
  );

  if (inView && !isLoading && displayItems.length === 0) return null;

  return (
    <section
      ref={inViewRef}
      aria-label="สินค้าที่เกี่ยวข้อง"
      className="pt-2 min-h-[20px]"
    >
      {(isLoading || displayItems.length > 0 || error) && (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-4 gap-2">
            <div>
              <h2 className="font-heading text-lg md:text-xl font-bold text-[#1C1917] leading-tight">
                สินค้าที่เกี่ยวข้องในหมวดนี้
              </h2>
              <p className="text-xs md:text-[13px] text-stone-600 font-light mt-0.5">
                อะไหล่หมวดเดียวกันที่อาจใช้ร่วมกันหรือทดแทนได้ พร้อมร้านพาร์ทเนอร์แนะนำ
              </p>
            </div>

            {category && (
              <Link
                to={`/category/${encodeURIComponent(category.toLowerCase())}`}
                className="group inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors whitespace-nowrap"
              >
                <span>ดูหมวด {category} ทั้งหมด</span>
                <ArrowRight
                  size={15}
                  className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
                />
              </Link>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 items-stretch">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-[10px] p-3 border border-[#D8D2C8] flex flex-col animate-pulse"
                >
                  <div className="w-full aspect-square bg-[#F4F1EB] rounded-sm mb-3" />
                  <div className="h-3 bg-stone-200 rounded-sm w-1/3 mb-2" />
                  <div className="h-4 bg-stone-200 rounded-sm w-5/6 mb-3" />
                  <div className="h-9 bg-stone-200 rounded-md w-full mt-auto" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="bg-red-50 text-red-700 p-6 rounded-[10px] text-center border border-red-200 flex flex-col items-center gap-1.5">
              <RefreshCw size={22} className="text-red-400" />
              <span className="text-sm font-medium">{error}</span>
            </div>
          ) : displayItems.length === 0 ? (
            <div className="bg-white text-stone-500 p-8 rounded-[10px] text-center border border-dashed border-[#D8D2C8] flex flex-col items-center gap-2">
              <Sparkles size={28} className="text-stone-300" />
              <span className="text-sm">ยังไม่มีสินค้าที่เกี่ยวข้อง</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 items-stretch">
              {displayItems.map((item, idx) => {
                if (item.isSponsoredAd) {
                  return (
                    <div key={item.id || `ad-${idx}`} className="h-full">
                      <HomePreviewAdCard ad={item} placement="product_detail_preview_related" />
                    </div>
                  );
                }

                const stockVal = Number(
                  item.availableStock ?? item.stockQuantity ?? item.stock ?? 0
                );
                const priceVal = Number(item.salePrice || item.price || 0);
                const hasStock = !item.isOutOfStock && stockVal > 0 && priceVal > 0;

                return (
                  <HomePreviewProductCard
                    key={item.id || idx}
                    product={{
                      ...item,
                      price: priceVal,
                      sku: item.sku || item.id
                    }}
                    hasStock={hasStock}
                    addingState={addingState[item.id]}
                    onAddToCart={handleAddToCart}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
