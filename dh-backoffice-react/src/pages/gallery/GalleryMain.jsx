import { useRef } from 'react';
import {
  Search,
  Upload,
  Layers,
  AlertCircle,
  Image as ImageIcon,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

import ImageCard from '../../components/gallery/ImageCard';
import InspectionBay from '../../components/gallery/InspectionBay';
import UploadModal from '../../components/gallery/UploadModal';
import { useGalleryImages } from './hooks/useGalleryImages';

export default function GalleryMain() {
  const scrollContainerRef = useRef(null);
  const {
    isLoading,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    currentPage,
    setCurrentPage,
    totalPages,
    totalCount,
    paginatedImages,
    pageSize,
    compareList,
    showUpload,
    setShowUpload,
    showInspection,
    setShowInspection,
    addToCompare,
    removeFromCompare,
    clearCompare,
    handleNewUpload,
    refresh,
  } = useGalleryImages();

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const rangeStart = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, totalCount);

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] md:h-full animate-in fade-in duration-500 bg-dh-base gap-1 p-1 md:gap-1.5 md:p-1.5 text-dh-main overflow-hidden">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 dh-header-gradient px-3 md:px-4 py-2 shrink-0 z-20 shadow-[0_2px_15px_-5px_rgba(0,0,0,0.3)] border-b border-dh-border relative transition-colors duration-300">
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-10 h-10 bg-white/10 backdrop-blur-xs rounded-lg flex items-center justify-center text-white border border-white/20 shrink-0 shadow-xs">
            <Layers size={20} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight leading-none text-white">Visual Analytics Hub</h1>
            <p className="text-slate-300 text-[10px] mt-0.5 font-bold">ศูนย์บัญชาการสินทรัพย์ดิจิทัล</p>
          </div>
        </div>

        <div className="flex-1 w-full flex flex-wrap items-center gap-3 relative z-10">
          <div className="relative group flex-1 md:flex-none md:min-w-[300px]">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 group-focus-within:text-cyan-500 transition-colors z-10">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="ค้นหาจักรวาลภาพ... (SKU, ชื่อ, Tags, คำอธิบาย)"
              className="pl-9 pr-4 py-2 h-[36px] bg-white border border-slate-200 rounded-md w-full outline-hidden focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-all font-medium text-xs text-slate-900 placeholder:text-slate-400 shadow-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex bg-white/10 border border-white/20 p-0.5 rounded-md backdrop-blur-xs h-[36px]">
            <button
              onClick={() => setFilterType('ALL')}
              className={`px-3 py-1 text-xs font-semibold rounded-sm transition-all ${
                filterType === 'ALL' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-300 hover:text-white'
              }`}
            >
              ทั้งหมด
            </button>
            <button
              onClick={() => setFilterType('ORPHAN')}
              className={`px-3 py-1 text-xs font-semibold rounded-sm transition-all flex items-center gap-1 ${
                filterType === 'ORPHAN' ? 'bg-red-500 shadow-sm text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <AlertCircle size={12} /> ภาพกำพร้า
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {compareList.length > 0 && (
            <button
              onClick={() => setShowInspection(true)}
              className="relative px-3 py-2 bg-white/10 border border-cyan-400/50 text-cyan-300 rounded-md font-bold text-xs flex items-center gap-2 hover:bg-white/20 transition-colors backdrop-blur-xs h-[36px]"
            >
              <Eye size={14} />
              <span className="hidden sm:inline">แท่นเปรียบเทียบ</span>
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-[10px] shadow-md">
                {compareList.length}
              </span>
            </button>
          )}

          <button
            onClick={refresh}
            disabled={isLoading}
            className="w-[36px] h-[36px] flex items-center justify-center bg-white/10 border border-white/20 hover:bg-white/20 text-white rounded-md transition-colors backdrop-blur-xs shadow-xs disabled:opacity-50"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin text-cyan-300' : ''} />
          </button>

          <button
            onClick={() => setShowUpload(true)}
            className="bg-cyan-600 text-white h-[36px] px-4 rounded-md hover:bg-cyan-500 transition-all font-bold shadow-lg active:scale-95 text-xs ring-1 ring-cyan-400/50 flex items-center gap-2 shrink-0"
          >
            <Upload size={14} strokeWidth={2.5} />
            <span className="hidden sm:inline">อัพโหลดภาพ</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-h-0 relative bg-white border border-dh-border">
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-6 transition-all duration-300 custom-scrollbar">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-(--dh-text-muted)">
              <RefreshCw size={40} className="mb-4 animate-spin text-(--dh-accent)" />
              <p className="text-sm font-medium">กำลังโหลดและจัดเรียงสินทรัพย์ดิจิทัล...</p>
            </div>
          ) : totalCount === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-(--dh-text-muted)">
              <ImageIcon size={64} className="mb-4 opacity-20" />
              <p className="text-lg font-medium">ไม่พบสินทรัพย์ดิจิทัลในระบบ</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
              {paginatedImages.map((img) => (
                <ImageCard
                  key={img.id}
                  image={img}
                  onCompare={addToCompare}
                  isComparing={compareList.some((c) => c.id === img.id)}
                />
              ))}
            </div>
          )}
        </div>

        {!isLoading && totalCount > 0 && (
          <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-t border-dh-border text-xs text-slate-600">
            <span className="font-medium">
              แสดง {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()} จาก {totalCount.toLocaleString()} ภาพ (เรียงตาม SKU)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 font-semibold text-slate-700 transition-colors"
              >
                <ChevronLeft size={14} />
                ก่อนหน้า
              </button>
              <span className="px-2 font-bold text-slate-800">
                หน้า {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 font-semibold text-slate-700 transition-colors"
              >
                ถัดไป
                <ChevronRight size={14} />
              </button>
            </div>
          </footer>
        )}

        {showInspection && (
          <div className="absolute inset-0 z-40 bg-(--dh-bg-base) flex flex-col shadow-2xl animate-in slide-in-from-bottom-10 fade-in duration-300">
            <InspectionBay
              images={compareList}
              onRemove={removeFromCompare}
              onClear={clearCompare}
              onClose={() => setShowInspection(false)}
            />
          </div>
        )}
      </main>

      <UploadModal
        isOpen={showUpload}
        onClose={() => setShowUpload(false)}
        onUpload={handleNewUpload}
      />
    </div>
  );
}
