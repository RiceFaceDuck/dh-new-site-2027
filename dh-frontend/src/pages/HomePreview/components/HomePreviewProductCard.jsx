import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ShoppingCart } from 'lucide-react';
import { getRenderableImageUrl, extractDriveId } from '../../../utils/imageUtils';
import { CategorySvgIcon, getCategoryMeta } from '../../Categories/utils/categoryIcons';

const MINERAL_ACCENTS = {
  cobalt: {
    dot: 'bg-[#214E87]',
    badgeBg: 'bg-[#EFF6FF]/95',
    badgeText: 'text-[#1E3A8A]',
    badgeBorder: 'border-[#BFDBFE]',
  },
  teal: {
    dot: 'bg-[#2B666B]',
    badgeBg: 'bg-[#F0FDFA]/95',
    badgeText: 'text-[#115E59]',
    badgeBorder: 'border-[#99F6E4]',
  },
  bronze: {
    dot: 'bg-[#9F5122]',
    badgeBg: 'bg-[#FFF7ED]/95',
    badgeText: 'text-[#9A3412]',
    badgeBorder: 'border-[#FED7AA]',
  },
  plum: {
    dot: 'bg-[#5D3D7B]',
    badgeBg: 'bg-[#FAF5FF]/95',
    badgeText: 'text-[#581C87]',
    badgeBorder: 'border-[#E9D5FF]',
  },
  obsidian: {
    dot: 'bg-[#272B33]',
    badgeBg: 'bg-[#F3F4F6]/95',
    badgeText: 'text-[#1F2937]',
    badgeBorder: 'border-[#D1D5DB]',
  },
  slate: {
    dot: 'bg-[#64748B]',
    badgeBg: 'bg-[#F8FAFC]/95',
    badgeText: 'text-[#334155]',
    badgeBorder: 'border-[#CBD5E1]',
  },
};

const ICON_TO_MINERAL = {
  display: 'cobalt',
  keyboard: 'cobalt',
  screen: 'cobalt',
  fan: 'teal',
  cooling: 'teal',
  adapter: 'bronze',
  switching: 'bronze',
  speaker: 'plum',
  builtin: 'plum',
  cable: 'obsidian',
  hinge: 'obsidian',
  other: 'slate',
};

const HomePreviewProductCard = ({
  product,
  hasStock,
  addingState,
  onAddToCart,
  eagerImage = false,
  rankBadge = null
}) => {
  const navigate = useNavigate();
  const { id, name, price, imageUrl, sku, category } = product;
  const displayCategory = typeof category === 'string' ? category.trim() : '';
  const { iconKey } = getCategoryMeta({ name: displayCategory, type: displayCategory });
  const accent = MINERAL_ACCENTS[ICON_TO_MINERAL[iconKey] || 'slate'];

  const [currentSrc, setCurrentSrc] = useState(() => getRenderableImageUrl(imageUrl, 500) || '');
  const [errorStep, setErrorStep] = useState(0);
  const [imageMissing, setImageMissing] = useState(() => !getRenderableImageUrl(imageUrl, 500));

  useEffect(() => {
    const resolved = getRenderableImageUrl(imageUrl, 500);
    setCurrentSrc(resolved || '');
    setErrorStep(0);
    setImageMissing(!resolved);
  }, [imageUrl]);

  const handleImgError = () => {
    const driveId = extractDriveId(imageUrl || currentSrc);
    if (driveId && errorStep === 0) {
      setErrorStep(1);
      setCurrentSrc(`https://drive.google.com/thumbnail?id=${driveId}&sz=w800`);
      return;
    }
    if (driveId && errorStep === 1) {
      setErrorStep(2);
      setCurrentSrc(`https://drive.google.com/uc?export=view&id=${driveId}`);
      return;
    }
    setImageMissing(true);
  };

  return (
    <article
      onClick={() => navigate(`/product/${id}`, { state: { product } })}
      className="group cursor-pointer bg-[#FFFFFF] border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] overflow-hidden flex flex-col h-full shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_3px_-1px_rgba(28,25,23,0.14),0_10px_20px_-8px_rgba(28,25,23,0.16),0_1px_2px_rgba(28,25,23,0.06)] hover:border-[#C2B9AC] hover:border-b-[#B2A899] hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_6px_-2px_rgba(28,25,23,0.16),0_16px_28px_-10px_rgba(28,25,23,0.22)] hover:-translate-y-1 active:translate-y-0 active:scale-[0.99] transition-all duration-150 relative"
    >
      {/* Seamless Full-Bleed Studio Photo Stage */}
      <div className="relative aspect-square w-full bg-linear-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#FAF8F5] flex items-center justify-center overflow-hidden p-3 lg:p-2.5 xl:p-3 shrink-0">
        {displayCategory && (
          <span
            className={`absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 ${accent.badgeBg} ${accent.badgeText} border ${accent.badgeBorder} shadow-2xs text-[10.5px] font-semibold px-1.5 py-0.5 rounded-sm max-w-[65%] truncate pointer-events-none`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${accent.dot}`} />
            <span className="truncate">{displayCategory}</span>
          </span>
        )}

        {rankBadge && hasStock && (
          <div className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 bg-[#1C1917]/90 text-[#FFF7ED] border border-white/15 px-1.5 py-0.5 rounded-sm pointer-events-none shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" />
            <span className="font-heading text-[10px] font-bold leading-none tracking-wide">
              {rankBadge}
            </span>
          </div>
        )}

        {/* Static Calm UI Badge: Only shown when out of stock */}
        {!hasStock && (
          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-1.5 py-0.5 rounded-sm pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            <span className="font-heading text-[10.5px] font-semibold leading-none">
              สินค้าหมด
            </span>
          </div>
        )}

        {imageMissing || !currentSrc ? (
          <div className="w-full h-full rounded-sm bg-[#F6F8FB] border border-dashed border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-400 p-3 text-center">
            <div className="w-10 h-10 rounded-md bg-white border border-slate-200 text-[#0870B8] flex items-center justify-center">
              <CategorySvgIcon category={{ name: displayCategory, type: displayCategory }} />
            </div>
            <span className="text-[11px] font-medium text-slate-500">ยังไม่มีรูปสินค้า</span>
          </div>
        ) : (
          <img
            src={currentSrc}
            alt={name}
            loading={eagerImage ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onError={handleImgError}
            className={`w-full h-full object-contain group-hover:scale-105 transition-transform duration-300 ${
              !hasStock ? 'opacity-55 grayscale-[35%]' : ''
            }`}
          />
        )}
      </div>

      {/* Content Zone */}
      <div className="bg-[#FFFFFF] px-2.5 xl:px-3 pt-2 pb-2 flex flex-col gap-1.5 flex-1 text-left">
        <div
          className="font-mono text-[10.5px] font-medium text-[#57534E] bg-[#F3F0EA] px-1.5 py-0.5 rounded-xs w-fit max-w-full truncate"
          title={`SKU: ${sku}`}
        >
          SKU: {sku}
        </div>

        <h3
          className="text-[12.5px] sm:text-[13px] font-medium text-[#1C1917] leading-[1.45] line-clamp-2 min-h-[2.4rem] break-words group-hover:text-[#C2410C] transition-colors"
          title={name}
        >
          {name}
        </h3>
      </div>

      {/* Floating Recessed Action Dock: Price + Burnt Copper Cart CTA */}
      <div className="mt-auto mx-2 xl:mx-2.5 mb-2 xl:mb-2.5 p-1.5 pl-2.5 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5]/80 shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] flex items-center justify-between gap-1.5">
        <span className="font-heading text-[14px] xl:text-[15px] font-bold text-[#1C1917] whitespace-nowrap leading-none">
          ฿{price ? price.toLocaleString() : '0'}
        </span>

        <button
          type="button"
          onClick={(e) => onAddToCart(e, product)}
          disabled={!hasStock || addingState === 'success'}
          className={`min-h-[30px] xl:min-h-[32px] px-2 xl:px-2.5 rounded-[6px] font-heading text-[11.5px] xl:text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-all duration-150 z-20 ${
            addingState === 'success'
              ? 'bg-emerald-600 text-white border border-emerald-700 border-b-2 border-b-emerald-800 shadow-xs'
              : !hasStock
                ? 'bg-[#E7E3DC] text-stone-400 border border-[#1C1917]/[0.08] cursor-not-allowed shadow-none'
                : 'bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white border border-[#C2410C]/80 border-b-2 border-b-[#9A3412]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_10px_-3px_rgba(220,76,11,0.4)] active:scale-95 cursor-pointer'
          }`}
            aria-label={hasStock ? `สั่งซื้อ ${name}` : 'สินค้าหมด'}
            title={hasStock ? 'เพิ่มลงตะกร้า' : 'สินค้าหมด'}
          >
            {addingState === 'success' ? (
              <>
                <CheckCircle2 size={13} strokeWidth={2.2} className="shrink-0" />
                <span>เรียบร้อย</span>
              </>
            ) : !hasStock ? (
              <span>หมด</span>
            ) : (
              <>
                <ShoppingCart size={13} strokeWidth={2.2} className="shrink-0" />
                <span>สั่งซื้อ</span>
              </>
            )}
          </button>
        </div>
    </article>
  );
};

export default React.memo(HomePreviewProductCard);
