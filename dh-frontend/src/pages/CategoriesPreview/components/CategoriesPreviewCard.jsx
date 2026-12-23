import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { CategorySvgIcon } from '../../Categories/utils/categoryIcons';
import { resolveCategory3DIcon, getCategoryMineralMeta } from '../utils/categoryPreviewAssets';

const CategoriesPreviewCard = ({ category, compact = false }) => {
  const [imgError, setImgError] = useState(false);
  const iconSrc = resolveCategory3DIcon(category);
  const mineral = getCategoryMineralMeta(category);

  const itemCount =
    typeof category.count === 'number'
      ? category.count
      : typeof category.productCount === 'number'
        ? category.productCount
        : null;

  return (
    <Link
      to={`/category/${category.type}`}
      className={`group relative flex items-center bg-[#FFFFFF] border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] text-left shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_3px_-1px_rgba(28,25,23,0.12),0_10px_20px_-8px_rgba(28,25,23,0.14)] hover:border-[#C2B9AC] hover:border-b-[#EA580C]/75 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_8px_-2px_rgba(28,25,23,0.16),0_14px_26px_-10px_rgba(28,25,23,0.2)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-150 w-full ${
        compact ? 'p-2.5 gap-2.5 min-h-[68px]' : 'p-3 md:p-3.5 gap-3'
      }`}
    >
      {/* Recessed Stone Hardware Icon Stage */}
      <div
        className={`rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5]/90 shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] flex items-center justify-center shrink-0 overflow-hidden ${
          compact ? 'w-12 h-12 p-1' : 'w-14 h-14 p-1.5'
        }`}
      >
        {imgError ? (
          <span className="text-[#23272E]">
            <CategorySvgIcon category={category} />
          </span>
        ) : (
          <img
            src={iconSrc}
            alt=""
            aria-hidden="true"
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(28,25,23,0.2)] group-hover:scale-110 transition-transform duration-200"
          />
        )}
      </div>

      {/* Category Info */}
      <div className="flex-1 min-w-0">
        <div className="inline-flex items-center gap-1.5 mb-0.5 max-w-full">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${mineral.dot}`} />
          <span className="text-[10.5px] font-medium text-stone-500 truncate">
            {mineral.groupLabel}
          </span>
        </div>

        <h3
          className={`font-heading font-bold text-[#1C1917] group-hover:text-[#C2410C] transition-colors leading-snug line-clamp-2 break-words ${
            compact ? 'text-[13px]' : 'text-[14px] md:text-[15px]'
          }`}
        >
          {category.name}
        </h3>

        {itemCount !== null && (
          <p className="text-[11px] md:text-xs text-stone-500 font-light mt-0.5">
            {itemCount.toLocaleString()} รายการ
          </p>
        )}
      </div>

      {/* Subtle Obsidian/Stone Arrow Indicator (Desktop Only) */}
      {!compact && (
        <div className="hidden lg:flex w-7 h-7 rounded-full bg-[#F4F1EB] border border-[#E5DFD5] text-stone-500 group-hover:bg-[#23272E] group-hover:border-[#23272E] group-hover:text-white items-center justify-center shrink-0 transition-colors duration-150">
          <ChevronRight
            size={15}
            strokeWidth={2.2}
            className="group-hover:translate-x-0.5 transition-transform"
          />
        </div>
      )}
    </Link>
  );
};

export default CategoriesPreviewCard;
