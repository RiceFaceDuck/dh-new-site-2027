import { useState, useEffect, useCallback, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Accessible native <dialog> lightbox for Gallery & Review photos.
 */
const GalleryLightbox = ({ images = [], initialIndex = 0, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [touchStartX, setTouchStartX] = useState(null);
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  const total = images.length;

  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex]);

  const handlePrev = useCallback(
    (e) => {
      if (e) e.stopPropagation();
      setCurrentIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
    },
    [total]
  );

  const handleNext = useCallback(
    (e) => {
      if (e) e.stopPropagation();
      setCurrentIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
    },
    [total]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // ignore if already open
      }
    }

    const handleCancel = (e) => {
      e.preventDefault();
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };

    dialog.addEventListener('cancel', handleCancel);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      window.removeEventListener('keydown', handleKeyDown);
      if (dialog.open) dialog.close();
    };
  }, [onClose, handlePrev, handleNext]);

  const isOutsideDialogContent = (e, targetEl) => {
    if (!targetEl) return false;
    const rect = targetEl.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handleTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    setTouchStartX(null);
  };

  if (!images || total === 0) return null;

  return (
    <>
      <style>{`
        dialog.store-gallery-lightbox:modal {
          overscroll-behavior: contain;
          max-width: none;
          max-height: none;
        }
        dialog.store-gallery-lightbox::backdrop {
          background: rgba(15, 17, 22, 0.92);
          overflow: hidden;
          overscroll-behavior: contain;
        }
      `}</style>
      <dialog
        ref={dialogRef}
        aria-label={`ดูภาพขยาย รูปที่ ${currentIndex + 1} จาก ${total}`}
        onPointerDown={(e) => {
          pressedOutsideRef.current = e.target === dialogRef.current;
        }}
        onPointerUp={(e) => {
          if (
            pressedOutsideRef.current &&
            (e.target === dialogRef.current || isOutsideDialogContent(e, dialogRef.current))
          ) {
            onClose();
          }
          pressedOutsideRef.current = false;
        }}
        className="store-gallery-lightbox m-0 w-screen h-dvh bg-transparent p-4 sm:p-6 flex flex-col justify-between select-none"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between text-white w-full max-w-7xl mx-auto">
          <span className="bg-white/15 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-heading font-medium tracking-wide">
            รูปที่ {currentIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="ปิดหน้าต่างดูภาพ"
            className="min-w-[44px] min-h-[44px] bg-white/15 hover:bg-[#EA580C] active:scale-95 rounded-full transition-colors text-white cursor-pointer flex items-center justify-center"
          >
            <X size={22} />
          </button>
        </div>

        {/* Main Image Area */}
        <div
          className="flex-1 flex items-center justify-center relative w-full max-w-7xl mx-auto my-2 overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="ภาพก่อนหน้า"
              className="absolute left-1 sm:left-4 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/55 hover:bg-[#EA580C] text-white transition-colors active:scale-95 cursor-pointer flex items-center justify-center shadow-lg"
            >
              <ChevronLeft size={26} />
            </button>
          )}

          <div className="relative max-w-full max-h-[75vh] flex items-center justify-center p-2">
            <img
              key={currentIndex}
              src={images[currentIndex]}
              alt={`ภาพผลงาน ${currentIndex + 1}`}
              className="max-w-[90vw] max-h-[75vh] w-auto h-auto object-contain rounded-[10px] shadow-2xl"
            />
          </div>

          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="ภาพถัดไป"
              className="absolute right-1 sm:right-4 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/55 hover:bg-[#EA580C] text-white transition-colors active:scale-95 cursor-pointer flex items-center justify-center shadow-lg"
            >
              <ChevronRight size={26} />
            </button>
          )}
        </div>

        {/* Thumbnails Strip */}
        {total > 1 && (
          <div className="w-full max-w-4xl mx-auto overflow-x-auto py-2 flex items-center justify-center">
            <div className="flex gap-2 px-2 overflow-x-auto max-w-full py-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`เลือกภาพที่ ${idx + 1}`}
                  className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 transition-all cursor-pointer border-2 ${
                    idx === currentIndex
                      ? 'border-[#EA580C] scale-105 shadow-md'
                      : 'border-white/25 opacity-60 hover:opacity-100 hover:border-white/70'
                  }`}
                >
                  <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
};

export default GalleryLightbox;
