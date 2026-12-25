import { Link } from 'react-router-dom';
import {
  Heart,
  MessageSquare,
  Share2,
  Flag,
  Pin,
  CheckCircle2,
  Video,
  Wrench,
  Store
} from 'lucide-react';
import { getCategoryMeta, extractYouTubeVideoId, formatRelativeThaiDate } from '../../../utils/communitySchema';
import CommunityStructuredSpecs from './CommunityStructuredSpecs';

const CommunityPostCard = ({
  post,
  basePath = '/community',
  isLiked = false,
  onToggleLike,
  onShare,
  onOpenReport
}) => {
  const category = getCategoryMeta(post.categoryId);
  const youtubeId = extractYouTubeVideoId(post.youtubeUrl);
  const detailPath = `${basePath}/${encodeURIComponent(post.id)}`;
  const images = Array.isArray(post.images) ? post.images.slice(0, 4) : [];

  const authorInitial = String(post.authorName || 'DH').trim().charAt(0).toUpperCase();

  return (
    <article className="bg-white border border-slate-200 hover:border-[#C2410C]/60 rounded-md p-4 sm:p-5 space-y-3.5 shadow-2xs transition-colors">
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {post.authorAvatar ? (
            <img
              src={post.authorAvatar}
              alt={post.authorName}
              loading="lazy"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#1C1917] text-white font-heading font-bold text-xs flex items-center justify-center shrink-0">
              {authorInitial}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {post.authorPartnerId ? (
                <Link
                  to={`/store/${encodeURIComponent(post.authorPartnerId)}`}
                  className="font-heading text-xs sm:text-sm font-bold text-[#1C1917] hover:text-[#C2410C] truncate transition-colors inline-flex items-center gap-1"
                >
                  <Store size={13} className="text-stone-400 shrink-0" />
                  <span>{post.authorName}</span>
                </Link>
              ) : (
                <span className="font-heading text-xs sm:text-sm font-bold text-[#1C1917] truncate">
                  {post.authorName}
                </span>
              )}

              {post.authorRole === 'partner' && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                  <CheckCircle2 size={11} />
                  <span>ร้านพาร์ทเนอร์</span>
                </span>
              )}

              {post.authorRole === 'admin' && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-slate-100 text-[#1C1917] border border-slate-200 text-[10px] font-semibold">
                  <CheckCircle2 size={11} className="text-[#C2410C]" />
                  <span>ทีมเทคนิค DH</span>
                </span>
              )}
            </div>

            <p className="text-[11px] text-stone-500">
              {formatRelativeThaiDate(post.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {post.isPinned && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 text-[#1C1917] border border-slate-200 text-[11px] font-semibold">
              <Pin size={11} className="text-[#C2410C]" />
              <span>ปักหมุด</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 text-[#9A3412] border border-orange-200 text-[11px] font-semibold">
            <Wrench size={11} />
            <span>{category.label}</span>
          </span>
        </div>
      </div>

      {/* Title & Summary */}
      <div className="space-y-1.5">
        <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
          <Link to={detailPath} className="hover:text-[#C2410C] transition-colors">
            {post.title}
          </Link>
        </h2>

        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-3">
          {post.summary}
        </p>
      </div>

      {/* Structured Specs Box */}
      <CommunityStructuredSpecs post={post} compact />

      {/* Media Preview Strip */}
      {(images.length > 0 || youtubeId) && (
        <div className="space-y-2">
          {images.length > 0 && (
            <Link to={detailPath} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {images.map((src, idx) => (
                <div
                  key={idx}
                  className="aspect-video overflow-hidden rounded-md border border-slate-200 bg-stone-100"
                >
                  <img
                    src={src}
                    alt={`${post.title} รูปที่ ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </Link>
          )}

          {youtubeId && (
            <Link
              to={detailPath}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF9F7] border border-slate-200 hover:border-[#C2410C] text-xs font-medium text-stone-700 hover:text-[#9A3412] transition-colors"
            >
              <Video size={13} className="text-[#C2410C]" />
              <span>แนบคลิปวิดีโอ YouTube — กดดูในโพสต์</span>
            </Link>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onToggleLike?.(post.id)}
            aria-pressed={isLiked}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
              isLiked
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-stone-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Heart size={14} className={isLiked ? 'fill-rose-600 text-rose-600' : 'text-stone-500'} />
            <span className="tabular-nums">{Number(post.likesCount || 0)}</span>
          </button>

          <Link
            to={`${detailPath}#comments`}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-semibold text-stone-700 transition-colors"
          >
            <MessageSquare size={14} className="text-stone-500" />
            <span className="tabular-nums">{Number(post.commentsCount || 0)}</span>
            <span className="hidden sm:inline">ความเห็น</span>
          </Link>

          <button
            type="button"
            onClick={() => onShare?.(post)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
          >
            <Share2 size={14} className="text-stone-500" />
            <span>แชร์</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenReport?.(post)}
          aria-label={`รายงานโพสต์ ${post.title}`}
          className="inline-flex items-center gap-1 min-h-[36px] px-2 rounded-md text-xs text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <Flag size={13} />
          <span>รีพอร์ต</span>
        </button>
      </div>
    </article>
  );
};

export default CommunityPostCard;
