import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { convertToThaiBahtText, safeJsonParse } from 'dh-shared';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { unwrapCreditConfig } from 'dh-shared/src/utils/creditUtils';

import { auth, db } from '../../../firebase/config';
import { useAuth } from '../../../contexts/AuthContext';
import { billingService } from '../../../firebase/billingService';
import { catalogHydrationService } from '../../../firebase/catalogHydrationService';
import { promotionService } from '../../../firebase/promotionService';
import { freebieService } from '../../../firebase/freebieService';
import { shippingService } from '../../../firebase/shippingService';
import { slipStorageService } from '../../../firebase/slipStorageService';
import { fetchAndCacheRoleTiers, setCachedTiers } from '../../../firebase/credit/creditFormatService';
import { calculateBillingV2Totals, sanitizeNum } from '../utils/billingV2Calculations';
import {
  DEFAULT_WARRANTY_TERMS,
  PAYMENT_MODE_OPTIONS,
  SHIPPING_METHOD_OPTIONS
} from '../utils/billingV2Formatters';

const MARKETING_CACHE_KEY_PROMOS = 'dh_pos_promos_cache_v1';
const MARKETING_CACHE_KEY_FREEBIES = 'dh_pos_freebies_cache_v1';
const MARKETING_CACHE_KEY_TIME = 'dh_pos_marketing_cache_time_v1';
const CREDIT_CONFIG_CACHE_KEY = 'dh_pos_credit_config_cache_v1';
const ROLE_TIERS_CACHE_KEY = 'dh_pos_role_tiers_cache_v1';
const CREDIT_CACHE_TIME_KEY = 'dh_pos_credit_cache_time_v1';
const SHIPPING_RULES_CACHE_KEY = 'dh_pos_shipping_rules_cache_v1';
const SHIPPING_CONFIG_CACHE_KEY = 'dh_pos_shipping_config_cache_v1';
const SHIPPING_CACHE_TIME_KEY = 'dh_pos_shipping_cache_time_v1';
const AUTO_SLIP_OCR_PREF_KEY = 'dh_bv2_auto_slip_ocr_v1';
const CACHE_TTL = 10 * 60 * 1000;

const createEmptyRow = (isFreebie = false, defaultTaxRate = 0) => ({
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

const createEmptyOtherFee = (name = '', amount = 0) => ({
  id: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  name,
  amount
});

const todayIso = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const createBlankDraft = (staffNickname) => ({
  isEditing: false,
  docId: null,
  orderId: '',
  date: todayIso(),
  customer: null,
  walkInName: '',
  walkInPhone: '',
  hidePhone: false,
  priceMode: 'wholesale',
  staffNickname: staffNickname || 'พนักงาน',
  openedBy: auth?.currentUser?.uid || null,
  isWebOrder: false,
  isStockDeducted: false,
  isWalletDeducted: false,
  isPromoQuotaDeducted: false,
  originalDeductedItems: null,
  channel: 'pos',
  source: 'pos',
  fulfillmentType: 'Delivery',
  courier: 'KEX',
  shippingFee: '',
  autoShippingEnabled: false,
  vatType: 'exempt',
  vatOnShipping: false,
  overallDiscount: 0,
  overallDiscountType: 'BAHT',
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
  slipVerificationStatus: 'none',
  ocrResult: null,
  billNote: '',
  terms: DEFAULT_WARRANTY_TERMS,
  receiptFormat: 'short',
  items: [createEmptyRow(false)]
});

function hydrateDraftFromOrder(order, customersList, fallbackStaffNickname) {
  const base = createBlankDraft(fallbackStaffNickname);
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
  const lockedStaff =
    rawStaff && !['POS', 'SYSTEM', 'FRONTEND', 'WEB'].includes(String(rawStaff).toUpperCase())
      ? rawStaff
      : order.isWebOrder
        ? fallbackStaffNickname
        : fallbackStaffNickname;

  const savedDateStr =
    typeof (order.receiptDate || order.date) === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(order.receiptDate || order.date).trim())
      ? String(order.receiptDate || order.date).trim()
      : null;

  const createdDate =
    order.createdAt?.toDate?.() ||
    (order.createdAt?.seconds ? new Date(order.createdAt.seconds * 1000) : null);
  const dateStr =
    savedDateStr ||
    (createdDate
      ? `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(2, '0')}-${String(
          createdDate.getDate()
        ).padStart(2, '0')}`
      : todayIso());

  const paymentMethod = order.paymentMethod || 'Transfer';
  const bankAccount =
    paymentMethod === 'Cash'
      ? 'CASH'
      : order.paymentStatus === 'on_account' || order.orderStatus === 'on_account'
        ? 'CREDIT_UNPAID'
        : order.bankAccount || 'UNPAID';

  const appliedPromo = order.appliedPromotion || (order.appliedPromotions && order.appliedPromotions[0]) || null;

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
    openedBy: order.openedBy || order.staffUid || auth?.currentUser?.uid || null,
    isWebOrder: Boolean(order.isWebOrder || order.channel === 'storefront' || order.source === 'storefront'),
    isStockDeducted: Boolean(order.isStockDeducted),
    isWalletDeducted: Boolean(order.isWalletDeducted),
    isPromoQuotaDeducted: Boolean(order.isPromoQuotaDeducted),
    originalDeductedItems: order.isStockDeducted ? order.originalDeductedItems || order.items || null : null,
    channel: order.channel || (order.isWebOrder ? 'storefront' : 'pos'),
    source: order.source || (order.isWebOrder ? 'storefront' : 'pos'),
    fulfillmentType: order.fulfillmentType || 'Delivery',
    courier:
      order.fulfillmentType === 'StorePickup'
        ? 'StorePickup'
        : order.fulfillmentType === 'ZeerBranch'
          ? 'ZeerBranch'
          : order.courier || order.shippingMethod || 'KEX',
    shippingFee: sanitizeNum(order.shippingFee ?? order.shippingCost ?? 0),
    vatType: orderVatType,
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
    slipImage: order.paymentSlipUrl || order.slipImage || order.slipUrl || order.paymentProofUrl || null,
    slipUrl: order.paymentSlipUrl || order.slipUrl || order.slipImage || order.paymentProofUrl || null,
    slipStoragePath: order.slipStoragePath || null,
    slipVerificationStatus:
      order.slipVerificationStatus ||
      (order.paymentSlipUrl || order.slipUrl || order.slipImage || order.paymentProofUrl ? 'unverified' : 'none'),
    ocrResult: order.ocrResult || null,
    billNote: String(order.billNote || order.notes || '').replace(/\n?\[บันทึกโดยระบบอัตโนมัติ\]/g, '').trim(),
    terms: order.terms !== undefined && order.terms !== null ? String(order.terms) : DEFAULT_WARRANTY_TERMS,
    receiptFormat: order.receiptFormat || 'short',
    items: editableItems.length > 0 ? editableItems : [createEmptyRow(false)]
  };
}

export function useBillingV2Form({
  customers = [],
  editingOrder = null,
  onSavedAndShowA5,
  onBackToList,
  onCustomerAddedLocally
}) {
  const { user, profile } = useAuth();
  const loggedInNickname =
    profile?.nickname || profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'พนักงาน';

  const [draft, setDraft] = useState(() =>
    editingOrder ? hydrateDraftFromOrder(editingOrder, customers, loggedInNickname) : createBlankDraft(loggedInNickname)
  );
  const [products, setProducts] = useState([]);
  const [activePromotions, setActivePromotions] = useState([]);
  const [activeFreebies, setActiveFreebies] = useState([]);
  const [creditConfig, setCreditConfig] = useState(null);
  const [shippingRules, setShippingRules] = useState([]);
  const [defaultShippingFee, setDefaultShippingFee] = useState(60);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingSlip, setIsUploadingSlip] = useState(false);
  const [isVerifyingOcr, setIsVerifyingOcr] = useState(false);
  const [autoSlipOcr, setAutoSlipOcr] = useState(() => {
    try {
      return localStorage.getItem(AUTO_SLIP_OCR_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleAutoSlipOcr = useCallback((nextVal) => {
    setAutoSlipOcr((prev) => {
      const resolved = typeof nextVal === 'boolean' ? nextVal : !prev;
      try {
        localStorage.setItem(AUTO_SLIP_OCR_PREF_KEY, String(resolved));
      } catch {
        // Ignore storage errors
      }
      return resolved;
    });
  }, []);

  const submitLockRef = useRef(false);
  const isMountedRef = useRef(true);
  const hydratedEditCustomerKeyRef = useRef(null);
  const customerInputRef = useRef(null);
  const firstItemInputRef = useRef(null);
  const cashInputRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const initialSlipPathRef = useRef(
    slipStorageService.extractSlipStoragePath(
      editingOrder?.slipStoragePath ||
        editingOrder?.paymentSlipUrl ||
        editingOrder?.slipUrl ||
        editingOrder?.slipImage ||
        null
    )
  );
  const sessionUploadedSlipsRef = useRef(new Set());

  // Sync when editingOrder changes
  useEffect(() => {
    if (editingOrder) {
      setDraft(hydrateDraftFromOrder(editingOrder, customers, loggedInNickname));
      initialSlipPathRef.current = slipStorageService.extractSlipStoragePath(
        editingOrder.slipStoragePath ||
          editingOrder.paymentSlipUrl ||
          editingOrder.slipUrl ||
          editingOrder.slipImage ||
          null
      );
    } else {
      setDraft(createBlankDraft(loggedInNickname));
      initialSlipPathRef.current = null;
    }
    sessionUploadedSlipsRef.current.clear();
    hydratedEditCustomerKeyRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingOrder?.id, editingOrder?.orderId]);

  // Sync customer wallet/profile once cached customers finish loading during edit (runs once per editingOrder)
  useEffect(() => {
    if (!editingOrder || !Array.isArray(customers) || customers.length === 0) return;
    const editKey = editingOrder.id || editingOrder.orderId || 'edit';
    if (hydratedEditCustomerKeyRef.current === editKey) return;

    const targetUid = editingOrder.userId || editingOrder.customer?.uid;
    if (!targetUid || targetUid === 'WALK-IN') {
      hydratedEditCustomerKeyRef.current = editKey;
      return;
    }
    const found = customers.find((c) => c.uid === targetUid || c.id === targetUid);
    if (!found) return;

    hydratedEditCustomerKeyRef.current = editKey;
    setDraft((prev) => {
      const currentUid = prev.customer?.uid || prev.customer?.id;
      if (currentUid && currentUid !== targetUid) return prev;
      if (prev.customer === found) return prev;
      return { ...prev, customer: found };
    });
  }, [customers, editingOrder]);

  // 1. Hydrate Product Catalog (L1 Memory -> L2 IndexedDB -> L3 Chunks <= 8 reads)
  useEffect(() => {
    let active = true;
    catalogHydrationService
      .hydrateCatalog()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.products;
        if (active && Array.isArray(list)) setProducts(list);
      })
      .catch((err) => console.warn('[BillingV2] Catalog hydration warning:', err));
    return () => {
      active = false;
    };
  }, []);

  // 2. Hydrate Promotions & Freebies (SessionStorage 10-min TTL Cache -> 0 Read warm)
  useEffect(() => {
    let active = true;
    const loadMarketing = async () => {
      const now = Date.now();
      try {
        const ts = Number(sessionStorage.getItem(MARKETING_CACHE_KEY_TIME) || 0);
        if (ts && now - ts < CACHE_TTL) {
          const cachedP = safeJsonParse(sessionStorage.getItem(MARKETING_CACHE_KEY_PROMOS));
          const cachedF = safeJsonParse(sessionStorage.getItem(MARKETING_CACHE_KEY_FREEBIES));
          if (Array.isArray(cachedP) && Array.isArray(cachedF)) {
            if (active) {
              setActivePromotions(cachedP);
              setActiveFreebies(cachedF);
            }
            return;
          }
        }
      } catch {
        // Ignore storage read errors
      }

      try {
        const [promos, freebies] = await Promise.all([
          promotionService.getActivePromotions?.() || [],
          freebieService.getActiveFreebies?.() || []
        ]);
        const safeP = Array.isArray(promos) ? promos : [];
        const safeF = Array.isArray(freebies) ? freebies : [];
        try {
          sessionStorage.setItem(MARKETING_CACHE_KEY_PROMOS, JSON.stringify(safeP));
          sessionStorage.setItem(MARKETING_CACHE_KEY_FREEBIES, JSON.stringify(safeF));
          sessionStorage.setItem(MARKETING_CACHE_KEY_TIME, String(Date.now()));
        } catch {
        // Ignore storage read errors
      }
        if (active) {
          setActivePromotions(safeP);
          setActiveFreebies(safeF);
        }
      } catch (err) {
        console.warn('[BillingV2] Marketing fetch warning:', err);
      }
    };
    loadMarketing();
    return () => {
      active = false;
    };
  }, []);

  // 3. Hydrate Credit Config & Role Tiers (SessionStorage 10-min TTL Cache -> 0 Read warm)
  useEffect(() => {
    let active = true;
    const loadCredit = async () => {
      const now = Date.now();
      try {
        const ts = Number(sessionStorage.getItem(CREDIT_CACHE_TIME_KEY) || 0);
        if (ts && now - ts < CACHE_TTL) {
          const rawCfg = safeJsonParse(sessionStorage.getItem(CREDIT_CONFIG_CACHE_KEY));
          const rawTiers = safeJsonParse(sessionStorage.getItem(ROLE_TIERS_CACHE_KEY));
          if (Array.isArray(rawTiers) && rawTiers.length > 0) setCachedTiers(rawTiers);
          if (rawCfg) {
            if (active) setCreditConfig(rawCfg);
            return;
          }
        }
      } catch {
        // Ignore storage read errors
      }

      try {
        const [cfgSnap, tiers] = await Promise.all([
          getDoc(doc(db, getCollectionPath('settings'), 'credit_config')),
          fetchAndCacheRoleTiers()
        ]);
        const resolvedCfg = cfgSnap.exists() ? unwrapCreditConfig(cfgSnap.data()) : { earningRate: 100 };
        try {
          sessionStorage.setItem(CREDIT_CONFIG_CACHE_KEY, JSON.stringify(resolvedCfg));
          if (Array.isArray(tiers)) sessionStorage.setItem(ROLE_TIERS_CACHE_KEY, JSON.stringify(tiers));
          sessionStorage.setItem(CREDIT_CACHE_TIME_KEY, String(Date.now()));
        } catch {
        // Ignore storage read errors
      }
        if (active) setCreditConfig(resolvedCfg);
      } catch (err) {
        console.warn('[BillingV2] Credit config warning:', err);
      }
    };
    loadCredit();
    return () => {
      active = false;
    };
  }, []);

  // 4. Hydrate Shipping Rules & Default Fee (SessionStorage 10-min TTL Cache -> 0 Read warm, [] is valid cache)
  useEffect(() => {
    let active = true;
    const loadShipping = async () => {
      const now = Date.now();
      try {
        const ts = Number(sessionStorage.getItem(SHIPPING_CACHE_TIME_KEY) || 0);
        if (ts && now - ts < CACHE_TTL) {
          const cachedRules = safeJsonParse(sessionStorage.getItem(SHIPPING_RULES_CACHE_KEY));
          const cachedCfg = safeJsonParse(sessionStorage.getItem(SHIPPING_CONFIG_CACHE_KEY));
          if (Array.isArray(cachedRules)) {
            if (active) {
              setShippingRules(cachedRules);
              if (cachedCfg && cachedCfg.defaultShippingFee !== undefined) {
                const parsed = Number(cachedCfg.defaultShippingFee);
                setDefaultShippingFee(Number.isFinite(parsed) && parsed >= 0 ? parsed : 60);
              }
            }
            return;
          }
        }
      } catch {
        // Ignore storage read errors
      }

      try {
        const [rules, cfg] = await Promise.all([
          shippingService.getActiveShippingRules?.() || [],
          shippingService.getShippingConfig?.() || { defaultShippingFee: 60 }
        ]);
        const safeRules = Array.isArray(rules) ? rules : [];
        const parsedFee = Number(cfg?.defaultShippingFee);
        const safeDefaultFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 60;
        try {
          sessionStorage.setItem(SHIPPING_RULES_CACHE_KEY, JSON.stringify(safeRules));
          sessionStorage.setItem(SHIPPING_CONFIG_CACHE_KEY, JSON.stringify({ defaultShippingFee: safeDefaultFee }));
          sessionStorage.setItem(SHIPPING_CACHE_TIME_KEY, String(Date.now()));
        } catch {
          // Ignore storage write errors
        }
        if (active) {
          setShippingRules(safeRules);
          setDefaultShippingFee(safeDefaultFee);
        }
      } catch (err) {
        console.warn('[BillingV2] Shipping rules warning:', err);
      }
    };
    loadShipping();
    return () => {
      active = false;
    };
  }, []);

  // Scope calculation dependencies strictly to financial fields so typing notes/terms/refs never recomputes totals
  const calc = useMemo(
    () =>
      calculateBillingV2Totals({
        draft,
        activePromotions,
        activeFreebies,
        creditConfig,
        shippingRules,
        defaultShippingFee
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      draft.items,
      draft.vatType,
      draft.overallDiscount,
      draft.overallDiscountType,
      draft.autoPromoEnabled,
      draft.manualPromoId,
      draft.appliedPromoDetails,
      draft.customer,
      draft.priceMode,
      draft.disabledFreebieIds,
      draft.manualFreebieIds,
      draft.autoFreebieEnabled,
      draft.savedAppliedFreebies,
      draft.courier,
      draft.fulfillmentType,
      draft.autoShippingEnabled,
      draft.shippingFee,
      draft.vatOnShipping,
      draft.otherFeeItems,
      draft.otherFeeAmount,
      draft.useWallet,
      draft.cashReceived,
      draft.paymentMethod,
      activePromotions,
      activeFreebies,
      creditConfig,
      shippingRules,
      defaultShippingFee
    ]
  );

  const updateDraft = useCallback((patch) => {
    setDraft((prev) => {
      const resolvedPatch = typeof patch === 'function' ? patch(prev) : patch;
      const next = { ...prev, ...resolvedPatch };
      // When switching from exempt to a VAT mode, default untaxed rows to 7% (cashier can still set individual rows to 0%)
      if (
        resolvedPatch?.vatType &&
        resolvedPatch.vatType !== prev.vatType &&
        !resolvedPatch.items
      ) {
        if (resolvedPatch.vatType === 'exempt') {
          next.vatOnShipping = false;
        } else if (prev.vatType === 'exempt') {
          next.items = (prev.items || []).map((row) =>
            row.isFreebie ? row : { ...row, taxRate: 7 }
          );
        }
      }
      return next;
    });
  }, []);

  const selectCustomer = useCallback(
    (cust) => {
      if (!cust) {
        updateDraft({ customer: null, useWallet: false, walkInName: '', walkInPhone: '' });
        return;
      }
      const uid = cust.uid || cust.id || '';
      let mem = {};
      try {
        mem = safeJsonParse(localStorage.getItem(`dh_cust_pref_${uid}`)) || {};
      } catch {
        // Ignore storage read errors
      }
      const pref = { ...(cust.preferences || {}), ...mem };
      const roleStr = String(cust.role || cust.rank || '').toLowerCase();
      const isWholesale =
        roleStr.includes('wholesale') ||
        roleStr.includes('ช่าง') ||
        roleStr.includes('partner') ||
        roleStr.includes('vip') ||
        String(cust.accountName || '').includes('บริษัท');
      const targetPriceMode = pref.priceMode || (isWholesale ? 'wholesale' : 'retail');
      const targetVat = pref.vatType || (String(cust.accountName || '').includes('บริษัท') ? 'included' : 'exempt');
      const targetCourier = pref.courier || cust.logisticProvider || cust.preferredCourier || 'KEX';
      const shipOpt = SHIPPING_METHOD_OPTIONS.find((s) => s.value === targetCourier);

      setDraft((prev) => {
        const switchedFromExemptToVat = prev.vatType === 'exempt' && targetVat !== 'exempt';
        return {
          ...prev,
          customer: cust,
          walkInName: '',
          walkInPhone: '',
          priceMode: targetPriceMode,
          vatType: targetVat,
          vatOnShipping: targetVat === 'exempt' ? false : prev.vatOnShipping,
          courier: shipOpt ? shipOpt.value : prev.courier,
          fulfillmentType: shipOpt ? shipOpt.fulfillmentType : prev.fulfillmentType,
          shippingFee:
            shipOpt && shipOpt.fulfillmentType !== 'Delivery' ? 0 : prev.shippingFee,
          useWallet: false,
          items: prev.items.map((item) => {
            if (item.isFreebie) return item;
            const nextTaxRate = switchedFromExemptToVat ? 7 : item.taxRate;
            if (!item.sku) {
              return switchedFromExemptToVat ? { ...item, taxRate: nextTaxRate } : item;
            }
            const nextPrice =
              targetPriceMode === 'wholesale' ? item.baseWholesale || item.price : item.baseRetail || item.price;
            return { ...item, price: Number(nextPrice || item.price || 0), taxRate: nextTaxRate };
          })
        };
      });
    },
    [updateDraft]
  );

  const pickProductForRow = useCallback((rowIdx, product) => {
    if (!product) return;
    setDraft((prev) => {
      const baseWholesale = Number(product.Price ?? product.retailPrice ?? 0);
      const baseRetail = Number(product.retailPrice ?? product.Price ?? 0);
      const targetPrice = prev.priceMode === 'wholesale' ? baseWholesale : baseRetail;
      const resolvedStock = Number(
        product.stockQuantity ?? product.stock ?? product.availableStock ?? product.quantity ?? 0
      );
      const nextItems = prev.items.map((row, i) => {
        if (i !== rowIdx) return row;
        return {
          ...row,
          sku: product.sku || product.id || '',
          name: product.name || '',
          type: product.type || '',
          category: product.category || '',
          baseWholesale,
          baseRetail,
          price: row.isFreebie ? 0 : targetPrice,
          stock: resolvedStock,
          isCustom: false,
          image: product.image || product.imageUrl || (Array.isArray(product.images) && product.images[0]) || null
        };
      });
      return { ...prev, items: nextItems };
    });
  }, []);

  const upsertLocalProduct = useCallback((product) => {
    if (!product || !product.sku) return;
    const upperSku = String(product.sku).trim().toUpperCase();
    setProducts((prev) => {
      const exists = prev.some((p) => String(p?.sku || '').trim().toUpperCase() === upperSku);
      if (exists) {
        return prev.map((p) =>
          String(p?.sku || '').trim().toUpperCase() === upperSku ? { ...p, ...product } : p
        );
      }
      return [product, ...prev];
    });
  }, []);

  const handleQuickSkuReady = useCallback(
    (rowIdx, product) => {
      if (!product) return;
      upsertLocalProduct(product);
      if (typeof rowIdx === 'number' && rowIdx >= 0) {
        pickProductForRow(rowIdx, product);
      }
    },
    [pickProductForRow, upsertLocalProduct]
  );

  const updateRow = useCallback((rowIdx, patch) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((row, i) => (i === rowIdx ? { ...row, ...patch } : row))
    }));
  }, []);

  const addRow = useCallback((isFreebie = false) => {
    setDraft((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyRow(isFreebie, prev.vatType !== 'exempt' ? 7 : 0)]
    }));
  }, []);

  const removeRow = useCallback((rowIdx) => {
    setDraft((prev) => {
      if (prev.items.length <= 1) {
        return { ...prev, items: [createEmptyRow(false, prev.vatType !== 'exempt' ? 7 : 0)] };
      }
      return { ...prev, items: prev.items.filter((_, i) => i !== rowIdx) };
    });
  }, []);

  const handleBarcodeMatch = useCallback(
    (rawCode) => {
      const q = String(rawCode || '').trim().toUpperCase();
      if (!q) return false;
      const found = products.find(
        (p) => String(p.sku || '').toUpperCase() === q || String(p.barcode || '').toUpperCase() === q
      );
      if (!found) return false;

      setDraft((prev) => {
        const baseWholesale = Number(found.Price ?? found.retailPrice ?? 0);
        const baseRetail = Number(found.retailPrice ?? found.Price ?? 0);
        const targetPrice = prev.priceMode === 'wholesale' ? baseWholesale : baseRetail;
        const resolvedStock = Number(found.stockQuantity ?? found.stock ?? found.availableStock ?? 0);

        const existIdx = prev.items.findIndex(
          (i) => !i.isFreebie && String(i.sku || '').toUpperCase() === String(found.sku || '').toUpperCase()
        );
        if (existIdx >= 0) {
          const next = [...prev.items];
          next[existIdx] = { ...next[existIdx], qty: Number(next[existIdx].qty || 1) + 1 };
          return { ...prev, items: next };
        }

        const emptyIdx = prev.items.findIndex((i) => !i.sku && !i.name);
        const newRow = {
          ...createEmptyRow(false, prev.vatType !== 'exempt' ? 7 : 0),
          sku: found.sku || '',
          name: found.name || '',
          type: found.type || '',
          category: found.category || '',
          baseWholesale,
          baseRetail,
          price: targetPrice,
          stock: resolvedStock,
          image: found.image || found.imageUrl || null
        };
        if (emptyIdx >= 0) {
          const next = [...prev.items];
          next[emptyIdx] = newRow;
          return { ...prev, items: next };
        }
        return { ...prev, items: [...prev.items, newRow] };
      });
      toast.success(`เพิ่มสินค้า ${found.sku} แล้ว`);
      return true;
    },
    [products]
  );

  const toggleFreebieItem = useCallback((fbId) => {
    setDraft((prev) => {
      if (prev.autoFreebieEnabled) {
        const list = prev.disabledFreebieIds || [];
        return {
          ...prev,
          disabledFreebieIds: list.includes(fbId) ? list.filter((id) => id !== fbId) : [...list, fbId]
        };
      }
      const list = prev.manualFreebieIds || [];
      return {
        ...prev,
        manualFreebieIds: list.includes(fbId) ? list.filter((id) => id !== fbId) : [...list, fbId]
      };
    });
  }, []);

  const handlePaymentModeChange = useCallback((bankCode) => {
    const opt = PAYMENT_MODE_OPTIONS.find((o) => o.value === bankCode);
    setDraft((prev) => ({
      ...prev,
      bankAccount: bankCode,
      paymentMethod: opt?.paymentMethod || 'Transfer'
    }));
  }, []);

  const handleShippingChange = useCallback((courierCode) => {
    const opt = SHIPPING_METHOD_OPTIONS.find((s) => s.value === courierCode);
    setDraft((prev) => ({
      ...prev,
      courier: courierCode,
      fulfillmentType: opt?.fulfillmentType || 'Delivery',
      shippingFee: opt && opt.fulfillmentType !== 'Delivery' ? 0 : prev.shippingFee
    }));
  }, []);

  // R25: On-demand Slip OCR Verification (saves Cloud Vision API cost until cashier confirms image or enables autoSlipOcr)
  const handleVerifySlipOcr = useCallback(
    async (explicitSlipUrl = null, explicitOrderId = null, explicitFile = null) => {
      const targetUrl = explicitSlipUrl || draft.slipUrl || draft.slipImage;
      if (!targetUrl || typeof slipStorageService.verifySlipOcr !== 'function') return false;

      setIsVerifyingOcr(true);
      try {
        const orderIdForSlip = explicitOrderId || draft.orderId || `DH-TEMP-${Math.floor(1000 + Math.random() * 9000)}`;
        const ocrRes = await slipStorageService.verifySlipOcr(
          targetUrl,
          orderIdForSlip,
          sanitizeNum(calc.remainingToPay),
          explicitFile
        );
        if (!isMountedRef.current) return false;

        if (ocrRes?.success && !ocrRes?.requiresManualVerification && ocrRes?.ocrData) {
          const ocrData = ocrRes.ocrData;
          const patch = {
            slipVerificationStatus: 'verified',
            ocrResult: ocrData
          };
          if (ocrData.transactionRef && ocrData.transactionRef !== 'n/a') {
            patch.transactionRef = ocrData.transactionRef;
          }
          if (ocrData.bankAccount && ['BAY', 'KBANK', 'SCB', 'BBL', 'KTB'].includes(ocrData.bankAccount)) {
            patch.bankAccount = ocrData.bankAccount;
            patch.paymentMethod = 'Transfer';
          }
          updateDraft(patch);
          if (ocrRes.isDuplicate && ocrRes.warning) {
            toast.error(ocrRes.warning, { duration: 6000 });
          } else {
            toast.success(
              `ตรวจยอด OCR สำเร็จ (฿${Number(ocrData?.amount || calc.remainingToPay).toLocaleString('th-TH', { minimumFractionDigits: 2 })})`
            );
          }
          return true;
        }

        toast(ocrRes?.message || 'ไม่สามารถอ่านข้อมูลสลิปอัตโนมัติได้ กรุณาตรวจสอบยอดด้วยตนเอง', { icon: 'ℹ️' });
        return false;
      } catch (ocrErr) {
        console.warn('[BillingV2] OCR warning:', ocrErr);
        if (isMountedRef.current) {
          toast.error('ตรวจยอด OCR ไม่สำเร็จ กรุณาตรวจสอบสลิปด้วยตนเอง');
        }
        return false;
      } finally {
        if (isMountedRef.current) {
          setIsVerifyingOcr(false);
        }
      }
    },
    [calc.remainingToPay, draft.orderId, draft.slipImage, draft.slipUrl, updateDraft]
  );

  // R25: Slip Upload via centralized slipStorageService (OCR runs only if autoSlipOcr is enabled or manually triggered)
  const handleSlipUpload = useCallback(
    async (file) => {
      if (!file) return;
      setIsUploadingSlip(true);
      try {
        const orderIdForSlip = draft.orderId || `DH-TEMP-${Math.floor(1000 + Math.random() * 9000)}`;
        const uploadedUrl = await slipStorageService.uploadSlip(file, orderIdForSlip);

        let storagePath = slipStorageService.extractSlipStoragePath(uploadedUrl) || `slips/${orderIdForSlip}`;
        // If user already closed the form before upload finished, clean up orphan file immediately
        if (!isMountedRef.current) {
          if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
            slipStorageService.deleteSlipByUrlOrPath(storagePath).catch(() => {});
          }
          return;
        }
        if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
          sessionUploadedSlipsRef.current.add(storagePath);
        }

        updateDraft({
          slipImage: uploadedUrl,
          slipUrl: uploadedUrl,
          slipStoragePath: storagePath,
          slipVerificationStatus: 'unverified',
          ocrResult: null
        });

        if (autoSlipOcr) {
          await handleVerifySlipOcr(uploadedUrl, orderIdForSlip, file);
        } else {
          toast.success('แนบสลิปโอนเงินเรียบร้อย (กดปุ่ม "ตรวจยอด OCR" หากต้องการให้ระบบอ่านยอด)');
        }
      } catch (err) {
        console.error('[BillingV2] Slip upload error:', err);
        if (isMountedRef.current) {
          toast.error(`อัปโหลดสลิปไม่สำเร็จ: ${err.message || 'เกิดข้อผิดพลาด'}`);
        }
      } finally {
        if (isMountedRef.current) {
          setIsUploadingSlip(false);
        }
      }
    },
    [autoSlipOcr, draft.orderId, handleVerifySlipOcr, updateDraft]
  );

  // R24: Confirm before leaving form via styled Pop-up Modal
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const handleRequestClose = useCallback(() => {
    setShowExitConfirm(true);
  }, []);

  const confirmExitWithoutSaving = useCallback(() => {
    // 🧹 ลบเฉพาะไฟล์สลิปที่เพิ่งอัปใหม่ในเซสชันนี้แต่ไม่ได้กดบันทึก (ไม่แตะต้องสลิปเดิมของบิล)
    const unsavedPaths = Array.from(sessionUploadedSlipsRef.current);
    sessionUploadedSlipsRef.current.clear();
    unsavedPaths.forEach((p) => {
      if (p && p !== initialSlipPathRef.current) {
        slipStorageService.deleteSlipByUrlOrPath(p).catch(() => {});
      }
    });
    setShowExitConfirm(false);
    onBackToList?.();
  }, [onBackToList]);

  const cancelExitConfirm = useCallback(() => {
    setShowExitConfirm(false);
  }, []);

  // Save Draft or Paid via billingService.createOrder
  const handleSaveOrder = useCallback(
    async (targetAction) => {
      if (submitLockRef.current || isSaving) return;

      const validItems = (draft.items || []).filter((i) => i.sku || i.name);
      if (validItems.length === 0) {
        toast.error('กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการก่อนบันทึก');
        return;
      }

      const isTransfer = String(draft.paymentMethod || 'Transfer').toLowerCase() === 'transfer';
      const bankSelection = String(draft.bankAccount || 'UNPAID');

      let resolvedStatus = targetAction === 'Draft' ? 'Draft' : 'Paid';
      if (targetAction === 'Paid') {
        if (!isTransfer) {
          resolvedStatus = 'Paid';
        } else if (bankSelection === 'CREDIT_UNPAID') {
          resolvedStatus = 'OnAccount';
        } else if (bankSelection === 'UNPAID' || !bankSelection.trim()) {
          resolvedStatus = 'Pending';
        } else {
          resolvedStatus = 'Paid';
        }
      }

      const custUid = draft.customer?.uid || draft.customer?.id || '';
      if (resolvedStatus === 'OnAccount' && (!draft.customer || !custUid || custUid === 'WALK-IN')) {
        toast.error('บิลลูกค้าเครดิต ใช้ได้เฉพาะลูกค้าสมาชิกเท่านั้น กรุณาเลือกลูกค้าก่อน');
        return;
      }
      if (
        resolvedStatus === 'Paid' &&
        draft.paymentMethod === 'Cash' &&
        sanitizeNum(draft.cashReceived) > 0 &&
        sanitizeNum(draft.cashReceived) < calc.remainingToPay
      ) {
        toast.error('จำนวนเงินสดที่รับมาน้อยกว่ายอดที่ต้องชำระ');
        return;
      }

      submitLockRef.current = true;
      setIsSaving(true);

      try {
        if (draft.customer && custUid) {
          try {
            localStorage.setItem(
              `dh_cust_pref_${custUid}`,
              JSON.stringify({
                priceMode: draft.priceMode,
                vatType: draft.vatType,
                fulfillmentType: draft.fulfillmentType,
                courier: draft.courier,
                receiptFormat: draft.receiptFormat
              })
            );
          } catch {
        // Ignore storage read errors
      }
        }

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
        const staffUid = auth?.currentUser?.uid || 'System';
        const lockedNickname = draft.staffNickname || loggedInNickname;

        const orderPayload = {
          id: draft.docId || null,
          orderId: draft.orderId || '',
          date: draft.date || todayIso(),
          receiptDate: draft.date || todayIso(),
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
          orderStatus:
            resolvedStatus === 'Draft'
              ? 'Draft'
              : resolvedStatus === 'OnAccount'
                ? 'on_account'
                : resolvedStatus === 'Paid'
                  ? 'Paid'
                  : 'Pending',
          status:
            resolvedStatus === 'Draft'
              ? 'Draft'
              : resolvedStatus === 'OnAccount'
                ? 'on_account'
                : resolvedStatus === 'Paid'
                  ? 'Paid'
                  : 'Pending',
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
          slipUrl: isTransfer ? draft.slipUrl || draft.slipImage || null : null,
          slipImage: isTransfer ? draft.slipImage || draft.slipUrl || null : null,
          paymentSlipUrl: isTransfer ? draft.slipUrl || draft.slipImage || null : null,
          slipStoragePath: isTransfer ? draft.slipStoragePath || null : null,
          slipVerificationStatus: isTransfer ? draft.slipVerificationStatus || 'none' : 'none',
          ocrResult: isTransfer ? draft.ocrResult || null : null,
          fulfillmentType: draft.fulfillmentType || 'Delivery',
          courier: draft.fulfillmentType === 'Delivery' ? draft.courier || 'KEX' : null,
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
          sellerUid: staffUid,
          staffUid,
          openedBy: draft.openedBy || staffUid,
          staffNickname: lockedNickname,
          createdByName: lockedNickname,
          customer: draft.customer
            ? {
                uid: custUid,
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

        const savedId = await billingService.createOrder(orderPayload, staffUid, lockedNickname);
        const finalOrderId = typeof savedId === 'string' ? savedId : savedId?.orderId || draft.orderId;

        // 🧹 Deferred Post-Commit Cleanup: ลบไฟล์สลิปเก่าที่ถูกถอด/ถูกแทนที่ หลังบันทึก Firestore สำเร็จเท่านั้น
        const activeFinalSlipPath = slipStorageService.extractSlipStoragePath(
          orderPayload.slipStoragePath || orderPayload.slipUrl || orderPayload.paymentSlipUrl || null
        );
        const pathsToDelete = new Set();
        if (initialSlipPathRef.current && initialSlipPathRef.current !== activeFinalSlipPath) {
          pathsToDelete.add(initialSlipPathRef.current);
        }
        sessionUploadedSlipsRef.current.forEach((p) => {
          if (p && p !== activeFinalSlipPath) {
            pathsToDelete.add(p);
          }
        });
        initialSlipPathRef.current = activeFinalSlipPath;
        sessionUploadedSlipsRef.current.clear();
        pathsToDelete.forEach((p) => {
          slipStorageService.deleteSlipByUrlOrPath(p).catch(() => {});
        });

        if (resolvedStatus === 'Draft') {
          toast.success(`บันทึกร่าง ${finalOrderId} เรียบร้อย (ยังไม่ตัดสต็อก)`);
          onBackToList?.();
        } else {
          toast.success(`บันทึกและรับชำระ ${finalOrderId} เรียบร้อย — เปิดบิล A5 พร้อมพิมพ์/สนิปภาพทันที`);
          // R23: Jump directly to Split View showing the newly paid A5 receipt
          onSavedAndShowA5?.(finalOrderId, { ...orderPayload, id: finalOrderId, orderId: finalOrderId });
        }
      } catch (err) {
        console.error('[BillingV2] Save order error:', err);
        toast.error(`บันทึกบิลไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่อีกครั้ง'}`);
      } finally {
        submitLockRef.current = false;
        setIsSaving(false);
      }
    },
    [calc, draft, isSaving, loggedInNickname, onBackToList, onSavedAndShowA5]
  );

  // R25: Global Shortcuts (F2, F3, F4, Ctrl+Enter, Ctrl+V Slip Paste) + beforeunload guard
  // Use refs so window listeners bind once on mount instead of churning on every keystroke
  const latestShortcutsRef = useRef({
    hasItems: false,
    handleSaveOrder,
    handleSlipUpload
  });
  useEffect(() => {
    latestShortcutsRef.current = {
      hasItems: (draft.items || []).some((i) => i.sku || i.name),
      handleSaveOrder,
      handleSlipUpload
    };
  }, [draft.items, handleSaveOrder, handleSlipUpload]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (latestShortcutsRef.current.hasItems) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        customerInputRef.current?.focus();
      } else if (e.key === 'F3') {
        e.preventDefault();
        firstItemInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        cashInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        latestShortcutsRef.current.handleSaveOrder('Paid');
      }
    };
    const handlePaste = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      for (let i = 0; i < clipItems.length; i++) {
        if (clipItems[i].type.includes('image')) {
          const blob = clipItems[i].getAsFile();
          if (blob) latestShortcutsRef.current.handleSlipUpload(blob);
          break;
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  const handleQuickCustomerSelected = useCallback(
    (custObj, isNewlyCreated = false) => {
      if (isNewlyCreated) onCustomerAddedLocally?.(custObj);
      selectCustomer(custObj);
    },
    [onCustomerAddedLocally, selectCustomer]
  );

  return {
    draft,
    calc,
    products,
    activePromotions,
    activeFreebies,
    isSaving,
    isUploadingSlip,
    isVerifyingOcr,
    autoSlipOcr,
    toggleAutoSlipOcr,
    customerInputRef,
    firstItemInputRef,
    cashInputRef,
    updateDraft,
    selectCustomer,
    pickProductForRow,
    upsertLocalProduct,
    handleQuickSkuReady,
    updateRow,
    addRow,
    removeRow,
    handleBarcodeMatch,
    toggleFreebieItem,
    handlePaymentModeChange,
    handleShippingChange,
    handleSlipUpload,
    handleVerifySlipOcr,
    handleSaveOrder,
    handleRequestClose,
    showExitConfirm,
    confirmExitWithoutSaving,
    cancelExitConfirm,
    handleQuickCustomerSelected
  };
}
