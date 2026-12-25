import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, CheckCircle2, Send, AlertTriangle, Store } from 'lucide-react';
import { findForbiddenCommunityTerms, formatRelativeThaiDate } from '../../../utils/communitySchema';

const CommunityCommentSection = ({
  comments = [],
  canComment = true,
  onAddComment
}) => {
  const [text, setText] = useState('');
  const warnings = findForbiddenCommunityTerms(text);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onAddComment?.(clean);
    setText('');
  };

  return (
    <section
      id="comments"
      aria-label="ความคิดเห็นจากเพื่อนช่างและสมาชิก"
      className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h2 className="font-heading text-sm sm:text-base font-bold text-[#1C1917] flex items-center gap-2">
          <MessageSquare size={17} className="text-[#C2410C]" />
          <span>ความคิดเห็น ({comments.length})</span>
        </h2>
      </div>

      {/* Reply Form */}
      {canComment ? (
        <form onSubmit={handleSubmit} className="space-y-2">
          <label htmlFor="community-comment-input" className="sr-only">
            เขียนความคิดเห็น
          </label>
          <textarea
            id="community-comment-input"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="ร่วมแลกเปลี่ยนความเห็น เทียบพาร์ต หรือแนะนำวิธีแก้ปัญหาอย่างสุภาพ..."
            className="w-full p-3 text-xs sm:text-sm bg-[#FAF9F7] focus:bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden transition-colors"
          />

          {warnings.length > 0 && (
            <div className="px-3 py-2 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-amber-600 shrink-0" />
              <span>พบคำแนะนำให้หลีกเลี่ยง: {warnings.join(', ')}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!text.trim()}
              className="h-9 px-4 rounded-md bg-[#1C1917] hover:bg-[#C2410C] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Send size={13} />
              <span>ส่งความคิดเห็น</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="p-3 rounded-md bg-[#FAF9F7] border border-slate-200 text-xs text-stone-600 flex flex-wrap items-center justify-between gap-2">
          <span>เข้าสู่ระบบสมาชิกเพื่อร่วมแสดงความคิดเห็น</span>
          <Link
            to="/profile"
            className="px-3 py-1.5 rounded-md bg-[#1C1917] text-white font-semibold hover:bg-[#C2410C] transition-colors"
          >
            เข้าสู่ระบบ
          </Link>
        </div>
      )}

      {/* Comment List */}
      {comments.length === 0 ? (
        <p className="text-xs text-stone-500 text-center py-4">
          ยังไม่มีความคิดเห็น เป็นคนแรกที่ร่วมแลกเปลี่ยนข้อมูลในเคสนี้
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((cmt) => {
            const initial = String(cmt.authorName || 'U').trim().charAt(0).toUpperCase();
            return (
              <li
                key={cmt.id}
                className="p-3.5 rounded-md bg-[#FAF9F7] border border-[#E6E1D8] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-[#1C1917] text-white text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                      {initial}
                    </span>

                    {cmt.authorPartnerId ? (
                      <Link
                        to={`/store/${encodeURIComponent(cmt.authorPartnerId)}`}
                        className="text-xs font-bold text-[#1C1917] hover:text-[#C2410C] inline-flex items-center gap-1"
                      >
                        <Store size={12} className="text-stone-400" />
                        <span>{cmt.authorName}</span>
                      </Link>
                    ) : (
                      <span className="text-xs font-bold text-[#1C1917]">{cmt.authorName}</span>
                    )}

                    {cmt.authorRole === 'partner' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        <CheckCircle2 size={10} />
                        <span>พาร์ทเนอร์</span>
                      </span>
                    )}

                    {cmt.authorRole === 'admin' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-slate-100 text-[#1C1917] border border-slate-200 text-[10px] font-semibold">
                        <CheckCircle2 size={10} className="text-[#C2410C]" />
                        <span>ทีมเทคนิค DH</span>
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] text-stone-500">
                    {formatRelativeThaiDate(cmt.createdAt)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line">
                  {cmt.text}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default CommunityCommentSection;
