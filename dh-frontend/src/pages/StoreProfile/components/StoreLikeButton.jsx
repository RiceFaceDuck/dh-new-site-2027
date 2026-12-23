import React from 'react';
import { Heart } from 'lucide-react';

/**
 * ปุ่มกดถูกใจหน้าร้านค้าพาร์ทเนอร์ (Unified Interactive Pill)
 */
const StoreLikeButton = ({
  likeCount = 0,
  isLiked = false,
  isLiking = false,
  onToggleLike,
  className = ''
}) => {
  const formattedLikes = Number(likeCount || 0).toLocaleString('th-TH');

  return (
    <button
      type="button"
      onClick={onToggleLike}
      disabled={isLiking}
      title={isLiked ? 'ยกเลิกถูกใจร้านค้านี้' : 'กดถูกใจร้านค้านี้'}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer select-none tabular-nums active:scale-[0.98] disabled:opacity-60 shadow-2xs ${
        isLiked
          ? 'bg-rose-50 border-rose-300 text-rose-700'
          : 'bg-white/95 border-[#1C1917]/15 text-[#14171C] hover:border-[#EA580C]/50 hover:text-[#9A3412]'
      } ${className}`}
    >
      <Heart
        size={14}
        className={`shrink-0 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-stone-500'}`}
        aria-hidden="true"
      />
      <span>
        ถูกใจ <strong className="font-semibold">{formattedLikes}</strong>
      </span>
    </button>
  );
};

export default React.memo(StoreLikeButton);
