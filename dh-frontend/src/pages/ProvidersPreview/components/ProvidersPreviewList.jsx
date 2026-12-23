import { ChevronLeft, ChevronRight, Search, MapPin, Star } from 'lucide-react';
import ProvidersPreviewCard from './ProvidersPreviewCard';

const ProvidersPreviewList = ({
  loading,
  visiblePartners,
  currentPage = 1,
  totalPages = 1,
  startIndex = 0,
  endIndex = 0,
  goToPage,
  nextPage,
  prevPage,
  totalCount = 0,
  userLocation = null,
  hasActiveFilter = false,
  activeServiceLabel = null,
  onResetFilters
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
        {[...Array(6)].map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-[10px] border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] p-3.5 flex flex-col gap-3 min-h-[210px]"
          >
            <div className="flex items-start gap-3">
              <div className="w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] rounded-lg bg-[#ECE9E2] shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 bg-[#ECE9E2] rounded-sm w-3/4" />
                <div className="h-3.5 bg-[#F4F1EB] rounded-sm w-1/2" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="h-3 bg-[#F4F1EB] rounded-sm w-full" />
              <div className="h-3 bg-[#F4F1EB] rounded-sm w-5/6" />
            </div>
            <div className="mt-auto h-10 bg-[#F4F1EB] rounded-[8px]" />
          </div>
        ))}
      </div>
    );
  }

  if (visiblePartners.length === 0) {
    return (
      <div className="bg-linear-to-b from-[#FFFFFF] to-[#FAF8F5] p-8 sm:p-10 rounded-[10px] text-center border border-dashed border-[#C6BEB2] mt-2">
        <div className="w-12 h-12 mx-auto mb-3 rounded-lg bg-[#FFF4ED] text-[#EA580C] border border-[#FDBA74]/60 flex items-center justify-center">
          <Search className="w-5 h-5" />
        </div>
        <h3 className="font-heading text-base font-bold text-[#1C1917] mb-1">
          ไม่พบร้านซ่อมที่ตรงกับเงื่อนไข
        </h3>
        <p className="text-sm text-stone-500 font-light mb-4">
          ลองเปลี่ยนคำค้นหา หรือล้างตัวกรองเพื่อดูร้านซ่อมที่เปิดให้บริการทั้งหมด
        </p>
        {hasActiveFilter && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] px-5 rounded-md bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold transition-colors cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Results Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 text-xs sm:text-[13px] text-stone-600">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            พบร้านซ่อม <strong className="font-heading font-semibold text-[#1C1917]">{totalCount}</strong> ร้าน
          </span>
          {totalCount > 0 && (
            <span className="text-stone-500">
              (แสดง {startIndex + 1} – {endIndex})
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11.5px] bg-[#FAF9F7] border border-[#D8D2C8] rounded-sm px-2 py-0.5 text-stone-700">
            {userLocation ? (
              <>
                <MapPin className="w-3 h-3 text-emerald-600" />
                <span>เรียงตามระยะทางใกล้สุด</span>
              </>
            ) : (
              <>
                <Star className="w-3 h-3 text-[#EA580C]" />
                <span>เรียงตามคะแนนแนะนำ</span>
              </>
            )}
          </span>
          {activeServiceLabel && (
            <span className="inline-flex items-center text-[11.5px] bg-[#FFF4ED] border border-[#FDBA74]/70 rounded-sm px-2 py-0.5 text-[#9A3412] font-medium">
              อาการ: {activeServiceLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilter && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[34px] px-2.5 rounded-md border border-[#D8D2C8] bg-[#FAF9F7] text-[#9A3412] text-xs font-medium hover:border-[#EA580C] hover:bg-[#FFF4ED] transition-colors cursor-pointer"
            >
              ล้างตัวกรอง
            </button>
          )}
          {totalPages > 1 && (
            <span className="font-heading text-xs font-semibold text-stone-700 bg-[#E5E0D8] px-2.5 py-1 rounded-sm">
              หน้า {currentPage} / {totalPages}
            </span>
          )}
        </div>
      </div>

      {/* Partner Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        {visiblePartners.map((partner) => (
          <ProvidersPreviewCard key={partner.id || partner.userId} partner={partner} />
        ))}
      </div>

      {/* Pagination Controls (Single-row compact on Mobile, Full page buttons on Tablet/PC) */}
      {totalPages > 1 && (
        <nav
          aria-label="เปลี่ยนหน้าผู้ให้บริการ"
          className="mt-6 pt-4 border-t border-[#D8D2C8] flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="text-xs text-stone-600 hidden sm:block">
            แสดง <strong className="font-heading text-[#1C1917]">{startIndex + 1} – {endIndex}</strong> จากทั้งหมด{' '}
            <strong className="font-heading text-[#1C1917]">{totalCount}</strong> รายการ
          </div>

          {/* Mobile Single-Row Pagination */}
          <div className="flex sm:hidden items-center justify-between w-full gap-2">
            <button
              type="button"
              onClick={prevPage}
              disabled={currentPage <= 1}
              className="min-h-[44px] px-3.5 text-xs font-heading font-semibold rounded-md border border-[#D8D2C8] bg-white text-[#1C1917] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft size={15} />
              <span>ย้อนกลับ</span>
            </button>

            <span className="font-heading text-xs font-semibold text-[#1C1917] bg-[#FAF9F7] border border-[#D8D2C8] px-3 py-2 rounded-md">
              หน้า {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={nextPage}
              disabled={currentPage >= totalPages}
              className="min-h-[44px] px-3.5 text-xs font-heading font-semibold rounded-md border border-[#D8D2C8] bg-white text-[#1C1917] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <span>ถัดไป</span>
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Tablet / Desktop Pagination */}
          <div className="hidden sm:flex items-center justify-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={prevPage}
              disabled={currentPage <= 1}
              className="min-h-[36px] px-3 text-xs font-heading font-semibold rounded-md border border-[#D8D2C8] bg-white text-[#1C1917] hover:border-[#EA580C] hover:text-[#C2410C] hover:bg-[#FFF4ED] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft size={15} />
              <span>ย้อนกลับ</span>
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => goToPage && goToPage(page)}
                  aria-current={page === currentPage ? 'page' : undefined}
                  className={`min-w-[36px] min-h-[36px] text-xs font-heading font-semibold rounded-md border transition-colors cursor-pointer ${
                    page === currentPage
                      ? 'bg-[#23272E] text-white border-[#23272E]'
                      : 'bg-white text-stone-700 border-[#D8D2C8] hover:border-[#EA580C] hover:text-[#C2410C] hover:bg-[#FFF4ED]'
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={nextPage}
              disabled={currentPage >= totalPages}
              className="min-h-[36px] px-3 text-xs font-heading font-semibold rounded-md border border-[#D8D2C8] bg-white text-[#1C1917] hover:border-[#EA580C] hover:text-[#C2410C] hover:bg-[#FFF4ED] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>ถัดไป</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};

export default ProvidersPreviewList;
