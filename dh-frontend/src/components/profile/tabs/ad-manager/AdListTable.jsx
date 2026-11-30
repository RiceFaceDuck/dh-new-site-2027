import { Trash2, ExternalLink, Activity, Image as ImageIcon, CheckCircle2, Clock, XCircle, Edit, Power, RotateCw, Plus } from 'lucide-react';
import LazyImage from '../../../common/LazyImage';

const getSafeUrl = (url) => {
  if (!url) return '#';
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const AdListTable = ({ ads, onOpenForm, onEditAd, onDeleteAd, onToggleStatus, onResubmitAd }) => {
  if (!ads || ads.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-[10px] p-10 text-center flex flex-col items-center justify-center min-h-[260px] shadow-xs">
        <Activity size={44} className="text-slate-300 mb-3" />
        <h3 className="text-base font-semibold text-slate-700 mb-1">ยังไม่มีประวัติการลงโฆษณา</h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mb-5">เมื่อคุณสร้างแคมเปญโฆษณาสำเร็จ ประวัติและสถิติการมองเห็นจะแสดงผลที่นี่แบบ Real-time</p>
        {onOpenForm && (
          <button
            type="button"
            onClick={onOpenForm}
            className="px-5 py-2.5 min-h-[44px] bg-[#0870B8] hover:bg-[#065A96] text-white text-sm font-semibold rounded-lg shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <Plus size={18} />
            <span>สร้างแคมเปญโฆษณา</span>
          </button>
        )}
      </div>
    );
  }

  const getStatusBadge = (status, ad = {}) => {
    const s = String(status).toUpperCase();
    if (s === 'OUT_OF_CREDIT' || ad.isQuotaExhausted || (ad.remainingViews !== undefined && ad.remainingViews <= 0)) {
      return <span className="inline-flex items-center gap-1.5 text-purple-600 text-xs font-medium tracking-wide uppercase"><XCircle size={14}/> โควต้าหมด</span>;
    }
    if (['APPROVED', 'ACTIVE'].includes(s)) return <span className="inline-flex items-center gap-1.5 text-emerald-600 text-xs font-medium tracking-wide uppercase"><CheckCircle2 size={14}/> Active</span>;
    if (s === 'PENDING') return <span className="inline-flex items-center gap-1.5 text-amber-600 text-xs font-medium tracking-wide uppercase"><Clock size={14}/> Pending</span>;
    if (s === 'REJECTED') return <span className="inline-flex items-center gap-1.5 text-rose-600 text-xs font-medium tracking-wide uppercase"><XCircle size={14}/> Rejected</span>;
    if (s === 'PAUSED') return <span className="inline-flex items-center gap-1.5 text-orange-600 text-xs font-medium tracking-wide uppercase"><Activity size={14}/> Paused</span>;
    if (s === 'OUT_OF_CREDIT') return <span className="inline-flex items-center gap-1.5 text-purple-600 text-xs font-medium tracking-wide uppercase"><XCircle size={14}/> เครดิตหมด</span>;
    if (s === 'COMPLETED') return <span className="inline-flex items-center gap-1.5 text-blue-600 text-xs font-medium tracking-wide uppercase"><CheckCircle2 size={14}/> จบแคมเปญ</span>;
    return <span className="text-slate-600 text-xs font-medium uppercase">{s}</span>;
  };

  const getTypeBadge = (type) => {
    if (type === 'BUSINESS_CARD') return <span className="text-indigo-600 text-xs font-medium tracking-normal">นามบัตร</span>;
    if (type === 'PRODUCT_LINK') return <span className="text-emerald-600 text-xs font-medium tracking-normal">สินค้า</span>;
    if (type === 'BILLBOARD') return <span className="text-rose-600 text-xs font-medium tracking-normal">แผ่นป้าย</span>;
    return <span className="text-slate-500 text-xs font-medium tracking-normal">ทั่วไป</span>;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[10px] shadow-xs overflow-hidden animate-in fade-in duration-300">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-sm sm:text-base">
            <Activity className="text-[#0870B8]" size={18} />
            <span>แคมเปญโฆษณาของคุณ ({ads.length} รายการ)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            หักเหมาล่วงหน้าตามรอบโควต้าวิว · คลิกเข้าชมหักตามอัตราในระบบ
          </p>
        </div>
        {onOpenForm && (
          <button
            type="button"
            onClick={onOpenForm}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] bg-[#0870B8] hover:bg-[#065A96] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-[0.98]"
          >
            <Plus size={17} />
            <span>สร้างแคมเปญโฆษณา</span>
          </button>
        )}
      </div>

      {/* 📱 1. Mobile Card View (แสดงบนมือถือ < md) */}
      <div className="block md:hidden divide-y divide-slate-100">
        {ads.map((ad) => (
          <div key={ad.id} className="p-4 space-y-3 hover:bg-slate-50/50 transition-colors">
            {/* Header: รูป + ชื่อ + สถานะ */}
            <div className="flex gap-3 items-start">
              <div className="w-14 h-14 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center shadow-xs">
                {ad.imageUrl ? (
                  <LazyImage 
                    src={ad.imageUrl} 
                    alt={ad.title || "Ad"} 
                    className="w-full h-full" 
                    imgClassName="object-contain" 
                    fallbackSrc="/logo.png" 
                  />
                ) : (
                  <ImageIcon size={20} className="text-slate-300" />
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-slate-800 text-sm truncate tracking-normal">{ad.title || ad.productName || 'โฆษณา'}</span>
                  {getStatusBadge(ad.status, ad)}
                </div>
                <div className="flex items-center gap-2">
                  {getTypeBadge(ad.type)}
                  {ad.targetUrl && (
                    <a href={getSafeUrl(ad.targetUrl)} target="_blank" rel="noreferrer" className="text-[10px] text-slate-400 hover:text-indigo-500 flex items-center gap-1 truncate max-w-[120px]">
                      <ExternalLink size={10}/> ดูลิงก์
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* 🛑 แสดงเหตุผลการปฏิเสธ (ถ้ามี) */}
            {['REJECTED', 'rejected'].includes(String(ad.status)) && ad.rejectReason && (
              <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-md">
                <span className="font-medium">เหตุผลปฏิเสธ: </span>
                <span>{ad.rejectReason}</span>
              </div>
            )}

            {/* Stats Row: Views / Clicks / Limit */}
            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-md border border-slate-200 text-center">
              <div>
                <span className="text-[10px] text-slate-400 font-medium uppercase block mb-0.5 tracking-wider" title="ยอดการมองเห็นป้ายโฆษณา (Ad Impressions)">ยอดมองเห็น</span>
                <span className="font-medium text-slate-700 text-xs">{Number(ad.stats?.views || 0).toLocaleString()}</span>
                {ad.remainingViews !== undefined && (
                  <span className="block text-[9px] text-slate-500 font-normal mt-1 tracking-wider whitespace-nowrap">
                    รอบโควต้า <span className="text-amber-600 font-medium">{Number(ad.remainingViews).toLocaleString()}</span> ครั้ง
                  </span>
                )}
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium uppercase block mb-0.5 tracking-wider">Clicks</span>
                <span className="font-medium text-indigo-600 text-xs">{Number(ad.stats?.clicks || 0).toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium uppercase block mb-0.5 tracking-wider">ใช้ไป / งบ</span>
                <span className="font-medium text-slate-700 text-[11px]">
                  {Number(ad.spentBudget || 0).toLocaleString()} / {ad.creditLimit === -1 ? '∞' : (ad.creditLimit ? `${ad.creditLimit}` : '0')} <span className="text-[9px] text-slate-400">Pts</span>
                </span>
              </div>
            </div>

            {/* Actions Row */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-400 font-medium">จัดการแคมเปญ</span>
              <div className="flex items-center gap-2">
                {['APPROVED', 'ACTIVE', 'PAUSED'].includes(String(ad.status).toUpperCase()) && onToggleStatus && (
                  <button 
                    onClick={() => onToggleStatus(ad)} 
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs border flex items-center gap-1.5 ${
                      ['APPROVED', 'ACTIVE'].includes(String(ad.status).toUpperCase())
                        ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                        : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200'
                    }`} 
                  >
                    <Power size={14} />
                    {['APPROVED', 'ACTIVE'].includes(String(ad.status).toUpperCase()) ? 'พักแคมเปญ' : 'เปิดแคมเปญ'}
                  </button>
                )}
                {['PENDING', 'REJECTED'].includes(String(ad.status).toUpperCase()) && onResubmitAd && (
                  <button 
                    onClick={() => onResubmitAd(ad)} 
                    className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs border flex items-center gap-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200"
                    title="ส่งคำร้องขออนุมัติอีกครั้ง"
                  >
                    <RotateCw size={14} />
                    <span>ส่งคำร้องซ้ำ</span>
                  </button>
                )}
                <button onClick={() => onEditAd(ad)} className="p-2 text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 rounded-lg transition-all border border-slate-200/60" title="แก้ไข">
                  <Edit size={14} />
                </button>
                <button onClick={() => onDeleteAd(ad.id)} className="p-2 text-slate-500 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 rounded-lg transition-all border border-slate-200/60" title="ลบ">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 💻 2. Desktop Table View (แสดงบนจอคอม >= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80">
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide whitespace-nowrap">รูปภาพ</th>
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide whitespace-nowrap">แคมเปญ</th>
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide whitespace-nowrap">สถานะ</th>
              <th className="px-5 py-3.5 text-sm font-normal text-slate-500 tracking-wide text-center whitespace-nowrap min-w-[130px]" title="ยอดการมองเห็นป้ายโฆษณา (Ad Impressions)">การมองเห็น</th>
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide text-center whitespace-nowrap" title="จำนวนครั้งที่คลิก (Clicks)">ยอดคลิก</th>
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide text-center whitespace-nowrap" title="งบประมาณแต้มที่ใช้ไป">ใช้ไป / งบ</th>
              <th className="px-4 py-3.5 text-sm font-normal text-slate-500 tracking-wide text-right whitespace-nowrap">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-sm">
            {ads.map((ad) => (
              <tr key={ad.id} className="hover:bg-slate-50/50 transition-colors group">
                <td className="p-4">
                  <div className="w-12 h-12 rounded-md overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 shadow-xs">
                    {ad.imageUrl ? (
                      <LazyImage 
                        src={ad.imageUrl} 
                        alt={ad.title || "Ad"} 
                        className="w-full h-full" 
                        imgClassName="object-contain" 
                        fallbackSrc="/logo.png" 
                      />
                    ) : (
                      <ImageIcon size={20} className="text-slate-300" />
                    )}
                  </div>
                </td>
                <td className="p-4">
                  <div className="font-medium text-slate-800 line-clamp-1 group-hover:text-indigo-600 transition-colors tracking-normal">{ad.title || ad.productName || 'โฆษณา'}</div>
                  <div className="mt-1 flex items-center gap-2">
                    {getTypeBadge(ad.type)}
                    {ad.targetUrl && (
                      <a href={getSafeUrl(ad.targetUrl)} target="_blank" rel="noreferrer" className="text-[10px] text-slate-400 hover:text-indigo-500 flex items-center gap-1 truncate max-w-[120px]">
                        <ExternalLink size={10}/> ดูลิงก์
                      </a>
                    )}
                  </div>
                  {['REJECTED', 'rejected'].includes(String(ad.status)) && ad.rejectReason && (
                    <div className="mt-1.5 text-[10px] text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded flex items-center gap-1 max-w-sm">
                      <span className="font-medium shrink-0">เหตุผล:</span>
                      <span className="truncate" title={ad.rejectReason}>{ad.rejectReason}</span>
                    </div>
                  )}
                </td>
                <td className="p-4">{getStatusBadge(ad.status, ad)}</td>
                <td className="p-4 text-center min-w-[130px]">
                  <span className="font-medium text-slate-800 text-sm block">
                    {Number(ad.stats?.views || 0).toLocaleString()}
                  </span>
                  {ad.remainingViews !== undefined && (
                    <div className="text-[10px] text-slate-500 font-normal mt-1.5 whitespace-nowrap tracking-wider">
                      รอบโควต้า <span className="text-amber-600 font-medium">{Number(ad.remainingViews).toLocaleString()}</span> ครั้ง
                    </div>
                  )}
                </td>
                <td className="p-4 text-center">
                  <span className="font-medium text-indigo-600 text-sm block">
                    {Number(ad.stats?.clicks || 0).toLocaleString()}
                  </span>
                </td>
                <td className="p-4 text-center text-xs font-medium text-slate-700">
                  <span className="text-indigo-600 font-semibold">{Number(ad.spentBudget || 0).toLocaleString()}</span>
                  <span className="text-slate-400 mx-1">/</span>
                  <span className="text-slate-600">{ad.creditLimit === -1 ? '∞' : (ad.creditLimit ? `${ad.creditLimit}` : '0')}</span>
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-1.5">
                    {['APPROVED', 'ACTIVE', 'PAUSED'].includes(String(ad.status).toUpperCase()) && onToggleStatus && (
                      <button 
                        onClick={() => onToggleStatus(ad)} 
                        className={`p-2.5 rounded-lg transition-all shadow-xs border ${
                          ['APPROVED', 'ACTIVE'].includes(String(ad.status).toUpperCase())
                            ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                            : 'text-amber-600 bg-amber-50 hover:bg-amber-100 border-amber-200'
                        }`} 
                        title={['APPROVED', 'ACTIVE'].includes(String(ad.status).toUpperCase()) ? 'คลิกเพื่อ พักแคมเปญชั่วคราว (Pause)' : 'คลิกเพื่อ เปิดใช้งานโฆษณาต่อ (Resume)'}
                      >
                        <Power size={16} />
                      </button>
                    )}
                    {['PENDING', 'REJECTED'].includes(String(ad.status).toUpperCase()) && onResubmitAd && (
                      <button 
                        onClick={() => onResubmitAd(ad)} 
                        className="p-2.5 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-lg transition-all shadow-xs border border-amber-200" 
                        title="ส่งคำร้องขออนุมัติอีกครั้ง (Resubmit)"
                      >
                        <RotateCw size={16} />
                      </button>
                    )}
                    <button onClick={() => onEditAd(ad)} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all shadow-xs border border-transparent hover:border-indigo-100" title="ดูรายละเอียด / แก้ไขโฆษณา">
                      <Edit size={16} />
                    </button>
                    <button onClick={() => onDeleteAd(ad.id)} className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all shadow-xs border border-transparent hover:border-rose-100" title="ลบโฆษณา">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdListTable;