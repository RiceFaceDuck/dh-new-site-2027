import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  MessageSquareText,
  Plus,
  Search,
  Wrench,
  BookOpen,
  Cpu,
  ShieldCheck,
  Store,
  Loader2
} from 'lucide-react';
import { COMMUNITY_CATEGORIES } from '../../utils/communitySchema';
import { useCommunityFeed } from '../../hooks/useCommunityFeed';
import CommunityPostCard from './components/CommunityPostCard';
import CommunityComposerDialog from './components/CommunityComposerDialog';
import CommunityReportDialog from './components/CommunityReportDialog';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl } from '../../utils/seoConfig';

const COMMUNITY_TITLE = 'ชุมชนช่างโน๊ตบุ๊ค (Partner Tech Community) | DH-Servicehub';
const COMMUNITY_DESC =
  'พื้นที่แลกเปลี่ยนเคสซ่อมโน๊ตบุ๊คจริง เทคนิคช่าง รีวิวเครื่องมือ และเทียบสเปกพาร์ตอะไหล่โดยร้านซ่อมพาร์ทเนอร์ทั่วประเทศไทย';

const CommunityFeedPage = () => {
  const { showToast } = useToast();
  const {
    posts,
    totalLoadedCount,
    likedIds,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    loading,
    loadingMore,
    isSubmitting,
    hasMore,
    loadMore,
    eligibility,
    isAuthenticated,
    handleToggleLike,
    handleCreatePost,
    handleSubmitReport
  } = useCommunityFeed();

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [reportTargetPost, setReportTargetPost] = useState(null);

  const canonicalUrl = buildCanonicalUrl('/community');
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'ชุมชนช่างโน๊ตบุ๊ค', path: '/community' }
  ]);
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: COMMUNITY_TITLE,
    description: COMMUNITY_DESC,
    url: canonicalUrl
  };

  const handleShare = async (post) => {
    const shareUrl = `${window.location.origin}/community/${encodeURIComponent(post.id)}`;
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

  const handleOpenReport = (post) => {
    if (!isAuthenticated) {
      showToast('กรุณาเข้าสู่ระบบสมาชิกก่อนส่งรายงานโพสต์', 'info');
      return;
    }
    setReportTargetPost(post);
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
          <title>{COMMUNITY_TITLE}</title>
          <meta name="description" content={COMMUNITY_DESC} />
          <link rel="canonical" href={canonicalUrl} />
          <meta property="og:type" content="website" />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:title" content={COMMUNITY_TITLE} />
          <meta property="og:description" content={COMMUNITY_DESC} />
          <meta property="og:image" content={DEFAULT_OG_IMAGE} />
          <script type="application/ld+json">{JSON.stringify(collectionJsonLd)}</script>
          <script type="application/ld+json">{JSON.stringify(breadcrumbJsonLd)}</script>
        </Helmet>

        {/* Header */}
        <header className="mb-5 pb-4 border-b border-[#D8D2C8]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <nav aria-label="เส้นทางหน้าเว็บ" className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5">
                <Link to="/" className="hover:text-[#C2410C] transition-colors">
                  หน้าหลัก
                </Link>
                <span className="text-stone-400">/</span>
                <span className="text-[#9A3412] font-medium">ชุมชนช่างโน๊ตบุ๊ค</span>
              </nav>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight flex items-center gap-2">
                <MessageSquareText size={22} className="text-[#C2410C] shrink-0" />
                <span>ชุมชนช่างและพาร์ทเนอร์ (Partner Tech Community)</span>
              </h1>

              <p className="text-stone-600 font-light mt-1 text-xs md:text-[13.5px] leading-relaxed max-w-3xl">
                {COMMUNITY_DESC}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {eligibility.canPost ? (
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(true)}
                  className="min-h-[40px] px-4 rounded-md text-xs sm:text-sm font-bold bg-[#C2410C] hover:bg-[#9A3412] text-white inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Plus size={16} />
                  <span>เขียนโพสต์ / แชร์เคสซ่อม</span>
                </button>
              ) : (
                <Link
                  to="/info/register-service"
                  className="min-h-[38px] px-3.5 py-2 rounded-md bg-white border border-slate-200 hover:border-[#C2410C] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Store size={14} className="text-[#C2410C]" />
                  <span>ร้านช่างพาร์ทเนอร์: สมัครเพื่อแชร์เคสซ่อม</span>
                </Link>
              )}
            </div>
          </div>

          {/* Search & Structured Category Filter Bar */}
          <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-[#FAF9F7] text-stone-700 border-[#D8D2C8] hover:border-[#C2410C] hover:text-[#9A3412]'
                }`}
              >
                ทั้งหมด {totalLoadedCount > 0 ? `(${totalLoadedCount})` : ''}
              </button>
              {COMMUNITY_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FAF9F7] text-stone-700 border-[#D8D2C8] hover:border-[#C2410C] hover:text-[#9A3412]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหารุ่นเครื่อง, อาการ, ร้าน..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 focus:border-[#C2410C] rounded-md focus:outline-hidden"
              />
            </div>
          </div>
        </header>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-6 items-start">
          {/* Feed Column */}
          <section aria-label="รายการโพสต์ชุมชนช่าง" className="space-y-4">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="bg-white border border-slate-200 rounded-md p-5 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-200" />
                      <div className="space-y-1.5 flex-1">
                        <div className="h-3.5 bg-slate-200 rounded-sm w-40" />
                        <div className="h-2.5 bg-slate-100 rounded-sm w-24" />
                      </div>
                    </div>
                    <div className="h-5 bg-slate-200 rounded-sm w-3/4" />
                    <div className="h-14 bg-[#F5F3EF] rounded-md w-full" />
                  </div>
                ))}
              </div>
            ) : posts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-md p-8 text-center space-y-3">
                <Wrench size={28} className="mx-auto text-stone-300" />
                <p className="text-sm font-bold text-[#1C1917]">
                  {searchQuery.trim()
                    ? 'ไม่พบโพสต์ที่ตรงกับคำค้นหา'
                    : 'ยังไม่มีโพสต์ในหมวดหมู่นี้'}
                </p>
                <p className="text-xs text-stone-500">
                  {searchQuery.trim()
                    ? 'ลองเปลี่ยนหมวดหมู่หรือล้างคำค้นหา'
                    : 'ร้านช่างพาร์ทเนอร์ที่ยืนยันตัวตนแล้วสามารถเริ่มแชร์เคสซ่อมแรกได้เลยค่ะ'}
                </p>
              </div>
            ) : (
              <>
                {posts.map((post) => (
                  <CommunityPostCard
                    key={post.id}
                    post={post}
                    basePath="/community"
                    isLiked={likedIds.includes(post.id)}
                    onToggleLike={handleToggleLike}
                    onShare={handleShare}
                    onOpenReport={handleOpenReport}
                  />
                ))}

                {hasMore && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="h-10 px-6 rounded-md bg-white border border-slate-300 hover:border-[#C2410C] text-xs font-bold text-[#1C1917] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {loadingMore && <Loader2 size={14} className="animate-spin" />}
                      <span>{loadingMore ? 'กำลังโหลด...' : 'โหลดโพสต์เพิ่มเติม'}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Right Sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-20">
            <div className="bg-[#FAF9F7] border border-[#D8D2C8] rounded-md p-4 space-y-3">
              <h2 className="font-heading text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-[#C2410C]" />
                <span>กติกาชุมชนช่าง DH</span>
              </h2>
              <ul className="text-xs text-stone-600 space-y-2 leading-relaxed list-disc pl-4">
                <li>เลือกหมวดหมู่และกรอกข้อมูลเทคนิคให้ตรงประเด็นเพื่อช่วยเพื่อนช่างค้นหาต่อได้ง่าย</li>
                <li>แชร์วิดีโอผ่านลิงก์ YouTube และอัปโหลดเฉพาะภาพประกอบที่จำเป็น</li>
                <li>หลีกเลี่ยงการฟันธงสเปกแบบตายตัว ให้ระบุรหัสพาร์ตหรือค่าสเปกจริงแทน</li>
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2.5">
              <h2 className="font-heading text-sm font-bold text-[#1C1917]">เครื่องมือช่วยงานช่าง</h2>
              <Link
                to="/hardware-scanner"
                className="w-full min-h-[38px] px-3 rounded-md bg-[#1C1917] hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Cpu size={14} className="text-[#FB923C]" />
                <span>โปรแกรมสแกนเช็กรุ่นเครื่องฟรี</span>
              </Link>
              <Link
                to="/guides"
                className="w-full min-h-[38px] px-3 rounded-md bg-[#FAF9F7] hover:bg-stone-100 border border-[#D8D2C8] text-[#1C1917] text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <BookOpen size={14} className="text-[#C2410C]" />
                <span>คู่มือเช็กอาการ &amp; เทียบอะไหล่</span>
              </Link>
            </div>
          </aside>
        </div>
      </div>

      <CommunityComposerDialog
        isOpen={isComposerOpen}
        isSubmitting={isSubmitting}
        onClose={() => setIsComposerOpen(false)}
        onSubmitPost={handleCreatePost}
      />

      <CommunityReportDialog
        post={reportTargetPost}
        isOpen={Boolean(reportTargetPost)}
        onClose={() => setReportTargetPost(null)}
        onSubmitReport={(payload) =>
          handleSubmitReport({
            ...payload,
            postAuthorId: reportTargetPost?.authorId || ''
          })
        }
      />
    </>
  );
};

export default CommunityFeedPage;
