import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Megaphone, ExternalLink, Image as ImageIcon, Clock, Calendar, Check, X, User, Copy, ZoomIn, CheckCircle2, XCircle, Ban } from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared/src/utils/imageProcessingUtils.js';
import ManagerBadge from './ManagerBadge';

export default function AdApprovalCard({ todo, isProcessing, isManagerTab, urgencyClass, handleAction, getStatusBadge, formatDate, handleRejectClick, embedded = false }) {
  const [copiedId, setCopiedId] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const adPayload = todo.payload || todo.adPayload || todo.adDetails || {};
  const partnerUid = todo.partnerId || todo.createdBy || adPayload.ownerId || (todo.targetSkuId?.startsWith('AD-CARD-') ? todo.targetSkuId.replace('AD-CARD-', '') : '') || '';
  const customerId = todo.accountId || todo.customerId || adPayload.accountId || adPayload.customerId || (partnerUid ? partnerUid.substring(0, 8).toUpperCase() : '');

  const statusLower = String(todo.status || '').toLowerCase();
  const isFinished = ['completed', 'done', 'approved', 'rejected', 'cancelled'].includes(statusLower);
  const isHighPriority = String(todo.priority || '').toLowerCase() === 'high';

  const handleCopyId = (e) => {
    e.stopPropagation();
    if (!customerId) return;
    try {
      navigator.clipboard?.writeText(customerId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-[16px] ring-1 ring-slate-200/80 dark:ring-slate-700 shadow-[0_20px_48px_-16px_rgba(15,23,42,0.16),0_4px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden flex flex-col relative ${embedded ? '' : `h-full ${urgencyClass || ''}`}`}>
      
      {!embedded && isManagerTab && <ManagerBadge text="อนุมัติโฆษณา" />}

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs z-20 flex flex-col items-center justify-center transition-all duration-300">
          <div className="animate-spin rounded-full h-10 w-10 border-b-4 border-indigo-600 mb-2"></div>
          <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">กำลังประมวลผล...</span>
        </div>
      )}

      {/* Header */}
      {embedded ? (
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          {customerId ? (
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-white dark:bg-slate-800 ring-1 ring-slate-200/80 dark:ring-slate-700 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold hover:bg-slate-50 transition-colors cursor-pointer"
              title="คลิกเพื่อคัดลอกรหัสลูกค้า (Customer ID)"
            >
              <User size={12} className="text-indigo-600" />
              <span>ID: {customerId}</span>
              {copiedId ? (
                <Check size={11} className="text-emerald-600" />
              ) : (
                <Copy size={11} className="text-slate-400" />
              )}
            </button>
          ) : (
            <span className="text-xs font-bold text-slate-500">ข้อมูลคำขอโฆษณา</span>
          )}
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ส่งคำขอเมื่อ: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(todo.createdAt || todo.requestedAt)}</span>
          </span>
        </div>
      ) : (
        <div className="px-5 py-3.5 bg-slate-50/90 dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-700 flex justify-between items-start gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-[10px] text-indigo-600 dark:text-indigo-400 shrink-0">
              <Megaphone size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-sm leading-tight truncate">
                {todo.title || 'ฝากโฆษณาสินค้า'}
              </h3>
              <div className="flex items-center flex-wrap gap-2 mt-1">
                {customerId && (
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[8px] bg-white dark:bg-slate-800 ring-1 ring-slate-200/80 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                    title="คลิกเพื่อคัดลอกรหัสลูกค้า (Customer ID)"
                  >
                    <User size={11} className="text-indigo-600" />
                    <span>ID: {customerId}</span>
                    {copiedId ? (
                      <Check size={11} className="text-emerald-600" />
                    ) : (
                      <Copy size={11} className="text-slate-400" />
                    )}
                  </button>
                )}
                <span className="text-xs font-mono text-slate-400" title={`Task ID: ${todo.id}`}>
                  #{todo.id?.slice(-6).toUpperCase()}
                </span>
                {getStatusBadge ? getStatusBadge(todo.status) : null}
                {isHighPriority && (
                  <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-[6px]">ด่วนมาก</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 p-5 space-y-4">
        {todo.description && (
          <p className="text-[13px] text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-slate-900/40 p-3.5 rounded-[12px] ring-1 ring-slate-200/70 dark:ring-slate-700 leading-relaxed">
            {todo.description}
          </p>
        )}

        {/* Ad Preview */}
        {(() => {
          const ad = todo.adPayload || todo.adDetails || todo.skuDetails;
          if (!ad) return null;
          const adImage = ad.imageUrl && ad.imageUrl !== '/logo.png' ? ad.imageUrl : '';
          return (
            <div className="bg-white dark:bg-slate-900/40 p-3.5 rounded-[12px] ring-1 ring-slate-200/80 dark:ring-slate-700 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_2px_6px_-2px_rgba(15,23,42,0.05)] flex gap-3.5 items-center">
              <div
                onClick={() => adImage && setPreviewImage(adImage)}
                className={`w-20 h-20 rounded-[10px] bg-white overflow-hidden shadow-[0_6px_14px_-4px_rgba(15,23,42,0.2)] hover:shadow-[0_10px_20px_-4px_rgba(15,23,42,0.28)] transition-all shrink-0 flex items-center justify-center relative group ring-1 ring-slate-200/80 ${adImage ? 'cursor-pointer' : ''}`}
              >
                {adImage ? (
                  <>
                    <img
                      src={getRenderableImageUrl(adImage)}
                      alt="Ad Preview"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageError(e, adImage, '/dh-logo.png')}
                    />
                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                      <ZoomIn size={16} />
                    </div>
                  </>
                ) : (
                  <ImageIcon size={24} className="text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  งบประมาณ: <span className="text-indigo-600 dark:text-indigo-400">{ad.creditLimit || 0}</span> แต้ม
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-[6px] uppercase font-bold text-white bg-indigo-600 shrink-0 shadow-xs">
                    {ad.platform || 'OTHER'}
                  </span>
                  {ad.targetUrl && ad.targetUrl !== '#' && (
                    <a 
                      href={ad.targetUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      title={ad.targetUrl}
                      className="text-xs text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1 truncate font-semibold bg-blue-50 dark:bg-blue-900/30 px-2.5 py-1 rounded-[8px]"
                    >
                      <ExternalLink size={12} /> ตรวจสอบลิงก์โฆษณา
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Metadata Grid */}
        {(!embedded || todo.dueDate || todo.customerName) && (
          <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300 pt-1">
            {!embedded && (
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">วันที่สร้าง</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Clock size={12} /> {formatDate(todo.createdAt || todo.requestedAt)}
                </span>
              </div>
            )}
            
            {todo.dueDate && (
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">กำหนดเสร็จ</span>
                <span className={`font-semibold flex items-center gap-1 ${isHighPriority ? 'text-red-600 font-bold' : 'text-slate-800 dark:text-slate-200'}`}>
                  <Calendar size={12} /> {formatDate(todo.dueDate)}
                </span>
              </div>
            )}
            
            {todo.customerName && (
              <div className="flex flex-col gap-0.5 col-span-2">
                <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Account ลูกค้า</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{todo.customerName}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-auto px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200/70 dark:border-slate-700 shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.08)] flex flex-wrap items-center justify-between gap-3">
        {isFinished ? (
          statusLower === 'rejected' ? (
            <div className="w-full bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-[12px] text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <XCircle size={15} className="shrink-0" />
                <span>ปฏิเสธคำขอโฆษณานี้แล้ว</span>
              </div>
              {todo.rejectReason && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 pl-5">
                  เหตุผล: {todo.rejectReason}
                </p>
              )}
            </div>
          ) : statusLower === 'cancelled' ? (
            <div className="w-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-3.5 py-2.5 rounded-[12px] text-xs font-bold flex items-center gap-1.5">
              <Ban size={15} className="shrink-0" />
              <span>ยกเลิกคำขอนี้แล้ว</span>
            </div>
          ) : (
            <div className="w-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-[12px] text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>อนุมัติคำขอโฆษณาเรียบร้อยแล้ว</span>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2.5 ml-auto w-full sm:w-auto justify-end">
            <button 
              type="button"
              onClick={handleRejectClick}
              disabled={isProcessing}
              className="min-h-[42px] px-5 py-2 rounded-[12px] bg-white hover:bg-rose-50 text-rose-600 ring-1 ring-rose-200 dark:bg-slate-800 dark:ring-rose-900/50 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_2px_8px_-2px_rgba(225,29,72,0.14)] hover:shadow-[0_6px_14px_-4px_rgba(225,29,72,0.22)] transition-all disabled:opacity-50 cursor-pointer"
              title="ปฏิเสธคำขอและระบุเหตุผล"
            >
              <X size={15} strokeWidth={2.5} /> ปฏิเสธ
            </button>
            <button 
              type="button"
              onClick={() => handleAction(todo.id, 'approve', todo.type, todo.payload || todo)}
              disabled={isProcessing}
              className="min-h-[42px] px-7 py-2 rounded-[12px] bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 active:from-emerald-600 active:to-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_10px_22px_-6px_rgba(16,185,129,0.52),0_2px_6px_-1px_rgba(16,185,129,0.28)] hover:shadow-[0_14px_26px_-6px_rgba(16,185,129,0.62)] hover:-translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Check size={16} strokeWidth={3} /> อนุมัติโฆษณา
            </button>
          </div>
        )}
      </div>

      {/* Lightbox Preview Modal */}
      {previewImage && typeof document !== 'undefined' && createPortal(
        <div
          onClick={(e) => {
            e.stopPropagation();
            setPreviewImage(null);
          }}
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl max-h-[90vh] bg-slate-900 rounded-[16px] overflow-hidden shadow-2xl flex flex-col"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewImage(null);
              }}
              className="absolute top-3 right-3 z-10 bg-black/60 hover:bg-black text-white p-2 rounded-full transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <img
              src={getRenderableImageUrl(previewImage)}
              alt="Ad Preview"
              className="w-full h-full max-h-[85vh] object-contain"
              referrerPolicy="no-referrer"
              onError={(e) => handleImageError(e, previewImage, '/dh-logo.png')}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
