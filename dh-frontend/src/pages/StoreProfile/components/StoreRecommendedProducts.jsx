import React, { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useStoreRecommendedProducts } from '../hooks/useStoreRecommendedProducts';
import useAdInjection from '../../../hooks/useAdInjection';
import { useCartDispatch } from '../../../context/CartProvider';
import { useToast } from '../../../context/ToastContext';
import HomePreviewProductCard from '../../HomePreview/components/HomePreviewProductCard';
import HomePreviewAdCard from '../../HomePreview/components/HomePreviewAdCard';

/**
 * 5-Block Recommended Products Row (4 Products + 1 Partner Card excluding current store).
 * Preserves Viewport Lazy Load (useInView), Zero Self-Recommendation Guard & Zero Extra Firestore Reads.
 */
export default function StoreRecommendedProducts({ excludePartnerId = null }) {
  const { inViewRef, inView, products, loading, error } = useStoreRecommendedProducts(4);
  const { productsWithAds, loadingAds } = useAdInjection(products || [], 20, {
    excludePartnerId
  });
  const { addToCart } = useCartDispatch();
  const { showToast } = useToast();
  const [addingState, setAddingState] = useState({});

  const isLoading = loading || loadingAds;

  const displayItems = useMemo(() => {
    const source = productsWithAds && productsWithAds.length > 0 ? productsWithAds : products || [];
    const regularItems = source.filter((item) => !item?.isSponsoredAd).slice(0, 4);
    const adItems = source.filter((item) => item?.isSponsoredAd);
    const partnerAd = adItems.find((ad) => ad?.type === 'BUSINESS_CARD') || adItems[0] || null;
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

  if (inView && !isLoading && displayItems.length === 0 && !error) return null;

  return (
    <section
      ref={inViewRef}
      aria-label="สินค้าแนะนำและร้านพาร์ทเนอร์อื่น"
      className="mt-7 pt-2 min-h-[20px]"
    >
      {(isLoading || displayItems.length > 0 || error) && (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-4 gap-2">
            <div>
              <h2 className="font-heading text-lg md:text-xl font-bold text-[#1C1917] leading-tight">
                สินค้าแนะนำและร้านพาร์ทเนอร์อื่น
              </h2>
              <p className="text-xs md:text-[13px] text-stone-600 font-light mt-0.5">
                อะไหล่โน้ตบุ๊กพร้อมส่งและร้านซ่อมใกล้เคียงเพื่อเปรียบเทียบเพิ่มเติม
              </p>
            </div>

            <Link
              to="/categories"
              className="group inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors whitespace-nowrap"
            >
              <span>ดูอะไหล่ทั้งหมด</span>
              <ArrowRight
                size={15}
                className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
              />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 items-stretch">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-[10px] p-3 border border-[#D8D2C8] flex flex-col"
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
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 items-stretch">
              {displayItems.map((item, idx) => {
                if (item.isSponsoredAd) {
                  return (
                    <div key={item.id || `ad-${idx}`} className="h-full">
                      <HomePreviewAdCard ad={item} placement="store_recommended_products" />
                    </div>
                  );
                }

                const stockVal = Number(
                  item.availableStock ?? item.stockQuantity ?? item.stock ?? item.quantity ?? 0
                );
                const priceVal = Number(item.salePrice || item.price || item.retailPrice || 0);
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
