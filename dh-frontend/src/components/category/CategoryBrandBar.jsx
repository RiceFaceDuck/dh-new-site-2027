import { Link } from 'react-router-dom';

const CategoryBrandBar = ({ canonicalCategory, activeBrandSlug, availableBrands = [] }) => {
  if (!canonicalCategory || !Array.isArray(availableBrands) || availableBrands.length === 0) {
    return null;
  }

  const basePath = `/category/${encodeURIComponent(canonicalCategory)}`;

  return (
    <nav aria-label="เลือกตามยี่ห้อโน๊ตบุ๊ค" className="flex flex-wrap items-center gap-2">
      <Link
        to={basePath}
        className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold border transition-colors ${
          !activeBrandSlug
            ? 'bg-brand text-white border-brand shadow-2xs'
            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        ทุกยี่ห้อ
      </Link>

      {availableBrands.map((b) => {
        const isActive = activeBrandSlug === b.slug;
        return (
          <Link
            key={b.slug}
            to={`${basePath}/${encodeURIComponent(b.slug)}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold border transition-colors ${
              isActive
                ? 'bg-brand text-white border-brand shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
            }`}
          >
            <span>{b.displayName}</span>
            <span className={`text-[11px] font-medium ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
              ({b.count})
            </span>
          </Link>
        );
      })}
    </nav>
  );
};

export default CategoryBrandBar;
