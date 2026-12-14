import { functions } from '../config';
import { httpsCallable } from 'firebase/functions';
import { getCreditSettings } from './creditActionService';
import { clearActiveAdsSessionCache } from '../marketingService';

/**
 * 📦 บริการจัดการโควต้าโฆษณาแบบเติมเงินล่วงหน้า (Prepaid Ad Quota Engine)
 */

/**
 * ดึงราคาและจำนวนครั้งของแพ็กเกจโควต้าจากระบบหลังบ้าน
 * @returns {Promise<{ cost: number, count: number }>}
 */
export const getAdImpressionPricing = async () => {
  const config = await getCreditSettings();
  const cost = Number(config?.adImpressionCost ?? 15);
  const count = Number(config?.adImpressionCount ?? 100);
  return { cost, count };
};

/**
 * ตรวจสอบความพร้อมในการเปิดใช้งานป้าย (Pre-Activation Gatekeeper)
 * @param {number} userCredit - เครดิตคงเหลือของผู้ใช้
 * @param {Object} adData - ข้อมูลป้ายโฆษณา
 * @param {{ cost: number, count: number }} pricing - ราคาแพ็กเกจ
 * @returns {{ canActivate: boolean, needsPayment: boolean, requiredCost: number, quotaCount: number, reason?: string }}
 */
export const checkCanActivateAd = (userCredit = 0, adData = {}, pricing = { cost: 15, count: 100 }) => {
  const remainingViews = Number(adData?.remainingViews ?? 0);

  // 1. ถ้ายังมีโควต้าวิวเหลืออยู่เดิม สามารถเปิดใช้งานต่อได้ทันทีโดยไม่ต้องจ่ายแต้มเพิ่ม
  if (remainingViews > 0) {
    return {
      canActivate: true,
      needsPayment: false,
      requiredCost: 0,
      quotaCount: remainingViews,
      remainingViews
    };
  }

  // 2. ถ้าโควต้าหมดแล้ว ต้องซื้อแพ็กเกจใหม่ ตรวจสอบว่าแต้มในกระเป๋าพอหรือไม่
  const hasEnoughCredit = Number(userCredit) >= pricing.cost;
  return {
    canActivate: hasEnoughCredit,
    needsPayment: true,
    requiredCost: pricing.cost,
    quotaCount: pricing.count,
    remainingViews: 0,
    reason: hasEnoughCredit ? null : 'INSUFFICIENT_CREDIT'
  };
};

/**
 * เปิดใช้งานป้ายโฆษณาพร้อมหักแต้มล่วงหน้าและเติมโควต้า (Atomic Transaction)
 * @param {string} userId - UID ของผู้ใช้
 * @param {string} adId - ID ของป้ายโฆษณา
 * @param {string} adType - ประเภทป้าย ('BUSINESS_CARD' | 'PRODUCT_LINK' | 'BILLBOARD')
 * @param {Object} currentAdData - ข้อมูลป้ายปัจจุบัน
 * @returns {Promise<{ success: boolean, deducted: number, remainingViews: number, resumed: boolean }>}
 */
export const activateAdWithPrepaidQuota = async (userId, adId, adType, currentAdData = {}) => {
  if (!userId || !adId) throw new Error("Missing userId or adId");

  const pricing = await getAdImpressionPricing();
  const remainingViews = Number(currentAdData?.remainingViews ?? 0);

  // กรณีที่ 1: มีโควต้าเดิมเหลืออยู่แล้ว -> เปิดใช้งานต่อ ไม่หักแต้มซ้ำ
  if (remainingViews > 0) {
    const { toggleAdStatus } = await import('../marketingService');
    await toggleAdStatus(adId, 'paused', adType);
    return {
      success: true,
      deducted: 0,
      remainingViews,
      resumed: true
    };
  }

  // กรณีที่ 2: โควต้าหมดหรือเริ่มเปิดครั้งแรก -> เรียก Cloud Function เพื่อหักแต้มล่วงหน้าและอัปเดตสิทธิ์อย่างปลอดภัย
  const callable = httpsCallable(functions, 'activateAdWithPrepaidQuota');
  const res = await callable({ adId, adType });

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const curAppId = window.__app_id || 'default-app-id';
      window.localStorage.removeItem(`active_partners_cache_v6_${curAppId}`);
      window.dispatchEvent(new CustomEvent('dh:partners_cache_invalidated'));
    } catch (_) {}
  }
  clearActiveAdsSessionCache(adType);

  return res.data;
};
