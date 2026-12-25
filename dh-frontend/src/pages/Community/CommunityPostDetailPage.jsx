import { useState, useEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Heart,
  Share2,
  Flag,
  CheckCircle2,
  Store,
  Video,
  Wrench,
  Pin,
  X,
  Loader2
} from 'lucide-react';
import {
  getCategoryMeta,
  extractYouTubeVideoId,
  formatRelativeThaiDate
} from '../../utils/communitySchema';
import { useCommunityPostDetail } from '../../hooks/useCommunityPostDetail';
import CommunityStructuredSpecs from './components/CommunityStructuredSpecs';
import CommunityCommentSection from './components/CommunityCommentSection';
import CommunityReportDialog from './components/CommunityReportDialog';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../../utils/seoConfig';

const CommunityPostDetailPage = () => {
  const { postId } = useParams();
  const { showToast } = useToast();
  const {
    post,
    comments,
    isLiked,
    loading,
    loadingMoreComments,
    hasMoreComments,
    loadMoreComments,
    isAuthenticated,
    handleToggleLike,
    handleAddComment,
    handleSubmitReport
  } = useCommunityPostDetail(postId);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const lightboxRef = useRef(null);

  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!dialog) return;
    if (lightboxImage) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [lightboxImage]);

  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!dialog) return;
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e) => { pressedOutside = isOutside(e); };
    const onUp = (e) => { if (pressedOutside && isOutside(e)) dialog.close(); pressedOutside = false; };
    const onClose = () => setLightboxImage(null);
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
      dialog.removeEventListener('close', onClose);
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
          <div className="h-4 bg-slate-200 rounded-sm w-48" />
          <div className="h-7 bg-slate-200 rounded-sm w-3/4" />
          <div className="h-24 bg-[#F5F3EF] rounded-md w-full" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <Helmet>
          <title>ไม่พบโพสต์ที่ต้องการ | DH-Servicehub</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <div className="bg-white border border-slate-200 rounded-md p-8 text-center space-y-4">
          <h1 className="font-heading text-xl font-bold text-[#1C1917]">ไม่พบโพสต์ที่คุณต้องการ</h1>
          <p className="text-sm text-stone-600">โพสต์อาจถูกลบหรือซ่อนโดยผู้ดูแลระบบ</p>
          <Link
            to="/community"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold bg-[#1C1917] text-white hover:bg-stone-800 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>กลับหน้าชุมชนช่าง</span>
          </Link>
        </div>
      </div>
    );
  }

  const category = getCategoryMeta(post.categoryId);
  const youtubeId = extractYouTubeVideoId(post.youtubeUrl);
  const images = Array.isArray(post.images) ? post.images : [];
  const authorInitial = String(post.authorName || 'DH').trim().charAt(0).toUpperCase();

  const canonicalUrl = buildCanonicalUrl(`/community/${encodeURIComponent(post.id)}`);
  const ogImage = images[0] || DEFAULT_OG_IMAGE;
  const pageTitle = `${post.title} | ชุมชนช่าง DH-Servicehub`;
  const pageDesc = String(post.summary || post.title || '').slice(0, 160);

  const schemaType =
    post.categoryId === 'part_check_qa'
      ? 'QAPage'
      : post.categoryId === 'case_repair'
        ? 'DiscussionForumPosting'
        : 'Article';

  const postJsonLd =
    schemaType === 'QAPage'
      ? {
          '@context': 'https://schema.org',
          '@type': 'QAPage',
          mainEntity: {
            '@type': 'Question',
            name: post.title,
            text: post.summary,
            dateCreated: post.createdAt || undefined,
            answerCount: comments.length,
            author: { '@type': 'Person', name: post.authorName }
          }
        }
      : {
          '@context': 'https://schema.org',
          '@type': schemaType,
          headline: post.title,
          articleBody: post.summary,
          image: ogImage,
          datePublished: post.createdAt || undefined,
          dateModified: post.updatedAt || post.createdAt || undefined,
          author: { '@type': 'Person', name: post.authorName },
          publisher: {
            '@type': 'Organization',
            name: 'DH Notebook (DH-Servicehub)',
            logo: DEFAULT_OG_IMAGE
          },
          mainEntityOfPage: canonicalUrl
        };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'ชุมชนช่างโน๊ตบุ๊ค', path: '/community' },
    { name: post.title, path: `/community/${post.id}` }
  ]);

  const handleShare = async () => {
    const shareUrl = canonicalUrl;
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title,
          text: post.summary,
          url: shareUrl
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('คัดลอกลิงก์โพสต์เรียบร้อยแล้ว', 'success');
    } catch {
      showToast('ไม่สามารถคัดลอกลิงก์ได้', 'error');
    }
  };

  const handleOpenReport = () => {
    if (!isAuthenticated) {
      showToast('กรุณาเข้าสู่ระบบสมาชิกก่อนส่งรายงานโพสต์', 'info');
      return;
    }
    setIsReportOpen(true);
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundColor: '#F1EFEA',
          backgroundImage: [
            'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(255, 255, 255, 0.72) 0%, rgba(241, 239, 234, 0) 72%)',
            'linear-gradient(180deg, #F5F3EF 0%, #ECE9E2 100%)'
          ].join(', ')
        }}
      />

      <div className="relative z-10 w-full min-h-screen pb-24 md:pb-16">
        <Helmet>
          <title>{pageTitle}</title>
          <meta name="description" content={pageDesc} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="article" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={pageDesc} />
          <meta property="og:image" content={ogImage} />
          <script type="application/ld+json">{JSON.stringify(postJsonLd)}</script>
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        <div className="max-w-4xl mx-auto space-y-5">
          {/* Post Main Card */}
          <article className="bg-white border border-slate-200 rounded-md p-5 sm:p-6 space-y-4 shadow-2xs">
            <nav aria-label="เส้นทางหน้าเว็บ" className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
              <Link to="/" className="hover:text-[#C2410C] transition-colors">หน้าหลัก</Link>
              <span className="text-stone-400">/</span>
              <Link to="/community" className="hover:text-[#C2410C] transition-colors">ชุมชนช่างโน๊ตบุ๊ค</Link>
              <span className="text-stone-400">/</span>
              <span className="text-[#9A3412] font-medium truncate max-w-[240px]">{category.label}</span>
            </nav>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {post.authorAvatar ? (
                  <img
                    src={post.authorAvatar}
                    alt={post.authorName}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#1C1917] text-white font-heading font-bold text-sm flex items-center justify-center shrink-0">
                    {authorInitial}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {post.authorPartnerId ? (
                      <Link
                        to={`/store/${encodeURIComponent(post.authorPartnerId)}`}
                        className="font-heading text-sm font-bold text-[#1C1917] hover:text-[#C2410C] inline-flex items-center gap-1"
                      >
                        <Store size={14} className="text-stone-400" />
                        <span>{post.authorName}</span>
                      </Link>
                    ) : (
                      <span className="font-heading text-sm font-bold text-[#1C1917]">
                        {post.authorName}
                      </span>
                    )}

                    {post.authorRole === 'partner' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        <CheckCircle2 size={11} />
                        <span>ร้านพาร์ทเนอร์ยืนยันตัวตน</span>
                      </span>
                    )}
                    {post.authorRole === 'admin' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-slate-100 text-[#1C1917] border border-slate-200 text-[10px] font-semibold">
                        <CheckCircle2 size={11} className="text-[#C2410C]" />
                        <span>ทีมเทคนิค DH</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    เผยแพร่ {formatRelativeThaiDate(post.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {post.isPinned && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-100 text-[#1C1917] border border-slate-200 text-xs font-semibold">
                    <Pin size={12} className="text-[#C2410C]" />
                    <span>ปักหมุด</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-50 text-[#9A3412] border border-orange-200 text-xs font-semibold">
                  <Wrench size={12} />
                  <span>{category.label}</span>
                </span>
              </div>
            </div>

            <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-snug">
              {post.title}
            </h1>

            <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line">
              {post.summary}
            </p>

            <CommunityStructuredSpecs post={post} />

            {/* YouTube Privacy-Enhanced Embed */}
            {youtubeId && (
              <section className="space-y-2 pt-1">
                <h2 className="font-heading text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                  <Video size={16} className="text-[#C2410C]" />
                  <span>วิดีโอประกอบจาก YouTube</span>
                </h2>
                <div className="aspect-video w-full overflow-hidden rounded-md border border-slate-200 bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                    title={post.title}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
              </section>
            )}

            {/* Image Gallery */}
            {images.length > 0 && (
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {images.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxImage(src)}
                    className="overflow-hidden rounded-md border border-slate-200 bg-stone-100 cursor-zoom-in"
                  >
                    <img
                      src={src}
                      alt={`${post.title} ภาพที่ ${idx + 1}`}
                      className="w-full max-h-72 object-cover"
                    />
                  </button>
                ))}
              </section>
            )}

            {/* Action Bar */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  aria-pressed={isLiked}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isLiked
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-white text-stone-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Heart size={15} className={isLiked ? 'fill-rose-600 text-rose-600' : 'text-stone-500'} />
                  <span className="tabular-nums">{Number(post.likesCount || 0)}</span>
                  <span>ถูกใจ</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-semibold text-stone-700 transition-colors cursor-pointer"
                >
                  <Share2 size={15} className="text-stone-500" />
                  <span>แชร์โพสต์</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleOpenReport}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md text-xs text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Flag size={14} />
                <span>รายงานโพสต์</span>
              </button>
            </div>
          </article>

          {/* Comments */}
          <CommunityCommentSection
            comments={comments}
            canComment={isAuthenticated}
            onAddComment={handleAddComment}
          />

          {hasMoreComments && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMoreComments}
                disabled={loadingMoreComments}
                className="h-9 px-4 rounded-md bg-white border border-slate-300 hover:border-[#C2410C] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {loadingMoreComments && <Loader2 size={13} className="animate-spin" />}
                <span>{loadingMoreComments ? 'กำลังโหลด...' : 'โหลดความคิดเห็นเพิ่มเติม'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Native Lightbox Dialog */}
      <dialog
        ref={lightboxRef}
        aria-label="ขยายดูรูปภาพประกอบ"
        className="m-auto max-w-4xl w-[calc(100%-1.5rem)] rounded-md bg-black/95 border border-stone-700 p-2 backdrop:bg-black/80"
      >
        <div className="flex justify-end pb-2">
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="ปิดรูปภาพ"
            className="w-8 h-8 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        {lightboxImage && (
          <img
            src={lightboxImage}
            alt="ภาพประกอบขยายใหญ่"
            className="w-full max-h-[80vh] object-contain rounded-sm"
          />
        )}
      </dialog>

      <CommunityReportDialog
        post={post}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        onSubmitReport={handleSubmitReport}
      />
    </>
  );
};

export default CommunityPostDetailPage;
