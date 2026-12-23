import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { X, LayoutGrid, Search } from 'lucide-react';
import { CategorySvgIcon } from '../../Categories/utils/categoryIcons';
import { resolveCategory3DIcon } from '../utils/categoryPreviewAssets';

const ModalCategoryTile = ({ category, onSelect }) => {
  const [imgError, setImgError] = useState(false);
  const iconSrc = resolveCategory3DIcon(category);

  return (
    <button
      type="button"
      onClick={() => onSelect(category.type)}
      className="flex items-center gap-2.5 p-2.5 min-h-[60px] rounded-[10px] border border-[#D8D2C8] border-b-[3px] border-b-[#C6BEB2] bg-white hover:border-[#EA580C]/60 hover:bg-[#FFF9F5] active:scale-[0.98] transition-all text-left shadow-2xs group cursor-pointer"
    >
      <div className="w-10 h-10 rounded-[8px] bg-[#F4F1EB] border border-[#E5DFD5] p-1 flex items-center justify-center shrink-0">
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
            className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(28,25,23,0.18)]"
          />
        )}
      </div>
      <span className="font-heading text-xs font-bold text-[#1C1917] group-hover:text-[#C2410C] leading-snug line-clamp-2 break-words">
        {category.name}
      </span>
    </button>
  );
};

const CategoriesPreviewModal = ({ isOpen, onClose, categories = [] }) => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSearchTerm('');
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((cat) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase().trim();
    return cat.name?.toLowerCase().includes(q) || cat.type?.toLowerCase().includes(q);
  });

  const handleSelect = (categoryType) => {
    onClose();
    navigate(`/category/${categoryType}`);
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="หมวดหมู่อะไหล่ทั้งหมด"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative z-10 w-full max-w-md bg-[#FAF9F7] rounded-[12px] shadow-2xl border border-[#D8D2C8] overflow-hidden flex flex-col max-h-[84vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E0D8] bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-md bg-[#FFF4ED] border border-[#FDBA74]/60 text-[#EA580C] flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading text-[15px] font-bold text-[#1C1917] leading-tight">
                หมวดหมู่อะไหล่ทั้งหมด ({categories.length})
              </h3>
              <p className="text-xs text-stone-500">เลือกหมวดหมู่ที่ต้องการดูรายการอะไหล่</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-md bg-[#FAF9F7] hover:bg-[#F4F1EB] border border-[#D8D2C8] text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        {categories.length > 6 && (
          <div className="px-3.5 py-2.5 border-b border-[#E5E0D8] bg-white">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="พิมพ์ชื่อหมวดหมู่ เช่น จอ, พัดลม, สายแพ..."
                className="w-full h-11 pl-9 pr-9 text-base sm:text-sm bg-[#F4F1EB] border border-[#D8D2C8] rounded-md focus:outline-hidden focus:border-[#EA580C] focus:bg-white transition-colors text-[#1C1917] placeholder:text-stone-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="ล้างคำค้นหาหมวดหมู่"
                  className="absolute right-2.5 text-stone-500 hover:text-stone-700 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2-Column Grid */}
        <div className="overflow-y-auto p-3.5 overscroll-contain">
          {filteredCategories.length === 0 ? (
            <div className="py-10 text-center text-stone-500 text-sm">
              ไม่พบหมวดหมู่ที่ตรงกับ &quot;{searchTerm}&quot;
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {filteredCategories.map((cat) => (
                <ModalCategoryTile
                  key={cat.id || cat.type}
                  category={cat}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};

export default CategoriesPreviewModal;
