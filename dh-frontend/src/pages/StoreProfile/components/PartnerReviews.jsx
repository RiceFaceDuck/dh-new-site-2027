import React, { useState } from 'react';
import { formatDate } from 'dh-shared';
import { Star, Heart, MessageSquareReply, ImagePlus, X } from 'lucide-react';
import { usePartnerReviews } from '../hooks/usePartnerReviews';
import GalleryLightbox from './GalleryLightbox';

const StarRow = ({ count, size = 15 }) => (
  <div className="flex items-center gap-0.5" aria-hidden="true">
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        size={size}
        className={n <= count ? 'fill-amber-500 text-amber-500' : 'text-stone-300'}
      />
    ))}
  </div>
);

const PartnerReviews = ({ partnerId, ownerId, currentUser }) => {
  const [lightboxImage, setLightboxImage] = useState(null);

  const {
    reviews,
    newReview,
    setNewReview,
    rating,
    setRating,
    hoverRating,
    setHoverRating,
    isSubmitting,
    replyText,
    setReplyText,
    replyingTo,
    setReplyingTo,
    isOwner,
    avgRating,
    imagePreview,
    isCompressing,
    handleImageSelect,
    handleRemoveImage,
    handleQuickReview,
    quickReviews,
    handleSubmitReview,
    handleToggleHeart,
    handleSubmitReply
  } = usePartnerReviews(partnerId, ownerId, currentUser);

  return (
    <section
      aria-label="รีวิวและคะแนนจากลูกค้า"
      className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-5 border-b border-[#E5DFD5] gap-3">
        <h2 className="font-heading text-base sm:text-lg font-bold text-[#1C1917] flex items-center gap-2">
          <Star size={18} className="text-[#EA580C] fill-[#EA580C] shrink-0" />
          <span>รีวิวและคะแนนจากลูกค้า</span>
        </h2>

        {reviews.length > 0 && (
          <div className="inline-flex items-center gap-2 bg-[#F4F1EB] border border-[#E5DFD5] px-3 py-1.5 rounded-lg self-start sm:self-auto">
            <span className="font-heading text-lg font-bold text-[#9A3412] tabular-nums">
              {avgRating}
            </span>
            <StarRow count={Math.round(Number(avgRating))} size={15} />
            <span className="text-xs font-medium text-stone-600 tabular-nums">
              ({reviews.length} รีวิว)
            </span>
          </div>
        )}
      </div>

      {/* Review Form */}
      {currentUser && !isOwner && (
        <form onSubmit={handleSubmitReview} className="mb-6">
          <div className="flex items-start gap-3">
            <img
              src={
                currentUser.photoURL ||
                'https://images.unsplash.com/photo-1511367461989-f85a21fda167?w=100&h=100&fit=crop'
              }
              alt="โปรไฟล์ผู้รีวิว"
              className="w-10 h-10 rounded-full border border-[#D8D2C8] shrink-0 mt-1 object-cover"
              loading="lazy"
            />
            <div className="flex-1 min-w-0">
              {/* Star Rating */}
              <div className="flex items-center gap-1 mb-2.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`ให้ ${star} ดาว`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md hover:bg-[#F4F1EB] transition-colors cursor-pointer"
                  >
                    <Star
                      size={20}
                      className={
                        (hoverRating || rating) >= star
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-stone-300'
                      }
                    />
                  </button>
                ))}
                <span className="text-xs text-stone-500 font-medium ml-1">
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

              {/* Quick Reviews */}
              {quickReviews && quickReviews.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <span className="text-[11px] text-stone-500 font-medium mr-1">
                    เลือกคำด่วน:
                  </span>
                  {quickReviews.map((phrase, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleQuickReview(phrase)}
                      className="text-xs px-2.5 py-1.5 min-h-[36px] rounded-full bg-[#FAF9F7] hover:bg-[#FFF4ED] hover:text-[#9A3412] hover:border-[#EA580C]/45 border border-[#D8D2C8] text-stone-700 transition-colors cursor-pointer font-medium select-none"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              )}

              {/* Recessed Input Well */}
              <div className="bg-[#F4F1EB] rounded-[10px] border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] focus-within:border-[#EA580C] p-3.5">
                <textarea
                  value={newReview}
                  onChange={(e) => setNewReview(e.target.value)}
                  placeholder="แบ่งปันประสบการณ์การใช้บริการของคุณกับร้านนี้..."
                  className="w-full bg-transparent border-none focus:outline-hidden focus:ring-0 resize-none h-20 text-[#1C1917] placeholder-stone-400 p-0 text-sm leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E5DFD5] mt-2">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="file"
                      id="partner-review-image"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleImageSelect(e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />

                    <label
                      htmlFor="partner-review-image"
                      className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-h-[38px] px-3 rounded-lg bg-white hover:bg-[#FAF9F7] border border-[#D8D2C8] text-[#1C1917] text-xs font-medium cursor-pointer transition-colors"
                      title="แนบรูปภาพรีวิว (บีบอัดขนาดอัตโนมัติ)"
                    >
                      <ImagePlus size={16} className="text-[#EA580C] shrink-0" />
                      <span>{isCompressing ? 'กำลังย่อภาพ...' : 'แนบรูป'}</span>
                    </label>

                    {imagePreview && (
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-[#D8D2C8] rounded-md">
                        <img
                          src={imagePreview}
                          alt="ตัวอย่างรูปที่แนบ"
                          className="w-7 h-7 object-cover rounded-xs"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          aria-label="ยกเลิกรูปภาพ"
                          className="min-w-[28px] min-h-[28px] rounded-full bg-stone-100 hover:bg-rose-500 hover:text-white text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {newReview.length > 0 && (
                      <span className="text-[11px] text-stone-500 tabular-nums">
                        {newReview.length} ตัวอักษร
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmitting || isCompressing || !newReview.trim()}
                      className="min-h-[44px] sm:min-h-[38px] px-5 rounded-lg bg-linear-to-b from-[#F06524] to-[#DC4C0B] hover:from-[#F97316] hover:to-[#C2410C] text-white font-heading text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-xs"
                    >
                      {isSubmitting ? 'กำลังส่ง...' : 'ส่งรีวิว'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Empty State */}
      {reviews.length === 0 && (
        <div className="text-center py-8 px-4 bg-[#F4F1EB] rounded-[8px] border border-[#E5DFD5] shadow-[inset_0_1px_2px_rgba(28,25,23,0.05)]">
          <p className="font-heading text-sm font-semibold text-[#1C1917] mb-1">
            ยังไม่มีรีวิวสำหรับร้านค้านี้
          </p>
          <p className="text-xs sm:text-[13px] text-stone-600">
            {currentUser
              ? 'ร่วมแบ่งปันประสบการณ์การใช้บริการด้านบนได้เลยครับ'
              : 'เข้าสู่ระบบเพื่อเป็นคนแรกที่เขียนรีวิวร้านนี้'}
          </p>
        </div>
      )}

      {/* Reviews List */}
      {reviews.length > 0 && (
        <div className="space-y-4">
          {reviews.map((review) => (
            <article key={review.id} className="flex gap-3 sm:gap-3.5 items-start">
              <img
                src={review.userPhoto}
                alt={review.userName}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-[#D8D2C8] bg-white object-cover shrink-0"
                loading="lazy"
              />
              <div className="flex-1 min-w-0">
                <div className="bg-[#F4F1EB] border border-[#E5DFD5] rounded-[10px] p-4 relative">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleToggleHeart(review.id, review.ownerLiked)}
                      aria-label={review.ownerLiked ? 'เลิกถูกใจ' : 'ถูกใจรีวิวนี้'}
                      className="absolute top-3 right-3 min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                    >
                      <Heart
                        size={18}
                        className={
                          review.ownerLiked
                            ? 'text-rose-500 fill-rose-500'
                            : 'text-stone-400 hover:text-rose-500'
                        }
                      />
                    </button>
                  )}

                  {!isOwner && review.ownerLiked && (
                    <div className="inline-flex items-center gap-1 text-rose-700 text-[11px] font-medium bg-white border border-rose-200 px-2 py-0.5 rounded-full mb-2">
                      <Heart size={11} className="fill-rose-500 text-rose-500" />
                      <span>เจ้าของร้านถูกใจสิ่งนี้</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1.5 pr-10">
                    <h4 className="font-heading text-sm font-bold text-[#1C1917]">
                      {review.userName}
                    </h4>
                    <span className="text-xs text-stone-500">· {formatDate(review.createdAt)}</span>
                  </div>

                  <div className="mb-2">
                    <StarRow count={review.rating || 0} size={14} />
                  </div>

                  <p className="text-sm text-stone-700 leading-relaxed break-words">
                    {review.comment}
                  </p>

                  {review.imageUrl && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setLightboxImage(review.imageUrl)}
                        className="inline-block rounded-lg overflow-hidden border border-[#D8D2C8] bg-white cursor-pointer"
                      >
                        <img
                          src={review.imageUrl}
                          alt="รูปภาพประกอบรีวิว"
                          className="max-h-44 sm:max-h-52 object-cover hover:opacity-95 transition-opacity"
                          loading="lazy"
                        />
                      </button>
                    </div>
                  )}

                  {isOwner && !review.ownerReply && replyingTo !== review.id && (
                    <button
                      type="button"
                      onClick={() => setReplyingTo(review.id)}
                      className="mt-3 inline-flex items-center gap-1.5 min-h-[36px] text-xs font-heading font-semibold text-[#9A3412] hover:text-[#EA580C] cursor-pointer"
                    >
                      <MessageSquareReply size={14} />
                      <span>ตอบกลับในฐานะเจ้าของร้าน</span>
                    </button>
                  )}
                </div>

                {/* Reply Input Form */}
                {replyingTo === review.id && (
                  <div className="mt-2.5 ml-4 flex flex-wrap sm:flex-nowrap gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="พิมพ์ข้อความตอบกลับ..."
                      className="flex-1 min-w-0 min-h-[44px] bg-white border border-[#D8D2C8] rounded-lg px-3 text-sm text-[#1C1917] focus:outline-hidden focus:border-[#EA580C]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitReply(review.id)}
                      disabled={!replyText.trim()}
                      className="min-h-[44px] px-4 bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      ส่ง
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyText('');
                      }}
                      className="min-h-[44px] px-3 text-stone-600 hover:text-[#1C1917] text-xs font-medium cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                )}

                {/* Owner Reply */}
                {review.ownerReply && (
                  <div className="mt-2.5 ml-4 sm:ml-8 flex gap-2.5 items-start">
                    <div className="w-7 h-7 rounded-full bg-[#23272E] text-[#FDBA74] font-heading font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      ร้าน
                    </div>
                    <div className="flex-1 min-w-0 bg-[#FAF9F7] border border-[#D8D2C8] rounded-lg p-3">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="font-heading font-bold text-[#9A3412] text-xs">
                          การตอบกลับจากเจ้าของร้าน
                        </span>
                        <span className="text-[11px] text-stone-500">
                          · {formatDate(review.ownerReply.createdAt)}
                        </span>
                      </div>
                      <p className="text-stone-700 text-xs sm:text-[13px] leading-relaxed break-words">
                        {review.ownerReply.text}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {lightboxImage && (
        <GalleryLightbox
          images={[lightboxImage]}
          initialIndex={0}
          onClose={() => setLightboxImage(null)}
        />
      )}
    </section>
  );
};

export default React.memo(PartnerReviews);
