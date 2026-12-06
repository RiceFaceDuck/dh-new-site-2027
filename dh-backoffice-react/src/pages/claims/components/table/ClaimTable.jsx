import { FileText, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useState } from 'react';
import ClaimTableRow from './ClaimTableRow';

export default function ClaimTable({
  filteredRequests,
  loading,
  setSelectedRequest,
  warrantyConfig,
  customerProfiles = {},
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 21,
  setPageSize,
  onPageChange
}) {
  const [copiedText, setCopiedText] = useState(null);

  const handleQuickCopy = (e, text) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1800);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[360px] p-12 text-center">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-slate-200 border-t-slate-900 dark:border-slate-700 dark:border-t-blue-500 mb-3" />
        <p className="text-slate-500 font-semibold text-sm">กำลังโหลดข้อมูลระบบเคลม...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-hidden w-full flex flex-col justify-between">
      {/* Single Table Container */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto w-full custom-scrollbar">
        <table className="w-full text-left border-collapse table-fixed min-w-[980px]">
          <thead className="sticky top-0 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-700 z-10">
            <tr>
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[10%] whitespace-nowrap">วันที่ยื่น</th>
              <th className="px-3 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[13%] whitespace-nowrap">Ref / ประเภท</th>
              <th className="px-3 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[21%] whitespace-nowrap">ลูกค้า / เลขบิล</th>
              <th className="px-3 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[10%] whitespace-nowrap">วันที่ซื้อ</th>
              <th className="px-3 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[13%] whitespace-nowrap">ประกัน (Real-time)</th>
              <th className="px-3 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider w-[23%] whitespace-nowrap">สินค้า & อาการ/เหตุผล</th>
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center w-[10%] whitespace-nowrap">สถานะ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRequests.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-16 text-slate-400 text-sm">
                  <FileText className="w-8 h-8 opacity-30 mx-auto mb-2" />
                  ไม่พบรายการที่ตรงกับเงื่อนไข
                </td>
              </tr>
            ) : (
              filteredRequests.map((req, index) => (
                <ClaimTableRow
                  key={req.id}
                  req={req}
                  index={index}
                  setSelectedRequest={setSelectedRequest}
                  copiedText={copiedText}
                  handleQuickCopy={handleQuickCopy}
                  warrantyConfig={warrantyConfig}
                  customerProfile={req.payload?.customerUid ? customerProfiles?.[req.payload.customerUid] : null}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Clean Pagination Footer */}
      <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs text-slate-500 select-none">
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums">
            แสดง <strong className="text-slate-800 dark:text-slate-200">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, totalItems)}</strong> จาก <strong className="text-slate-800 dark:text-slate-200">{totalItems.toLocaleString()}</strong> รายการ
          </span>
          {setPageSize && (
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Math.max(10, Number(e.target.value) || 10))}
              className="px-2 py-1 rounded-[8px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold outline-none cursor-pointer"
            >
              <option value={21}>21 รายการ</option>
              <option value={50}>50 รายการ</option>
              <option value={100}>100 รายการ</option>
              <option value={250}>250 รายการ</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange && onPageChange(1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
            title="หน้าแรก"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange && onPageChange(Math.max(currentPage - 1, 1))}
            disabled={currentPage <= 1}
            className="px-2.5 py-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center gap-1 font-semibold cursor-pointer transition-colors"
            title="หน้าก่อนหน้า"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ก่อนหน้า</span>
          </button>

          <div className="flex items-center gap-1 px-2.5 py-1 font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            <select
              value={currentPage}
              onChange={(e) => onPageChange && onPageChange(Math.max(1, Number(e.target.value) || 1))}
              className="bg-transparent border-none font-bold outline-none cursor-pointer appearance-none text-center px-1"
            >
              {Array.from({ length: totalPages || 1 }, (_, i) => i + 1).map((num) => (
                <option key={num} value={num}>{num}</option>
              ))}
            </select>
            <span>/ {totalPages}</span>
          </div>

          <button
            type="button"
            onClick={() => onPageChange && onPageChange(Math.min(currentPage + 1, totalPages))}
            disabled={currentPage >= totalPages}
            className="px-2.5 py-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 flex items-center gap-1 font-semibold cursor-pointer transition-colors"
            title="หน้าถัดไป"
          >
            <span className="hidden sm:inline">ถัดไป</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange && onPageChange(totalPages)}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
            title="หน้าสุดท้าย"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
