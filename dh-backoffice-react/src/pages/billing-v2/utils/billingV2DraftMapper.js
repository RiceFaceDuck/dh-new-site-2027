import { convertToThaiBahtText } from 'dh-shared';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { sanitizeNum } from './billingV2Calculations';
import {
  DEFAULT_WARRANTY_TERMS,
  getTodayIsoDate,
  sanitizeStaffNickname
} from './billingV2Formatters';

/**
 * @typedef {import('../types/billingV2Types').BillingV2LineItem} BillingV2LineItem
 * @typedef {import('../types/billingV2Types').BillingV2OtherFee} BillingV2OtherFee
 * @typedef {import('../types/billingV2Types').BillingV2Draft} BillingV2Draft
 * @typedef {import('../types/billingV2Types').BillingV2Totals} BillingV2Totals
 */

/** @returns {BillingV2LineItem} */
export const createEmptyRow = (isFreebie = false, defaultTaxRate = 0) => ({
  rowKey: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  sku: '',
  name: '',
  type: '',
  category: '',
  qty: 1,
  price: 0,
  baseWholesale: 0,
  baseRetail: 0,
  discount: 0,
  taxRate: isFreebie ? 0 : sanitizeNum(defaultTaxRate),
  stock: null,
  isFreebie: Boolean(isFreebie),
  note: '',
  noteColor: 'rose',
  noteOpen: false
});

export const createEmptyOtherFee = (name = '', amount = 0) => ({
  id: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  name,
  amount
});

export const MAX_BILLING_SLIPS = 5;

/**
 * Normalize slip list from either new `slips[]` array or legacy single `slipUrl`/`slipImage`/`paymentSlipUrl`.
 * Guarantees backward compatibility with all existing orders.
 * @param {Object|null} source
 * @returns {Array<{ id: string, url: string, storagePath: string|null, hash: string|null, verificationStatus: string, ocrResult: Object|null }>}
 */
export function normalizeOrderSlips(source) {
  if (!source) return [];
  const rawList = Array.isArray(source.slips) ? source.slips : [];
  const out = [];
  const seenUrls = new Set();

  rawList.forEach((item, idx) => {
    const url = typeof item === 'string' ? item : item?.url || item?.slipUrl || item?.slipImage || '';
    if (!url || seenUrls.has(url)) return;
    seenUrls.add(url);
    out.push({
      id: (typeof item === 'object' && item?.id) || `slip_${idx}_${Date.now()}`,
      url,
      storagePath: (typeof item === 'object' && item?.storagePath) || null,
      hash: (typeof item === 'object' && item?.hash) || null,
      verificationStatus:
        (typeof item === 'object' && item?.verificationStatus) || 'unverified',
      ocrResult: (typeof item === 'object' && item?.ocrResult) || null
    });
  });

  if (out.length === 0) {
    const legacyUrl =
      source.paymentSlipUrl || source.slipUrl || source.slipImage || source.paymentProofUrl || null;
    if (legacyUrl) {
      out.push({
        id: 'slip_legacy_0',
        url: legacyUrl,
        storagePath: source.slipStoragePath || null,
        hash: null,
        verificationStatus: source.slipVerificationStatus || 'unverified',
        ocrResult: source.ocrResult || null
      });
    }
  }

  return out.slice(0, MAX_BILLING_SLIPS);
}

/**
 * สร้าง Draft เปล่าสำหรับเปิดบิลใหม่ (Auto-Promo / Auto-Freebie ปิดเป็นค่าเริ่มต้นตาม R20)
 * @param {string} [staffNickname]
 * @param {string|null} [currentUserUid]
 * @returns {BillingV2Draft}
 */
export const createBlankDraft = (staffNickname, currentUserUid = null) => ({
  isEditing: false,
  docId: null,
  orderId: '',
  date: getTodayIsoDate(),
  customer: null,
  walkInName: '',
  walkInPhone: '',
  hidePhone: false,
  priceMode: 'wholesale',
  staffNickname: staffNickname || 'พนักงาน',
  sellerUid: currentUserUid || null,
  openedBy: currentUserUid || null,
  transferredFrom: null,
  transferredFromUid: null,
  transferredBy: null,
  transferredByUid: null,
  transferredAt: null,
  isWebOrder: false,
  isStockDeducted: false,
  isWalletDeducted: false,
  isPromoQuotaDeducted: false,
  originalDeductedItems: null,
  channel: 'pos',
  source: 'pos',
  fulfillmentType: 'Delivery',
  courier: 'KEX',
  customCourier: '',
  shippingFee: '',
  autoShippingEnabled: false,
  vatType: 'excluded',
  vatOnShipping: false,
  overallDiscount: 0,
  overallDiscountType: 'PERCENT',
  otherFeeName: '',
  otherFeeAmount: 0,
  otherFeeItems: [createEmptyOtherFee()],
  useWallet: false,
  // R20: Default OFF for both Auto-Promotion and Auto-Freebie
  autoPromoEnabled: false,
  manualPromoId: null,
  appliedPromoDetails: null,
  autoFreebieEnabled: false,
  disabledFreebieIds: [],
  manualFreebieIds: [],
  savedAppliedFreebies: [],
  paymentMethod: 'Transfer',
  bankAccount: 'UNPAID',
  customBankAccount: '',
  transactionRef: '',
  trackingNumber: '',
  cashReceived: '',
  slipImage: null,
  slipUrl: null,
  slipStoragePath: null,
  slips: [],
  slipVerificationStatus: 'none',
  ocrResult: null,
  billNote: '',
  terms: DEFAULT_WARRANTY_TERMS,
  receiptFormat: 'short',
  items: [createEmptyRow(false)]
});

/**
 * แปลง Order จาก Firestore กลับมาเป็น Draft สำหรับหน้าแก้ไขบิล
 * @param {Object|null} order
 * @param {Array<Object>} [customersList]
 * @param {string} [fallbackStaffNickname]
 * @param {string|null} [currentUserUid]
 * @returns {BillingV2Draft}
 */
export function hydrateDraftFromOrder(
  order,
  customersList,
  fallbackStaffNickname,
  currentUserUid = null
) {
  const base = createBlankDraft(fallbackStaffNickname, currentUserUid);
  if (!order) return base;

  const matchedCust =
    (customersList || []).find(
      (c) =>
        (order.customer?.uid && (c.uid === order.customer.uid || c.id === order.customer.uid)) ||
        (order.userId && (c.uid === order.userId || c.id === order.userId))
    ) ||
    (order.customer?.uid && order.customer.uid !== 'WALK-IN' ? order.customer : null);

  const orderVatType = order.vatType || 'exempt';
  const appliedFreebieSkus = new Set(
    (Array.isArray(order.appliedFreebies) ? order.appliedFreebies : [])
      .map((f) => String(f?.itemName || f?.sku || '').trim().toUpperCase())
      .filter(Boolean)
  );
  const editableItems = (order.items || [])
    .filter((i) => {
      if (!i.isFreebie) return true;
      // Preserve manual freebie rows (not managed by appliedFreebies rules)
      const skuKey = String(i.sku || '').trim().toUpperCase();
      return !skuKey || !appliedFreebieSkus.has(skuKey);
    })
    .map((i, idx) => ({
      rowKey: `edit_${idx}_${i.sku || Date.now()}`,
      sku: i.sku || '',
      name: i.name || i.itemName || '',
      type: i.type || '',
      category: i.category || '',
      qty: Math.max(1, sanitizeNum(i.qty ?? i.quantity ?? 1)),
      price: i.isFreebie ? 0 : Math.max(0, sanitizeNum(i.price ?? i.pricePerUnit ?? i.unitPrice ?? 0)),
      baseWholesale: sanitizeNum(i.baseWholesale ?? i.price ?? 0),
      baseRetail: sanitizeNum(i.baseRetail ?? i.price ?? 0),
      discount: i.isFreebie ? 0 : Math.max(0, sanitizeNum(i.discount ?? 0)),
      taxRate: i.isFreebie
        ? 0
        : i.taxRate !== undefined && i.taxRate !== null
          ? sanitizeNum(i.taxRate)
          : orderVatType !== 'exempt'
            ? 7
            : 0,
      stock: i.stock ?? null,
      isFreebie: Boolean(i.isFreebie),
      note: i.note || '',
      noteColor: i.noteColor || 'rose',
      noteOpen: false,
      image: i.image || null
    }));

  const rawStaff = order.staffNickname || order.createdByName || order.sellerName;
  const lockedStaff = sanitizeStaffNickname(rawStaff) || fallbackStaffNickname;

  const savedDateStr =
    typeof (order.receiptDate || order.date) === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(order.receiptDate || order.date).trim())
      ? String(order.receiptDate || order.date).trim()
      : null;

  const createdDate =
    order.createdAt?.toDate?.() ||
    (order.createdAt?.seconds ? new Date(order.createdAt.seconds * 1000) : null);
  const dateStr = savedDateStr || (createdDate ? getTodayIsoDate(createdDate) : getTodayIsoDate());

  const paymentMethod = order.paymentMethod || 'Transfer';
  const bankAccount =
    paymentMethod === 'Cash'
      ? 'CASH'
      : order.paymentStatus === 'on_account' || order.orderStatus === 'on_account'
        ? 'CREDIT_UNPAID'
        : order.bankAccount || 'UNPAID';

  const appliedPromo =
    order.appliedPromotion || (order.appliedPromotions && order.appliedPromotions[0]) || null;

  return {
    ...base,
    isEditing: true,
    docId: order.id || order.docId || null,
    orderId: order.orderId || order.id || base.orderId,
    date: dateStr,
    customer: matchedCust,
    walkInName: matchedCust ? '' : order.customer?.accountName || order.walkInName || '',
    walkInPhone: matchedCust ? '' : order.customer?.phone || order.walkInPhone || '',
    hidePhone: Boolean(order.customer?.hidePhone || order.hidePhone),
    priceMode: order.priceMode || 'wholesale',
    staffNickname: lockedStaff,
    sellerUid: order.sellerUid || order.staffUid || order.openedBy || currentUserUid || null,
    openedBy: order.openedBy || order.staffUid || currentUserUid || null,
    transferredFrom: order.transferredFrom || null,
    transferredFromUid: order.transferredFromUid || null,
    transferredBy: order.transferredBy || null,
    transferredByUid: order.transferredByUid || null,
    transferredAt: order.transferredAt || null,
    isWebOrder: Boolean(order.isWebOrder || order.channel === 'storefront' || order.source === 'storefront'),
    isStockDeducted: Boolean(order.isStockDeducted),
    isWalletDeducted: Boolean(order.isWalletDeducted),
    isPromoQuotaDeducted: Boolean(order.isPromoQuotaDeducted),
    originalDeductedItems: order.isStockDeducted ? order.originalDeductedItems || order.items || null : null,
    channel: order.channel || (order.isWebOrder ? 'storefront' : 'pos'),
    source: order.source || (order.isWebOrder ? 'storefront' : 'pos'),
    fulfillmentType: order.fulfillmentType || 'Delivery',
    ...(() => {
      if (order.fulfillmentType === 'StorePickup') {
        return { courier: 'StorePickup', customCourier: '' };
      }
      if (order.fulfillmentType === 'ZeerBranch') {
        return { courier: 'ZeerBranch', customCourier: '' };
      }
      const rawCourier = String(order.courier || order.shippingMethod || 'KEX').trim() || 'KEX';
      const knownCodes = new Set(['KEX', 'FLASH', 'JT', 'SPX', 'EMS', 'GRAB', 'StorePickup', 'ZeerBranch', 'OTHER']);
      if (knownCodes.has(rawCourier)) {
        return { courier: rawCourier, customCourier: '' };
      }
      return { courier: 'OTHER', customCourier: rawCourier };
    })(),
    shippingFee: sanitizeNum(order.shippingFee ?? order.shippingCost ?? 0),
    vatType: orderVatType === 'included' ? 'included' : 'excluded',
    vatOnShipping: Boolean(order.vatOnShipping),
    overallDiscount: (() => {
      const savedType = order.overallDiscountType || 'BAHT';
      if (savedType === 'PERCENT') {
        if (order.overallDiscountValue !== undefined && order.overallDiscountValue !== null) {
          return sanitizeNum(order.overallDiscountValue);
        }
        // Legacy fallback: old orders stored Baht inside overallDiscount even when type was PERCENT
        return sanitizeNum(order.overallDiscount ?? 0);
      }
      return sanitizeNum(order.overallDiscount ?? 0);
    })(),
    overallDiscountType:
      order.overallDiscountType === 'PERCENT' &&
      (order.overallDiscountValue === undefined || order.overallDiscountValue === null)
        ? 'BAHT'
        : order.overallDiscountType || 'BAHT',
    otherFeeName: order.otherFeeName || '',
    otherFeeAmount: sanitizeNum(order.otherFeeAmount ?? 0),
    otherFeeItems:
      Array.isArray(order.otherFeeItems) && order.otherFeeItems.length > 0
        ? order.otherFeeItems.map((f, idx) => ({
            id: f.id || `fee_edit_${idx}`,
            name: f.name || '',
            amount: sanitizeNum(f.amount ?? 0)
          }))
        : sanitizeNum(order.otherFeeAmount ?? 0) !== 0 || order.otherFeeName
          ? [createEmptyOtherFee(order.otherFeeName || '', sanitizeNum(order.otherFeeAmount ?? 0))]
          : [createEmptyOtherFee()],
    useWallet: sanitizeNum(order.walletUsed ?? order.walletUsedAmount ?? 0) > 0,
    autoPromoEnabled: false,
    manualPromoId: appliedPromo?.id || null,
    appliedPromoDetails: appliedPromo,
    autoFreebieEnabled: false,
    disabledFreebieIds: [],
    manualFreebieIds: Array.isArray(order.appliedFreebies)
      ? order.appliedFreebies.map((f) => f.id).filter(Boolean)
      : [],
    savedAppliedFreebies: Array.isArray(order.appliedFreebies) ? order.appliedFreebies : [],
    paymentMethod,
    bankAccount,
    customBankAccount: order.customBankAccount || order.paymentDetails?.customBankAccount || '',
    transactionRef: order.transactionRef || '',
    trackingNumber: order.trackingNumber || order.trackingNo || order.shippingTracking || '',
    cashReceived: order.cashReceived != null ? String(order.cashReceived) : '',
    ...(() => {
      const normalizedSlips = normalizeOrderSlips(order);
      const primary = normalizedSlips[0] || null;
      return {
        slips: normalizedSlips,
        slipImage: primary?.url || null,
        slipUrl: primary?.url || null,
        slipStoragePath: primary?.storagePath || order.slipStoragePath || null,
        slipVerificationStatus:
          order.slipVerificationStatus || (primary ? primary.verificationStatus || 'unverified' : 'none'),
        ocrResult: order.ocrResult || primary?.ocrResult || null
      };
    })(),
    billNote: String(order.billNote || order.notes || '').replace(/\n?\[บันทึกโดยระบบอัตโนมัติ\]/g, '').trim(),
    terms: order.terms !== undefined && order.terms !== null ? String(order.terms) : DEFAULT_WARRANTY_TERMS,
    receiptFormat: order.receiptFormat || 'short',
    items: editableItems.length > 0 ? editableItems : [createEmptyRow(false)]
  };
}

export function resolveOrderSaveStatus(targetAction, paymentMethod, bankAccount) {
  const isTransfer = String(paymentMethod || 'Transfer').toLowerCase() === 'transfer';
  const bankSelection = String(bankAccount || 'UNPAID');

  if (targetAction === 'Draft') return 'Draft';
  if (!isTransfer) return 'Paid';
  if (bankSelection === 'CREDIT_UNPAID') return 'OnAccount';
  if (bankSelection === 'UNPAID' || !bankSelection.trim()) return 'Pending';
  return 'Paid';
}

/**
 * แปลง Draft + ผลคำนวณยอดเงิน เป็น Order Payload สำหรับส่งเข้า billingService.createOrder
 * @param {{ draft: BillingV2Draft, calc: BillingV2Totals, resolvedStatus: 'Draft'|'Paid'|'Pending'|'OnAccount', staffUid: string, lockedNickname: string, validItems: BillingV2LineItem[] }} params
 * @returns {Object}
 */
export function buildBillingV2OrderPayload({
  draft,
  calc,
  resolvedStatus,
  staffUid,
  lockedNickname,
  validItems
}) {
  const isTransfer = String(draft.paymentMethod || 'Transfer').toLowerCase() === 'transfer';
  const bankSelection = String(draft.bankAccount || 'UNPAID');
  const custUid = draft.customer?.uid || draft.customer?.id || '';

  const autoNoteTag = '[บันทึกโดยระบบอัตโนมัติ]';
  const trimmedNote = String(draft.billNote || '').trim();
  const finalNote = trimmedNote
    ? trimmedNote.includes(autoNoteTag)
      ? trimmedNote
      : `${trimmedNote}\n${autoNoteTag}`
    : autoNoteTag;

  const freebieOrderItems = (calc.activeAutoFreebies || []).map((f) => ({
    sku: f.itemName || f.sku || '',
    name: `[แถมฟรี] ${f.productName || f.title || f.itemName}`,
    qty: Math.max(1, sanitizeNum(f.calculatedQty || f.qty || 1)),
    price: 0,
    discount: 0,
    total: 0,
    isFreebie: true,
    note: f.title || '',
    noteColor: 'rose'
  }));

  const finalOrderItems = [
    ...validItems.map((i) => {
      const cleanPrice = i.isFreebie ? 0 : Math.max(0, sanitizeNum(i.price));
      const cleanDiscount = i.isFreebie ? 0 : Math.min(cleanPrice, Math.max(0, sanitizeNum(i.discount)));
      const cleanQty = Math.max(1, sanitizeNum(i.qty));
      return {
        sku: i.sku || '',
        name: i.name || '',
        type: i.type || '',
        category: i.category || '',
        qty: cleanQty,
        price: cleanPrice,
        discount: cleanDiscount,
        taxRate: i.isFreebie
          ? 0
          : draft.vatType === 'exempt'
            ? 0
            : sanitizeNum(i.taxRate ?? 7),
        baseWholesale: sanitizeNum(i.baseWholesale ?? cleanPrice),
        baseRetail: sanitizeNum(i.baseRetail ?? cleanPrice),
        total: i.isFreebie ? 0 : Math.max(0, (cleanPrice - cleanDiscount) * cleanQty),
        note: i.note || '',
        noteColor: i.noteColor || 'rose',
        isFreebie: Boolean(i.isFreebie),
        image: i.image || null
      };
    }),
    ...freebieOrderItems
  ];

  const resolvedCustAddress = draft.customer
    ? typeof draft.customer.address === 'object'
      ? draft.customer.address?.fullAddress || draft.customer.legacyAddress || ''
      : draft.customer.address || draft.customer.legacyAddress || ''
    : '';

  const rawTaxId = draft.customer?.taxId || draft.customer?.taxInvoice?.taxId || '';
  const cleanTaxId = (
    typeof rawTaxId === 'object' ? rawTaxId.taxId || rawTaxId.number || '' : String(rawTaxId || '')
  ).replace(/\D/g, '');

  const validCustUid = custUid && custUid !== 'WALK-IN' ? custUid : null;
  const normalizedStatus =
    resolvedStatus === 'Draft'
      ? 'Draft'
      : resolvedStatus === 'OnAccount'
        ? 'on_account'
        : resolvedStatus === 'Paid'
          ? 'Paid'
          : 'Pending';

  return {
    id: draft.docId || null,
    orderId: draft.orderId || '',
    date: draft.date || getTodayIsoDate(),
    receiptDate: draft.date || getTodayIsoDate(),
    alwaysAssignOfficialId: true,
    userId: validCustUid,
    customerId: validCustUid,
    isWebOrder: Boolean(draft.isWebOrder),
    canBypassBuffer: true,
    isStockDeducted: Boolean(draft.isStockDeducted),
    isWalletDeducted: Boolean(draft.isWalletDeducted),
    isPromoQuotaDeducted: Boolean(draft.isPromoQuotaDeducted),
    originalDeductedItems: draft.originalDeductedItems || null,
    channel: draft.channel || (draft.isWebOrder ? 'storefront' : 'pos'),
    source: draft.source || (draft.isWebOrder ? 'storefront' : 'pos'),
    orderStatus: normalizedStatus,
    status: normalizedStatus,
    isDraft: resolvedStatus === 'Draft',
    isCreditBill: resolvedStatus === 'OnAccount',
    skipStockDeduction: resolvedStatus === 'Draft',
    paymentStatus:
      resolvedStatus === 'Draft' || resolvedStatus === 'Pending'
        ? 'Unpaid'
        : resolvedStatus === 'OnAccount'
          ? 'on_account'
          : 'Paid',
    paymentMethod: draft.paymentMethod || 'Transfer',
    bankAccount: isTransfer ? bankSelection : null,
    customBankAccount:
      isTransfer && bankSelection === 'CUSTOM' ? String(draft.customBankAccount || '').trim() : '',
    transactionRef: String(draft.transactionRef || '').trim(),
    trackingNumber: String(draft.trackingNumber || '').trim(),
    ...(() => {
      const finalSlips = isTransfer ? normalizeOrderSlips(draft) : [];
      const primary = finalSlips[0] || null;
      return {
        slips: finalSlips,
        slipUrl: primary?.url || null,
        slipImage: primary?.url || null,
        paymentSlipUrl: primary?.url || null,
        slipStoragePath: primary?.storagePath || null,
        slipVerificationStatus: primary ? draft.slipVerificationStatus || primary.verificationStatus || 'unverified' : 'none',
        ocrResult: primary ? draft.ocrResult || primary.ocrResult || null : null
      };
    })(),
    fulfillmentType: draft.fulfillmentType || 'Delivery',
    courier:
      draft.fulfillmentType === 'Delivery'
        ? draft.courier === 'OTHER'
          ? String(draft.customCourier || '').trim() || 'อื่นๆ'
          : draft.courier || 'KEX'
        : null,
    receiptFormat: draft.receiptFormat || 'short',
    priceMode: draft.priceMode || 'wholesale',
    vatType: draft.vatType || 'exempt',
    vatOnShipping: Boolean(draft.vatOnShipping),
    subTotal: calc.itemSubTotal,
    overallDiscount: calc.manualDiscount,
    overallDiscountValue: sanitizeNum(draft.overallDiscount),
    overallDiscountType: draft.overallDiscountType || 'BAHT',
    promoDiscount: calc.promoDiscount,
    discountTotal: sanitizeNum(
      validItems.reduce((s, it) => s + sanitizeNum(it.discount) * Math.max(1, sanitizeNum(it.qty)), 0) +
        calc.totalDiscount
    ),
    shippingFee: calc.shippingFee,
    otherFeeItems: (draft.otherFeeItems || [])
      .filter((f) => String(f.name || '').trim() || sanitizeNum(f.amount) !== 0)
      .map((f) => ({
        name: String(f.name || '').trim(),
        amount: Math.round(sanitizeNum(f.amount) * 100) / 100
      })),
    otherFeeName:
      (draft.otherFeeItems || [])
        .map((f) => String(f.name || '').trim())
        .filter(Boolean)
        .join(', ') ||
      draft.otherFeeName ||
      '',
    otherFeeAmount: calc.otherFeeAmount,
    vatAmount: calc.vatAmount,
    netTotal: calc.netTotal,
    finalTotal: calc.netTotal,
    totals: {
      subtotal: calc.itemSubTotal,
      discount: calc.totalDiscount,
      shipping: calc.shippingFee,
      vat: calc.vatAmount,
      otherFeeAmount: calc.otherFeeAmount,
      netTotal: calc.netTotal,
      grandTotal: calc.netTotal
    },
    walletUsed: calc.walletUsed,
    earnedPoints: resolvedStatus === 'Paid' ? calc.earnedPoints : 0,
    remainingToPay: calc.remainingToPay,
    cashReceived: draft.paymentMethod === 'Cash' ? sanitizeNum(draft.cashReceived) : null,
    changeAmount: calc.changeAmount > 0 ? calc.changeAmount : 0,
    appliedPromotion: calc.appliedPromo || null,
    appliedPromotions: calc.appliedPromo ? [calc.appliedPromo] : [],
    appliedFreebies:
      calc.activeAutoFreebies.length > 0
        ? calc.activeAutoFreebies.map((f) => ({
            id: f.id,
            title: f.title,
            itemName: f.itemName,
            productName: f.productName || null,
            qty: sanitizeNum(f.calculatedQty || f.qty || 1)
          }))
        : null,
    thaiBahtText: convertToThaiBahtText(calc.remainingToPay) || '',
    billNote: finalNote,
    terms: String(draft.terms || '').trim(),
    sellerUid: draft.sellerUid || staffUid,
    staffUid: draft.sellerUid || staffUid,
    openedBy: draft.openedBy || staffUid,
    staffNickname: lockedNickname,
    createdByName: lockedNickname,
    ...(draft.transferredFrom
      ? {
          transferredFrom: draft.transferredFrom,
          transferredFromUid: draft.transferredFromUid || null,
          transferredBy: draft.transferredBy || null,
          transferredByUid: draft.transferredByUid || null,
          transferredAt: draft.transferredAt || null
        }
      : {}),
    customer: draft.customer
      ? {
          uid: custUid,
          accountId: draft.customer.accountId || draft.customer.customerCode || '',
          customerCode: draft.customer.customerCode || draft.customer.accountId || '',
          accountName: getCustomerDisplayName(draft.customer, ''),
          phone: draft.customer.phone || draft.customer.phoneNumber || '',
          address: resolvedCustAddress,
          taxId: cleanTaxId || '',
          branch:
            typeof draft.customer.branch === 'string'
              ? draft.customer.branch
              : draft.customer.taxInvoice?.branch || '',
          hidePhone: Boolean(draft.hidePhone)
        }
      : {
          uid: 'WALK-IN',
          accountName: draft.walkInName || 'ลูกค้าทั่วไป',
          phone: draft.walkInPhone || '',
          address: '',
          hidePhone: Boolean(draft.hidePhone)
        },
    items: finalOrderItems,
    itemSkus: Array.from(
      new Set(finalOrderItems.map((i) => String(i.sku || '').trim().toUpperCase()).filter(Boolean))
    )
  };
}
