import { Plus, Search, Database, Loader2, Video } from 'lucide-react';
import { GUIDE_CATEGORIES, extractYouTubeVideoId } from '../../../../utils/guideCopyGuard';

export default function GuidesListSidebar({
  guides = [],
  totalCount = 0,
  counts = { total: 0, published: 0, draft: 0 },
  selectedSlug,
  isNew,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onSelectGuide,
  onCreateNew,
  onSeedDefaults,
  isSeeding
}) {
  return (
    <aside className="w-full lg:w-80 xl:w-88 shrink-0 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col overflow-hidden">
      {/* Top Actions */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5 bg-slate-50/70">
        <button
          type="button"
          onClick={onCreateNew}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
        >
          <Plus size={15} />
          <span>สร้างบทความใหม่</span>
        </button>

        {totalCount < 6 && (
          <button
            type="button"
            disabled={isSeeding}
            onClick={onSeedDefaults}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSeeding ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
            <span>Seed บทความเริ่มต้น (6 เรื่อง)</span>
          </button>
        )}

        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ค้นหาชื่อเรื่อง หรือ slug..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:border-blue-500"
          />
        </div>

        {/* Status Tabs */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg text-[11px] font-bold">
          {[
            { id: 'all', label: `ทั้งหมด (${counts.total})` },
            { id: 'published', label: `เผยแพร่ (${counts.published})` },
            { id: 'draft', label: `ร่าง (${counts.draft})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onStatusFilterChange(tab.id)}
              className={`py-1.5 px-1 rounded-md transition-colors cursor-pointer truncate ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category Dropdown */}
        <select
          value={categoryFilter}
          onChange={(e) => onCategoryFilterChange(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-hidden focus:border-blue-500"
        >
          {GUIDE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              หมวด: {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Guide List */}
      <div className="divide-y divide-slate-100 max-h-[60vh] lg:max-h-[68vh] overflow-y-auto custom-scrollbar">
        {guides.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 space-y-2">
            <p className="font-semibold text-slate-600">ไม่พบบทความ</p>
            <p>กด &ldquo;Seed บทความเริ่มต้น&rdquo; หรือ &ldquo;สร้างบทความใหม่&rdquo; เพื่อเริ่มต้น</p>
          </div>
        ) : (
          guides.map((guide) => {
            const isSelected = !isNew && selectedSlug === guide.slug;
            const isPublished = guide.status === 'published';
            const hasVideo = Boolean(extractYouTubeVideoId(guide.youtubeUrl));

            return (
              <button
                key={guide.slug}
                type="button"
                onClick={() => onSelectGuide(guide)}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                  isSelected
                    ? 'bg-blue-50/80 border-l-4 border-l-blue-600'
                    : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                      isPublished
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {isPublished ? 'เผยแพร่แล้ว' : 'ฉบับร่าง'}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    {hasVideo && <Video size={12} className="text-rose-500" />}
                    <span>{guide.categoryLabel}</span>
                  </div>
                </div>

                <h3 className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug">
                  {guide.title || '(ยังไม่มีชื่อเรื่อง)'}
                </h3>

                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span className="truncate">/guides/{guide.slug}</span>
                  <span className="shrink-0 ml-2">{guide.updatedAt}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
