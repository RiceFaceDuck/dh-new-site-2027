import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { safeJsonParse } from 'dh-shared';

import { auth } from '../../../firebase/config';
import { useAuth } from '../../../contexts/AuthContext';
import { billingService } from '../../../firebase/billingService';
import { userService } from '../../../firebase/userService';
import { settingsService, DEFAULT_ROLE_TIER_SETTINGS } from '../../../firebase/settingsService';
import {
  calculateBillingV2Totals,
  sanitizeNum
} from '../utils/billingV2Calculations';
import {
  DEFAULT_WARRANTY_TERMS,
  PAYMENT_MODE_OPTIONS,
  SHIPPING_METHOD_OPTIONS,
  resolveStaffNickname,
  round2
} from '../utils/billingV2Formatters';
import {
  buildBillingV2OrderPayload,
  createBlankDraft,
  createEmptyOtherFee,
  createEmptyRow,
  hydrateDraftFromOrder,
  resolveOrderSaveStatus
} from '../utils/billingV2DraftMapper';
import { useBillingV2Catalogs } from './useBillingV2Catalogs';
import { useBillingV2SlipOcr } from './useBillingV2SlipOcr';
import { useBillingV2Shortcuts } from './useBillingV2Shortcuts';
import {
  buildTempId,
  extractTempSummary,
  isDraftWorthTempSaving,
  removeTempDraft,
  upsertTempDraft
} from '../utils/billingV2LocalTempStorage';

export function useBillingV2Form({
  customers = [],
  editingOrder = null,
  restoredTemp = null,
  onSavedAndShowA5,
  onSavedDraft,
  onBackToList,
  onCustomerAddedLocally,
  onCustomerUpdatedLocally
}) {
  const { user, profile, isManagerOrOwner } = useAuth();
  const hasManagerAccess = typeof isManagerOrOwner === 'function' ? isManagerOrOwner() : false;
  const loggedInNickname = resolveStaffNickname(profile, user);
  const currentUserUid = auth?.currentUser?.uid || user?.uid || null;

  const [draft, setDraft] = useState(() => {
    if (restoredTemp?.draft) return restoredTemp.draft;
    return editingOrder
      ? hydrateDraftFromOrder(editingOrder, customers, loggedInNickname, currentUserUid)
      : createBlankDraft(loggedInNickname, currentUserUid);
  });
  const [isSaving, setIsSaving] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [roleOptions, setRoleOptions] = useState(() => DEFAULT_ROLE_TIER_SETTINGS.roles);
  const [isUpdatingCustomerRole, setIsUpdatingCustomerRole] = useState(false);
  const [isSavingCustomerEdit, setIsSavingCustomerEdit] = useState(false);

  useEffect(() => {
    let active = true;
    settingsService
      .getRoleTierConfig()
      .then((cfg) => {
        if (active && Array.isArray(cfg?.roles) && cfg.roles.length > 0) {
          setRoleOptions(cfg.roles);
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_ROLE_TIER_SETTINGS.roles
      });
    return () => {
      active = false;
    };
  }, []);

  const submitLockRef = useRef(false);
  const hydratedEditCustomerKeyRef = useRef(null);
  const restoredTempConsumedRef = useRef(Boolean(restoredTemp?.draft));
  const tempIdRef = useRef(restoredTemp?.tempId || buildTempId(editingOrder));
  const skipTempSaveRef = useRef(false);
  const latestDraftRef = useRef(draft);
  const latestCalcRef = useRef(null);
  const latestEditingOrderRef = useRef(editingOrder);
  const customerInputRef = useRef(null);
  const firstItemInputRef = useRef(null);
  const cashInputRef = useRef(null);

  const {
    products,
    activePromotions,
    activeFreebies,
    refreshFreebies,
    creditConfig,
    shippingRules,
    defaultShippingFee,
    refreshShippingRules,
    defaultTermsConfig,
    saveDefaultTerms,
    upsertLocalProduct,
    staffDirectory,
    isLoadingStaff,
    loadStaffDirectory
  } = useBillingV2Catalogs();

  // Hydrate new bill's default terms from Firestore/session cache (without overwriting manual edits)
  useEffect(() => {
    if (editingOrder) return;
    const configuredTerms = defaultTermsConfig?.defaultTerms;
    if (!configuredTerms || configuredTerms === DEFAULT_WARRANTY_TERMS) return;
    setDraft((prev) => {
      if (prev.isEditing) return prev;
      if (prev.terms && prev.terms !== DEFAULT_WARRANTY_TERMS) return prev;
      return { ...prev, terms: configuredTerms };
    });
  }, [editingOrder, defaultTermsConfig?.defaultTerms]);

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

  const {
    isUploadingSlip,
    isVerifyingOcr,
    autoSlipOcr,
    toggleAutoSlipOcr,
    handleSlipUpload,
    handleRemoveSlip,
    handleVerifySlipOcr,
    resetSlipTracking,
    cleanupUnsavedSlipsOnExit,
    cleanupReplacedSlipsAfterCommit
  } = useBillingV2SlipOcr({
    draft,
    remainingToPay: calc.remainingToPay,
    editingOrder,
    updateDraft
  });

  // Sync when editingOrder changes (skip initial overwrite when hydrating from a recovered local temp)
  useEffect(() => {
    if (restoredTempConsumedRef.current) {
      restoredTempConsumedRef.current = false;
      resetSlipTracking(editingOrder);
      hydratedEditCustomerKeyRef.current = null;
      return;
    }
    if (editingOrder) {
      setDraft(hydrateDraftFromOrder(editingOrder, customers, loggedInNickname, currentUserUid));
    } else {
      setDraft(createBlankDraft(loggedInNickname, currentUserUid));
    }
    tempIdRef.current = buildTempId(editingOrder);
    skipTempSaveRef.current = false;
    resetSlipTracking(editingOrder);
    hydratedEditCustomerKeyRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingOrder?.id, editingOrder?.orderId]);

  // Keep refs fresh for synchronous beforeunload flush
  useEffect(() => {
    latestDraftRef.current = draft;
    latestCalcRef.current = calc;
    latestEditingOrderRef.current = editingOrder;
  }, [draft, calc, editingOrder]);

  // Debounced auto-save to localStorage (0 Firestore reads/writes)
  useEffect(() => {
    if (!currentUserUid || skipTempSaveRef.current) return undefined;
    const timer = setTimeout(() => {
      if (skipTempSaveRef.current) return;
      if (isDraftWorthTempSaving(draft)) {
        upsertTempDraft(currentUserUid, {
          tempId: tempIdRef.current,
          ...extractTempSummary(draft, calc, editingOrder),
          draft,
          editingOrder: editingOrder || null
        });
      } else {
        removeTempDraft(currentUserUid, tempIdRef.current);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [currentUserUid, draft, calc, editingOrder]);

  // Synchronous flush + native browser guard when closing tab/refreshing with unsaved changes
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleBeforeUnload = (e) => {
      if (skipTempSaveRef.current || !currentUserUid) return;
      const curDraft = latestDraftRef.current;
      if (!isDraftWorthTempSaving(curDraft)) return;
      upsertTempDraft(currentUserUid, {
        tempId: tempIdRef.current,
        ...extractTempSummary(curDraft, latestCalcRef.current, latestEditingOrderRef.current),
        draft: curDraft,
        editingOrder: latestEditingOrderRef.current || null
      });
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [currentUserUid]);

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

  const selectCustomer = useCallback(
    (cust, options = {}) => {
      if (!cust) {
        updateDraft({
          customer: null,
          useWallet: false,
          priceMode: 'wholesale',
          walkInName: options.walkInName !== undefined ? options.walkInName : '',
          walkInPhone: ''
        });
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
      // 🔒 Policy: ประคองหน้าเปิดบิลให้ตั้งค่า default เป็นราคาส่งไว้ก่อนทุกกรณี
      const targetPriceMode = 'wholesale';
      const targetCourier = pref.courier || cust.logisticProvider || cust.preferredCourier || 'KEX';
      const shipOpt = SHIPPING_METHOD_OPTIONS.find((s) => s.value === targetCourier);

      setDraft((prev) => {
        const prevCustomerUid = prev.customer?.uid || prev.customer?.id || '';
        const isSameCustomer = Boolean(uid && prevCustomerUid === uid);
        const hasManualShippingChoice =
          Boolean(prev.isEditing) ||
          (prev.courier && prev.courier !== 'KEX') ||
          (prev.shippingFee !== '' && Number(prev.shippingFee) > 0);
        const nextCourier = !hasManualShippingChoice && shipOpt ? shipOpt.value : prev.courier;
        const nextFulfillmentType =
          !hasManualShippingChoice && shipOpt ? shipOpt.fulfillmentType : prev.fulfillmentType;
        const nextShippingFee =
          !hasManualShippingChoice && shipOpt && shipOpt.fulfillmentType !== 'Delivery'
            ? 0
            : prev.shippingFee;
        const preservedVatType = prev.vatType || 'excluded';

        return {
          ...prev,
          customer: cust,
          walkInName: '',
          walkInPhone: '',
          priceMode: targetPriceMode,
          vatType: preservedVatType,
          vatOnShipping: preservedVatType === 'exempt' ? false : prev.vatOnShipping,
          courier: nextCourier,
          fulfillmentType: nextFulfillmentType,
          shippingFee: nextShippingFee,
          useWallet: isSameCustomer ? prev.useWallet : false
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
          image:
            product.image ||
            product.imageUrl ||
            (Array.isArray(product.images) && product.images[0]) ||
            null
        };
      });
      return { ...prev, items: nextItems };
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
      items: [...prev.items, createEmptyRow(isFreebie, 0)]
    }));
  }, []);

  const removeRow = useCallback((rowIdx) => {
    setDraft((prev) => {
      if (prev.items.length <= 1) {
        return { ...prev, items: [createEmptyRow(false, 0)] };
      }
      return { ...prev, items: prev.items.filter((_, i) => i !== rowIdx) };
    });
  }, []);

  const reorderRows = useCallback((fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setDraft((prev) => {
      if (fromIdx >= prev.items.length || toIdx >= prev.items.length) return prev;
      const nextItems = [...prev.items];
      const [moved] = nextItems.splice(fromIdx, 1);
      nextItems.splice(toIdx, 0, moved);
      return { ...prev, items: nextItems };
    });
  }, []);

  // Other Fee Items CRUD (keeps SummarySlab pure UI)
  const syncOtherFeeState = (nextList) => ({
    otherFeeItems: nextList,
    otherFeeAmount: round2(nextList.reduce((s, r) => s + (Number(r.amount) || 0), 0)),
    otherFeeName: nextList
      .map((r) => String(r.name || '').trim())
      .filter(Boolean)
      .join(', ')
  });

  const updateOtherFeeRow = useCallback((feeIdx, patch) => {
    setDraft((prev) => {
      const base =
        Array.isArray(prev.otherFeeItems) && prev.otherFeeItems.length > 0
          ? prev.otherFeeItems
          : [createEmptyOtherFee(prev.otherFeeName || '', prev.otherFeeAmount || 0)];
      const next = base.map((r, i) => (i === feeIdx ? { ...r, ...patch } : r));
      return { ...prev, ...syncOtherFeeState(next) };
    });
  }, []);

  const removeOtherFeeRow = useCallback((feeIdx) => {
    setDraft((prev) => {
      const base =
        Array.isArray(prev.otherFeeItems) && prev.otherFeeItems.length > 0
          ? prev.otherFeeItems
          : [createEmptyOtherFee(prev.otherFeeName || '', prev.otherFeeAmount || 0)];
      const next =
        base.length <= 1 ? [createEmptyOtherFee()] : base.filter((_, i) => i !== feeIdx);
      return { ...prev, ...syncOtherFeeState(next) };
    });
  }, []);

  const addOtherFeeRow = useCallback(() => {
    setDraft((prev) => {
      const base =
        Array.isArray(prev.otherFeeItems) && prev.otherFeeItems.length > 0
          ? prev.otherFeeItems
          : [createEmptyOtherFee(prev.otherFeeName || '', prev.otherFeeAmount || 0)];
      return { ...prev, otherFeeItems: [...base, createEmptyOtherFee()] };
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
        const resolvedStock = Number(
          found.stockQuantity ?? found.stock ?? found.availableStock ?? found.quantity ?? 0
        );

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
          ...createEmptyRow(false, 0),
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

  const handleRequestClose = useCallback(() => {
    setShowExitConfirm(true);
  }, []);

  const confirmExitWithoutSaving = useCallback(() => {
    skipTempSaveRef.current = true;
    if (currentUserUid) {
      removeTempDraft(currentUserUid, tempIdRef.current);
    }
    cleanupUnsavedSlipsOnExit();
    setShowExitConfirm(false);
    onBackToList?.();
  }, [cleanupUnsavedSlipsOnExit, currentUserUid, onBackToList]);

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

      const resolvedStatus = resolveOrderSaveStatus(
        targetAction,
        draft.paymentMethod,
        draft.bankAccount
      );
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
                fulfillmentType: draft.fulfillmentType,
                courier: draft.courier,
                receiptFormat: draft.receiptFormat
              })
            );
          } catch {
            // Ignore storage write errors
          }
        }

        const staffUid = auth?.currentUser?.uid || 'System';
        const lockedNickname = draft.staffNickname || loggedInNickname;
        const orderPayload = buildBillingV2OrderPayload({
          draft,
          calc,
          resolvedStatus,
          staffUid,
          lockedNickname,
          validItems
        });

        const savedId = await billingService.createOrder(orderPayload, staffUid, lockedNickname);
        const finalOrderId = typeof savedId === 'string' ? savedId : savedId?.orderId || draft.orderId;

        skipTempSaveRef.current = true;
        if (currentUserUid) {
          removeTempDraft(currentUserUid, tempIdRef.current);
        }

        cleanupReplacedSlipsAfterCommit(orderPayload);

        const savedOrderSnapshot = {
          ...orderPayload,
          id: finalOrderId,
          orderId: finalOrderId,
          createdAt: editingOrder?.createdAt || orderPayload.createdAt || Date.now(),
          updatedAt: Date.now()
        };

        if (resolvedStatus === 'Draft') {
          toast.success(`บันทึกร่าง ${finalOrderId} เรียบร้อย (ยังไม่ตัดสต็อก)`);
          if (onSavedDraft) {
            onSavedDraft(finalOrderId, savedOrderSnapshot);
          } else {
            onBackToList?.();
          }
        } else {
          toast.success(`บันทึกและรับชำระ ${finalOrderId} เรียบร้อย — เปิดบิล A5 พร้อมพิมพ์/สนิปภาพทันที`);
          onSavedAndShowA5?.(finalOrderId, savedOrderSnapshot);
        }
      } catch (err) {
        console.error('[BillingV2] Save order error:', err);
        toast.error(`บันทึกบิลไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่อีกครั้ง'}`);
      } finally {
        submitLockRef.current = false;
        setIsSaving(false);
      }
    },
    [
      calc,
      cleanupReplacedSlipsAfterCommit,
      currentUserUid,
      draft,
      editingOrder,
      isSaving,
      loggedInNickname,
      onBackToList,
      onSavedAndShowA5,
      onSavedDraft
    ]
  );

  useBillingV2Shortcuts({
    hasItems: (draft.items || []).some((i) => i.sku || i.name),
    handleSaveOrder,
    handleSlipUpload,
    customerInputRef,
    firstItemInputRef,
    cashInputRef
  });

  const handleSaveDefaultTerms = useCallback(
    async (newTerms, applyToCurrentBill = true) => {
      if (!hasManagerAccess) {
        toast.error('เฉพาะผู้จัดการหรือแอดมินที่สามารถบันทึกค่าเริ่มต้นได้');
        return false;
      }
      try {
        const saved = await saveDefaultTerms(newTerms, loggedInNickname, currentUserUid);
        if (!saved) return false;
        if (applyToCurrentBill) {
          setDraft((prev) => ({ ...prev, terms: saved.defaultTerms }));
        }
        toast.success('บันทึกข้อกำหนดและเงื่อนไขเริ่มต้นเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('[BillingV2] Save default terms error:', err);
        toast.error(`บันทึกค่าเริ่มต้นไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่อีกครั้ง'}`);
        return false;
      }
    },
    [currentUserUid, hasManagerAccess, loggedInNickname, saveDefaultTerms]
  );

  const handleQuickCustomerSelected = useCallback(
    (custObj, isNewlyCreated = false) => {
      if (isNewlyCreated) onCustomerAddedLocally?.(custObj);
      selectCustomer(custObj);
    },
    [onCustomerAddedLocally, selectCustomer]
  );

  const handleCustomerRoleChange = useCallback(
    async (newRole) => {
      const targetRole = String(newRole || '').trim();
      const currentCustomer = draft.customer;
      const uid = currentCustomer?.uid || currentCustomer?.id;
      if (!targetRole || !currentCustomer || !uid || uid === 'WALK-IN') return;
      if ((currentCustomer.role || currentCustomer.rank) === targetRole) return;

      const prevCustomer = currentCustomer;
      const prevPriceMode = draft.priceMode;
      const updatedCustomer = { ...currentCustomer, role: targetRole, rank: targetRole };
      // 🔒 Policy: ประคองหน้าเปิดบิลให้ตั้งค่า default เป็นราคาส่งไว้ก่อนทุกกรณี
      const targetPriceMode = 'wholesale';

      // Optimistically update bill customer and priceMode while preserving manual item prices
      setDraft((prev) => ({
        ...prev,
        customer: updatedCustomer,
        priceMode: targetPriceMode
      }));

      setIsUpdatingCustomerRole(true);
      try {
        await userService.updateCustomerProfile(uid, { role: targetRole, rank: targetRole });
        onCustomerUpdatedLocally?.(updatedCustomer);
        toast.success(`เปลี่ยนประเภทลูกค้าเป็น "${targetRole}" แล้ว (คงโหมดราคาส่งตามค่าเริ่มต้น)`);
      } catch (err) {
        console.error('[BillingV2] Update customer role error:', err);
        setDraft((prev) => ({
          ...prev,
          customer: prevCustomer,
          priceMode: prevPriceMode
        }));
        toast.error(`เปลี่ยนประเภทลูกค้าไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่'}`);
      } finally {
        setIsUpdatingCustomerRole(false);
      }
    },
    [draft.customer, draft.priceMode, onCustomerUpdatedLocally]
  );

  const fetchFullCustomerForEdit = useCallback(async (customer) => {
    const uid = customer?.uid || customer?.id;
    if (!uid || uid === 'WALK-IN') return customer;
    try {
      const fetched = await userService.getUserProfile(uid);
      if (fetched) {
        return { ...customer, ...fetched, id: uid, uid };
      }
    } catch (err) {
      console.warn('[BillingV2] Pre-edit fetch full customer profile warning:', err);
    }
    return customer;
  }, []);

  const handleSaveEditedCustomer = useCallback(
    async (normalizedPayload) => {
      const currentCustomer = draft.customer;
      const uid = currentCustomer?.uid || currentCustomer?.id;
      if (!currentCustomer || !uid || uid === 'WALK-IN') {
        toast.error('ไม่พบรหัสลูกค้าในระบบ ไม่สามารถบันทึกได้');
        return false;
      }

      setIsSavingCustomerEdit(true);
      try {
        await userService.updateCustomerProfile(uid, normalizedPayload);
        const updatedCustomer = { ...currentCustomer, ...normalizedPayload, id: uid, uid };
        setDraft((prev) => ({ ...prev, customer: updatedCustomer }));
        onCustomerUpdatedLocally?.(updatedCustomer);
        toast.success('บันทึกข้อมูลลูกค้าเรียบร้อยแล้ว');
        return true;
      } catch (err) {
        console.error('[BillingV2] Save edited customer error:', err);
        toast.error(`บันทึกข้อมูลลูกค้าไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่'}`);
        return false;
      } finally {
        setIsSavingCustomerEdit(false);
      }
    },
    [draft.customer, onCustomerUpdatedLocally]
  );

  const canTransferSalesperson = useMemo(() => {
    if (hasManagerAccess) return true;
    if (!draft.isEditing) return true;
    if (currentUserUid && (draft.sellerUid === currentUserUid || draft.openedBy === currentUserUid)) {
      return true;
    }
    if (loggedInNickname && draft.staffNickname === loggedInNickname) return true;
    return false;
  }, [hasManagerAccess, draft.isEditing, draft.sellerUid, draft.openedBy, draft.staffNickname, currentUserUid, loggedInNickname]);

  const handleTransferSalesperson = useCallback(
    (targetStaff) => {
      if (!canTransferSalesperson || !targetStaff) return;
      const nextNickname = String(
        targetStaff.nickname ||
          targetStaff.displayName ||
          targetStaff.firstName ||
          targetStaff.email?.split('@')[0] ||
          ''
      ).trim();
      const nextUid = targetStaff.uid || targetStaff.id || null;
      if (!nextNickname) return;

      setDraft((prev) => {
        if (prev.staffNickname === nextNickname && prev.sellerUid === nextUid) return prev;
        const originalName = prev.transferredFrom || prev.staffNickname || loggedInNickname;
        const originalUid = prev.transferredFromUid || prev.sellerUid || prev.openedBy || currentUserUid;
        return {
          ...prev,
          staffNickname: nextNickname,
          sellerUid: nextUid,
          transferredFrom: originalName !== nextNickname ? originalName : null,
          transferredFromUid: originalName !== nextNickname ? originalUid : null,
          transferredBy: originalName !== nextNickname ? loggedInNickname : null,
          transferredByUid: originalName !== nextNickname ? currentUserUid : null,
          transferredAt: originalName !== nextNickname ? new Date().toISOString() : null
        };
      });
      toast.success(`โอนผู้รับผิดชอบบิลให้ "${nextNickname}" แล้ว (อย่าลืมกดบันทึก)`);
    },
    [canTransferSalesperson, loggedInNickname, currentUserUid]
  );

  const handleRevertTransferSalesperson = useCallback(() => {
    setDraft((prev) => {
      if (!prev.transferredFrom) return prev;
      return {
        ...prev,
        staffNickname: prev.transferredFrom,
        sellerUid: prev.transferredFromUid || prev.openedBy || currentUserUid,
        transferredFrom: null,
        transferredFromUid: null,
        transferredBy: null,
        transferredByUid: null,
        transferredAt: null
      };
    });
  }, [currentUserUid]);

  return {
    draft,
    calc,
    products,
    activePromotions,
    activeFreebies,
    refreshFreebies,
    hasManagerAccess,
    currentUserUid,
    refreshShippingRules,
    canTransferSalesperson,
    staffDirectory,
    isLoadingStaff,
    loadStaffDirectory,
    handleTransferSalesperson,
    handleRevertTransferSalesperson,
    defaultTermsConfig,
    handleSaveDefaultTerms,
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
    roleOptions,
    isUpdatingCustomerRole,
    handleCustomerRoleChange,
    isSavingCustomerEdit,
    fetchFullCustomerForEdit,
    handleSaveEditedCustomer,
    pickProductForRow,
    upsertLocalProduct,
    handleQuickSkuReady,
    updateRow,
    addRow,
    removeRow,
    reorderRows,
    updateOtherFeeRow,
    removeOtherFeeRow,
    addOtherFeeRow,
    handleBarcodeMatch,
    toggleFreebieItem,
    handlePaymentModeChange,
    handleShippingChange,
    handleSlipUpload,
    handleRemoveSlip,
    handleVerifySlipOcr,
    handleSaveOrder,
    handleRequestClose,
    showExitConfirm,
    confirmExitWithoutSaving,
    cancelExitConfirm,
    handleQuickCustomerSelected
  };
}
