import { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Store, 
  Phone, 
  MapPin, 
  Clock, 
  ExternalLink, 
  Check, 
  X, 
  Navigation, 
  ZoomIn,
  Sparkles,
  Wrench,
  FileText,
  User,
  Copy,
  CheckCircle2,
  XCircle,
  Ban,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared/src/utils/imageProcessingUtils.js';

const JUNK_URL_VALUES = new Set(['-', '--', '---', 'ไม่มี', 'none', 'n/a', 'null', 'undefined', 'http://', 'https://']);

/**
 * กรองและจัดรูปแบบลิงก์โซเชียลให้ปลอดภัย (กันค่าว่าง, ขีด '-', หรือลิงก์ขยะ)
 */
const normalizeSocialUrl = (rawUrl) => {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (JUNK_URL_VALUES.has(lower)) return null;

  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '').replace(/^\/+/, '');
  if (!withoutProtocol || JUNK_URL_VALUES.has(withoutProtocol.toLowerCase())) return null;

  const hostPart = withoutProtocol.split('/')[0].split('?')[0];
  if (!hostPart || !hostPart.includes('.') || hostPart.startsWith('.') || hostPart.endsWith('.')) {
    return null;
  }

  const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${withoutProtocol}`;
  try {
    const parsed = new URL(href);
    const cleanHost = parsed.hostname.replace(/^www\./i, '');
    const shortPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.slice(0, 22) : '';
    const displayHost = `${cleanHost}${shortPath}${parsed.pathname.length > 22 ? '…' : ''}`;
    return { href: parsed.toString(), displayHost };
  } catch {
    return null;
  }
};

export default function StoreProfileApprovalCard({ 
  todo, 
  isProcessing, 
  urgencyLevel, 
  handleAction, 
  getStatusBadge, 
  formatDate, 
  handleRejectClick,
  embedded = false
}) {
  const [previewImage, setPreviewImage] = useState(null);
  const [copiedId, setCopiedId] = useState(false);
  const [isRichExpanded, setIsRichExpanded] = useState(false);

  const store = todo.adPayload || todo.adDetails || todo.payload?.adPayload || todo.payload?.adDetails || {};
  const storeName = store.title || store.partnerName || todo.customerName || todo.title?.replace('ตรวจสอบนามบัตร: ', '') || 'ไม่ระบุชื่อร้าน';
  const partnerUid = todo.partnerId || todo.createdBy || store.ownerId || (todo.targetSkuId?.startsWith('AD-CARD-') ? todo.targetSkuId.replace('AD-CARD-', '') : '') || '';
  const customerId = todo.accountId || todo.customerId || store.accountId || store.customerId || (partnerUid ? partnerUid.substring(0, 8).toUpperCase() : '');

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

  const phone = store.phone || todo.phone || '';
  const description = store.description || '';
  const services = store.services || '';
  const richDescription = store.richDescription || '';
  const openHours = store.openHours || '';
  const address = typeof store.address === 'string' ? store.address.trim() : '';
  const landmarks = typeof store.landmarks === 'string' ? store.landmarks.trim() : '';
  const latitude = store.latitude;
  const longitude = store.longitude;
  const hasCoordinates = Boolean(latitude && longitude);
  const mapLink = store.googleMapLink || (hasCoordinates ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}` : null);
  
  const rawStoreImage = store.imageUrl || store.storeImage || '';
  const storeImage = rawStoreImage && rawStoreImage !== '/logo.png' ? rawStoreImage : '';
  const galleryImages = Array.isArray(store.galleryImages) ? store.galleryImages.filter(Boolean) : [];

  const formattedLocation = address && landmarks
    ? `${address} (จุดสังเกต: ${landmarks})`
    : address || (landmarks ? `จุดสังเกต: ${landmarks}` : '');

  const socialLinks = [
    { label: 'LINE', badge: 'L', raw: store.lineUrl, badgeBg: 'bg-emerald-500 text-white' },
    { label: 'Messenger', badge: 'M', raw: store.messengerUrl, badgeBg: 'bg-blue-600 text-white' },
    { label: 'Shopee', badge: 'S', raw: store.shopeeUrl, badgeBg: 'bg-orange-500 text-white' },
    { label: 'Lazada', badge: 'Lz', raw: store.lazadaUrl, badgeBg: 'bg-indigo-600 text-white' },
    { label: 'TikTok', badge: 'T', raw: store.tiktokUrl, badgeBg: 'bg-slate-900 text-white' },
    { label: 'YouTube', badge: 'YT', raw: store.youtubeUrl, badgeBg: 'bg-red-600 text-white' },
    { label: 'Website', badge: 'W', raw: store.websiteUrl, badgeBg: 'bg-cyan-600 text-white' },
  ]
    .map((item) => {
      const normalized = normalizeSocialUrl(item.raw);
      return normalized ? { ...item, ...normalized } : null;
    })
    .filter(Boolean);

  const urgencyRing = !embedded && urgencyLevel === 'high'
    ? 'ring-2 ring-red-400/60'
    : !embedded && urgencyLevel === 'medium'
    ? 'ring-1 ring-amber-400/60'
    : 'ring-1 ring-slate-200/80 dark:ring-slate-700';

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-[16px] shadow-[0_20px_48px_-16px_rgba(15,23,42,0.16),0_4px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden flex flex-col relative ${embedded ? 'ring-1 ring-slate-200/80 dark:ring-slate-700' : `h-full ${urgencyRing}`}`}>
      
      {/* Loading Overlay */}
      {isProcessing && (
        <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs z-30 flex flex-col items-center justify-center transition-all duration-300">
          <div className="animate-spin rounded-full h-10 w-10 border-b-4 border-indigo-600 mb-2"></div>
          <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">กำลังดำเนินการ...</span>
        </div>
      )}

      {/* Standalone Card Header (ซ่อนเมื่อฝังใน /todo Detail ที่มี Header ด้านบนแล้ว) */}
      {!embedded && (
        <div className="px-5 py-3.5 bg-slate-50/90 dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-[10px] text-indigo-600 dark:text-indigo-400 shrink-0">
              <Store size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                  ร้านค้าพาร์ทเนอร์
                </span>
                {isHighPriority && (
                  <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-[6px]">ด่วนมาก</span>
                )}
                <span className="text-[11px] font-mono text-slate-400">#{todo.id?.slice(-6).toUpperCase()}</span>
              </div>
              <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-sm truncate" title={storeName}>
                {storeName}
              </h3>
            </div>
          </div>
          {getStatusBadge ? getStatusBadge(todo.status) : null}
        </div>
      )}

      {/* Main 2-Column Executive Storefront Dossier (5/7 Split) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-slate-200/70 dark:divide-slate-700">
        
        {/* Left Column (5/12): Visuals, Gallery, Location & Map */}
        <div className="lg:col-span-5 p-5 bg-slate-50/60 dark:bg-slate-900/35 flex flex-col gap-4">
          
          {/* Hero Storefront Image */}
          <div
            onClick={() => storeImage && setPreviewImage(storeImage)}
            className={`aspect-[16/10] w-full rounded-[12px] overflow-hidden relative group shadow-[0_14px_30px_-10px_rgba(15,23,42,0.28),0_4px_10px_-4px_rgba(15,23,42,0.12)] hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.34)] transition-all ring-1 ring-slate-200/80 dark:ring-slate-700 bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center ${storeImage ? 'cursor-pointer' : ''}`}
          >
            {storeImage ? (
              <>
                <img
                  src={getRenderableImageUrl(storeImage)}
                  alt={storeName}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => handleImageError(e, storeImage, '/dh-logo.png')}
                />
                <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-900/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity backdrop-blur-xs">
                  <ZoomIn size={15} />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400">
                <Store size={30} className="mb-1.5 opacity-60" />
                <span className="text-xs font-semibold">ไม่มีรูปหน้าร้าน</span>
              </div>
            )}

            {/* Floating ID Glass Pill */}
            {customerId && (
              <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-white/95 hover:bg-white text-slate-900 text-[11px] font-mono font-bold shadow-[0_4px_12px_rgba(15,23,42,0.28)] transition-colors cursor-pointer"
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
              </div>
            )}
          </div>

          {/* Gallery 4-Column Grid */}
          {galleryImages.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
                ภาพบรรยากาศร้าน ({galleryImages.length})
              </span>
              <div className="grid grid-cols-4 gap-2">
                {galleryImages.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    onClick={() => setPreviewImage(imgUrl)}
                    className="aspect-square rounded-[10px] bg-white dark:bg-slate-800 overflow-hidden cursor-pointer relative group ring-1 ring-slate-200/80 dark:ring-slate-700 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.14)] hover:shadow-[0_10px_20px_-6px_rgba(15,23,42,0.24)] hover:-translate-y-0.5 transition-all"
                  >
                    <img
                      src={getRenderableImageUrl(imgUrl)}
                      alt={`gallery-${idx}`}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageError(e, imgUrl, '/dh-logo.png')}
                    />
                    <div className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                      <ZoomIn size={13} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Location & Map Block */}
          {(formattedLocation || hasCoordinates || mapLink) && (
            <div className="bg-white dark:bg-slate-800 rounded-[12px] p-3.5 ring-1 ring-slate-200/80 dark:ring-slate-700 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_2px_6px_-2px_rgba(15,23,42,0.05)] space-y-2.5 mt-auto">
              <div className="flex items-start gap-2 text-xs">
                <MapPin size={15} className="text-rose-500 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  {formattedLocation && (
                    <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                      {formattedLocation}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-slate-400">
                    {hasCoordinates ? `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}` : 'ไม่ระบุพิกัด GPS'}
                  </p>
                </div>
              </div>
              {mapLink && (
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 hover:bg-blue-100/80 dark:bg-blue-950/40 py-2 rounded-[8px] shadow-[0_2px_8px_-2px_rgba(37,99,235,0.22)] hover:shadow-[0_4px_12px_-2px_rgba(37,99,235,0.32)] transition-all"
                >
                  <Navigation size={12} /> เปิดแผนที่ Google Maps <ExternalLink size={11} className="opacity-70" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Right Column (7/12): Contact Header, Editorial Info, Social Channels */}
        <div className="lg:col-span-7 p-5 flex flex-col gap-5">
          
          {/* Contact & Timestamp Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_8px_18px_-4px_rgba(16,185,129,0.45)] flex items-center justify-center shrink-0">
                <Phone size={18} />
              </div>
              <div className="min-w-0">
                {phone ? (
                  <a
                    href={`tel:${phone}`}
                    className="text-xl font-black tracking-tight text-slate-900 dark:text-white hover:text-indigo-600 transition-colors block leading-none"
                  >
                    {phone}
                  </a>
                ) : (
                  <span className="text-sm text-slate-400 italic font-medium">ไม่มีเบอร์โทรศัพท์</span>
                )}
                {openHours && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
                    <Clock size={12} className="text-slate-400 shrink-0" />
                    <span>เวลาทำการ: {openHours}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="text-right text-[11px] text-slate-400 shrink-0">
              <span className="block">ส่งคำขอเมื่อ</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {formatDate(todo.createdAt || todo.requestedAt)}
              </span>
            </div>
          </div>

          {/* Highlight / Short Description */}
          {description && (
            <div className="bg-amber-50/75 dark:bg-amber-950/25 rounded-[12px] px-4 py-3 ring-1 ring-amber-200/60 dark:ring-amber-900/40 shadow-[0_6px_16px_-6px_rgba(217,119,6,0.18),0_2px_4px_-1px_rgba(217,119,6,0.08)]">
              <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300 text-[11px] mb-1">
                <Sparkles size={12} className="text-amber-500 shrink-0" /> คำอธิบายสั้นๆ (จุดเด่นร้าน)
              </div>
              <p className="text-[13px] text-slate-900 dark:text-slate-100 font-semibold leading-relaxed">
                {description}
              </p>
            </div>
          )}

          {/* Services */}
          {services && (
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                <Wrench size={12} className="text-indigo-500 shrink-0" /> รูปแบบการให้บริการ (Services)
              </div>
              <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                {services}
              </p>
            </div>
          )}

          {/* Rich Description */}
          {richDescription && richDescription !== services && richDescription !== description && (
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                <FileText size={12} className="text-slate-400 shrink-0" /> รายละเอียดร้านค้าแบบเต็ม
              </div>
              <p className={`text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line ${isRichExpanded ? '' : 'line-clamp-3'}`}>
                {richDescription}
              </p>
              {richDescription.length > 140 && (
                <button
                  type="button"
                  onClick={() => setIsRichExpanded((prev) => !prev)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  {isRichExpanded ? (
                    <>ย่อลง <ChevronUp size={13} /></>
                  ) : (
                    <>อ่านเพิ่มเติม <ChevronDown size={13} /></>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Social Channels (2-Column Grid) */}
          {socialLinks.length > 0 && (
            <div className="mt-auto pt-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2.5">
                ช่องทางติดต่อ / โซเชียล ({socialLinks.length} ช่องทาง)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {socialLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    title={link.href}
                    className="bg-white hover:bg-slate-50 dark:bg-slate-900/60 dark:hover:bg-slate-900 ring-1 ring-slate-200/80 dark:ring-slate-700 rounded-[10px] px-3 py-2 flex items-center gap-2.5 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.10),0_1px_3px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_22px_-6px_rgba(15,23,42,0.18)] hover:-translate-y-0.5 transition-all group min-w-0"
                  >
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-[8px] text-[10px] font-black shrink-0 shadow-2xs ${link.badgeBg}`}>
                      {link.badge}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                        {link.label}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {link.displayHost}
                      </span>
                    </div>
                    <ExternalLink size={12} className="shrink-0 text-slate-400 group-hover:text-slate-600 transition-colors" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer (Right-aligned, proportional buttons) */}
      <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200/70 dark:border-slate-700 shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.08)] flex flex-wrap items-center justify-between gap-3">
        {isFinished ? (
          statusLower === 'rejected' ? (
            <div className="w-full bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-[12px] text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <XCircle size={15} className="shrink-0" />
                <span>ปฏิเสธคำขอร้านค้านี้แล้ว</span>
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
              <span>อนุมัติเปิดใช้งานร้านค้าเรียบร้อยแล้ว</span>
            </div>
          )
        ) : (
          <>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              ตรวจสอบรูปภาพ พิกัด และลิงก์ให้ครบถ้วนก่อนอนุมัติ
            </span>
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
                title="อนุมัติข้อมูลร้านค้าให้เปิดใช้งานบนระบบ"
              >
                <Check size={16} strokeWidth={3} /> อนุมัติร้านค้า
              </button>
            </div>
          </>
        )}
      </div>

      {/* Lightbox Preview Modal (Portal) */}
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
              alt="Preview" 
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
