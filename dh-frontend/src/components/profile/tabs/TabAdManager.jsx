import React from 'react';
import { Megaphone, Loader2, Store, Activity, ExternalLink } from 'lucide-react';
import AdListTable from './ad-manager/AdListTable';
import AdFormModal from './ad-manager/AdFormModal';
import MonthlyCreditClaimBar from './ad-manager/MonthlyCreditClaimBar';
import StoreProfileForm from './store-profile/StoreProfileForm';
import { useAdManager } from './hooks/useAdManager';
import { useMonthlyCreditClaim } from './hooks/useMonthlyCreditClaim';

/**
 * 📦 TabAdManager (Pure Presentation Component)
 * Unified Command Bench UI — delegates state & transactions to `useAdManager` and `useMonthlyCreditClaim`.
 */
const TabAdManager = ({ user }) => {
  const {
    loading,
    activeSubTab,
    setActiveSubTab,
    storeData,
    setStoreData,
    ads,
    businessCardAd,
    isFormOpen,
    setIsFormOpen,
    submittingAd,
    isEditMode,
    setIsEditMode,
    formData,
    setFormData,
    uploadingImage,
    creditLimit,
    setCreditLimit,
    isUnlimited,
    setIsUnlimited,
    userCredit,
    lastMonthlyCreditClaimMonth,
    appId,
    COST_PER_IMPRESSION,
    fetchMyAds,
    handleLinkChange,
    handleImageUpload,
    handleEditAd,
    handleCloseForm,
    handleSubmitAd,
    handleDeleteAd,
    handleToggleAdStatus,
    handleResubmitAd,
    hasDraft,
    isDraftSaving,
    discardDraft,
    commitSavedData
  } = useAdManager(user);

  const {
    claimEnabled,
    claimAmount,
    isEligiblePartner,
    isClaimed,
    isOutOfCredit,
    claiming,
    nextResetLabel,
    handleClaim
  } = useMonthlyCreditClaim({
    user,
    businessCardAd,
    lastMonthlyCreditClaimMonth,
    userCredit
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400">
        <Loader2 size={32} className="animate-spin mb-3 text-[#0870B8]" />
        <p className="text-sm font-medium text-slate-500">กำลังโหลดข้อมูลร้านค้าและโฆษณา...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in relative z-10">
      {/* 🏛️ Unified Command Header (DH Navy #132642) */}
      <div className="bg-[#132642] text-white rounded-[10px] overflow-hidden shadow-xs border border-slate-800/80">
        {/* Top Row: Title + Credit & Monthly Claim Capsule */}
        <div className="p-4 sm:px-5 sm:py-4.5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-semibold text-white flex items-center gap-2.5 leading-snug">
              <Megaphone className="text-sky-400 shrink-0" size={22} />
              <span>ศูนย์จัดการโฆษณาและร้านค้า</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1 font-normal">
              จัดการหน้าร้านพาร์ทเนอร์ นามบัตรโฆษณา และแคมเปญสินค้าได้ในหน้าเดียว
            </p>
          </div>

          <MonthlyCreditClaimBar
            userCredit={userCredit}
            claimEnabled={claimEnabled}
            claimAmount={claimAmount}
            isEligiblePartner={isEligiblePartner}
            isClaimed={isClaimed}
            isOutOfCredit={isOutOfCredit}
            claiming={claiming}
            nextResetLabel={nextResetLabel}
            onClaim={handleClaim}
          />
        </div>

        {/* Bottom Sub-Tab Bar + High-Contrast Storefront Link */}
        <div className="bg-[#0D1B30] border-t border-white/10 px-4 sm:px-5 py-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-2 sm:inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveSubTab('store')}
              className={`px-3 sm:px-4 py-2 text-xs sm:text-[13.5px] font-medium rounded-lg flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] transition-colors cursor-pointer ${
                activeSubTab === 'store'
                  ? 'bg-white text-[#132642] font-semibold shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Store size={15} className="shrink-0" />
              <span className="truncate">ข้อมูลร้านซ่อม</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('ads')}
              className={`px-3 sm:px-4 py-2 text-xs sm:text-[13.5px] font-medium rounded-lg flex items-center justify-center gap-1.5 sm:gap-2 min-h-[40px] transition-colors cursor-pointer ${
                activeSubTab === 'ads'
                  ? 'bg-white text-[#132642] font-semibold shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Activity size={15} className="shrink-0" />
              <span className="truncate">โฆษณาสินค้า/แบนเนอร์</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  activeSubTab === 'ads'
                    ? 'bg-[#EDF4FB] text-[#0870B8] font-semibold'
                    : 'bg-white/15 text-slate-200'
                }`}
              >
                {ads.length}
              </span>
            </button>
          </div>

          {user?.uid && (
            <a
              href={`/store/${user.uid}`}
              target="_blank"
              rel="noopener noreferrer"
              title="เปิดดูหน้าร้านของคุณในมุมมองลูกค้า (แท็บใหม่)"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0870B8] hover:bg-[#065A96] border border-sky-400/80 text-white text-xs sm:text-[13px] font-semibold shadow-sm transition-all active:scale-[0.98] shrink-0"
            >
              <Store size={14} className="shrink-0" />
              <span>ดูหน้าร้านของคุณ</span>
              <ExternalLink size={13} className="shrink-0" />
            </a>
          )}
        </div>
      </div>

      {/* Sub-Tab 1: Store Profile */}
      {activeSubTab === 'store' && (
        <StoreProfileForm
          storeData={storeData}
          setStoreData={setStoreData}
          user={user}
          appId={appId}
          businessCardAd={businessCardAd}
          fetchMyAds={fetchMyAds}
          userCredit={userCredit}
          hasDraft={hasDraft}
          isDraftSaving={isDraftSaving}
          discardDraft={discardDraft}
          commitSavedData={commitSavedData}
          claimAmount={claimAmount}
          canClaimMonthly={Boolean(claimEnabled && isEligiblePartner && !isClaimed)}
        />
      )}

      {/* Sub-Tab 2: Ad Campaigns */}
      {activeSubTab === 'ads' && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {isFormOpen ? (
            <AdFormModal
              formData={formData}
              setFormData={setFormData}
              storeData={storeData}
              handleSubmitAd={handleSubmitAd}
              onCloseForm={handleCloseForm}
              handleLinkChange={handleLinkChange}
              handleImageUpload={handleImageUpload}
              uploadingImage={uploadingImage}
              submittingAd={submittingAd}
              creditLimit={creditLimit}
              setCreditLimit={setCreditLimit}
              isUnlimited={isUnlimited}
              setIsUnlimited={setIsUnlimited}
              remainingCredit={isUnlimited ? 9999 : (userCredit - creditLimit)}
              targetImpressions={isUnlimited ? '∞' : Math.floor(creditLimit / COST_PER_IMPRESSION)}
              isEditMode={isEditMode}
            />
          ) : (
            <AdListTable
              ads={ads}
              userCredit={userCredit}
              onOpenForm={() => {
                setIsEditMode(false);
                setIsFormOpen(true);
              }}
              onEditAd={handleEditAd}
              onDeleteAd={handleDeleteAd}
              onToggleStatus={handleToggleAdStatus}
              onResubmitAd={handleResubmitAd}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default TabAdManager;
