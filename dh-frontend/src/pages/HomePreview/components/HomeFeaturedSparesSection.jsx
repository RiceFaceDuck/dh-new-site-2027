import { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { useCartDispatch } from '../../../context/CartProvider';
import { useToast } from '../../../context/ToastContext';
import useAdInjection from '../../../hooks/useAdInjection';
import HomePreviewAdCard from './HomePreviewAdCard';
import HomePreviewProductCard from './HomePreviewProductCard';
import { getRenderableImageUrl } from '../../../utils/imageUtils';

const normalizeKey = (k) => String(k).replace(/[_-\s]/g, '').toLowerCase();

const getVal = (obj, possibleKeys) => {
  if (!obj || typeof obj !== 'object') return null;
  const normalizedObj = Object.keys(obj).reduce((acc, key) => {
    acc[normalizeKey(key)] = obj[key];
    return acc;
  }, {});

  for (const key of possibleKeys) {
    const val = normalizedObj[normalizeKey(key)];
    if (val !== undefined && val !== null && val !== '') {
      return val;
    }
  }
  return null;
};

const HomeFeaturedSparesSection = ({ products, loading, error, isSlowConnection }) => {
  const { addToCart } = useCartDispatch();
  const { showToast } = useToast();
  const [addingState, setAddingState] = useState({});
  const [adSeed] = useState(() => Math.floor(Math.random() * 1_000_000));

  const { productsWithAds, loadingAds } = useAdInjection(products || [], 20);
  const isLoading = loading || loadingAds;

  const displayProducts = useMemo(() => {
    const source = productsWithAds && productsWithAds.length > 0 ? productsWithAds : products || [];
    const regularItems = source.filter((item) => !item?.isSponsoredAd);
    const adItems = source.filter((item) => item?.isSponsoredAd);

    if (regularItems.length === 0 || adItems.length === 0) {
      return source;
    }

    // Re-insert sponsored ads at genuinely randomized positions per page load (Slot 0 stays a real product)
    const chunkSize = Math.max(4, Math.ceil(regularItems.length / adItems.length));
    const merged = [];
    let adIdx = 0;

    const seededUnit = (step) => {
      const x = Math.sin(adSeed + step * 9301 + 49297) * 10000;
      return x - Math.floor(x);
    };

    for (let i = 0; i < regularItems.length; i += chunkSize) {
      const chunk = regularItems.slice(i, i + chunkSize);
      const nextAd = adIdx < adItems.length ? adItems[adIdx++] : null;

      let insertPos = -1;
      if (nextAd) {
        if (i === 0) {
          insertPos = 1 + Math.floor(seededUnit(i + 1) * chunk.length);
        } else {
          insertPos = Math.floor(seededUnit(i + 1) * (chunk.length + 1));
        }
      }

      for (let j = 0; j < chunk.length; j++) {
        if (nextAd && j === insertPos) {
          merged.push(nextAd);
        }
        merged.push(chunk[j]);
      }

      if (nextAd && insertPos >= chunk.length) {
        merged.push(nextAd);
      }
    }

    return merged;
  }, [productsWithAds, products, adSeed]);

  const mappedDisplayProducts = useMemo(() => {
    return displayProducts.map((item) => {
      if (item.isSponsoredAd) return item;

      const product = item;
      let rawImage;
      if (Array.isArray(product.images) && product.images.length > 0) {
        rawImage = product.images[0];
      } else if (product.imageUrl || product.image || product.img) {
        rawImage = product.imageUrl || product.image || product.img;
      } else {
        rawImage = getVal(product, ['images', 'imageurl', 'picture', 'photo', 'url', 'รูปภาพ']);
      }

      let imageUrl = Array.isArray(rawImage) && rawImage.length > 0
        ? rawImage[0]
        : typeof rawImage === 'string'
          ? rawImage.includes(',')
            ? rawImage.split(',')[0].trim()
            : rawImage
          : '';
      imageUrl = getRenderableImageUrl(imageUrl, 500);

      // Strict Retail Price Guard
      const rawRetailExplicit = getVal(product, ['retailprice', 'regularprice', 'ราคาปลีก']);
      const hasWholesaleKey = product.Price !== undefined || product.wholesalePrice !== undefined;
      const rawPrice =
        rawRetailExplicit !== null && rawRetailExplicit !== undefined
          ? rawRetailExplicit
          : !hasWholesaleKey
            ? getVal(product, ['price', 'saleprice', 'ราคา', 'sellprice'])
            : 0;
      const parsedPrice =
        rawPrice !== null && rawPrice !== undefined
          ? Number(String(rawPrice).replace(/[^0-9.-]+/g, ''))
          : 0;
      const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 0;

      // Numeric stock parser (boolean-safe)
      const rawStock = getVal(product, [
        'stock',
        'stockquantity',
        'quantity',
        'qty',
        'amount',
        'คงเหลือ',
        'สต๊อก',
        'inventory',
        'available',
        'จำนวน',
        'จำนวนสินค้า',
        'instock',
        'instock_status'
      ]);
      let stock = 0;
      if (typeof rawStock === 'boolean') {
        stock = rawStock ? 1 : 0;
      } else if (typeof rawStock === 'object' && rawStock !== null) {
        stock = rawStock.quantity ?? rawStock.stock ?? rawStock.amount ?? 0;
      } else if (rawStock !== null && rawStock !== undefined && rawStock !== '') {
        const cleanStr = String(rawStock).replace(/[^0-9.-]+/g, '');
        if (cleanStr !== '') {
          const parsed = Number(cleanStr);
          stock = isNaN(parsed) ? 0 : parsed;
        } else if (product.inStock === true || product.instock === true || product.in_stock === true) {
          stock = 1;
        }
      } else if (product.inStock === true || product.instock === true || product.in_stock === true) {
        stock = 1;
      }

      const name = getVal(product, ['name', 'title', 'productname', 'ชื่อสินค้า']) || 'สินค้าอะไหล่โน้ตบุ๊ค';
      const brand = getVal(product, ['brand', 'manufacturer', 'ยี่ห้อ', 'category']) || 'OEM';
      const category = getVal(product, ['category', 'category_lower', 'หมวดหมู่']) || '';
      const sku = getVal(product, ['sku', 'code', 'productcode', 'รหัสสินค้า', 'barcode']) || product.id?.substring(0, 8);

      return { ...product, id: product.id, name, price, stock, imageUrl, brand, category, sku };
    });
  }, [displayProducts]);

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

  const skeletonCount = isSlowConnection ? 5 : 10;

  return (
    <section aria-label="สินค้าวางจำหน่าย" className="w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-3.5 md:mb-4 gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-heading text-lg md:text-xl font-bold text-slate-900 leading-tight">
              สินค้าวางจำหน่าย
            </h2>
            {isSlowConnection && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] md:text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                LITE MODE
              </span>
            )}
          </div>
          <p className="text-xs md:text-[13px] text-slate-500 font-light mt-0.5">
            อะไหล่ยอดนิยมพร้อมราคาปลีก กดที่รายการเพื่อดูรายละเอียดรุ่นที่รองรับ
          </p>
        </div>

        <Link
          to="/categories"
          className="group inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors active:scale-95 whitespace-nowrap"
        >
          <span>ดูสินค้าทั้งหมด</span>
          <ArrowRight size={15} className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 xl:gap-3.5 items-stretch">
          {[...Array(skeletonCount)].map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-md p-3 border border-slate-200 flex flex-col shadow-xs animate-pulse h-full"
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
      ) : error ? (
        <div className="bg-red-50 text-red-600 p-8 rounded-md text-center border border-red-200 shadow-xs flex flex-col items-center justify-center">
          <RefreshCw size={28} className="mb-2.5 text-red-400" />
          <p className="font-heading font-bold text-base mb-1">พบข้อผิดพลาดในการโหลดข้อมูล</p>
          <p className="text-sm opacity-80">{error}</p>
        </div>
      ) : mappedDisplayProducts.length === 0 ? (
        <div className="bg-white text-slate-500 p-10 rounded-md text-center border border-dashed border-slate-300 flex flex-col items-center justify-center">
          <Sparkles size={36} className="mb-3 text-slate-300" />
          <p className="font-heading text-base font-bold text-slate-700">ยังไม่มีสินค้าแนะนำในขณะนี้</p>
          <p className="text-sm mt-1 font-light">แวะมาดูใหม่ในภายหลังนะคะ</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 xl:gap-3.5 items-stretch">
          {mappedDisplayProducts.map((item, index) => {
            if (item.isSponsoredAd) {
              return (
                <div key={item.id || `ad-${index}`} className="h-full">
                  <HomePreviewAdCard ad={item} />
                </div>
              );
            }
            const hasStock = item.stock > 0 && item.price > 0 && !item.isOutOfStock;
            return (
              <HomePreviewProductCard
                key={item.id || index}
                product={item}
                hasStock={hasStock}
                addingState={addingState[item.id]}
                onAddToCart={handleAddToCart}
                eagerImage={index < 5}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};

export default HomeFeaturedSparesSection;
