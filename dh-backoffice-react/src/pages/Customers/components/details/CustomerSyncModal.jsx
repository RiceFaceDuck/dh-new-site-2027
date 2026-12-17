import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  GitMerge,
  Search,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Megaphone,
  Loader2,
  Sparkles,
  Lock,
  Unlock
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../../../../firebase/config';
import { getCollectionPath } from 'dh-shared';
import { syncCustomerAccount } from '../../../../firebase/customerAdminService';
import {
  resolveCustomerName,
  resolveAccountCode,
  isRealWebAccount,
  findSimilarMergeCandidates,
  buildFullSideBySideRows
} from '../../services/customerMergeAnalyzer';

const resolvePoints = (c) =>
  Number(c?.totalAccumulatedPoints ?? c?.creditPoints ?? c?.stats?.rewardPoints ?? 0);

const resolveWallet = (c) => Number(c?.walletBalance ?? c?.dhWallet ?? 0);

const resolvePartnerInfo = (c) => {
  const s = c?._partnerStats || {};
  const card = c?._businessCard || null;
  const businessCards = Number(s.businessCards ?? (card ? 1 : 0));
  const billboards = Number(s.billboards ?? 0);
  const productLinks = Number(s.productLinks ?? 0);
  const totalAds = Number(s.totalAds ?? c?.partnerAdsCount ?? businessCards + billboards + productLinks);
  return {
    businessCards,
    billboards,
    productLinks,
    totalAds,
    views: Number(card?.views ?? s.views ?? c?.storeViews ?? 0),
    likes: Number(card?.likes ?? s.likes ?? c?.storeLikes ?? 0),
    reviews: Number(card?.reviews ?? s.reviews ?? c?.storeReviews ?? 0),
    card: card || (businessCards > 0 ? {
      storeTitle: resolveCustomerName(c),
      services: c?.services || 'นามบัตรร้านค้า',
      views: Number(s.views || 0),
      likes: Number(s.likes || 0),
      reviews: Number(s.reviews || 0)
    } : null)
  };
};

/**
 * ดึงข้อมูลเต็มของลูกค้า + นามบัตร + โฆษณา + สถิติร้าน Partner แบบ On-Demand (5-6 reads ต่อฝั่ง)
 */
const hydrateCustomerForMerge = async (uid) => {
  if (!uid) return null;
  const userRef = doc(db, getCollectionPath('users'), uid);
  const adsQuery = query(collection(db, getCollectionPath('partner_ads')), where('ownerId', '==', uid), limit(50));
  const storeRef = doc(db, getCollectionPath('users'), uid, 'storeProfile', 'main');
  const activePartnerRef = doc(db, getCollectionPath('ActivePartners'), uid);
  const reviewsQuery = query(collection(db, getCollectionPath('partner_reviews'), uid, 'comments'), limit(100));

  const [userSnap, adsSnap, storeSnap, apSnap, reviewsSnap] = await Promise.allSettled([
    getDoc(userRef),
    getDocs(adsQuery),
    getDoc(storeRef),
    getDoc(activePartnerRef),
    getDocs(reviewsQuery)
  ]);

  const userData = userSnap.status === 'fulfilled' && userSnap.value.exists() ? userSnap.value.data() : {};
  const storeData = storeSnap.status === 'fulfilled' && storeSnap.value.exists() ? storeSnap.value.data() : null;
  const apData = apSnap.status === 'fulfilled' && apSnap.value.exists() ? apSnap.value.data() : null;
  const reviewsCount = reviewsSnap.status === 'fulfilled' ? reviewsSnap.value.size : 0;

  let businessCards = 0;
  let billboards = 0;
  let productLinks = 0;
  let cardDoc = null;

  if (adsSnap.status === 'fulfilled') {
    adsSnap.value.forEach((d) => {
      const ad = d.data() || {};
      if (d.id === `AD-CARD-${uid}` || ad.type === 'BUSINESS_CARD') {
        businessCards++;
        cardDoc = ad;
      } else if (ad.type === 'BILLBOARD') {
        billboards++;
      } else {
        productLinks++;
      }
    });
  }

  const views = Math.max(
    Number(apData?.views?.allTime || 0),
    Number(apData?.viewCount || 0),
    Number(storeData?.viewCount || 0),
    Number(cardDoc?.stats?.views || 0)
  );
  const likes = Math.max(
    Number(apData?.likeCount || 0),
    Number(storeData?.likeCount || 0)
  );

  const hasCard = Boolean(cardDoc || storeData || apData);
  const businessCard = hasCard
    ? {
        storeTitle: cardDoc?.title || storeData?.storeName || apData?.storeName || resolveCustomerName(userData) || 'นามบัตรร้านค้า',
        services: cardDoc?.services || storeData?.services || apData?.services || cardDoc?.description || '',
        views,
        likes,
        reviews: reviewsCount
      }
    : null;

  return {
    ...userData,
    _businessCard: businessCard,
    _partnerStats: {
      businessCards: businessCards || (hasCard ? 1 : 0),
      billboards,
      productLinks,
      totalAds: (businessCards || (hasCard ? 1 : 0)) + billboards + productLinks,
      views,
      likes,
      reviews: reviewsCount
    }
  };
};

export default function CustomerSyncModal({
  isOpen,
  onClose,
  customer,
  initialTargetCustomer = null,
  allCustomers = [],
  onSyncComplete,
  onSubmitOverride = null
}) {
  const [mergeMode, setMergeMode] = useState('full_merge');
  const [rightUid, setRightUid] = useState('');
  const [manualRightCode, setManualRightCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [choices, setChoices] = useState({});
  const [businessCardSide, setBusinessCardSide] = useState('left');
  const [keepLeftAds, setKeepLeftAds] = useState(true);
  const [keepRightAds, setKeepRightAds] = useState(true);
  const [isWebLoginUnlocked, setIsWebLoginUnlocked] = useState(false);
  const [showUnlockConfirm, setShowUnlockConfirm] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hydrating, setHydrating] = useState(false);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const [fetchedRightAccount, setFetchedRightAccount] = useState(null);
  const [hydratedMap, setHydratedMap] = useState({});
  const [error, setError] = useState(null);

  const baseLeft = useMemo(() => {
    if (!customer) return null;
    const cid = customer.id || customer.uid;
    return allCustomers.find((c) => (c.id || c.uid) === cid) || customer;
  }, [allCustomers, customer]);

  const leftAccount = useMemo(() => {
    if (!baseLeft) return null;
    const cid = baseLeft.id || baseLeft.uid;
    return hydratedMap[cid] ? { ...baseLeft, ...hydratedMap[cid] } : baseLeft;
  }, [baseLeft, hydratedMap]);

  useEffect(() => {
    if (isOpen && customer) {
      setRightUid(initialTargetCustomer ? (initialTargetCustomer.id || initialTargetCustomer.uid || '') : '');
      setManualRightCode('');
      setFetchedRightAccount(null);
      setSearchTerm('');
      setMergeMode('full_merge');
      setKeepLeftAds(true);
      setKeepRightAds(true);
      setIsWebLoginUnlocked(false);
      setShowUnlockConfirm(false);
      setIsConfirmed(false);
      setError(null);
    }
  }, [isOpen, customer, initialTargetCustomer]);

  const baseRight = useMemo(() => {
    if (!rightUid) return null;
    return (
      allCustomers.find((c) => (c.id || c.uid) === rightUid) ||
      (fetchedRightAccount && (fetchedRightAccount.id || fetchedRightAccount.uid) === rightUid
        ? fetchedRightAccount
        : null) ||
      (initialTargetCustomer && (initialTargetCustomer.id || initialTargetCustomer.uid) === rightUid
        ? initialTargetCustomer
        : null)
    );
  }, [allCustomers, rightUid, fetchedRightAccount, initialTargetCustomer]);

  const rightAccount = useMemo(() => {
    if (!baseRight) return null;
    const cid = baseRight.id || baseRight.uid;
    return hydratedMap[cid] ? { ...baseRight, ...hydratedMap[cid] } : baseRight;
  }, [baseRight, hydratedMap]);

  // Live On-Demand Hydration สำหรับข้อมูลจริง (ข้ามเมื่ออยู่ใน Sandbox Mock)
  useEffect(() => {
    if (!isOpen || typeof onSubmitOverride === 'function') return;
    const idsToHydrate = [baseLeft?.id || baseLeft?.uid, baseRight?.id || baseRight?.uid]
      .filter((id) => Boolean(id) && !hydratedMap[id]);
    if (idsToHydrate.length === 0) return;

    let isMounted = true;
    setHydrating(true);
    Promise.all(idsToHydrate.map((id) => hydrateCustomerForMerge(id).then((data) => [id, data])))
      .then((entries) => {
        if (!isMounted) return;
        setHydratedMap((prev) => {
          const next = { ...prev };
          entries.forEach(([id, data]) => {
            if (data) next[id] = data;
          });
          return next;
        });
      })
      .catch((err) => console.warn('[CustomerSyncModal] Live hydration warning:', err?.message))
      .finally(() => {
        if (isMounted) setHydrating(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, baseLeft?.id, baseLeft?.uid, baseRight?.id, baseRight?.uid, onSubmitOverride]);

  const similarCandidates = useMemo(() => {
    return findSimilarMergeCandidates(leftAccount, allCustomers, 5);
  }, [leftAccount, allCustomers]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const qDigits = q.replace(/\D/g, '');
    const leftId = leftAccount?.id || leftAccount?.uid;

    return allCustomers
      .filter((c) => {
        const cid = c.id || c.uid;
        if (!cid || cid === leftId) return false;
        if (c.status === 'merged' || c.status === 'deleted' || c.isActive === false) return false;
        const name = resolveCustomerName(c).toLowerCase();
        const code = resolveAccountCode(c).toLowerCase();
        const rawAccId = String(c.accountId || '').toLowerCase();
        const rawCustCode = String(c.customerCode || '').toLowerCase();
        const rawUid = String(c.id || c.uid || '').toLowerCase();
        const phone = (c.phone || c.phoneNumber || '').replace(/\D/g, '');
        const email = (c.email || '').toLowerCase();
        return (
          name.includes(q) ||
          code.includes(q) ||
          rawAccId.includes(q) ||
          rawCustCode.includes(q) ||
          rawUid.includes(q) ||
          email.includes(q) ||
          (qDigits.length >= 3 && phone.includes(qDigits))
        );
      })
      .sort((a, b) => {
        const aExact = resolveAccountCode(a).toLowerCase() === q ? 1 : 0;
        const bExact = resolveAccountCode(b).toLowerCase() === q ? 1 : 0;
        return bExact - aExact;
      })
      .slice(0, 12);
  }, [allCustomers, leftAccount, searchTerm]);

  const leftPartner = useMemo(() => resolvePartnerInfo(leftAccount), [leftAccount]);
  const rightPartner = useMemo(() => resolvePartnerInfo(rightAccount), [rightAccount]);

  const comparison = useMemo(() => {
    if (!leftAccount || !rightAccount) {
      return { rows: [], defaultChoices: {}, isWebConflict: false };
    }
    return buildFullSideBySideRows(leftAccount, rightAccount);
  }, [leftAccount, rightAccount]);

  useEffect(() => {
    if (!leftAccount || !rightAccount) return;
    setChoices(comparison.defaultChoices);
    if (leftPartner.card && !rightPartner.card) {
      setBusinessCardSide('left');
    } else if (!leftPartner.card && rightPartner.card) {
      setBusinessCardSide('right');
    } else {
      setBusinessCardSide(comparison.defaultChoices.webLogin || 'left');
    }
    setKeepLeftAds(true);
    setKeepRightAds(true);
    setIsWebLoginUnlocked(false);
    setShowUnlockConfirm(false);
    setIsConfirmed(false);
  }, [leftAccount?.id, rightAccount?.id, comparison.defaultChoices, Boolean(leftPartner.card), Boolean(rightPartner.card)]);

  if (!isOpen || !leftAccount) return null;

  const leftId = leftAccount.id || leftAccount.uid;
  const leftCode = resolveAccountCode(leftAccount);
  const rightCode = rightAccount ? resolveAccountCode(rightAccount) : manualRightCode.trim().toUpperCase();

  const leftWeb = isRealWebAccount(leftAccount);
  const rightWeb = rightAccount ? isRealWebAccount(rightAccount) : false;

  const hasSingleRealWeb = Boolean(rightAccount && leftWeb !== rightWeb);
  const lockedWebSide = hasSingleRealWeb ? (leftWeb ? 'left' : 'right') : null;
  const lockedWebEmail =
    lockedWebSide === 'left'
      ? (leftAccount.email || leftCode)
      : lockedWebSide === 'right'
      ? (rightAccount?.email || rightCode)
      : '';
  const isWebLoginRowLocked = hasSingleRealWeb && !isWebLoginUnlocked;

  const trimmedQuery = searchTerm.trim().toUpperCase();
  const looksLikeAccountId = /^[A-Z0-9]{5,12}$/.test(trimmedQuery);
  const hasRightSelected = Boolean(rightAccount || manualRightCode.trim().length >= 5);

  const survivingSide = rightAccount ? (choices.webLogin || 'left') : 'right';
  const survivingAccount = survivingSide === 'left' ? leftAccount : rightAccount;
  const closingAccount = survivingSide === 'left' ? rightAccount : leftAccount;

  const survivingUid = survivingAccount ? (survivingAccount.id || survivingAccount.uid) : '';
  const closingUid = closingAccount ? (closingAccount.id || closingAccount.uid) : '';
  const closingSide = survivingSide === 'left' ? 'right' : 'left';

  const chosenAccountId = rightAccount
    ? ((choices.accountId || survivingSide) === 'left' ? leftCode : rightCode)
    : rightCode;
  const survivingOriginalCode = survivingAccount ? resolveAccountCode(survivingAccount) : rightCode;

  const chosenEmail = rightAccount
    ? ((choices.webLogin || survivingSide) === 'left'
        ? (leftAccount.email || leftCode)
        : (rightAccount.email || rightCode))
    : manualRightCode.trim().toUpperCase();

  const combinedPoints = resolvePoints(leftAccount) + resolvePoints(rightAccount);
  const combinedWallet = resolveWallet(leftAccount) + resolveWallet(rightAccount);
  const combinedViews = leftPartner.views + rightPartner.views;
  const combinedLikes = leftPartner.likes + rightPartner.likes;
  const combinedReviews = leftPartner.reviews + rightPartner.reviews;
  const totalMergedAds =
    (leftPartner.card || rightPartner.card ? 1 : 0) +
    (keepLeftAds ? leftPartner.billboards + leftPartner.productLinks : 0) +
    (keepRightAds ? rightPartner.billboards + rightPartner.productLinks : 0);

  const handleLookupRemoteAccount = async (rawCode) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code || isSearchingRemote) return;
    setIsSearchingRemote(true);
    setError(null);
    try {
      const usersRef = collection(db, getCollectionPath('users'));
      let snap = await getDocs(query(usersRef, where('accountId', '==', code), limit(10)));
      if (snap.empty) {
        snap = await getDocs(query(usersRef, where('customerCode', '==', code), limit(10)));
      }
      if (snap.empty) {
        toast.error(`ไม่พบบัญชีรหัส ${code} ในฐานข้อมูล`);
        setError(`ไม่พบบัญชีรหัส ${code} ในฐานข้อมูล`);
        return;
      }

      const activeDoc =
        snap.docs.find((d) => {
          const dt = d.data() || {};
          return dt.status !== 'merged' && dt.status !== 'deleted';
        }) || snap.docs[0];

      if (activeDoc.id === leftId) {
        toast.error('ไม่สามารถเลือกบัญชีเดียวกันมาควบรวมได้');
        return;
      }

      const hydrated = await hydrateCustomerForMerge(activeDoc.id);
      const fullObj = {
        id: activeDoc.id,
        uid: activeDoc.id,
        ...activeDoc.data(),
        ...(hydrated || {})
      };
      setHydratedMap((prev) => ({ ...prev, [activeDoc.id]: fullObj }));
      setFetchedRightAccount(fullObj);
      setRightUid(activeDoc.id);
      setManualRightCode('');
      setIsConfirmed(false);
    } catch (err) {
      const msg = err?.message || 'ค้นหาบัญชีจากฐานข้อมูลไม่สำเร็จ';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSearchingRemote(false);
    }
  };

  const handleApplyAllRecommended = () => {
    setChoices({ ...comparison.defaultChoices });
    if (leftPartner.card && !rightPartner.card) setBusinessCardSide('left');
    else if (!leftPartner.card && rightPartner.card) setBusinessCardSide('right');
    else setBusinessCardSide(comparison.defaultChoices.webLogin || 'left');
    setIsWebLoginUnlocked(false);
    setShowUnlockConfirm(false);
    toast.success('เลือกค่าแนะนำให้อัตโนมัติครบทุกช่องแล้ว');
  };

  const handleSubmit = async () => {
    if (!hasRightSelected || !isConfirmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const targetCodeForSync = survivingOriginalCode || rightCode;
      const preserveSourceAccountId =
        mergeMode === 'full_merge' &&
        Boolean(rightAccount) &&
        chosenAccountId !== survivingOriginalCode;

      const resolvedFields = {};
      if (rightAccount) {
        for (const row of comparison.rows) {
          if (row.key === 'accountId' || row.key === 'webLogin') continue;
          const picked = choices[row.key] || row.recommendedSide;
          resolvedFields[row.key] = picked === survivingSide ? 'target' : 'source';
        }
        resolvedFields.email = (choices.webLogin || survivingSide) === survivingSide ? 'target' : 'source';
        resolvedFields.storeProfileWinner = businessCardSide === survivingSide ? 'target' : 'source';
      }

      const transferPartnerAds = closingSide === 'left' ? keepLeftAds : keepRightAds;
      const transferPartnerData = transferPartnerAds || Boolean(leftPartner.card || rightPartner.card) || combinedViews > 0 || combinedReviews > 0;

      const payloadSummary = {
        survivingUid: survivingUid || rightCode,
        closingUid: closingUid || leftId,
        chosenAccountId,
        mergeMode,
        resolvedFields,
        businessCardWinner: businessCardSide,
        keepLeftAds,
        keepRightAds,
        transferPartnerAds,
        preserveSourceAccountId
      };

      if (typeof onSubmitOverride === 'function') {
        const mockRes = await onSubmitOverride(
          payloadSummary.closingUid,
          targetCodeForSync,
          payloadSummary,
          closingAccount,
          survivingAccount
        );
        toast.success(mockRes?.message || 'จำลองการควบรวมสำเร็จ');
        onSyncComplete?.(mockRes);
        return;
      }

      const res = await syncCustomerAccount(payloadSummary.closingUid, targetCodeForSync, {
        targetUid: survivingUid || null,
        mergeMode,
        profileStrategy: 'field_resolved',
        resolvedFields,
        transferPartnerData,
        transferPartnerAds,
        preserveSourceAccountId
      });
      toast.success(res.message || 'โอนย้ายข้อมูลสำเร็จ');
      onSyncComplete?.(res);
    } catch (err) {
      const msg = err?.message || 'เกิดข้อผิดพลาดในการโอนย้ายบัญชี';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const displayedCandidates = searchTerm.trim() ? searchResults : similarCandidates;
  const hasAnyAdsOrCards =
    Boolean(leftPartner.card || rightPartner.card) ||
    leftPartner.billboards > 0 ||
    leftPartner.productLinks > 0 ||
    rightPartner.billboards > 0 ||
    rightPartner.productLinks > 0;

  return createPortal(
    <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-100 flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-[12px] w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* 1. Clean Light Header */}
        <div className="bg-white border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <GitMerge size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  เทียบและควบรวมบัญชีลูกค้า (ซ้าย vs ขวา)
                </h3>
                {hydrating && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600">
                    <Loader2 size={12} className="animate-spin" /> กำลังดึงข้อมูลล่าสุด...
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                กดเลือกข้อมูลที่ต้องการเก็บได้ทีละช่อง ทั้งรหัสลูกค้า อีเมลล็อกอิน ข้อมูลร้าน และนามบัตรโฆษณา
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* 2. Soft Mist Body — 1 Clean White Comparison Sheet */}
        <div className="flex-1 overflow-y-auto bg-[#f5f7fb] p-4 sm:p-5 space-y-3">
          {/* Smart Advice Banner */}
          {rightAccount && (
            comparison.isWebConflict ? (
              <div className="rounded-[10px] bg-rose-50 border border-rose-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-rose-950">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert size={18} className="text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <span className="font-bold">พบทั้ง 2 บัญชีล็อกอินหน้าเว็บได้ทั้งคู่:</span>{' '}
                    <span className="font-mono font-semibold">{leftAccount.email || leftCode}</span> และ{' '}
                    <span className="font-mono font-semibold">{rightAccount.email || rightCode}</span>
                    <span className="block text-[11px] text-rose-800 mt-0.5">
                      กรุณาสอบถามลูกค้าว่าจะใช้อีเมลไหนล็อกอินต่อไป แล้วคลิกเลือกอีเมลนั้นในแถว <b>"บัญชีล็อกอิน / อีเมล"</b> ด้านล่าง
                    </span>
                  </div>
                </div>
              </div>
            ) : (leftWeb !== rightWeb) ? (
              <div className="rounded-[10px] bg-sky-50 border border-sky-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sky-950">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={17} className="text-sky-600 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <span className="font-bold">
                      แนะนำให้ยึดบัญชีเว็บจริง ({leftWeb ? `${leftCode} • ${leftAccount.email}` : `${rightCode} • ${rightAccount.email}`}) เป็นหลัก
                    </span>{' '}
                    <span className="block text-[11px] text-sky-800 mt-0.5">
                      เพื่อให้ลูกค้าล็อกอินเข้าเว็บด้วยอีเมลเดิมได้ไม่หลุด (ส่วนรหัส ID และข้อมูลร้านอื่นๆ กดสลับเลือกซ้าย/ขวาได้ตามต้องการ)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleApplyAllRecommended}
                  className="px-3 py-1.5 rounded-[8px] bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0 transition-colors"
                >
                  เลือกค่าแนะนำทั้งหมด
                </button>
              </div>
            ) : null
          )}

          {/* SINGLE CLEAN WHITE SHEET */}
          <div className="bg-white rounded-[10px] shadow-xs overflow-hidden">
            {/* Sheet Top Header: 2 Columns Side-by-Side */}
            <div className="grid grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)] gap-0 border-b border-slate-200 items-stretch">
              <div className="bg-slate-50/70 px-4 py-3.5 text-xs font-bold text-slate-500 flex items-start">
                หัวข้อเทียบข้อมูล
              </div>

              {/* Left Column Header (Account A) */}
              <div className="min-w-0 bg-[#f0f7ff] px-3 py-3 border-l border-sky-100">
                <div className="rounded-[8px] bg-white ring-1 ring-sky-200/80 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">{leftCode}</span>
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${
                        leftWeb ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {leftWeb ? '🌐 เว็บจริง' : 'บัญชีหลังบ้าน'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-800 truncate">
                    {resolveCustomerName(leftAccount) || 'ไม่ระบุชื่อ'}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
                    <span>ค้าง: <b className="text-slate-900">฿{resolveWallet(leftAccount).toLocaleString()}</b></span>
                    <span>แต้ม: <b className="text-amber-600">{resolvePoints(leftAccount).toLocaleString()}</b></span>
                  </div>
                </div>
              </div>

              {/* Right Column Header (Account B OR Unified Search) */}
              <div className="min-w-0 bg-[#effaf5] px-3 py-3 border-l border-emerald-100">
                {rightAccount ? (
                  <div className="rounded-[8px] bg-white ring-1 ring-emerald-200/80 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-900">{rightCode}</span>
                        <span
                          className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${
                            rightWeb ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {rightWeb ? '🌐 เว็บจริง' : 'บัญชีหลังบ้าน'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRightUid('');
                          setManualRightCode('');
                          setFetchedRightAccount(null);
                          setIsWebLoginUnlocked(false);
                          setShowUnlockConfirm(false);
                          setIsConfirmed(false);
                        }}
                        className="text-[11px] font-bold text-emerald-700 hover:underline shrink-0"
                      >
                        เปลี่ยนคู่เทียบ
                      </button>
                    </div>
                    <div className="text-xs font-bold text-slate-800 truncate">
                      {resolveCustomerName(rightAccount) || 'ไม่ระบุชื่อ'}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
                      <span>ค้าง: <b className="text-slate-900">฿{resolveWallet(rightAccount).toLocaleString()}</b></span>
                      <span>แต้ม: <b className="text-amber-600">{resolvePoints(rightAccount).toLocaleString()}</b></span>
                    </div>
                  </div>
                ) : manualRightCode ? (
                  <div className="rounded-[8px] bg-white ring-1 ring-emerald-200 p-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-emerald-700 block">ค้นหาตรงจากฐานข้อมูล</span>
                      <span className="font-mono text-xs font-bold text-slate-900">ID: {manualRightCode}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setManualRightCode('');
                        setIsConfirmed(false);
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      เปลี่ยน
                    </button>
                  </div>
                ) : (
                  <div className="rounded-[8px] bg-white ring-1 ring-emerald-200/80 p-3 space-y-2">
                    <div className="relative">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          setError(null);
                        }}
                        placeholder="ค้นหาชื่อ, เบอร์, อีเมล หรือ Account ID..."
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-50 rounded-[6px] text-xs text-slate-900 placeholder-slate-400 focus:outline-2 focus:outline-emerald-500"
                      />
                    </div>

                    {!searchTerm.trim() && similarCandidates.length > 0 && (
                      <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <Sparkles size={11} />
                        <span>บัญชีที่คล้ายกัน ({similarCandidates.length})</span>
                      </div>
                    )}

                    {displayedCandidates.length > 0 ? (
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                        {displayedCandidates.map((cand) => {
                          const cid = cand.id || cand.uid;
                          const candWeb = isRealWebAccount(cand);
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                setRightUid(cid);
                                setManualRightCode('');
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-[6px] bg-slate-50 hover:bg-emerald-50 transition-colors flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-800 truncate">
                                  {resolveCustomerName(cand) || 'ไม่ระบุชื่อ'}
                                </div>
                                <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-bold text-slate-700">{resolveAccountCode(cand)}</span>
                                  <span>• {cand.phone || cand.phoneNumber || 'ไม่มีเบอร์'}</span>
                                  {candWeb && <span className="text-emerald-700 font-bold">• เว็บจริง</span>}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-[6px] bg-white ring-1 ring-slate-200 text-[10px] font-bold text-slate-700 shrink-0">
                                เลือก
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : searchTerm.trim() ? (
                      <div className="text-center py-2 space-y-1.5">
                        <p className="text-[11px] text-slate-500">ไม่พบ "{searchTerm.trim()}" ในแคช</p>
                        {looksLikeAccountId && (
                          <button
                            type="button"
                            disabled={isSearchingRemote}
                            onClick={() => handleLookupRemoteAccount(trimmedQuery)}
                            className="px-2.5 py-1 rounded-[6px] bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            {isSearchingRemote && <Loader2 size={11} className="animate-spin" />}
                            <span>ใช้รหัส {trimmedQuery} ค้นจากฐานข้อมูลตรง</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 text-center py-2">
                        พิมพ์ชื่อ เบอร์ หรือ Account ID เพื่อเลือกคู่เทียบ
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sheet Body: Every Field Side-by-Side (Pick Anything!) */}
            {rightAccount && (
              <div className="divide-y divide-slate-100">
                {comparison.rows.map((row) => {
                  const selected = choices[row.key] || row.recommendedSide || 'left';
                  const hasLeft = Boolean(row.leftVal);
                  const hasRight = Boolean(row.rightVal);
                  const isRowLocked = row.key === 'webLogin' && isWebLoginRowLocked;
                  const leftDisabled = !hasLeft || (isRowLocked && lockedWebSide !== 'left');
                  const rightDisabled = !hasRight || (isRowLocked && lockedWebSide !== 'right');

                  return (
                    <div key={row.key}>
                      <div className="grid grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)] gap-0 items-stretch">
                        <div className="bg-white px-4 py-3 flex flex-col justify-center min-w-0 gap-1">
                          <span className="text-xs font-bold text-slate-700">{row.label}</span>
                          {row.isConflict && !isRowLocked && (
                            <span className="text-[10px] font-semibold text-amber-600">ข้อมูลต่างกัน</span>
                          )}
                          {isRowLocked && (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                <Lock size={10} /> ล็อกตามบัญชีเว็บ
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowUnlockConfirm(true)}
                                className="block text-[10px] font-semibold text-slate-500 hover:text-amber-700 underline underline-offset-2 text-left"
                              >
                                ปลดล็อกเปลี่ยนอีเมล
                              </button>
                            </div>
                          )}
                          {row.key === 'webLogin' && hasSingleRealWeb && isWebLoginUnlocked && (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-amber-50 text-amber-700 text-[10px] font-bold">
                                <Unlock size={10} /> ปลดล็อกแล้ว
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsWebLoginUnlocked(false);
                                  setShowUnlockConfirm(false);
                                  if (lockedWebSide) {
                                    setChoices((prev) => ({ ...prev, webLogin: lockedWebSide }));
                                  }
                                }}
                                className="block text-[10px] font-semibold text-sky-700 hover:underline text-left"
                              >
                                ล็อกกลับตามบัญชีเว็บ
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Left Option */}
                        <div className="min-w-0 bg-[#f0f7ff] px-3 py-2.5 border-l border-sky-100 flex items-stretch">
                          <button
                            type="button"
                            disabled={leftDisabled}
                            onClick={() => setChoices((prev) => ({ ...prev, [row.key]: 'left' }))}
                            className={`min-w-0 w-full text-left px-3 py-2.5 rounded-[8px] text-xs transition-all flex items-start justify-between gap-2 break-words whitespace-normal ${
                              leftDisabled
                                ? 'bg-white/40 text-slate-400 cursor-not-allowed'
                                : selected === 'left'
                                ? 'bg-white ring-2 ring-sky-500 text-slate-900 font-semibold shadow-2xs'
                                : 'bg-white/75 ring-1 ring-slate-200/80 hover:bg-white text-slate-600'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className={`block break-words ${row.key === 'accountId' ? 'font-mono font-bold text-sm' : ''}`}>
                                {row.leftVal || '— ไม่มีข้อมูล —'}
                              </span>
                              {row.leftMeta && (
                                <span className="block text-[10px] text-slate-500 mt-0.5">{row.leftMeta}</span>
                              )}
                            </div>
                            {hasLeft && selected === 'left' && (
                              isRowLocked
                                ? <Lock size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                : <CheckCircle2 size={15} className="text-sky-600 shrink-0 mt-0.5" />
                            )}
                          </button>
                        </div>

                        {/* Right Option */}
                        <div className="min-w-0 bg-[#effaf5] px-3 py-2.5 border-l border-emerald-100 flex items-stretch">
                          <button
                            type="button"
                            disabled={rightDisabled}
                            onClick={() => setChoices((prev) => ({ ...prev, [row.key]: 'right' }))}
                            className={`min-w-0 w-full text-left px-3 py-2.5 rounded-[8px] text-xs transition-all flex items-start justify-between gap-2 break-words whitespace-normal ${
                              rightDisabled
                                ? 'bg-white/40 text-slate-400 cursor-not-allowed'
                                : selected === 'right'
                                ? 'bg-white ring-2 ring-emerald-500 text-slate-900 font-semibold shadow-2xs'
                                : 'bg-white/75 ring-1 ring-slate-200/80 hover:bg-white text-slate-600'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className={`block break-words ${row.key === 'accountId' ? 'font-mono font-bold text-sm' : ''}`}>
                                {row.rightVal || '— ไม่มีข้อมูล —'}
                              </span>
                              {row.rightMeta && (
                                <span className="block text-[10px] text-slate-500 mt-0.5">{row.rightMeta}</span>
                              )}
                            </div>
                            {hasRight && selected === 'right' && (
                              isRowLocked
                                ? <Lock size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                : <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* กล่องยืนยันปลดล็อก 2 ชั้น */}
                      {row.key === 'webLogin' && showUnlockConfirm && isRowLocked && (
                        <div className="bg-amber-50 border-y border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="text-xs text-amber-950 space-y-0.5">
                            <div className="font-bold">
                              ปัจจุบัน ลูกค้าใช้ email <span className="font-mono underline">{lockedWebEmail}</span> login หน้าเว็บหลัก
                            </div>
                            <p className="text-[11px] text-amber-800">
                              ลูกค้าแจ้งความประสงค์การเปลี่ยน email ใช่หรือไม่? (หากเปลี่ยนฝั่งโดยลูกค้าไม่ได้แจ้ง อาจทำให้ลูกค้าเข้าเว็บด้วยอีเมลเดิมไม่ได้)
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setShowUnlockConfirm(false)}
                              className="px-3 py-1.5 rounded-[6px] bg-white ring-1 ring-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsWebLoginUnlocked(true);
                                setShowUnlockConfirm(false);
                              }}
                              className="px-3 py-1.5 rounded-[6px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                            >
                              ใช่, ปลดล็อกเพื่อเปลี่ยน email
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* ADS Section inside the same 2-column sheet */}
                <div className="border-t border-slate-200">
                  <div className="bg-slate-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Megaphone size={14} className="text-sky-600" />
                      <span>ข้อมูลโฆษณาและสถิติร้าน Partner (ADS)</span>
                    </div>
                    {hasAnyAdsOrCards && (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-[6px]">
                        ยอดวิว ({combinedViews.toLocaleString()}) + ถูกใจ ({combinedLikes}) + รีวิว ({combinedReviews}) จะบวกรวมกันอัตโนมัติ
                      </span>
                    )}
                  </div>

                  {/* Business Card Picker (ซ้าย vs ขวา) */}
                  <div className="grid grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)] gap-0 items-stretch">
                    <div className="bg-white px-4 py-3 flex flex-col justify-center min-w-0">
                      <span className="text-xs font-bold text-slate-700">นามบัตรหน้าร้าน</span>
                      <span className="text-[10px] text-slate-500 mt-0.5">
                        1 บัญชีแสดงได้ 1 ใบ{leftPartner.card && rightPartner.card ? ' (เลือกฝั่งที่ต้องการเก็บ)' : ''}
                      </span>
                    </div>

                    {/* Left Business Card */}
                    <div className="min-w-0 bg-[#f0f7ff] px-3 py-2.5 border-l border-sky-100 flex items-stretch">
                      <button
                        type="button"
                        disabled={!leftPartner.card}
                        onClick={() => setBusinessCardSide('left')}
                        className={`min-w-0 w-full text-left p-3 rounded-[8px] text-xs transition-all flex items-start justify-between gap-2 break-words whitespace-normal ${
                          !leftPartner.card
                            ? 'bg-white/40 text-slate-400 cursor-not-allowed'
                            : businessCardSide === 'left'
                            ? 'bg-white ring-2 ring-sky-500 text-slate-900 shadow-2xs'
                            : 'bg-white/75 ring-1 ring-slate-200/80 hover:bg-white text-slate-600'
                        }`}
                      >
                        {leftPartner.card ? (
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-bold text-slate-900 break-words">{leftPartner.card.storeTitle}</div>
                            <div className="text-[11px] text-slate-500 break-words">{leftPartner.card.services || 'ข้อมูลนามบัตร'}</div>
                            <div className="text-[10px] text-sky-700 font-semibold">
                              เข้าชม {leftPartner.views.toLocaleString()} • ถูกใจ {leftPartner.likes} • รีวิว {leftPartner.reviews}
                            </div>
                          </div>
                        ) : (
                          <span>— ไม่มีนามบัตร —</span>
                        )}
                        {leftPartner.card && businessCardSide === 'left' && (
                          <CheckCircle2 size={15} className="text-sky-600 shrink-0 mt-0.5" />
                        )}
                      </button>
                    </div>

                    {/* Right Business Card */}
                    <div className="min-w-0 bg-[#effaf5] px-3 py-2.5 border-l border-emerald-100 flex items-stretch">
                      <button
                        type="button"
                        disabled={!rightPartner.card}
                        onClick={() => setBusinessCardSide('right')}
                        className={`min-w-0 w-full text-left p-3 rounded-[8px] text-xs transition-all flex items-start justify-between gap-2 break-words whitespace-normal ${
                          !rightPartner.card
                            ? 'bg-white/40 text-slate-400 cursor-not-allowed'
                            : businessCardSide === 'right'
                            ? 'bg-white ring-2 ring-emerald-500 text-slate-900 shadow-2xs'
                            : 'bg-white/75 ring-1 ring-slate-200/80 hover:bg-white text-slate-600'
                        }`}
                      >
                        {rightPartner.card ? (
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-bold text-slate-900 break-words">{rightPartner.card.storeTitle}</div>
                            <div className="text-[11px] text-slate-500 break-words">{rightPartner.card.services || 'ข้อมูลนามบัตร'}</div>
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              เข้าชม {rightPartner.views.toLocaleString()} • ถูกใจ {rightPartner.likes} • รีวิว {rightPartner.reviews}
                            </div>
                          </div>
                        ) : (
                          <span>— ไม่มีนามบัตร —</span>
                        )}
                        {rightPartner.card && businessCardSide === 'right' && (
                          <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Billboards & Product Ads Merge Checkboxes */}
                  {(leftPartner.billboards > 0 || leftPartner.productLinks > 0 || rightPartner.billboards > 0 || rightPartner.productLinks > 0) && (
                    <div className="grid grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)] gap-0 items-stretch border-t border-slate-100">
                      <div className="bg-white px-4 py-3 flex flex-col justify-center min-w-0">
                        <span className="text-xs font-bold text-slate-700">ป้าย & สินค้าฝาก</span>
                        <span className="text-[10px] text-slate-500 mt-0.5">นำมารวมกันได้ทั้ง 2 ฝั่ง</span>
                      </div>

                      <div className="min-w-0 bg-[#f0f7ff] px-3 py-2.5 border-l border-sky-100 flex items-stretch">
                        <label
                          className={`min-w-0 w-full p-2.5 rounded-[8px] text-xs flex items-center gap-2 ${
                            leftPartner.billboards + leftPartner.productLinks > 0
                              ? 'bg-white ring-1 ring-sky-200 cursor-pointer text-slate-800'
                              : 'bg-white/40 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={leftPartner.billboards + leftPartner.productLinks === 0}
                            checked={keepLeftAds && leftPartner.billboards + leftPartner.productLinks > 0}
                            onChange={(e) => setKeepLeftAds(e.target.checked)}
                            className="w-4 h-4 rounded-sm accent-sky-600 shrink-0"
                          />
                          <span className="break-words">
                            {leftPartner.billboards + leftPartner.productLinks > 0
                              ? `เก็บป้ายโฆษณา ${leftPartner.billboards} • สินค้า ${leftPartner.productLinks}`
                              : 'ไม่มีป้าย/สินค้า'}
                          </span>
                        </label>
                      </div>

                      <div className="min-w-0 bg-[#effaf5] px-3 py-2.5 border-l border-emerald-100 flex items-stretch">
                        <label
                          className={`min-w-0 w-full p-2.5 rounded-[8px] text-xs flex items-center gap-2 ${
                            rightPartner.billboards + rightPartner.productLinks > 0
                              ? 'bg-white ring-1 ring-emerald-200 cursor-pointer text-slate-800'
                              : 'bg-white/40 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={rightPartner.billboards + rightPartner.productLinks === 0}
                            checked={keepRightAds && rightPartner.billboards + rightPartner.productLinks > 0}
                            onChange={(e) => setKeepRightAds(e.target.checked)}
                            className="w-4 h-4 rounded-sm accent-emerald-600 shrink-0"
                          />
                          <span className="break-words">
                            {rightPartner.billboards + rightPartner.productLinks > 0
                              ? `เก็บป้ายโฆษณา ${rightPartner.billboards} • สินค้า ${rightPartner.productLinks}`
                              : 'ไม่มีป้าย/สินค้า'}
                          </span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Summary + Mode + Confirm */}
          {hasRightSelected && (
            <div className="bg-white rounded-[10px] p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
                  <span>รหัสที่จะใช้: <b className="font-mono text-slate-900">{chosenAccountId}</b></span>
                  <span>บัญชีล็อกอินหลัก: <b className="text-emerald-700">{chosenEmail}</b></span>
                  <span>แต้มรวม: <b className="text-amber-600">{combinedPoints.toLocaleString()} แต้ม</b></span>
                  <span>ยอดค้างรวม: <b className="text-slate-900">฿{combinedWallet.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</b></span>
                  {hasAnyAdsOrCards && (
                    <span>โฆษณารวม: <b className="text-sky-700">{totalMergedAds} รายการ</b></span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-[8px]">
                  <button
                    type="button"
                    onClick={() => setMergeMode('full_merge')}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-bold transition-colors ${
                      mergeMode === 'full_merge' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    รวบปิดบัญชีรองถาวร
                  </button>
                  <button
                    type="button"
                    onClick={() => setMergeMode('transfer_stats_only')}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-bold transition-colors ${
                      mergeMode === 'transfer_stats_only' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    โอนเฉพาะแต้ม & บิล
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-2.5 rounded-[8px] bg-sky-50/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isConfirmed}
                  disabled={loading}
                  onChange={(e) => setIsConfirmed(e.target.checked)}
                  className="w-4 h-4 rounded-sm accent-sky-600 shrink-0"
                />
                <span className="text-xs font-bold text-slate-800">
                  ตรวจสอบข้อมูลที่เลือกซ้าย/ขวาครบถ้วนแล้ว ยืนยันควบรวมเข้าบัญชีหลัก ({chosenAccountId})
                </span>
              </label>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[8px] bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* 3. Friendly Light Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={!hasRightSelected || !isConfirmed || loading}
            onClick={handleSubmit}
            className="px-5 py-2 rounded-[8px] bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>กำลังดำเนินการ...</span>
              </>
            ) : (
              <>
                <GitMerge size={14} />
                <span>ยืนยันควบรวมบัญชี</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
