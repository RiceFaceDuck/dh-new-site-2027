import { useState, useEffect, useMemo, useCallback } from 'react';
import { getCreditSettings } from '../../../../firebase/credit/creditActionService';
import {
  getBangkokMonthKey,
  getNextMonthlyResetLabel,
  claimMonthlyFreeCredit
} from '../../../../firebase/credit/monthlyCreditClaimService';
import { useToast } from '../../../../context/ToastContext';

const ELIGIBLE_CARD_STATUSES = new Set(['ACTIVE', 'APPROVED', 'PAUSED', 'OUT_OF_CREDIT']);

/**
 * 🎁 useMonthlyCreditClaim (SRP Controller Hook)
 * Manages monthly free credit claim state, partner eligibility, config (cached 10 min),
 * and Cloud Function execution with clean Thai user feedback.
 */
export const useMonthlyCreditClaim = ({
  user,
  businessCardAd,
  lastMonthlyCreditClaimMonth,
  userCredit = 0
}) => {
  const { showToast } = useToast();
  const [claimConfig, setClaimConfig] = useState({ enabled: true, amount: 35 });
  const [claiming, setClaiming] = useState(false);
  const [optimisticClaimedMonth, setOptimisticClaimedMonth] = useState(null);

  useEffect(() => {
    let mounted = true;
    getCreditSettings()
      .then((cfg) => {
        if (!mounted || !cfg) return;
        const enabled = cfg.monthlyClaimEnabled !== undefined ? Boolean(cfg.monthlyClaimEnabled) : true;
        const amount = Number(cfg.monthlyClaimAmount ?? 35);
        setClaimConfig({ enabled, amount: amount > 0 ? amount : 35 });
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  const currentMonthKey = useMemo(() => getBangkokMonthKey(), []);
  const nextResetLabel = useMemo(() => getNextMonthlyResetLabel(), []);

  const isEligiblePartner = useMemo(() => {
    const status = String(businessCardAd?.status || '').toUpperCase();
    return ELIGIBLE_CARD_STATUSES.has(status);
  }, [businessCardAd?.status]);

  const isClaimed = Boolean(
    lastMonthlyCreditClaimMonth === currentMonthKey ||
    optimisticClaimedMonth === currentMonthKey
  );

  const isOutOfCredit = Number(userCredit || 0) <= 0;
  const canClaim = Boolean(user?.uid && claimConfig.enabled && isEligiblePartner && !isClaimed && !claiming);

  const handleClaim = useCallback(async () => {
    if (!user?.uid) {
      showToast('กรุณาเข้าสู่ระบบก่อนรับสิทธิ์ครับ', 'warning');
      return;
    }
    if (!claimConfig.enabled) {
      showToast('ระบบปิดรับเครดิตฟรีประจำเดือนชั่วคราวครับ', 'info');
      return;
    }
    if (!isEligiblePartner) {
      showToast('กรุณากรอกข้อมูลร้านและรอแอดมินอนุมัติ เพื่อปลดล็อกสิทธิ์รับเครดิตฟรีประจำเดือนครับ', 'info');
      return;
    }
    if (isClaimed) {
      showToast(`คุณได้รับเครดิตฟรีประจำเดือนนี้ไปแล้ว รอบใหม่เปิด ${nextResetLabel}`, 'info');
      return;
    }
    if (claiming) return;

    setClaiming(true);
    try {
      const res = await claimMonthlyFreeCredit(user.uid);
      setOptimisticClaimedMonth(res?.monthKey || currentMonthKey);
      const pts = Number(res?.claimedAmount ?? claimConfig.amount);
      if (res?.restoredAd) {
        showToast(`รับเครดิตฟรี +${pts} Pts สำเร็จ และปลดล็อกนามบัตรโฆษณากลับมาทำงานอัตโนมัติแล้วครับ!`, 'success');
      } else {
        showToast(`รับเครดิตฟรีประจำเดือน +${pts} Pts สำเร็จแล้วครับ!`, 'success');
      }
    } catch (error) {
      const code = String(error?.code || '');
      const msg = error?.message || '';
      if (code.includes('already-exists')) {
        setOptimisticClaimedMonth(currentMonthKey);
        showToast(`คุณได้รับเครดิตฟรีประจำเดือนนี้ไปแล้ว รอบใหม่เปิด ${nextResetLabel}`, 'info');
      } else if (code.includes('not-found') || code.includes('unimplemented')) {
        showToast('ระบบรับเครดิตกำลังอยู่ระหว่างการเปิดใช้งานบนเซิร์ฟเวอร์ครับ', 'warning');
      } else {
        showToast(msg || 'ไม่สามารถรับสิทธิ์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง', 'error');
      }
    } finally {
      setClaiming(false);
    }
  }, [user?.uid, claimConfig, isEligiblePartner, isClaimed, claiming, currentMonthKey, nextResetLabel, showToast]);

  return {
    claimEnabled: claimConfig.enabled,
    claimAmount: claimConfig.amount,
    isEligiblePartner,
    isClaimed,
    isOutOfCredit,
    canClaim,
    claiming,
    nextResetLabel,
    handleClaim
  };
};
