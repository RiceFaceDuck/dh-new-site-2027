import { useState } from 'react';
import { Star, MessageCircle, Loader2, Send, ThumbsUp, Sparkles, X } from 'lucide-react';
import { useProductReviews } from '../../hooks/useProductReviews';
import useInView from '../../../hooks/useInView';

const StarDisplay = ({ val }) => (
  <div className="flex gap-0.5" aria-label={`คะแนน ${val} จาก 5`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        size={13}
        className={star <= val ? 'text-amber-500 fill-amber-400' : 'text-stone-300'}
      />
    ))}
  </div>
);

export default function ProductPreviewReviews({
  productId,
  reviewCount = 0,
  averageRating = 0
}) {
  const [inViewRef, inView] = useInView({ rootMargin: '200px 0px' });
  const [lightboxImage, setLightboxImage] = useState(null);

  const {
    currentUser,
    comments,
    hasMore,
    loading,
    rating,
    setRating,
    hoverRating,
    setHoverRating,
    reviewText,
    setReviewText,
    imagePreview,
    isCompressing,
    handleImageSelect,
    handleRemoveImage,
    handleQuickReview,
    quickReviews,
    submitting,
    loadMore,
    handleSubmit,
    handleLike
  } = useProductReviews(productId, reviewCount, inView);

  return (
    <div
      ref={inViewRef}
      className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 lg:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)] flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4 pb-1">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-md bg-white text-[#EA580C] border border-[#D8D2C8] flex items-center justify-center shrink-0">
            <MessageCircle size={17} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-bold text-[#1C1917] text-sm md:text-base leading-tight">
                ความคิดเห็นและรีวิว
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-heading font-semibold rounded-full bg-white text-[#1C1917] border border-[#D8D2C8] leading-none">
                {reviewCount}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              {reviewCount > 0 ? (
                <>
                  <StarDisplay val={Math.round(averageRating)} />
                  <span className="font-heading text-xs font-semibold text-[#1C1917]">
                    {Number(averageRating || 0).toFixed(1)}{' '}
                    <span className="text-stone-400 font-normal">/ 5.0</span>
                  </span>
                </>
              ) : (
                <p className="text-[11px] text-stone-500">
                  ยังไม่มีรีวิว ร่วมแชร์ประสบการณ์เป็นคนแรก
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Review Input Form */}
      <form onSubmit={handleSubmit} className="mb-5">
        <div className="flex items-start gap-3">
          <img
            src={
              currentUser?.photoURL ||
              `https://ui-avatars.com/api/?name=${currentUser?.displayName || 'U'}&background=23272E&color=fff`
            }
            alt="โปรไฟล์ผู้ใช้"
            className="w-9 h-9 rounded-full border border-[#D8D2C8] shrink-0 mt-1"
            loading="lazy"
          />
          <div className="flex-1 min-w-0">
            {/* Star Rating Selector */}
            <div className="flex flex-wrap items-center gap-0.5 mb-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  aria-label={`ให้คะแนน ${star} ดาว`}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-sm cursor-pointer"
                >
                  <Star
                    size={19}
                    className={`transition-colors ${
                      (hoverRating || rating) >= star
                        ? 'text-amber-500 fill-amber-400'
                        : 'text-stone-300 hover:text-amber-400'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-heading text-stone-500 ml-1">
                {rating === 5
                  ? 'ยอดเยี่ยมมาก'
                  : rating === 4
                    ? 'ดีมาก'
                    : rating === 3
                      ? 'พอใช้'
                      : rating === 2
                        ? 'ควรปรับปรุง'
                        : 'แย่มาก'}
              </span>
            </div>

            {/* Quick Reviews Chips */}
            {quickReviews && quickReviews.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                <span className="text-[11px] font-heading text-stone-500 mr-0.5">
                  เลือกคำด่วน:
                </span>
                {quickReviews.map((phrase, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickReview(phrase)}
                    className="text-xs px-2.5 py-1 rounded-full bg-white hover:bg-[#FFF4ED] hover:text-[#9A3412] hover:border-[#FDBA74] border border-[#D8D2C8] text-[#1C1917] transition-colors cursor-pointer font-heading"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            )}

            {/* Textarea Box */}
            <div className="bg-[#F4F1EB] rounded-[10px] p-3 shadow-[inset_0_1px_2px_rgba(28,25,23,0.05)]">
              <div className="bg-white rounded-md border border-[#E5DFD5] focus-within:border-[#EA580C] p-3">
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder={
                    currentUser
                      ? 'แบ่งปันประสบการณ์การใช้งานสินค้านี้...'
                      : 'กรุณาเข้าสู่ระบบเพื่อเขียนรีวิวสินค้า...'
                  }
                  disabled={submitting || !currentUser}
                  className="w-full bg-transparent border-none focus:outline-hidden resize-none h-20 text-sm text-[#1C1917] placeholder-stone-400 p-0 leading-relaxed disabled:opacity-50"
                />

                <div className="flex items-center justify-between pt-2 border-t border-[#F4F1EB] mt-1 gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    id="preview-review-image"
                    accept="image/*"
                    disabled={!currentUser || submitting}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleImageSelect(e.target.files[0]);
                        e.target.value = '';
                      }
                    }}
                  />
                  <label
                    htmlFor={currentUser ? 'preview-review-image' : undefined}
                    onClick={() => {
                      if (!currentUser) handleSubmit();
                    }}
                    className={`inline-flex items-center justify-center min-h-[36px] px-2.5 rounded-md bg-[#FAF9F7] hover:bg-[#F4F1EB] border border-[#D8D2C8] text-[#1C1917] text-xs font-heading font-medium cursor-pointer ${
                      !currentUser ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    title="แนบรูปภาพสินค้า"
                  >
                    {isCompressing ? (
                      <Loader2 size={14} className="animate-spin text-[#EA580C]" />
                    ) : (
                      <span>แนบรูป</span>
                    )}
                  </label>

                  {imagePreview && (
                    <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#FAF9F7] border border-[#D8D2C8] rounded-sm">
                      <img
                        src={imagePreview}
                        alt="ตัวอย่างรูปแนบ"
                        className="w-7 h-7 object-cover rounded-xs"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        aria-label="ลบรูปที่แนบ"
                        className="w-5 h-5 rounded-full bg-stone-200 hover:bg-rose-500 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || isCompressing || !currentUser || !reviewText.trim()}
                  className="min-h-[36px] px-4 bg-[#23272E] hover:bg-[#EA580C] text-white rounded-md font-heading text-xs sm:text-sm font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  <span>{submitting ? 'กำลังส่ง...' : 'ส่งรีวิว'}</span>
                </button>
              </div>
              </div>
            </div>

            {!currentUser && (
              <p className="text-xs text-[#9A3412] mt-2 font-medium">
                *กรุณาเข้าสู่ระบบก่อนถึงจะสามารถให้คะแนนและรีวิวสินค้าได้
              </p>
            )}
          </div>
        </div>
      </form>

      {/* Comments List */}
      <div className="flex flex-col gap-4 flex-1">
        {comments.length === 0 && !loading && (
          <div className="text-center text-stone-500 py-8 text-sm bg-white/70 rounded-md border border-dashed border-[#D8D2C8]">
            ยังไม่มีความคิดเห็นสำหรับสินค้านี้ เป็นคนแรกที่รีวิวเลยค่ะ
          </div>
        )}

        {comments.map((comment) => (
          <div
            key={comment.id}
            className="flex gap-3 p-3.5 rounded-md bg-white border border-[#E5DFD5]"
          >
            <div className="relative shrink-0">
              <img
                src={comment.userAvatar}
                alt={comment.userName}
                className="w-9 h-9 rounded-full object-contain border border-[#D8D2C8]"
                loading="lazy"
              />
              {comment.verified && (
                <div
                  className="absolute -bottom-0.5 -right-0.5 bg-emerald-600 text-white rounded-full p-0.5 border-2 border-white"
                  title="Verified Buyer"
                >
                  <Sparkles size={9} />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-heading font-bold text-sm text-[#1C1917]">
                    {comment.userName}
                  </span>
                  {comment.verified && (
                    <span className="text-[10px] font-heading font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-xs">
                      VERIFIED
                    </span>
                  )}
                </div>
                <span className="text-xs text-stone-400 shrink-0">
                  {comment.timeAgo || 'เมื่อสักครู่'}
                </span>
              </div>

              <StarDisplay val={comment.rating} />

              <p className="text-sm text-stone-700 leading-relaxed mt-1.5 break-words">
                {comment.text}
              </p>

              {comment.imageUrl && (
                <div className="mt-2">
                  <img
                    src={comment.imageUrl}
                    alt="รูปภาพรีวิว"
                    className="max-h-44 rounded-sm border border-[#D8D2C8] object-cover cursor-pointer hover:opacity-95"
                    onClick={() => setLightboxImage(comment.imageUrl)}
                    loading="lazy"
                  />
                </div>
              )}

              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleLike(comment.id, comment.likes, comment.hasLikedLocal)}
                  className={`min-h-[32px] px-2 rounded-sm inline-flex items-center gap-1.5 text-xs font-heading font-medium transition-colors cursor-pointer ${
                    comment.hasLikedLocal
                      ? 'text-[#C2410C] bg-[#FFF4ED]'
                      : 'text-stone-500 hover:text-[#1C1917]'
                  }`}
                >
                  <ThumbsUp size={13} />
                  <span>{comment.likes > 0 ? comment.likes : 'ถูกใจ'}</span>
                </button>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-center py-4">
            <Loader2 size={22} className="animate-spin text-[#EA580C]" />
          </div>
        )}

        {hasMore && (
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="w-full min-h-[44px] border border-[#D8D2C8] bg-white hover:bg-[#F4F1EB] rounded-md font-heading text-sm font-semibold text-[#1C1917] transition-colors cursor-pointer"
          >
            {loading ? 'กำลังโหลด...' : 'โหลดความคิดเห็นเพิ่มเติม'}
          </button>
        )}
      </div>

      {/* Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ดูรูปภาพรีวิวขนาดเต็ม"
          className="fixed inset-0 z-[9999] bg-black/85 flex items-center justify-center p-4 backdrop-blur-xs cursor-pointer"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <img
              src={lightboxImage}
              alt="รูปภาพรีวิวขนาดเต็ม"
              className="max-w-full max-h-[85vh] object-contain rounded-md shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="mt-3 min-h-[44px] px-4 rounded-full bg-white text-[#1C1917] font-heading text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X size={16} />
              <span>ปิดภาพ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
