import {
  MessageSquare,
  Flag,
  Eye,
  EyeOff,
  Pin,
  Trash2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  Loader2
} from 'lucide-react';
import GlobalSettingsHeader from '../../components/managers/GlobalSettingsHeader';
import { useCommunityModeration } from './hooks/useCommunityModeration';

const REASON_LABELS = {
  spam: 'สแปม / โฆษณาแฝง',
  off_topic: 'ไม่เกี่ยวกับงานซ่อมหรือไอที',
  inaccurate: 'ข้อมูลเทคนิคคลาดเคลื่อน',
  inappropriate: 'เนื้อหาไม่เหมาะสม'
};

export default function CommunityModeration() {
  const {
    activeTab,
    setActiveTab,
    reportFilter,
    setReportFilter,
    postFilter,
    setPostFilter,
    reports,
    posts,
    isLoading,
    busyId,
    confirmDeleteId,
    setConfirmDeleteId,
    loadData,
    handleTogglePostStatus,
    handleTogglePin,
    handleDeletePost,
    handleResolveReport
  } = useCommunityModeration();

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-slate-100/70 border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col min-h-[70vh]">
        <GlobalSettingsHeader
          title="ดูแลชุมชนช่าง (Community Moderation)"
          subtitle="ตรวจสอบรายงานความไม่เหมาะสม ซ่อน/เปิดเผยแพร่ ปักหมุด และลบโพสต์ใน /community"
          icon={MessageSquare}
          showSaveButton={false}
          titleExtra={
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-white hover:bg-slate-50 rounded-lg border border-slate-200 shadow-xs cursor-pointer"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          }
        />

        <div className="p-5 sm:p-6 space-y-5 bg-slate-50/60 flex-1">
          {/* Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  activeTab === 'reports'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Flag size={14} />
                <span>รายงานเนื้อหา ({openReportsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('posts')}
                className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  activeTab === 'posts'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <MessageSquare size={14} />
                <span>โพสต์ล่าสุด ({posts.length})</span>
              </button>
            </div>

            {activeTab === 'reports' ? (
              <select
                value={reportFilter}
                onChange={(e) => setReportFilter(e.target.value)}
                className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="open">รอตรวจสอบ (Open)</option>
                <option value="resolved">ดำเนินการแล้ว (Resolved)</option>
                <option value="dismissed">ปัดตก (Dismissed)</option>
                <option value="all">ทั้งหมด</option>
              </select>
            ) : (
              <select
                value={postFilter}
                onChange={(e) => setPostFilter(e.target.value)}
                className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
              >
                <option value="all">โพสต์ทั้งหมด</option>
                <option value="published">เผยแพร่อยู่ (Published)</option>
                <option value="hidden">ซ่อนไว้ (Hidden)</option>
              </select>
            )}
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 size={28} className="animate-spin mb-2 text-blue-600" />
              <span className="text-xs font-semibold">กำลังโหลดข้อมูล...</span>
            </div>
          ) : activeTab === 'reports' ? (
            reports.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                ไม่มีรายการแจ้งเตือนในสถานะนี้
              </div>
            ) : (
              <div className="space-y-3">
                {reports.map((report) => (
                  <div
                    key={report.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                          {REASON_LABELS[report.reason] || report.reason}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                          {report.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {report.postTitle || `Post ID: ${report.postId}`}
                      </h3>
                      {report.note && (
                        <p className="text-xs text-slate-600">หมายเหตุ: {report.note}</p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        ผู้แจ้ง: {report.reporterName || report.reporterId}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={`https://dh-servicehub.com/community/${encodeURIComponent(report.postId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <ExternalLink size={13} />
                        <span>ดูโพสต์</span>
                      </a>

                      {report.status === 'open' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === report.id}
                            onClick={() => handleResolveReport(report.id, 'resolved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 size={13} />
                            <span>ปิดรายงาน</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === report.id}
                            onClick={() => handleResolveReport(report.id, 'dismissed')}
                            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle size={13} />
                            <span>ปัดตก</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : posts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              ยังไม่มีโพสต์ในชุมชนช่าง
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          post.status === 'hidden'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {post.status === 'hidden' ? 'ซ่อนอยู่ (Hidden)' : 'เผยแพร่ (Published)'}
                      </span>
                      {post.isPinned && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                          ปักหมุด
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">{post.categoryId}</span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 truncate">{post.title}</h3>
                    <p className="text-xs text-slate-500">
                      โดย {post.authorName} · ถูกใจ {Number(post.likesCount || 0)} · ความเห็น{' '}
                      {Number(post.commentsCount || 0)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleTogglePin(post)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        post.isPinned
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Pin size={13} />
                      <span>{post.isPinned ? 'เลิกปักหมุด' : 'ปักหมุด'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleTogglePostStatus(post)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {post.status === 'hidden' ? <Eye size={13} /> : <EyeOff size={13} />}
                      <span>{post.status === 'hidden' ? 'เปิดแสดง' : 'ซ่อนโพสต์'}</span>
                    </button>

                    {confirmDeleteId === post.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => handleDeletePost(post.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId('')}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
