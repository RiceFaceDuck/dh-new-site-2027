import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useCategories } from '../../Categories/hooks/useCategories';
import { CategorySvgIcon, getCategoryMeta } from '../../Categories/utils/categoryIcons';

import speakerIcon from '../assets/category-icons/speaker.webp';
import adapterIcon from '../assets/category-icons/adapter.webp';
import displayIcon from '../assets/category-icons/display.webp';
import cableIcon from '../assets/category-icons/cable.webp';
import fanIcon from '../assets/category-icons/fan.webp';
import otherIcon from '../assets/category-icons/other.webp';
import hingeIcon from '../assets/category-icons/hinge.webp';
import keyboardIcon from '../assets/category-icons/keyboard.webp';
import coolingIcon from '../assets/category-icons/cooling.webp';
import audioBarIcon from '../assets/category-icons/audio_bar.webp';
import switchingIcon from '../assets/category-icons/switching.webp';
import screenIcon from '../assets/category-icons/screen.webp';

const MOBILE_LIMIT = 6;
const DESKTOP_LIMIT = 12;

const CATEGORY_FINISH_THEMES = {
  cobalt: {
    background: 'linear-gradient(155deg, #3A6A9E 0%, #244975 58%, #1A375B 100%)',
    shellClass:
      'border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_4px_rgba(0,0,0,0.24),0_12px_22px_-10px_rgba(15,23,42,0.40),0_4px_8px_-3px_rgba(15,23,42,0.18)]',
    chevronClass: 'text-white/70 group-hover:text-white',
    titleClass: 'text-white'
  },
  teal: {
    background: 'linear-gradient(155deg, #699A9A 0%, #4C7B7D 58%, #3B6365 100%)',
    shellClass:
      'border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_4px_rgba(0,0,0,0.24),0_12px_22px_-10px_rgba(15,23,42,0.40),0_4px_8px_-3px_rgba(15,23,42,0.18)]',
    chevronClass: 'text-white/70 group-hover:text-white',
    titleClass: 'text-white'
  },
  bronze: {
    background: 'linear-gradient(155deg, #BC7146 0%, #96522C 58%, #7B3E1D 100%)',
    shellClass:
      'border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_4px_rgba(0,0,0,0.24),0_12px_22px_-10px_rgba(15,23,42,0.40),0_4px_8px_-3px_rgba(15,23,42,0.18)]',
    chevronClass: 'text-white/70 group-hover:text-white',
    titleClass: 'text-white'
  },
  plum: {
    background: 'linear-gradient(155deg, #75558E 0%, #593C70 58%, #452B5A 100%)',
    shellClass:
      'border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-2px_4px_rgba(0,0,0,0.24),0_12px_22px_-10px_rgba(15,23,42,0.40),0_4px_8px_-3px_rgba(15,23,42,0.18)]',
    chevronClass: 'text-white/70 group-hover:text-white',
    titleClass: 'text-white'
  },
  obsidian: {
    background: 'linear-gradient(155deg, #33373E 0%, #202328 58%, #14161A 100%)',
    shellClass:
      'border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),inset_0_-2px_4px_rgba(0,0,0,0.38),0_12px_22px_-10px_rgba(15,23,42,0.48),0_4px_8px_-3px_rgba(15,23,42,0.22)]',
    chevronClass: 'text-[#ECCF84]/75 group-hover:text-[#ECCF84]',
    titleClass: 'text-[#F8F5EC]'
  },
  platinum: {
    background: 'linear-gradient(155deg, #FFFFFF 0%, #F1F4F7 58%, #E4E9EF 100%)',
    shellClass:
      'border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_3px_rgba(15,23,42,0.06),0_10px_20px_-10px_rgba(28,25,23,0.18),0_3px_6px_-2px_rgba(28,25,23,0.07)]',
    chevronClass: 'text-slate-400 group-hover:text-[#1C1917]',
    titleClass: 'text-[#1C1917]'
  }
};

const ICON_KEY_TO_FINISH = {
  display: 'cobalt',
  keyboard: 'cobalt',
  screen: 'cobalt',
  fan: 'teal',
  cooling: 'teal',
  adapter: 'bronze',
  switching: 'bronze',
  builtin: 'bronze',
  speaker: 'plum',
  cable: 'obsidian',
  hinge: 'obsidian',
  other: 'platinum'
};

const ICON_KEY_TO_WEBP = {
  speaker: speakerIcon,
  adapter: adapterIcon,
  builtin: adapterIcon,
  display: displayIcon,
  cable: cableIcon,
  fan: fanIcon,
  other: otherIcon,
  hinge: hingeIcon,
  keyboard: keyboardIcon,
  cooling: coolingIcon,
  switching: switchingIcon,
  screen: screenIcon
};

const resolveCategoryIcon = (cat = {}) => {
  const nameLower = String(cat.name || '').toLowerCase();
  if (nameLower.includes('built') && nameLower.includes('audio')) {
    return audioBarIcon;
  }
  const { iconKey } = getCategoryMeta(cat);
  return ICON_KEY_TO_WEBP[iconKey] || otherIcon;
};

const CategoryPassTile = ({ cat, isMobileHidden }) => {
  const { iconKey } = getCategoryMeta(cat);
  const finishKey = ICON_KEY_TO_FINISH[iconKey] || 'platinum';
  const theme = CATEGORY_FINISH_THEMES[finishKey] || CATEGORY_FINISH_THEMES.platinum;
  const iconSrc = resolveCategoryIcon(cat);
  const [imgError, setImgError] = useState(false);

  return (
    <Link
      to={`/category/${cat.type}`}
      style={{ background: theme.background }}
      className={`group min-h-[60px] sm:min-h-[64px] px-3 py-2 rounded-[10px] relative overflow-hidden flex items-center gap-2.5 transition-all duration-200 hover:-translate-y-0.5 ${theme.shellClass} ${
        isMobileHidden ? 'hidden md:flex' : 'flex'
      }`}
    >
      {/* Diagonal Top-Left Studio Sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(115% 85% at 12% 0%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 58%)'
        }}
      />

      {/* Subtle Machined Pass Side Notches */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-3.5 rounded-full bg-[#F1EFEA] shadow-[inset_-1px_0_2px_rgba(28,25,23,0.18)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-3.5 rounded-full bg-[#F1EFEA] shadow-[inset_1px_0_2px_rgba(28,25,23,0.18)]"
      />

      {/* Floating 3D Hardware Icon */}
      <div className="relative z-10 w-11 h-11 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center">
        {imgError ? (
          <span className={theme.titleClass}>
            <CategorySvgIcon category={cat} />
          </span>
        ) : (
          <img
            src={iconSrc}
            alt=""
            aria-hidden="true"
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain drop-shadow-[0_5px_10px_rgba(0,0,0,0.32)] group-hover:scale-110 transition-transform duration-200"
          />
        )}
      </div>

      {/* Category Name */}
      <span
        className={`relative z-10 flex-1 min-w-0 font-heading text-[13.5px] sm:text-[14px] font-bold leading-snug line-clamp-2 break-words ${theme.titleClass}`}
      >
        {cat.name}
      </span>

      {/* Subtle Micro Chevron */}
      <ChevronRight
        size={14}
        strokeWidth={2.3}
        className={`relative z-10 shrink-0 group-hover:translate-x-0.5 transition-all ${theme.chevronClass}`}
      />
    </Link>
  );
};

const HomeCategoryStrip = () => {
  const { categories, loading, error } = useCategories();

  const totalCount = Array.isArray(categories) ? categories.length : 0;
  const desktopCategories = (categories || []).slice(0, DESKTOP_LIMIT);
  const hiddenMobileCount = Math.max(0, totalCount - MOBILE_LIMIT);

  return (
    <section aria-label="หมวดหมู่อะไหล่โน้ตบุ๊ค" className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-3.5">
        <div>
          <h2 className="font-heading text-lg md:text-xl font-bold text-[#1C1917] leading-tight">
            เลือกดูตามหมวดหมู่อะไหล่
          </h2>
          <p className="text-xs md:text-[13px] text-stone-600 font-light mt-0.5">
            เลือกประเภทชิ้นส่วนเพื่อดูรายการสินค้าตรงรุ่น
          </p>
        </div>

        <Link
          to="/categories"
          className="group inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <span>ดูทั้งหมด{totalCount > 0 ? ` (${totalCount} หมวด)` : ''}</span>
          <ArrowRight
            size={15}
            className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
          />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 animate-pulse">
          {[...Array(6)].map((_, idx) => (
            <div
              key={idx}
              className="h-[60px] sm:h-[64px] bg-[#FAF9F7] border border-[#1C1917]/[0.08] rounded-[10px] px-3 py-2 flex items-center gap-2.5"
            >
              <div className="w-11 h-11 rounded-md bg-stone-200 shrink-0" />
              <div className="h-3.5 bg-stone-200 rounded-xs flex-1" />
            </div>
          ))}
        </div>
      ) : error || desktopCategories.length === 0 ? (
        <div className="bg-[#FAF9F7] border border-[#1C1917]/[0.09] rounded-md p-4 flex items-center justify-between gap-3">
          <span className="text-sm text-stone-600">
            เลือกดูหมวดหมู่อะไหล่ทั้งหมดได้ที่หน้าหมวดหมู่
          </span>
          <Link
            to="/categories"
            className="px-3.5 py-2 rounded-md bg-[#23272E] text-white font-heading text-xs font-semibold shrink-0"
          >
            ไปหน้าหมวดหมู่
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {desktopCategories.map((cat, idx) => (
              <CategoryPassTile
                key={cat.id || cat.type || idx}
                cat={cat}
                isMobileHidden={idx >= MOBILE_LIMIT}
              />
            ))}
          </div>

          {hiddenMobileCount > 0 && (
            <Link
              to="/categories"
              className="mt-3 md:hidden w-full min-h-[44px] bg-[#FAF9F7] border border-dashed border-[#1C1917]/20 rounded-md flex items-center justify-center gap-1.5 font-heading text-[13px] font-medium text-[#1C1917]"
            >
              <span>+ ดูอีก {hiddenMobileCount} หมวดหมู่ทั้งหมด</span>
            </Link>
          )}
        </>
      )}
    </section>
  );
};

export default HomeCategoryStrip;
