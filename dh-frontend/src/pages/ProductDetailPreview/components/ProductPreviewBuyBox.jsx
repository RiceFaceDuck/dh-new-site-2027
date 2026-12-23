import { useState } from 'react';
import { Cpu, Heart, CheckCircle2, Minus, Plus, Copy, Check, AlertCircle } from 'lucide-react';
import { useFavorites } from '../../../context/FavoritesProvider';
import { trackMarketplaceClick } from '../../../firebase/productAnalyticsService';
import addToCartImg from '../../../assets/add-to-cart-btn.webp';

export default function ProductPreviewBuyBox({
  product,
  currentProductInfo,
  quantity = 1,
  increaseQuantity,
  decreaseQuantity,
  isAdding,
  addSuccess,
  showVariantError,
  selectedVariant,
  setSelectedVariant,
  handleAddToCart,
  lineAddFriendUrl,
  children
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const isFav = product ? isFavorite(product.id) : false;
  const [copiedSku, setCopiedSku] = useState(false);

  const skuDisplay =
    currentProductInfo?.sku || currentProductInfo?.id || product?.model || product?.id || '';
  const price = Number(currentProductInfo?.price || 0);
  const salePrice = currentProductInfo?.salePrice ? Number(currentProductInfo.salePrice) : null;
  const isOutOfStock = Boolean(currentProductInfo?.isOutOfStock);
  const isLowStock = Boolean(currentProductInfo?.isLowStock);
  const availableStock = Number(currentProductInfo?.availableStock || 0);

  const variantOptions = product?.variantOptions || [];
  const variants = product?.variants || [];
  const needsSelection = variantOptions.length > 0;
  const isSelectionComplete =
    selectedVariant && Object.keys(selectedVariant).length === variantOptions.length;

  const shopeeUrl = product?.shopeeUrl || product?.externalLinks?.shopee;
  const lazadaUrl = product?.lazadaUrl || product?.externalLinks?.lazada;
  const tiktokUrl = product?.tiktokUrl || product?.externalLinks?.tiktok;
  const facebookUrl = product?.facebookUrl || product?.externalLinks?.facebook;

  const handleCopySku = () => {
    if (!skuDisplay || !navigator.clipboard) return;
    navigator.clipboard.writeText(skuDisplay);
    setCopiedSku(true);
    setTimeout(() => setCopiedSku(false), 2000);
  };

  const handleVariantSelect = (optName, val) => {
    setSelectedVariant((prev) => ({
      ...(prev || {}),
      [optName]: val
    }));
  };

  const handleShare = (platform) => {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    const title = product?.name || skuDisplay || 'DH Notebook';
    const image = product?.images?.[0] || product?.imageUrl || '';

    let shareUrl = '';
    if (platform === 'facebook') {
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    } else if (platform === 'x') {
      shareUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
    } else if (platform === 'pinterest') {
      shareUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}&description=${encodeURIComponent(title)}&media=${encodeURIComponent(image)}`;
    } else if (platform === 'line') {
      shareUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`;
    }
    if (shareUrl) {
      window.open(shareUrl, '_blank', 'width=600,height=500,scrollbars=yes,resizable=yes');
    }
  };

  return (
    <div className="px-5 pt-4 pb-6 sm:px-7 sm:pt-5 sm:pb-7 flex flex-col">
      {/* Top Bar: Original DH-SKU + Share Bar (4 original icons) + Wishlist Heart */}
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <span className="text-xs sm:text-sm text-[#57534E] font-mono font-normal inline-flex items-center gap-1.5 bg-[#F3F0EA] border border-[#E5DFD5] px-3 py-1 rounded-[3px] shrink-0">
          <Cpu size={14} className="text-stone-400 shrink-0" />
          <span>DH-SKU: {skuDisplay}</span>
          <button
            type="button"
            onClick={handleCopySku}
            className="ml-1 text-stone-400 hover:text-[#1C1917] transition-colors p-0.5 rounded cursor-pointer"
            title="คัดลอก SKU"
            aria-label="คัดลอก SKU"
          >
            {copiedSku ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          </button>
        </span>

        {/* Desktop Share Bar + Heart */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0 ml-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-stone-400 select-none mr-0.5">Share</span>
            <button
              type="button"
              onClick={() => handleShare('facebook')}
              className="w-7 h-7 inline-flex items-center justify-center rounded-sm hover:scale-105 active:scale-95 transition-transform shadow-2xs cursor-pointer"
              title="แชร์ไปยัง Facebook"
              aria-label="Share on Facebook"
            >
              <img src="/images/share_fb.webp" alt="Facebook" className="w-full h-full object-contain rounded-sm" />
            </button>
            <button
              type="button"
              onClick={() => handleShare('x')}
              className="w-7 h-7 inline-flex items-center justify-center rounded-sm hover:scale-105 active:scale-95 transition-transform shadow-2xs cursor-pointer"
              title="แชร์ไปยัง X"
              aria-label="Share on X"
            >
              <img src="/images/share_x.webp" alt="X" className="w-full h-full object-contain rounded-sm" />
            </button>
            <button
              type="button"
              onClick={() => handleShare('pinterest')}
              className="w-7 h-7 inline-flex items-center justify-center rounded-sm hover:scale-105 active:scale-95 transition-transform shadow-2xs cursor-pointer"
              title="แชร์ไปยัง Pinterest"
              aria-label="Share on Pinterest"
            >
              <img src="/images/share_pinterest.webp" alt="Pinterest" className="w-full h-full object-contain rounded-sm" />
            </button>
            <button
              type="button"
              onClick={() => handleShare('line')}
              className="w-7 h-7 inline-flex items-center justify-center rounded-sm hover:scale-105 active:scale-95 transition-transform shadow-2xs cursor-pointer"
              title="แชร์ไปยัง LINE"
              aria-label="Share on LINE"
            >
              <img src="/images/share_line.webp" alt="LINE" className="w-full h-full object-contain rounded-sm" />
            </button>
          </div>

          <div className="h-5 w-[1px] bg-[#D8D2C8]" />

          <button
            type="button"
            onClick={() => product && toggleFavorite(product)}
            className={`w-10 h-10 border rounded-md flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer ${
              isFav
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                : 'bg-white border-[#D8D2C8] text-stone-400 hover:border-[#EA580C] hover:text-[#EA580C]'
            }`}
            aria-label={isFav ? 'ลบออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'}
          >
            <Heart size={18} className={isFav ? 'fill-current' : ''} />
          </button>
        </div>

        {/* Mobile Wishlist Heart */}
        <button
          type="button"
          onClick={() => product && toggleFavorite(product)}
          className={`md:hidden w-10 h-10 border rounded-md flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer ${
            isFav
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
              : 'bg-white border-[#D8D2C8] text-stone-400 hover:border-[#EA580C] hover:text-[#EA580C]'
          }`}
          aria-label={isFav ? 'ลบออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'}
        >
          <Heart size={18} className={isFav ? 'fill-current' : ''} />
        </button>
      </div>

      {/* Mobile Share Sub-Row */}
      <div className="md:hidden flex items-center gap-2 mb-3">
        <span className="text-xs font-medium text-stone-400 select-none mr-0.5">Share:</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleShare('facebook')}
            className="w-6 h-6 inline-flex items-center justify-center rounded-sm cursor-pointer"
            aria-label="Share on Facebook"
          >
            <img src="/images/share_fb.webp" alt="Facebook" className="w-full h-full object-contain rounded-sm" />
          </button>
          <button
            type="button"
            onClick={() => handleShare('x')}
            className="w-6 h-6 inline-flex items-center justify-center rounded-sm cursor-pointer"
            aria-label="Share on X"
          >
            <img src="/images/share_x.webp" alt="X" className="w-full h-full object-contain rounded-sm" />
          </button>
          <button
            type="button"
            onClick={() => handleShare('pinterest')}
            className="w-6 h-6 inline-flex items-center justify-center rounded-sm cursor-pointer"
            aria-label="Share on Pinterest"
          >
            <img src="/images/share_pinterest.webp" alt="Pinterest" className="w-full h-full object-contain rounded-sm" />
          </button>
          <button
            type="button"
            onClick={() => handleShare('line')}
            className="w-6 h-6 inline-flex items-center justify-center rounded-sm cursor-pointer"
            aria-label="Share on LINE"
          >
            <img src="/images/share_line.webp" alt="LINE" className="w-full h-full object-contain rounded-sm" />
          </button>
        </div>
      </div>

      {/* Single H1 Product Title */}
      <h1 className="font-heading text-xl md:text-2xl font-bold text-[#1C1917] leading-snug mb-2.5 [text-wrap:balance] break-words">
        {product?.name}
      </h1>

      {/* Short Description */}
      {product?.shortDescription && (
        <p className="text-sm sm:text-base font-medium text-stone-600 mb-4 border-l-[3px] border-[#EA580C] pl-3.5 py-0.5">
          {product.shortDescription}
        </p>
      )}

      {/* Price + Calm UI Stock Line (No Status: IN STOCK / Ready to Ship noise) */}
      <div className="mb-4 flex flex-wrap items-baseline gap-3">
        <span className="font-heading text-3xl md:text-4xl font-bold text-[#1C1917] tracking-tight leading-none">
          ฿{(salePrice || price || 0).toLocaleString()}
        </span>
        {salePrice && (
          <span className="font-heading text-lg text-stone-400 line-through font-normal">
            ฿{price.toLocaleString()}
          </span>
        )}
        {isOutOfStock ? (
          <span className="inline-flex items-center gap-1.5 bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2.5 py-1 rounded-sm font-heading text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            <span>สินค้าหมด</span>
          </span>
        ) : isLowStock && availableStock > 0 ? (
          <span className="inline-flex items-center gap-1.5 bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA] px-2.5 py-1 rounded-sm font-heading text-xs font-medium">
            <span>คงเหลือ {availableStock} ชิ้น</span>
          </span>
        ) : null}
      </div>

      {/* Variant Selector (Flat inline, only when variants exist) */}
      {variantOptions.length > 0 && (
        <div
          id="variant-selector"
          className={`mb-5 space-y-3 p-3.5 rounded-lg border transition-colors ${
            showVariantError
              ? 'bg-[#FEF2F2] border-[#FECACA]'
              : 'bg-[#FAF9F7] border-[#E5DFD5]'
          }`}
        >
          {showVariantError && (
            <div className="text-[#B91C1C] font-heading font-semibold text-xs sm:text-sm flex items-center gap-1.5">
              <AlertCircle size={15} />
              <span>กรุณาเลือกตัวเลือกสินค้าให้ครบถ้วน</span>
            </div>
          )}

          {variantOptions.map((opt, idx) => (
            <div key={idx} className="flex flex-col gap-1.5">
              <span className="font-heading text-xs sm:text-sm font-semibold text-[#1C1917]">
                {opt.name}:
              </span>
              <div className="flex flex-wrap gap-2">
                {opt.values.map((val, vIdx) => {
                  const isSelected = selectedVariant && selectedVariant[opt.name] === val;
                  const isAvailable = variants.some(
                    (v) => v.isActive && v.attributes?.[opt.name] === val
                  );
                  return (
                    <button
                      key={vIdx}
                      type="button"
                      onClick={() => handleVariantSelect(opt.name, val)}
                      disabled={!isAvailable}
                      className={`min-h-[40px] px-3.5 rounded-md font-heading text-sm font-medium border inline-flex items-center gap-1.5 transition-colors ${
                        isSelected
                          ? 'bg-[#23272E] text-white border-[#23272E] cursor-pointer'
                          : isAvailable
                            ? 'bg-white text-[#1C1917] border-[#D8D2C8] hover:border-[#EA580C] cursor-pointer'
                            : 'bg-[#F4F1EB] text-stone-400 border-[#E5E0D8] line-through cursor-not-allowed'
                      }`}
                    >
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />}
                      <span>{val}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Original Quick Contact & Marketplace Row + "👈🏼 กดสั่งตรงนี้ได้นะคะ" */}
      <div className="mb-5 flex items-center justify-start gap-2.5 sm:gap-3.5 flex-wrap">
        <a
          href={lineAddFriendUrl || 'https://line.me/ti/p/'}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackMarketplaceClick('line', product)}
          className="inline-flex items-center gap-2 px-3.5 h-10 bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md shadow-xs hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0 select-none"
          title="สั่งซื้อกับแอดมินผ่าน LINE"
        >
          <svg viewBox="0 0 24 24" fill="#ffffff" className="w-6 h-6 shrink-0" aria-hidden="true">
            <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
          </svg>
          <span className="font-medium text-sm text-white whitespace-nowrap">สั่งกับแอดมิน</span>
        </a>

        <div className="inline-flex items-center gap-2.5 shrink-0">
          {shopeeUrl ? (
            <a
              href={shopeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('shopee', product)}
              className="inline-flex items-center justify-center rounded-full hover:scale-[1.08] active:scale-[0.95] transition-transform shadow-xs"
              title="สั่งซื้อผ่าน Shopee"
            >
              <img src="/images/shopee_circle.webp" alt="Shopee" className="w-10 h-10 object-contain rounded-full" />
            </a>
          ) : (
            <div
              className="inline-flex items-center justify-center rounded-full grayscale opacity-35 cursor-not-allowed select-none"
              title="ยังไม่มีลิงก์จำหน่ายบน Shopee"
              aria-disabled="true"
            >
              <img src="/images/shopee_circle.webp" alt="Shopee" className="w-10 h-10 object-contain rounded-full" />
            </div>
          )}

          {lazadaUrl ? (
            <a
              href={lazadaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('lazada', product)}
              className="inline-flex items-center justify-center rounded-full hover:scale-[1.08] active:scale-[0.95] transition-transform shadow-xs"
              title="สั่งซื้อผ่าน Lazada"
            >
              <img src="/images/lazada_quick_badge.webp" alt="Lazada" className="w-10 h-10 object-contain rounded-full" />
            </a>
          ) : (
            <div
              className="inline-flex items-center justify-center rounded-full grayscale opacity-35 cursor-not-allowed select-none"
              title="ยังไม่มีลิงก์จำหน่ายบน Lazada"
              aria-disabled="true"
            >
              <img src="/images/lazada_quick_badge.webp" alt="Lazada" className="w-10 h-10 object-contain rounded-full" />
            </div>
          )}

          <div className="inline-flex items-center gap-1 select-none shrink-0 ml-0.5">
            <span className="text-lg sm:text-xl">👈🏼</span>
            <span className="text-xs sm:text-sm md:text-base font-black italic tracking-tight text-[#EA580C] whitespace-nowrap">
              กดสั่งตรงนี้ได้นะคะ
            </span>
          </div>
        </div>
      </div>

      {/* Inline Compatible Models / Part Numbers + Description */}
      <div className="mb-5">{children}</div>

      {/* Original Purchase Row: Quantity Stepper + Original "+ADD TO CART" asset + "LINE สั่งกับแอดมิน" */}
      <div className="pt-2 flex flex-col md:flex-row md:items-center gap-3.5 md:gap-4">
        <div className="flex items-center justify-start gap-3">
          <span className="text-sm font-semibold text-[#1C1917] select-none">จำนวน:</span>
          <div className="flex items-center border border-[#D8D2C8] rounded-full bg-[#FAF9F7] h-10 md:h-11 shrink-0 shadow-2xs px-1">
            <button
              type="button"
              onClick={decreaseQuantity}
              disabled={isOutOfStock || quantity <= 1}
              className="w-8 md:w-9 h-8 md:h-9 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#E8E3DB] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="ลดจำนวน"
            >
              <Minus size={15} />
            </button>
            <span className="w-8 md:w-9 text-center font-bold text-[#1C1917] text-sm md:text-base select-none">
              {quantity}
            </span>
            <button
              type="button"
              onClick={increaseQuantity}
              disabled={isOutOfStock || (availableStock > 0 && quantity >= availableStock)}
              className="w-8 md:w-9 h-8 md:h-9 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#E8E3DB] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="เพิ่มจำนวน"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock || isAdding || addSuccess || (needsSelection && !isSelectionComplete)}
            className={`h-10 shrink-0 flex items-center justify-center transition-all duration-150 active:scale-[0.98] select-none ${
              isOutOfStock || (needsSelection && !isSelectionComplete)
                ? 'opacity-60 cursor-not-allowed'
                : isAdding || addSuccess
                  ? 'rounded-lg border-[2.5px] border-black font-bold text-sm px-3'
                  : 'cursor-pointer hover:scale-[1.02]'
            } ${
              addSuccess ? 'bg-[#FFA901] text-black' : isAdding ? 'bg-[#FFB21A] text-black' : ''
            }`}
          >
            {isAdding ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin mr-2" />
                <span>กำลังประมวลผล</span>
              </>
            ) : addSuccess ? (
              <>
                <CheckCircle2 size={18} strokeWidth={2.5} className="mr-1.5" />
                <span>เพิ่มลงตะกร้าแล้ว</span>
              </>
            ) : isOutOfStock ? (
              <div className="h-10 px-4 rounded-lg bg-[#E7E3DC] text-stone-500 font-bold text-sm flex items-center justify-center border-2 border-[#D8D2C8]">
                สินค้าหมด
              </div>
            ) : needsSelection && !isSelectionComplete ? (
              <div className="h-10 px-4 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs md:text-sm flex items-center justify-center border-2 border-amber-300">
                โปรดเลือกตัวเลือก
              </div>
            ) : (
              <img
                src={addToCartImg}
                alt="+ADD TO CART"
                className="h-10 w-auto object-contain pointer-events-none drop-shadow-xs"
              />
            )}
          </button>

          <a
            href={lineAddFriendUrl || 'https://line.me/ti/p/'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackMarketplaceClick('line', product)}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 h-10 bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md border-2 border-black shadow-xs hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0 select-none"
            title="สั่งซื้อกับแอดมินผ่าน LINE"
          >
            <svg viewBox="0 0 24 24" fill="#ffffff" className="w-6 h-6 shrink-0" aria-hidden="true">
              <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
            </svg>
            <span className="font-medium text-xs sm:text-sm text-white whitespace-nowrap">
              สั่งกับแอดมิน
            </span>
          </a>
        </div>
      </div>

      {/* Original 4-Platform Badges Row (Exact original assets) */}
      <div className="mt-7 flex flex-col gap-3">
        <div className="text-sm md:text-base font-semibold text-[#1C1917]">
          สั่งซื้อ <span className="text-[#EA580C] font-bold">{skuDisplay}</span> จากแพลตฟอร์มอื่นๆ
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {shopeeUrl ? (
            <a
              href={shopeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('shopee', product)}
              className="flex items-center justify-center rounded-md hover:scale-[1.03] active:scale-[0.98] transition-transform w-full"
              title="สั่งซื้อผ่าน Shopee"
            >
              <img src="/images/shopee_btn.webp" alt="Shopee" className="w-full h-auto max-h-10 sm:max-h-9 object-contain" />
            </a>
          ) : (
            <div className="flex items-center justify-center rounded-md grayscale opacity-35 cursor-not-allowed select-none w-full" aria-disabled="true">
              <img src="/images/shopee_btn.webp" alt="Shopee" className="w-full h-auto max-h-10 sm:max-h-9 object-contain pointer-events-none" />
            </div>
          )}

          {lazadaUrl ? (
            <a
              href={lazadaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('lazada', product)}
              className="flex items-center justify-center rounded-md hover:scale-[1.03] active:scale-[0.98] transition-transform w-full"
              title="สั่งซื้อผ่าน Lazada"
            >
              <img src="/images/lazada_btn.webp" alt="Lazada" className="w-full h-auto max-h-10 sm:max-h-9 object-contain" />
            </a>
          ) : (
            <div className="flex items-center justify-center rounded-md grayscale opacity-35 cursor-not-allowed select-none w-full" aria-disabled="true">
              <img src="/images/lazada_btn.webp" alt="Lazada" className="w-full h-auto max-h-10 sm:max-h-9 object-contain pointer-events-none" />
            </div>
          )}

          {tiktokUrl ? (
            <a
              href={tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('tiktok', product)}
              className="flex items-center justify-center rounded-md hover:scale-[1.03] active:scale-[0.98] transition-transform w-full"
              title="สั่งซื้อผ่าน TikTok Shop"
            >
              <img src="/images/tiktok_btn.webp" alt="TikTok" className="w-full h-auto max-h-10 sm:max-h-9 object-contain" />
            </a>
          ) : (
            <div className="flex items-center justify-center rounded-md grayscale opacity-35 cursor-not-allowed select-none w-full" aria-disabled="true">
              <img src="/images/tiktok_btn.webp" alt="TikTok" className="w-full h-auto max-h-10 sm:max-h-9 object-contain pointer-events-none" />
            </div>
          )}

          {facebookUrl ? (
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackMarketplaceClick('facebook', product)}
              className="flex items-center justify-center rounded-md hover:scale-[1.03] active:scale-[0.98] transition-transform w-full"
              title="สั่งซื้อผ่าน Facebook"
            >
              <img src="/images/facebook_btn.webp" alt="Facebook" className="w-full h-auto max-h-10 sm:max-h-9 object-contain" />
            </a>
          ) : (
            <div className="flex items-center justify-center rounded-md grayscale opacity-35 cursor-not-allowed select-none w-full" aria-disabled="true">
              <img src="/images/facebook_btn.webp" alt="Facebook" className="w-full h-auto max-h-10 sm:max-h-9 object-contain pointer-events-none" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
