import { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Link2,
  LocateFixed,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  ChevronDown,
  Sparkles,
  Map as MapIcon
} from 'lucide-react';
import { useToast } from '../../../../context/ToastContext';
import { resolveMapInput, checkIsInThailand } from '../../../../firebase/mapLinkResolverService';
import GoogleMapPreviewCard from '../../../common/GoogleMapPreviewCard';

// 🛡️ In-memory geocode cache to avoid rate-limiting (403 Forbidden) on Nominatim
const geocodeCache = new Map();

const StoreProfileLocation = ({ storeData, setStoreData, handleGetLocation, locationLoading }) => {
  const { showToast } = useToast();
  const [resolvingName, setResolvingName] = useState(false);
  const [resolvedName, setResolvedName] = useState('');
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(storeData.googleMapLink || '');
  const [linkError, setLinkError] = useState('');
  const [internalLoading, setInternalLoading] = useState(false);
  const [justFetched, setJustFetched] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [showEmbedMap, setShowEmbedMap] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const successTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  // Sync linkInput when storeData loads from Firestore (e.g. initial load or draft restore)
  useEffect(() => {
    const incoming = storeData.mapPlacePreview?.shareUrl || storeData.googleMapLink || '';
    if (incoming && !linkInput) {
      setLinkInput(incoming);
    }
  }, [storeData.googleMapLink, storeData.mapPlacePreview?.shareUrl]);

  const isLoading = Boolean(locationLoading || internalLoading);

  const onGetLocation = async () => {
    if (isLoading) return;
    setInternalLoading(true);
    setLinkError('');
    try {
      if (handleGetLocation) {
        const coords = await handleGetLocation();
        setGpsAccuracy(typeof coords?.accuracy === 'number' ? coords.accuracy : null);
        if (coords?.latitude && coords?.longitude) {
          setLinkInput(`${coords.latitude}, ${coords.longitude}`);
        }
      }
      setJustFetched(true);
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => {
        setJustFetched(false);
      }, 2500);
    } catch {
      // Toast error is handled in handleGetLocation
    } finally {
      setInternalLoading(false);
    }
  };

  // Reverse geocoding fallback ONLY when no Smart Link placeAddress exists (e.g. legacy or GPS-only)
  useEffect(() => {
    if (storeData.mapPlacePreview?.placeAddress) {
      setResolvedName(storeData.mapPlacePreview.placeAddress);
      return;
    }

    const lat = Number(storeData.latitude);
    const lng = Number(storeData.longitude);

    if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
      setResolvedName('');
      return;
    }

    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (geocodeCache.has(cacheKey)) {
      setResolvedName(geocodeCache.get(cacheKey));
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        setResolvingName(true);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          {
            signal: controller.signal,
            headers: {
              Accept: 'application/json',
              'Accept-Language': 'th,en;q=0.9'
            }
          }
        );

        if (!res.ok) {
          setResolvedName('พิกัดพร้อมใช้งาน (ไม่สามารถดึงชื่อตำบล/อำเภอได้)');
          return;
        }

        const data = await res.json();
        const displayName = data?.display_name || 'พิกัดร้านค้าที่เลือกไว้';
        geocodeCache.set(cacheKey, displayName);
        setResolvedName(displayName);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setResolvedName('พิกัดพร้อมใช้งาน');
        }
      } finally {
        setResolvingName(false);
      }
    }, 600);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [storeData.latitude, storeData.longitude, storeData.mapPlacePreview?.placeAddress]);

  const handleResolveInput = async () => {
    if (resolvingLink) return;
    setLinkError('');
    setResolvingLink(true);
    try {
      const resolved = await resolveMapInput(linkInput);
      setStoreData((prev) => ({
        ...prev,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
        googleMapLink: resolved.googleMapLink,
        mapPlacePreview: resolved.mapPlacePreview || null
      }));
      setGpsAccuracy(null);
      if (!resolved.isInThailand) {
        showToast('พบพิกัดแล้ว แต่ตำแหน่งอยู่นอกประเทศไทย กรุณาเช็คหมุดบนแผนที่อีกครั้งครับ', 'warning');
      } else {
        showToast(
          resolved.mapPlacePreview?.source === 'smart_link'
            ? 'แกะลิงก์ Google Maps และตั้งค่าพิกัดสำเร็จ 📍'
            : 'ตรวจสอบและตั้งค่าพิกัดสำเร็จ 📍',
          'success'
        );
      }
    } catch (err) {
      const msg = err?.message || 'ไม่สามารถตรวจสอบลิงก์หรือพิกัดได้';
      setLinkError(msg);
      showToast(msg, 'error');
    } finally {
      setResolvingLink(false);
    }
  };

  const handleClearPreview = () => {
    setStoreData((prev) => ({
      ...prev,
      mapPlacePreview: null,
      googleMapLink:
        prev.latitude && prev.longitude
          ? `https://www.google.com/maps?q=${prev.latitude},${prev.longitude}`
          : ''
    }));
  };

  const lat = Number(storeData.latitude);
  const lng = Number(storeData.longitude);
  const hasCoords = Boolean(lat && lng && !isNaN(lat) && !isNaN(lng));
  const outOfThailand = hasCoords && !checkIsInThailand(lat, lng);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[8px] bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <MapPin size={17} />
          </div>
          <div>
            <h4 className="text-[15px] font-semibold text-slate-900">ตำแหน่งที่ตั้งร้าน &amp; ระบบเรดาร์ GPS v2</h4>
            <p className="text-xs text-slate-500">วางลิงก์แชร์ Google Maps ครั้งเดียวจบ — ได้ทั้งการ์ดหน้าร้านและพิกัดเรดาร์</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDF4FB] text-[#0870B8] text-[11px] font-semibold">
          <Sparkles size={12} /> รองรับลิงก์แชร์ Google Maps
        </span>
      </div>

      {/* Text Address + Landmarks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">ที่อยู่ร้านแบบละเอียด</label>
          <textarea
            value={storeData.address || ''}
            onChange={(e) => setStoreData({ ...storeData, address: e.target.value })}
            placeholder="บ้านเลขที่, ซอย, ถนน, ตำบล, อำเภอ, จังหวัด, รหัสไปรษณีย์"
            rows={2}
            className="w-full px-3.5 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#0870B8] rounded-[8px] text-sm text-slate-900 resize-none outline-hidden transition-colors"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">สถานที่สำคัญใกล้เคียง (จุดสังเกต)</label>
          <textarea
            value={storeData.landmarks || ''}
            onChange={(e) => setStoreData({ ...storeData, landmarks: e.target.value })}
            placeholder="เช่น ตรงข้ามเซเว่น, ใกล้ตลาด, ข้างๆ เซียร์รังสิต..."
            rows={2}
            className="w-full px-3.5 py-2.5 bg-slate-50/70 focus:bg-white border border-slate-200 focus:border-[#0870B8] rounded-[8px] text-sm text-slate-900 resize-none outline-hidden transition-colors"
          />
        </div>
      </div>

      {/* 🎯 Smart Google Maps Link & Radar Hub */}
      <div className="rounded-[10px] bg-[#f4f8fd] border border-sky-200/70 p-4 sm:p-5 space-y-4">
        <div>
          <p className="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
            <Link2 size={15} className="text-[#0870B8]" />
            <span>1. ปักหมุดร้านด้วยลิงก์ Google Maps (แนะนำ)</span>
          </p>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            กด <b className="text-slate-800">"แชร์ &gt; คัดลอกลิงก์"</b> จากแอป Google Maps แล้วนำมาวางด้านล่าง (หรือวางตัวเลขพิกัดเดิมก็ได้)
          </p>
        </div>

        {/* Primary Paste Input + Single Primary CTA */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={linkInput}
            onChange={(e) => {
              setLinkInput(e.target.value);
              if (linkError) setLinkError('');
            }}
            placeholder="วางลิงก์ https://maps.app.goo.gl/... หรือตัวเลขพิกัด เช่น 13.956, 100.567"
            className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 focus:border-[#0870B8] focus:ring-3 focus:ring-[#0870B8]/15 rounded-[8px] text-sm text-slate-900 outline-hidden placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={handleResolveInput}
            disabled={resolvingLink}
            className="min-h-[44px] px-5 rounded-[8px] bg-[#0870B8] hover:bg-[#065A96] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {resolvingLink ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>กำลังดึงข้อมูลร้าน...</span>
              </>
            ) : (
              <span>ตรวจสอบลิงก์</span>
            )}
          </button>
        </div>

        {/* Calm Secondary Fallback Option (Zero competition with Primary CTA) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
          <span className="text-slate-500">ยังไม่มีหมุดบน Google Maps? ใช้ตำแหน่งปัจจุบันของเครื่องแทนได้</span>
          <button
            type="button"
            disabled={isLoading}
            onClick={onGetLocation}
            className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-[9px] text-xs font-semibold border transition-all shrink-0 cursor-pointer active:scale-[0.98] ${
              justFetched
                ? 'bg-gradient-to-b from-emerald-600 to-emerald-700 border-emerald-500/80 text-white shadow-[0_3px_10px_-2px_rgba(5,150,105,0.35),inset_0_1px_0_rgba(255,255,255,0.18)]'
                : isLoading
                  ? 'bg-slate-800 border-slate-700 text-slate-200 cursor-wait'
                  : 'bg-gradient-to-b from-[#1e293b] to-[#0f172a] hover:from-[#26354d] hover:to-[#111c33] border-slate-700/80 text-white shadow-[0_3px_10px_-2px_rgba(15,23,42,0.38),inset_0_1px_0_rgba(255,255,255,0.14)]'
            }`}
          >
            {justFetched ? (
              <>
                <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center">
                  <CheckCircle2 size={13} className="text-white" />
                </span>
                <span>หาตำแหน่งสำเร็จ!</span>
              </>
            ) : isLoading ? (
              <>
                <Loader2 size={14} className="animate-spin text-amber-300" />
                <span>กำลังหาตำแหน่ง...</span>
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-full bg-amber-400/15 flex items-center justify-center">
                  <LocateFixed size={13} className="text-amber-300" />
                </span>
                <span>หาตำแหน่งทันที</span>
              </>
            )}
          </button>
        </div>

        {/* Inline Error Alert */}
        {linkError && (
          <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-start gap-2">
            <AlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{linkError}</span>
          </div>
        )}

        {/* Warnings for accuracy or out-of-Thailand bounds */}
        {gpsAccuracy !== null && gpsAccuracy > 1000 && (
          <div className="p-3 rounded-[8px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              พิกัดนี้อาจคลาดเคลื่อนประมาณ ~{Math.round(gpsAccuracy / 1000)} กม. (เช่น จับจากสัญญาณเน็ตบนคอมพิวเตอร์) แนะนำให้วางลิงก์แชร์จาก Google Maps เพื่อความแม่นยำครับ
            </span>
          </div>
        )}

        {outOfThailand && (
          <div className="p-3 rounded-[8px] bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              พิกัดที่ได้ ({lat.toFixed(4)}, {lng.toFixed(4)}) อยู่นอกประเทศไทย กรุณากด <b>"ดูตำแหน่งหมุดบนแผนที่"</b> เพื่อตรวจสอบความถูกต้องก่อนบันทึกครับ
            </span>
          </div>
        )}

        {/* Preview Card */}
        {hasCoords && (
          <div className="space-y-2.5 pt-2 border-t border-sky-200/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600" />
                {storeData.mapPlacePreview?.source === 'smart_link'
                  ? '2. ตัวอย่างการ์ดที่ลูกค้าจะเห็นบนหน้าร้าน'
                  : resolvingName
                    ? 'กำลังตรวจสอบชื่อสถานที่...'
                    : '2. ตำแหน่งร้านปัจจุบัน (ข้อมูลเดิมใช้งานได้ปกติ)'}
              </span>

              <button
                type="button"
                onClick={() => setShowEmbedMap(!showEmbedMap)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0870B8] hover:underline cursor-pointer"
              >
                <MapIcon size={13} />
                <span>{showEmbedMap ? 'ซ่อนแผนที่ย่อ' : 'ดูแผนที่ย่อ'}</span>
              </button>
            </div>

            <GoogleMapPreviewCard
              placeName={storeData.mapPlacePreview?.placeName || storeData.storeName}
              placeAddress={
                storeData.mapPlacePreview?.placeAddress ||
                resolvedName ||
                storeData.address
              }
              previewImage={storeData.mapPlacePreview?.previewImage}
              shareUrl={storeData.mapPlacePreview?.shareUrl}
              mapsUrl={storeData.googleMapLink}
              latitude={lat}
              longitude={lng}
              fallbackImage={storeData.storeImage}
              variant="settings"
              showCoordsBadge
              onClear={storeData.mapPlacePreview ? handleClearPreview : null}
            />

            {showEmbedMap && (
              <div className="rounded-[10px] overflow-hidden bg-white shadow-xs border border-slate-200/70">
                <iframe
                  title="Google Maps Pin Verification"
                  src={`https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`}
                  className="w-full h-56 border-0"
                  loading="lazy"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Guide Accordion */}
      <div className="rounded-[10px] bg-slate-50 border border-slate-200/60 overflow-hidden">
        <button
          type="button"
          onClick={() => setGuideOpen(!guideOpen)}
          className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-semibold text-slate-700 hover:bg-slate-100/70 transition-colors cursor-pointer"
        >
          <span>ดูวิธีคัดลอกลิงก์จาก Google Maps (3 ขั้นตอน)</span>
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform ${guideOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {guideOpen && (
          <div className="px-4 pb-4 pt-1 text-xs text-slate-600 space-y-1.5 leading-relaxed">
            <p>1. เปิดแอป Google Maps หรือเว็บไซต์ Google Maps แล้วค้นหาชื่อร้านของคุณ</p>
            <p>2. กดปุ่ม <b>"แชร์" (Share)</b> แล้วเลือก <b>"คัดลอกลิงก์" (Copy Link)</b></p>
            <p>3. นำมาวางในช่องด้านบน แล้วกด <b>"ตรวจสอบลิงก์"</b> — ระบบจะแกะพิกัดและดึงการ์ดร้านให้ทันที</p>
            <p className="text-slate-500 pt-1">
              * สำหรับร้านที่เคยตั้งค่าพิกัดไว้แล้ว ข้อมูลเดิมยังทำงานบนเรดาร์ได้ปกติ 100% ไม่จำเป็นต้องลงใหม่ครับ
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default StoreProfileLocation;
