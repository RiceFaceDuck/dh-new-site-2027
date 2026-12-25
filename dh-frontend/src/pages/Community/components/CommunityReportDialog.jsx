import { useState, useEffect, useRef } from 'react';
import { X, Flag } from 'lucide-react';
import { REPORT_REASONS } from '../../../utils/communitySchema';

const CommunityReportDialog = ({ post, isOpen, onClose, onSubmitReport }) => {
  const dialogRef = useRef(null);
  const [reason, setReason] = useState(REPORT_REASONS[0].id);
  const [note, setNote] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let pressedOutside = false;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    const handleClose = () => {
      onClose?.();
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    dialog.addEventListener('close', handleClose);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!post) return;
    onSubmitReport?.({
      postId: post.id,
      postTitle: post.title,
      reason,
      note: note.trim()
    });
    setNote('');
    setReason(REPORT_REASONS[0].id);
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="report-dialog-title"
      className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-md bg-white border border-slate-300 shadow-xl p-0 backdrop:bg-slate-900/60"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[#1C1917] text-white border-b border-stone-700">
        <h1 id="report-dialog-title" className="font-heading text-sm font-bold flex items-center gap-1.5">
          <Flag size={15} className="text-[#FB923C]" />
          <span>รายงานโพสต์ไม่เหมาะสม</span>
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างรายงาน"
          className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
        {post && (
          <div className="p-2.5 rounded-md bg-[#FAF9F7] border border-[#D8D2C8] text-xs text-stone-700 line-clamp-2">
            <strong className="text-[#1C1917]">โพสต์:</strong> {post.title}
          </div>
        )}

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-bold text-[#1C1917] mb-1">เลือกเหตุผลที่ต้องการรายงาน</legend>
          {REPORT_REASONS.map((item) => (
            <label
              key={item.id}
              className="flex items-center gap-2.5 p-2.5 rounded-md border border-slate-200 hover:border-[#C2410C]/60 bg-white cursor-pointer text-xs text-[#1C1917]"
            >
              <input
                type="radio"
                name="report-reason"
                value={item.id}
                checked={reason === item.id}
                onChange={() => setReason(item.id)}
                className="accent-[#C2410C]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>

        <div className="space-y-1">
          <label htmlFor="report-note" className="block text-xs font-semibold text-[#1C1917]">
            รายละเอียดเพิ่มเติม (ถ้ามี)
          </label>
          <textarea
            id="report-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ระบุจุดที่พบปัญหาเพื่อให้แอดมินตรวจสอบได้เร็วขึ้น..."
            className="w-full p-2.5 text-xs bg-white border border-slate-300 focus:border-[#C2410C] rounded-md focus:outline-hidden"
          />
        </div>

        <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-stone-700 cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="h-9 px-4 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
          >
            ส่งรายงาน
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default CommunityReportDialog;
