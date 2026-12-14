import React, { useState } from 'react';
import { ShieldAlert, Heart, AlertTriangle } from 'lucide-react';
import StoreProfileBasicInfo from './StoreProfileBasicInfo';
import StoreProfileSocialLinks from './StoreProfileSocialLinks';
import StoreProfileLocation from './StoreProfileLocation';

import { useStoreProfile } from './hooks/useStoreProfile';
import { useGeolocation } from '../../../../hooks/useGeolocation';
import { useToast } from '../../../../context/ToastContext';

const getSectionLinks = (galleryCount) => [
  { id: 'store-sec-basic', label: '1. รูปภาพและข้อมูลหลัก' },
  { id: 'store-sec-gallery', label: `2. แกลลอรี่ (${galleryCount}/6)` },
  { id: 'store-sec-social', label: '3. โซเชียล & ติดต่อ' },
  { id: 'store-sec-location', label: '4. ที่อยู่ & พิกัด GPS v2' }
];

const StoreProfileForm = ({
  storeData,
  setStoreData,
  user,
  appId,
  businessCardAd,
  fetchMyAds,
  userCredit = 0,
  hasDraft = false,
  isDraftSaving = false,
  commitSavedData,
  claimAmount = 35,
  canClaimMonthly = false
}) => {
  const { showToast } = useToast();
  const sectionLinks = getSectionLinks((storeData?.galleryImages || []).length);
  const [activeJump, setActiveJump] = useState('store-sec-basic');

  const {
    savingStore,
    uploadingStoreImage,
    uploadingGallery,
    isAdPending,
    handleStoreImageUpload,
    handleGalleryImageUpload,
    handleRemoveGalleryImage,
    handleToggleSupport,
    handleSaveStore
  } = useStoreProfile(storeData, setStoreData, user, appId, businessCardAd, fetchMyAds, commitSavedData);

  const { getUserCurrentLocation, isLocating } = useGeolocation();

  const handleGetLocation = async () => {
    try {
      const coords = await getUserCurrentLocation();
      const googleMapLink = `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`;
      setStoreData(prev => ({
        ...prev,
        latitude: coords.latitude,
        longitude: coords.longitude,
        googleMapLink,
        mapPlacePreview: null
      }));
      if (typeof coords.accuracy === 'number' && coords.accuracy > 1000) {
        showToast('ดึงพิกัดแล้ว แต่ความแม่นยำต่ำ (อาจจับจากสัญญาณเน็ต) แนะนำให้เช็คหมุดหรือวางลิงก์ Google Maps ครับ', 'warning');
      } else {
        showToast('ดึงพิกัดตำแหน่งปัจจุบันสำเร็จแล้วครับ 📍', 'success');
      }
      return coords;
    } catch (error) {
      if (error?.isPermissionDenied || error?.code === 1) {
        showToast('💡 หากต้องการให้ระบุพิกัดอัตโนมัติ สามารถแตะเปิดการอนุญาตที่ไอคอน 🔒 ข้างแถบ URL ได้ครับ', 'info');
      } else {
        console.error('🔥 Geolocation Error:', error);
        showToast(error?.message || 'ไม่สามารถค้นหาพิกัดได้ในขณะนี้', 'warning');
      }
      throw error;
    }
  };

  const handleJumpSection = (sectionId) => {
    setActiveJump(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const cardStatusUpper = String(businessCardAd?.status || '').toUpperCase();
  const isApprovedAndLive = businessCardAd && ['APPROVED', 'ACTIVE'].includes(cardStatusUpper);
  const isSwitchOn = businessCardAd
    ? ['APPROVED', 'ACTIVE'].includes(cardStatusUpper)
    : Boolean(storeData.isSupportActive);
  const hasNoCredit = Number(userCredit || 0) <= 0;
  const isOutOfCreditStatus = cardStatusUpper === 'OUT_OF_CREDIT' || (isApprovedAndLive && hasNoCredit);

  // 📊 สถิตินามบัตรและหน้าร้าน 5 มิติ (Views, Clicks, CTR, Store Views, Likes)
  const views = Math.max(0, Number(businessCardAd?.stats?.views || 0));
  const clicks = Math.max(0, Number(businessCardAd?.stats?.clicks || 0));
  const storeViews = Math.max(0, Number(storeData?.viewCount || 0));
  const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) : '0.0';
  const likes = Math.max(0, Number(storeData?.likeCount || 0));

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* ⚠️ Out-of-Credit Alert Strip */}
      {isOutOfCreditStatus && (
        <div className="bg-amber-50 border border-amber-200 rounded-[12px] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            <span>
              <strong>เครดิตโฆษณาหมด (0 Pts)</strong> — นามบัตรถูกพักการแสดงผลชั่วคราว
              {canClaimMonthly
                ? ` กดปุ่ม "รับฟรี +${claimAmount} เครดิต" ด้านบนเพื่อปลดล็อกกลับมาทำงานอัตโนมัติได้ทันทีครับ`
                : ' กรุณาติดต่อทีมงานเพื่อเติมเครดิตโฆษณา'}
            </span>
          </div>
          {!canClaimMonthly && (
            <a
              href="https://lin.ee/qvpMIb6"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-[8px] text-[11px] shrink-0"
            >
              ติดต่อเติมเครดิต
            </a>
          )}
        </div>
      )}

      {/* 📊 Soft Sky-White Telemetry, Ad Switch & Quick Jump Card */}
      <div className="bg-white rounded-[12px] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="bg-[#f4f8fd] px-4 sm:px-5 py-3.5 border-b border-slate-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <div className="flex items-baseline gap-1.5" title="จำนวนครั้งที่นามบัตรโฆษณาแสดงผลในระบบ">
              <span className="text-slate-500 text-xs">การมองเห็น</span>
              <span className="font-semibold text-slate-900 tabular-nums text-[15px]">{views.toLocaleString()}</span>
              <span className="text-[11px] text-slate-400">ครั้ง</span>
            </div>
            <span className="hidden sm:inline-block w-px h-4 bg-slate-200" />
            <div className="flex items-baseline gap-1.5" title="จำนวนครั้งที่มีผู้คลิกนามบัตรโฆษณา">
              <span className="text-slate-500 text-xs">คลิก</span>
              <span className="font-semibold text-indigo-600 tabular-nums text-[15px]">{clicks.toLocaleString()}</span>
              <span className="text-[11px] text-slate-400">ครั้ง</span>
            </div>
            <span className="hidden sm:inline-block w-px h-4 bg-slate-200" />
            <div className="flex items-baseline gap-1.5" title="อัตราส่วนการคลิกนามบัตรเทียบกับการมองเห็น">
              <span className="text-slate-500 text-xs">CTR</span>
              <span className="font-semibold text-emerald-600 tabular-nums text-[15px]">{ctr}%</span>
            </div>
            <span className="hidden sm:inline-block w-px h-4 bg-slate-200" />
            <div className="flex items-baseline gap-1.5" title="จำนวนครั้งที่มีผู้เข้าชมหน้าโปรไฟล์ร้าน (/store)">
              <span className="text-slate-500 text-xs">เข้าชมร้าน</span>
              <span className="font-semibold text-[#0870B8] tabular-nums text-[15px]">{storeViews.toLocaleString()}</span>
              <span className="text-[11px] text-slate-400">ครั้ง</span>
            </div>
            <span className="hidden sm:inline-block w-px h-4 bg-slate-200" />
            <div className="flex items-baseline gap-1.5" title="ยอดผู้กดถูกใจร้านค้า">
              <span className="text-slate-500 text-xs inline-flex items-center gap-1">
                <Heart size={12} className="text-rose-500 fill-rose-500 shrink-0" /> ถูกใจ
              </span>
              <span className="font-semibold text-rose-600 tabular-nums text-[15px]">{likes.toLocaleString()}</span>
            </div>
          </div>

          {/* Business Card Toggle Switch */}
          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-slate-200/70">
            <div className="text-left lg:text-right leading-snug">
              <div className="text-xs font-semibold text-slate-800">นามบัตรโฆษณาบนเรดาร์</div>
              <div className="mt-0.5">
                {cardStatusUpper === 'PAUSED' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                    ● พักการแสดงผล (Paused)
                  </span>
                ) : isAdPending ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                    ● รอตรวจสอบ (Pending)
                  </span>
                ) : isOutOfCreditStatus ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-600">
                    ● เครดิตหมด (Out of Credit)
                  </span>
                ) : isApprovedAndLive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                    ● โฆษณาทำงานอยู่ (Live)
                  </span>
                ) : cardStatusUpper === 'REJECTED' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-600">
                    ● ไม่ผ่านอนุมัติ
                  </span>
                ) : isSwitchOn ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                    ● รอการบันทึก (กดบันทึกด้านล่าง)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/80 text-slate-600">
                    ● ปิดการแสดงผล
                  </span>
                )}
              </div>
            </div>

            <label className={`relative inline-flex items-center shrink-0 ${isAdPending ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isSwitchOn}
                onChange={() => handleToggleSupport(!isSwitchOn)}
                disabled={isAdPending}
              />
              <div className="w-12 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600 shadow-inner" />
            </label>
          </div>
        </div>

        {/* 🧭 Quick Section Jump Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {sectionLinks.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleJumpSection(sec.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeJump === sec.id
                  ? 'bg-[#0870B8] text-white font-semibold shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>
      </div>

      {/* 🛑 กล่องแจ้งเตือนเหตุผลการปฏิเสธจากผู้จัดการ */}
      {cardStatusUpper === 'REJECTED' && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-[12px] flex items-start gap-3">
          <div className="p-1.5 bg-rose-100 text-rose-600 rounded-[8px] shrink-0 mt-0.5">
            <ShieldAlert size={18} />
          </div>
          <div className="flex-1">
            <h4 className="text-xs font-bold text-rose-800">คำขอเปิดนามบัตรไม่ผ่านการอนุมัติ</h4>
            <p className="text-xs text-rose-700 mt-1">
              <b>เหตุผลจากผู้จัดการ:</b> {businessCardAd.rejectReason || 'ข้อมูลไม่ผ่านเกณฑ์การตรวจสอบ กรุณาตรวจสอบความถูกต้องของข้อมูลร้านและพิกัด'}
            </p>
            <p className="text-[11px] text-rose-600/80 mt-1">💡 ท่านสามารถแก้ไขข้อมูลร้านให้ถูกต้องด้านล่าง แล้วกด "บันทึกข้อมูลร้านค้า" ได้ทันที</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSaveStore} className="space-y-4">
        {/* Card 1: Basic Info & Gallery */}
        <section id="store-sec-basic" className="bg-white rounded-[12px] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)] p-5 sm:p-6 scroll-mt-24">
          <StoreProfileBasicInfo
            storeData={storeData}
            setStoreData={setStoreData}
            hasDraft={hasDraft}
            isDraftSaving={isDraftSaving}
            uploadingStoreImage={uploadingStoreImage}
            handleStoreImageUpload={handleStoreImageUpload}
            uploadingGallery={uploadingGallery}
            handleGalleryImageUpload={handleGalleryImageUpload}
            handleRemoveGalleryImage={handleRemoveGalleryImage}
          />
        </section>

        {/* Card 2: Social & Contact Channels */}
        <section id="store-sec-social" className="bg-white rounded-[12px] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)] p-5 sm:p-6 scroll-mt-24">
          <StoreProfileSocialLinks
            storeData={storeData}
            setStoreData={setStoreData}
          />
        </section>

        {/* Card 3: Location & Smart GPS Radar v2 */}
        <section id="store-sec-location" className="bg-white rounded-[12px] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)] p-5 sm:p-6 scroll-mt-24">
          <StoreProfileLocation
            storeData={storeData}
            setStoreData={setStoreData}
            handleGetLocation={handleGetLocation}
            locationLoading={isLocating}
          />
        </section>

        {/* 💾 Sticky Save Action Bar */}
        <div className="sticky bottom-3 z-20 rounded-[12px] bg-white/95 backdrop-blur-xs border border-slate-200/80 px-4 sm:px-5 py-3 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.12)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <span className="text-xs text-slate-500">
            การแก้ไขข้อมูลร้านจะส่งให้แอดมินตรวจสอบก่อนแสดงผลบนแผนที่เรดาร์
          </span>
          <button
            type="submit"
            disabled={savingStore}
            className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] bg-[#0870B8] hover:bg-[#065A96] text-white text-sm font-semibold rounded-[8px] shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
          >
            {savingStore ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>กำลังบันทึก...</span>
              </>
            ) : (
              <span>บันทึกข้อมูลร้านค้า</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StoreProfileForm;
