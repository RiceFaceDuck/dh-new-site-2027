import { CheckCircle2 } from 'lucide-react';
import { trackMarketplaceClick } from '../../../firebase/productAnalyticsService';
import addToCartImg from '../../../assets/add-to-cart-btn.webp';

export default function ProductPreviewStickyBar({
  product,
  currentProductInfo,
  isAdding,
  addSuccess,
  handleAddToCart,
  lineAddFriendUrl
}) {
  const price = Number(currentProductInfo?.price || 0);
  const salePrice = currentProductInfo?.salePrice ? Number(currentProductInfo.salePrice) : null;
  const isOutOfStock = Boolean(currentProductInfo?.isOutOfStock);

  return (
    <div className="fixed bottom-[60px] left-0 right-0 z-40 lg:hidden bg-[#23272E]/95 backdrop-blur-md border-t border-white/10 px-3.5 py-2 shadow-[0_-6px_24px_rgba(28,25,23,0.24)]">
      <div className="flex items-center justify-between gap-2.5 max-w-7xl mx-auto">
        <div className="flex-1 min-w-0">
          <div className="text-xs text-stone-200 truncate font-heading font-medium">
            {product?.name}
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-heading text-base font-bold text-amber-300 leading-tight">
              ฿{(salePrice || price || 0).toLocaleString()}
            </span>
            {salePrice && (
              <span className="text-xs text-stone-400 line-through">
                ฿{price.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock || isAdding || addSuccess}
            className={`h-9 rounded-md font-bold text-xs flex items-center justify-center transition-all active:scale-[0.98] select-none ${
              isOutOfStock
                ? 'px-3 bg-stone-600 text-stone-300 cursor-not-allowed'
                : addSuccess
                  ? 'px-2.5 bg-[#FFA901] text-black border border-black'
                  : isAdding
                    ? 'px-2.5 bg-[#FFB21A] text-black border border-black'
                    : 'p-0 border-0 bg-transparent cursor-pointer'
            }`}
          >
            {isAdding ? (
              <span>กำลังใส่...</span>
            ) : addSuccess ? (
              <>
                <CheckCircle2 size={14} className="mr-1" />
                <span>ใส่แล้ว</span>
              </>
            ) : isOutOfStock ? (
              <span>สินค้าหมด</span>
            ) : (
              <img
                src={addToCartImg}
                alt="+ADD TO CART"
                className="h-9 w-auto object-contain pointer-events-none"
              />
            )}
          </button>

          <a
            href={lineAddFriendUrl || 'https://line.me/ti/p/'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackMarketplaceClick('line', product)}
            className="inline-flex items-center gap-1.5 px-3 h-9 bg-[#06C755] hover:bg-[#05b34c] text-white rounded-md border-2 border-black shadow-xs shrink-0 select-none"
            title="สั่งซื้อกับแอดมินผ่าน LINE"
          >
            <svg viewBox="0 0 24 24" fill="#ffffff" className="w-5 h-5 shrink-0" aria-hidden="true">
              <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
            </svg>
            <span className="font-medium text-xs text-white whitespace-nowrap">สั่งกับแอดมิน</span>
          </a>
        </div>
      </div>
    </div>
  );
}
