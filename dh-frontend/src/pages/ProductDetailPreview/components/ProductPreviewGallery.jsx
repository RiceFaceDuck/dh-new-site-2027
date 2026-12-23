import { useState, useEffect, useMemo } from 'react';
import { Package, ZoomIn } from 'lucide-react';
import { getRenderableImageUrl, extractDriveId } from '../../../utils/imageUtils';
import { CategorySvgIcon, getCategoryMeta } from '../../Categories/utils/categoryIcons';
import ImageZoomModal from '../../../components/product/ImageZoomModal';

const MINERAL_ACCENTS = {
  cobalt: {
    dot: 'bg-[#214E87]',
    badgeBg: 'bg-[#EFF6FF]/95',
    badgeText: 'text-[#1E3A8A]',
    badgeBorder: 'border-[#BFDBFE]'
  },
  teal: {
    dot: 'bg-[#2B666B]',
    badgeBg: 'bg-[#F0FDFA]/95',
    badgeText: 'text-[#115E59]',
    badgeBorder: 'border-[#99F6E4]'
  },
  bronze: {
    dot: 'bg-[#9F5122]',
    badgeBg: 'bg-[#FFF7ED]/95',
    badgeText: 'text-[#9A3412]',
    badgeBorder: 'border-[#FED7AA]'
  },
  plum: {
    dot: 'bg-[#5D3D7B]',
    badgeBg: 'bg-[#FAF5FF]/95',
    badgeText: 'text-[#581C87]',
    badgeBorder: 'border-[#E9D5FF]'
  },
  obsidian: {
    dot: 'bg-[#272B33]',
    badgeBg: 'bg-[#F3F4F6]/95',
    badgeText: 'text-[#1F2937]',
    badgeBorder: 'border-[#D1D5DB]'
  },
  slate: {
    dot: 'bg-[#64748B]',
    badgeBg: 'bg-[#F8FAFC]/95',
    badgeText: 'text-[#334155]',
    badgeBorder: 'border-[#CBD5E1]'
  }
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
  other: 'slate'
};

const ThumbnailItem = ({ img, idx, isActive, productName, onSelect }) => {
  const [thumbSrc, setThumbSrc] = useState(() => getRenderableImageUrl(img, 240) || '');
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setThumbSrc(getRenderableImageUrl(img, 240) || '');
    setStep(0);
    setFailed(false);
  }, [img]);

  const handleThumbError = () => {
    const driveId = extractDriveId(img || thumbSrc);
    if (driveId && step === 0) {
      setStep(1);
      setThumbSrc(`https://drive.google.com/thumbnail?id=${driveId}&sz=w400`);
      return;
    }
    if (driveId && step === 1) {
      setStep(2);
      setThumbSrc(`https://drive.google.com/uc?export=view&id=${driveId}`);
      return;
    }
    setFailed(true);
  };

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`ดูรูปที่ ${idx + 1} ของ ${productName}`}
      aria-pressed={isActive}
      className={`shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-white p-1.5 transition-all cursor-pointer flex items-center justify-center ${
        isActive
          ? 'border-2 border-[#EA580C] shadow-xs ring-2 ring-[#EA580C]/15'
          : 'border border-[#D8D2C8] opacity-80 hover:opacity-100 hover:border-[#B2A899]'
      }`}
    >
      {failed || !thumbSrc ? (
        <Package size={20} className="text-stone-300" />
      ) : (
        <img
          loading="lazy"
          src={thumbSrc}
          alt={`${productName} รูปย่อ ${idx + 1}`}
          referrerPolicy="no-referrer"
          onError={handleThumbError}
          className="w-full h-full object-contain rounded-sm"
        />
      )}
    </button>
  );
};

export default function ProductPreviewGallery({
  product,
  imageUrl: defaultImageUrl,
  name,
  isOutOfStock,
  category
}) {
  const [activeImage, setActiveImage] = useState(null);
  const [heroSrc, setHeroSrc] = useState('');
  const [errorStep, setErrorStep] = useState(0);
  const [imageMissing, setImageMissing] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const finalImages = useMemo(() => {
    const rawImages =
      Array.isArray(product?.images) && product.images.length > 0
        ? product.images
        : defaultImageUrl
          ? [defaultImageUrl]
          : product?.imageurl || [];

    const imagesArray = Array.isArray(rawImages)
      ? rawImages
      : typeof rawImages === 'string' && rawImages.trim()
        ? rawImages.includes(',')
          ? rawImages.split(',').map((s) => s.trim()).filter(Boolean)
          : [rawImages.trim()]
        : [];

    const hiddenImagesKey = Object.keys(product || {}).find(
      (k) => k.toLowerCase() === 'hiddenimages'
    );
    const rawHidden = hiddenImagesKey ? product[hiddenImagesKey] || [] : [];
    const hiddenImages = Array.isArray(rawHidden)
      ? rawHidden.map((u) => String(u).trim())
      : [];

    return imagesArray.filter((img) => !hiddenImages.includes(String(img).trim()));
  }, [product, defaultImageUrl]);

  useEffect(() => {
    setActiveImage(null);
  }, [product?.id]);

  const currentImage = activeImage || (finalImages.length > 0 ? finalImages[0] : null);

  useEffect(() => {
    const resolved = currentImage ? getRenderableImageUrl(currentImage, 900) : '';
    setHeroSrc(resolved || '');
    setErrorStep(0);
    setImageMissing(!resolved);
  }, [currentImage]);

  const handleHeroError = () => {
    const driveId = extractDriveId(currentImage || heroSrc);
    if (driveId && errorStep === 0) {
      setErrorStep(1);
      setHeroSrc(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`);
      return;
    }
    if (driveId && errorStep === 1) {
      setErrorStep(2);
      setHeroSrc(`https://drive.google.com/uc?export=view&id=${driveId}`);
      return;
    }
    setImageMissing(true);
  };

  const displayCategory = typeof category === 'string' ? category.trim() : '';
  const { iconKey } = getCategoryMeta({ name: displayCategory, type: displayCategory });
  const accent = MINERAL_ACCENTS[ICON_TO_MINERAL[iconKey] || 'slate'];

  return (
    <div className="p-4 sm:p-6 lg:p-7 bg-linear-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#FAF8F5] flex flex-col">
      {/* Seamless Porcelain Photo Stage (No double outer border) */}
      <div className="relative w-full aspect-square rounded-[10px] overflow-hidden flex items-center justify-center group">
        {/* Category Dot Pill */}
        {displayCategory && (
          <span
            className={`absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 ${accent.badgeBg} ${accent.badgeText} border ${accent.badgeBorder} shadow-2xs text-xs font-semibold px-2.5 py-1 rounded-sm max-w-[60%] truncate pointer-events-none`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${accent.dot}`} />
            <span className="truncate">{displayCategory}</span>
          </span>
        )}

        {/* Calm UI Static Badge: ONLY shown when out of stock */}
        {isOutOfStock && (
          <div className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1.5 bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2.5 py-1 rounded-sm pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            <span className="font-heading text-xs font-semibold leading-none">สินค้าหมด</span>
          </div>
        )}

        {imageMissing || !heroSrc ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-stone-400 p-6 text-center bg-[#FAF8F5] rounded-[10px]">
            <div className="w-14 h-14 rounded-lg bg-white border border-[#D8D2C8] text-[#23272E] flex items-center justify-center shadow-2xs">
              {displayCategory ? (
                <CategorySvgIcon category={{ name: displayCategory, type: displayCategory }} />
              ) : (
                <Package size={28} strokeWidth={1.6} />
              )}
            </div>
            <span className="font-heading text-xs font-medium text-stone-500">
              ยังไม่มีรูปสินค้า
            </span>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              aria-label={`ขยายดูภาพ ${name}`}
              className="w-full h-full p-4 sm:p-6 flex items-center justify-center cursor-zoom-in focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#EA580C]"
            >
              <img
                src={heroSrc}
                alt={name || 'รูปสินค้า'}
                loading="eager"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onError={handleHeroError}
                className={`w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
                  isOutOfStock ? 'opacity-65 grayscale-[25%]' : ''
                }`}
              />
            </button>

            {/* Subtle Non-blocking Corner Watermark (span, NEVER h1) */}
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute bottom-2.5 left-2.5 text-[10px] font-mono tracking-wider text-stone-400/70 bg-white/80 px-1.5 py-0.5 rounded-xs"
            >
              DH-SERVICEHUB
            </span>

            {/* Crisp Zoom Trigger Button (>= 44px touch target) */}
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              aria-label="ขยายดูภาพขนาดเต็ม"
              title="ขยายดูภาพ"
              className="absolute bottom-2.5 right-2.5 z-20 min-w-[44px] min-h-[44px] px-3 rounded-lg bg-[#23272E]/85 hover:bg-[#EA580C] text-white backdrop-blur-xs shadow-sm inline-flex items-center justify-center gap-1.5 text-xs font-heading font-medium transition-colors cursor-pointer"
            >
              <ZoomIn size={15} />
              <span className="hidden sm:inline">ขยายภาพ</span>
            </button>
          </>
        )}
      </div>

      {/* Multi-Image Thumbnail Strip */}
      {finalImages.length > 1 && (
        <div
          className="mt-3 flex gap-2.5 overflow-x-auto pb-1"
          role="group"
          aria-label="รูปภาพเพิ่มเติมของสินค้า"
        >
          {finalImages.map((img, idx) => (
            <ThumbnailItem
              key={`${img}-${idx}`}
              img={img}
              idx={idx}
              isActive={currentImage === img}
              productName={name || 'สินค้า'}
              onSelect={() => setActiveImage(img)}
            />
          ))}
        </div>
      )}

      {/* Existing Zoom Lightbox Modal */}
      <ImageZoomModal
        images={finalImages}
        initialIndex={finalImages.indexOf(currentImage) >= 0 ? finalImages.indexOf(currentImage) : 0}
        isOpen={isZoomOpen}
        onClose={() => setIsZoomOpen(false)}
        productName={name}
      />
    </div>
  );
}
