import React from 'react';
import { Heart } from 'lucide-react';

/**
 * ปุ่มกดถูกใจหน้าร้านค้าพาร์ทเนอร์ (Unified Interactive Pill)
 * เข้าชุดกับ StoreViewBadge และดีไซน์ระบบใหม่ของ DH-Servicehub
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
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-all duration-150 cursor-pointer select-none tabular-nums active:scale-[0.97] disabled:opacity-60 ${
        isLiked
          ? 'bg-rose-50 border-rose-300 text-rose-600'
          : 'bg-white border-slate-300 text-slate-700 hover:border-rose-400 hover:text-rose-600'
      } ${className}`}
    >
      <Heart
        size={14}
        className={`shrink-0 transition-transform ${
          isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
        }`}
      />
      <span>
        ถูกใจ <strong className="font-semibold">{formattedLikes}</strong>
      </span>
    </button>
  );
};

export default React.memo(StoreLikeButton);
