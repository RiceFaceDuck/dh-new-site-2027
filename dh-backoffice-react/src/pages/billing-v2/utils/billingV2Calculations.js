import { calculateDetailedVat } from 'dh-shared/src/taxEngine';
import { evaluateShippingRules } from 'dh-shared/src/shippingEngine';
import { calculateEarnedPoints } from '../../../firebase/credit/creditFormatService';
import { round2 } from './billingV2Formatters';

const COURIER_MATCH_KEYWORDS = {
  KEX: ['kex', 'kerry'],
  FLASH: ['flash'],
  JT: ['j&t', 'jt'],
  SPX: ['spx', 'shopee'],
  EMS: ['ems', 'ไปรษณีย์', 'thaipost'],
  GRAB: ['lalamove', 'grab', 'แมส']
};

export function resolveAutoShippingFee({
  items = [],
  courier = 'KEX',
  fulfillmentType = 'Delivery',
  shippingRules = [],
  defaultShippingFee = 60
}) {
  const safeDefault = Number.isFinite(Number(defaultShippingFee)) && Number(defaultShippingFee) >= 0
    ? Number(defaultShippingFee)
    : 60;

  if (
    fulfillmentType === 'StorePickup' ||
    fulfillmentType === 'ZeerBranch' ||
    courier === 'StorePickup' ||
    courier === 'ZeerBranch'
  ) {
    return { fee: 0, matchedLabel: 'รับสินค้าเอง (฿0)', insuranceFee: 0, isDefault: false };
  }

  const validItems = (items || []).filter((i) => i && !i.isFreebie && (i.sku || i.name));
  if (validItems.length === 0) {
    return { fee: round2(safeDefault), matchedLabel: 'ค่าส่งเริ่มต้น', insuranceFee: 0, isDefault: true };
  }

  const { shippingOptions = [], insuranceFee = 0 } = evaluateShippingRules(
    validItems,
    shippingRules,
    safeDefault
  );

  const code = String(courier || '').toUpperCase();
  const keywords = COURIER_MATCH_KEYWORDS[code] || [code.toLowerCase()];
  const matchedOption = shippingOptions.find((opt) => {
    const comp = String(opt.company || '').toLowerCase();
    return keywords.some((kw) => kw && comp.includes(kw));
  });

  if (matchedOption) {
    return {
      fee: round2(matchedOption.cost),
      matchedLabel: matchedOption.company,
      insuranceFee: round2(insuranceFee),
      isDefault: Boolean(matchedOption.isDefault)
    };
  }

  const defaultOpt = shippingOptions.find((opt) => opt.isDefault);
  if (defaultOpt) {
    return {
      fee: round2(defaultOpt.cost),
      matchedLabel: 'ค่าส่งเริ่มต้น',
      insuranceFee: round2(insuranceFee),
      isDefault: true
    };
  }

  return {
    fee: round2(safeDefault),
    matchedLabel: 'ค่าส่งเริ่มต้น',
    insuranceFee: round2(insuranceFee),
    isDefault: true
  };
}

export const sanitizeNum = (val) => {
  const parsed = Number(val);
  return Number.isNaN(parsed) ? 0 : parsed;
};

export function resolveCustomerType(customer, priceMode = 'wholesale') {
  if (!customer) return priceMode === 'wholesale' ? 'WHOLESALE' : 'RETAIL';
  const roleStr = String(customer.role || customer.rank || '').toUpperCase();
  if (roleStr.includes('VIP')) return 'VIP';
  if (
    roleStr.includes('WHOLESALE') ||
    roleStr.includes('ช่าง') ||
    roleStr.includes('รายใหญ่') ||
    roleStr.includes('PARTNER') ||
    roleStr.includes('ENTERPRISE') ||
    String(customer.accountName || '').includes('บริษัท')
  ) {
    return 'WHOLESALE';
  }
  return 'RETAIL';
}

export function isWholesaleCustomer(customer) {
  const type = resolveCustomerType(customer, 'retail');
  return type === 'WHOLESALE' || type === 'VIP';
}

export function getEligibleItemsTotals(items = [], applicableSkus = [], applicableTypes = []) {
  const nonFreebies = (items || []).filter((i) => !i.isFreebie && (i.sku || i.name));
  const hasSkus = Array.isArray(applicableSkus) && applicableSkus.length > 0;
  const hasTypes = Array.isArray(applicableTypes) && applicableTypes.length > 0;

  let subtotal = 0;
  let qty = 0;

  nonFreebies.forEach((item) => {
    let matched = !hasSkus && !hasTypes;
    if (!matched) {
      const itemSku = String(item.sku || '').toUpperCase();
      const itemType = String(item.type || item.category || '').toUpperCase();
      if (hasSkus && applicableSkus.some((s) => String(s).toUpperCase() === itemSku)) matched = true;
      if (hasTypes && applicableTypes.some((t) => String(t).toUpperCase() === itemType)) matched = true;
    }
    if (matched) {
      const cleanPrice = Math.max(0, sanitizeNum(item.price));
      const cleanDiscount = Math.min(cleanPrice, Math.max(0, sanitizeNum(item.discount)));
      const cleanQty = Math.max(1, sanitizeNum(item.qty));
      subtotal = round2(subtotal + (cleanPrice - cleanDiscount) * cleanQty);
      qty += cleanQty;
    }
  });

  return { subtotal, qty, matched: qty > 0 };
}

export function evaluatePromotion(promo, items, customer, priceMode = 'wholesale', now = new Date()) {
  if (!promo) return { eligible: false, discount: 0, reason: '' };

  if (promo.startDate && new Date(promo.startDate) > now) {
    return { eligible: false, discount: 0, reason: 'ยังไม่เริ่มโปรโมชัน' };
  }
  if (promo.endDate && new Date(promo.endDate) < now) {
    return { eligible: false, discount: 0, reason: 'โปรโมชันหมดอายุแล้ว' };
  }
  if (promo.quotaLimit && promo.quotaLimit > 0 && (promo.quotaUsed || 0) >= promo.quotaLimit) {
    return { eligible: false, discount: 0, reason: 'สิทธิ์โปรโมชันเต็มแล้ว' };
  }

  const custType = resolveCustomerType(customer, priceMode);
  if (promo.customerType && promo.customerType !== 'ALL' && promo.customerType !== custType) {
    return { eligible: false, discount: 0, reason: `เฉพาะลูกค้ากลุ่ม ${promo.customerType}` };
  }

  const elig = getEligibleItemsTotals(items, promo.applicableSkus, promo.applicableTypes);
  if (!elig.matched) {
    return { eligible: false, discount: 0, reason: 'ไม่มีสินค้าที่ร่วมรายการ' };
  }
  if (promo.minSpend > 0 && elig.subtotal < promo.minSpend) {
    const remain = round2(promo.minSpend - elig.subtotal);
    return {
      eligible: false,
      discount: 0,
      reason: `ยอดสินค้าขาดอีก ฿${remain.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`
    };
  }
  if (promo.minQty > 0 && elig.qty < promo.minQty) {
    return { eligible: false, discount: 0, reason: `ต้องซื้ออย่างน้อย ${promo.minQty} ชิ้น` };
  }

  let disc =
    promo.type === 'PERCENTAGE'
      ? elig.subtotal * (sanitizeNum(promo.value) / 100)
      : Math.min(sanitizeNum(promo.value), elig.subtotal);

  if (promo.type === 'PERCENTAGE' && promo.maxDiscount > 0) {
    disc = Math.min(disc, sanitizeNum(promo.maxDiscount));
  }

  return { eligible: true, discount: round2(disc), reason: '' };
}

export function evaluateFreebieRule(freebie, items, customer, priceMode = 'wholesale', now = new Date()) {
  if (!freebie) return { eligible: false, qty: 0, reason: '' };
  if (freebie.startDate && new Date(freebie.startDate) > now) {
    return { eligible: false, qty: 0, reason: 'ยังไม่เริ่มรายการ' };
  }
  if (freebie.endDate && new Date(freebie.endDate) < now) {
    return { eligible: false, qty: 0, reason: 'หมดเขตแล้ว' };
  }
  if (freebie.quotaLimit && freebie.quotaLimit > 0 && (freebie.quotaUsed || 0) >= freebie.quotaLimit) {
    return { eligible: false, qty: 0, reason: 'ของแถมหมดโควต้า' };
  }
  const custType = resolveCustomerType(customer, priceMode);
  if (freebie.customerType && freebie.customerType !== 'ALL' && freebie.customerType !== custType) {
    return { eligible: false, qty: 0, reason: `เฉพาะกลุ่ม ${freebie.customerType}` };
  }

  const elig = getEligibleItemsTotals(items, freebie.applicableSkus, freebie.applicableTypes);
  if (elig.subtotal <= 0) {
    return { eligible: false, qty: 0, reason: 'ยังไม่มีสินค้าที่เข้าเกณฑ์' };
  }
  if (freebie.minSpend > 0 && elig.subtotal < freebie.minSpend) {
    const remain = round2(freebie.minSpend - elig.subtotal);
    return {
      eligible: false,
      qty: 0,
      reason: `ยอดสินค้าขาดอีก ฿${remain.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`
    };
  }
  if (freebie.minQty > 0 && elig.qty < freebie.minQty) {
    return { eligible: false, qty: 0, reason: `ต้องซื้ออย่างน้อย ${freebie.minQty} ชิ้น` };
  }

  const baseQty = Math.max(1, sanitizeNum(freebie.qty || 1));
  const maxLimit = freebie.maxPerBill && Number(freebie.maxPerBill) > 0 ? Number(freebie.maxPerBill) : Infinity;
  let calculatedQty = freebie.distributionMode === 'per_item' ? baseQty * Math.max(1, elig.qty) : baseQty;
  calculatedQty = Math.min(calculatedQty, maxLimit);
  if (freebie.quotaLimit && freebie.quotaLimit > 0) {
    const remainQuota = Math.max(0, freebie.quotaLimit - (freebie.quotaUsed || 0));
    calculatedQty = Math.min(calculatedQty, remainQuota);
  }

  return { eligible: calculatedQty > 0, qty: Math.max(1, calculatedQty), reason: '' };
}

/**
 * Pure canonical calculation engine for Billing v2
 * Enforces:
 * - Satang Precision 2 decimals
 * - Single Best Promo (Default OFF per R20)
 * - Auto-Freebie (Default OFF per R20)
 * - VAT 3 modes (exempt | excluded | included) + vatOnShipping
 * - otherFeeAmount applied AFTER VAT & shipping (DH Accounting Domain Rule)
 * - Wallet deduction clamped to grandTotal
 */
export function calculateBillingV2Totals({
  draft,
  activePromotions = [],
  activeFreebies = [],
  creditConfig = null,
  shippingRules = [],
  defaultShippingFee = 60
}) {
  const items = draft?.items || [];
  const validPaidItems = items.filter((i) => !i.isFreebie && (i.sku || i.name));

  const vatType = draft?.vatType || 'exempt';
  const isExemptVat = vatType === 'exempt';

  let itemSubTotal = 0;
  let taxableItemSubTotal = 0;
  validPaidItems.forEach((item) => {
    const cleanPrice = Math.max(0, sanitizeNum(item.price));
    const cleanDiscount = Math.min(cleanPrice, Math.max(0, sanitizeNum(item.discount)));
    const cleanQty = Math.max(1, sanitizeNum(item.qty));
    const lineAmt = round2((cleanPrice - cleanDiscount) * cleanQty);
    itemSubTotal = round2(itemSubTotal + lineAmt);
    const itemHasTax =
      item.taxRate !== undefined && item.taxRate !== null ? sanitizeNum(item.taxRate) > 0 : !isExemptVat;
    if (itemHasTax) {
      taxableItemSubTotal = round2(taxableItemSubTotal + lineAmt);
    }
  });

  const rawBillDisc = Math.max(0, sanitizeNum(draft?.overallDiscount));
  const manualDiscount =
    draft?.overallDiscountType === 'PERCENT'
      ? round2(itemSubTotal * (Math.min(100, rawBillDisc) / 100))
      : round2(Math.min(itemSubTotal, rawBillDisc));

  // Single Best Promo (Default OFF: autoPromoEnabled === true required for auto)
  let appliedPromo = null;
  let promoDiscount = 0;
  if (draft?.autoPromoEnabled === true) {
    (activePromotions || []).forEach((p) => {
      const res = evaluatePromotion(p, items, draft?.customer, draft?.priceMode);
      if (res.eligible && res.discount > promoDiscount) {
        promoDiscount = res.discount;
        appliedPromo = p;
      }
    });
  } else if (draft?.manualPromoId) {
    const picked = (activePromotions || []).find((p) => p.id === draft.manualPromoId) || draft?.appliedPromoDetails;
    if (picked) {
      const res = evaluatePromotion(picked, items, draft?.customer, draft?.priceMode);
      if (res.eligible) {
        promoDiscount = res.discount;
        appliedPromo = picked;
      }
    }
  }

  // Auto-Freebie (Default OFF: autoFreebieEnabled === true required for auto)
  const disabledIds = draft?.disabledFreebieIds || [];
  const manualIds = draft?.manualFreebieIds || [];
  const eligibleFreebies = (activeFreebies || [])
    .map((fb) => {
      const res = evaluateFreebieRule(fb, items, draft?.customer, draft?.priceMode);
      return { ...fb, _eval: res, calculatedQty: res.qty };
    })
    .filter((fb) => fb._eval.eligible);

  const activeAutoFreebies = eligibleFreebies.filter((fb) => {
    if (draft?.autoFreebieEnabled === true) return !disabledIds.includes(fb.id);
    return manualIds.includes(fb.id);
  });

  // Preserve historical applied freebies when editing an order whose freebie rule has expired or is no longer in activeFreebies
  if (draft?.autoFreebieEnabled !== true && manualIds.length > 0 && Array.isArray(draft?.savedAppliedFreebies)) {
    const activeIdSet = new Set(activeAutoFreebies.map((fb) => fb.id));
    draft.savedAppliedFreebies.forEach((savedFb) => {
      if (savedFb?.id && manualIds.includes(savedFb.id) && !activeIdSet.has(savedFb.id)) {
        activeAutoFreebies.push({
          ...savedFb,
          calculatedQty: Math.max(1, sanitizeNum(savedFb.calculatedQty || savedFb.qty || 1))
        });
      }
    });
  }

  const afterDiscount = Math.max(0, round2(itemSubTotal - manualDiscount - promoDiscount));
  const taxableProductNet =
    itemSubTotal > 0 ? round2(afterDiscount * (taxableItemSubTotal / itemSubTotal)) : 0;
  const autoShipping = resolveAutoShippingFee({
    items: validPaidItems,
    courier: draft?.courier,
    fulfillmentType: draft?.fulfillmentType,
    shippingRules,
    defaultShippingFee
  });
  const shippingFee = draft?.autoShippingEnabled
    ? autoShipping.fee
    : Math.max(0, round2(sanitizeNum(draft?.shippingFee)));
  const vatOnShipping = Boolean(draft?.vatOnShipping);

  const vatBreakdown = calculateDetailedVat({
    productNet: afterDiscount,
    taxableProductNet,
    shippingFee,
    vatType,
    vatOnShipping,
    vatRate: 7
  });

  const vatAmount = vatBreakdown.vatAmount;
  const totalBeforeOther = vatBreakdown.netTotal;

  // Zoho-parity display helpers for tax-inclusive mode (e.g. "ใช้งานเมื่อ 4532.71" & "-135.98")
  const taxableRatio = itemSubTotal > 0 ? taxableItemSubTotal / itemSubTotal : 0;
  const preVatSubTotal =
    vatType === 'included' && taxableItemSubTotal > 0
      ? round2(itemSubTotal - (taxableItemSubTotal * 7) / 107)
      : itemSubTotal;
  const preVatManualDiscount =
    vatType === 'included' && taxableRatio > 0
      ? round2(manualDiscount - ((manualDiscount * taxableRatio) * 7) / 107)
      : manualDiscount;

  // DH Domain Rule: otherFeeAmount applied strictly AFTER VAT and shipping (supports multi-row otherFeeItems)
  const otherFeeItemsList = Array.isArray(draft?.otherFeeItems) ? draft.otherFeeItems : null;
  const otherFeeAmount = otherFeeItemsList
    ? round2(otherFeeItemsList.reduce((sum, f) => sum + sanitizeNum(f?.amount), 0))
    : round2(sanitizeNum(draft?.otherFeeAmount));
  const netTotal = Math.max(0, round2(totalBeforeOther + otherFeeAmount));

  const maxWallet = Math.max(0, sanitizeNum(draft?.customer?.walletBalance ?? draft?.customer?.dhWallet));
  const walletUsed = draft?.useWallet && maxWallet > 0 ? round2(Math.min(maxWallet, netTotal)) : 0;
  const remainingToPay = Math.max(0, round2(netTotal - walletUsed));

  const cashReceivedNum = sanitizeNum(draft?.cashReceived);
  const changeAmount = draft?.paymentMethod === 'Cash' && cashReceivedNum > 0 ? round2(cashReceivedNum - remainingToPay) : 0;

  let earnedPoints = 0;
  const custUid = draft?.customer?.uid || draft?.customer?.id;
  if (draft?.customer && custUid && custUid !== 'WALK-IN' && remainingToPay > 0 && creditConfig) {
    try {
      const userTotalAccumulated = sanitizeNum(
        draft.customer.totalAccumulatedPoints ?? draft.customer.creditPoints ?? 0
      );
      const ptsRes = calculateEarnedPoints(remainingToPay, creditConfig, validPaidItems, userTotalAccumulated);
      earnedPoints = typeof ptsRes === 'number' ? ptsRes : Number(ptsRes?.totalPoints || ptsRes?.points || 0);
    } catch {
      earnedPoints = 0;
    }
  }

  return {
    itemSubTotal,
    taxableItemSubTotal,
    taxableProductNet,
    preVatSubTotal,
    preVatManualDiscount,
    manualDiscount,
    promoDiscount,
    totalDiscount: round2(manualDiscount + promoDiscount),
    appliedPromo,
    eligibleFreebies,
    activeAutoFreebies,
    shippingFee,
    autoShipping,
    vatAmount,
    vatBreakdown,
    otherFeeAmount,
    netTotal,
    maxWallet,
    walletUsed,
    remainingToPay,
    changeAmount,
    earnedPoints
  };
}
