import { useCallback, useMemo, useState } from 'react';
import { useCustomerData } from '../../../Customers/hooks/useCustomerData';
import { useBillingV2Form } from '../../hooks/useBillingV2Form';
import ReceiptFormView from './ReceiptFormView';

/**
 * Scoped lazy container: loads Customer Directory Cache (0 Read warm) ONLY when Form View is mounted.
 * Disables 30-day sales stats & focus-refetch + throttles users delta to 5 min for 0-read form open.
 */
export default function BillingV2FormContainer({
  editingOrder,
  restoredTemp = null,
  onSavedAndShowA5,
  onSavedDraft,
  onBackToList
}) {
  const {
    customers: cachedCustomers,
    setCustomers: setCachedCustomers,
    fetchCustomers,
    syncCustomersDelta,
    isRefreshing: isRefreshingCustomers,
    isSyncingDelta: isSyncingCustomersDelta
  } = useCustomerData({
    enableActiveStats: false,
    enableFocusRefresh: false,
    enableOrderReconcileOnRefresh: false,
    deltaThrottleMs: 5 * 60 * 1000
  });
  const [localAddedCustomers, setLocalAddedCustomers] = useState([]);

  const mergedCustomers = useMemo(() => {
    const base = Array.isArray(cachedCustomers) ? cachedCustomers : [];
    return localAddedCustomers.length > 0 ? [...localAddedCustomers, ...base] : base;
  }, [localAddedCustomers, cachedCustomers]);

  const handleCustomerAddedLocally = useCallback((cust) => {
    setLocalAddedCustomers((prev) => [cust, ...prev]);
  }, []);

  const handleCustomerUpdatedLocally = useCallback(
    (updatedCust) => {
      if (!updatedCust) return;
      const targetId = updatedCust.uid || updatedCust.id;
      if (!targetId) return;
      const patchList = (list) =>
        (Array.isArray(list) ? list : []).map((c) =>
          c.uid === targetId || c.id === targetId ? { ...c, ...updatedCust } : c
        );
      setLocalAddedCustomers(patchList);
      setCachedCustomers(patchList);
    },
    [setCachedCustomers]
  );

  const handleRefreshCustomers = useCallback(() => {
    return fetchCustomers(false);
  }, [fetchCustomers]);

  const form = useBillingV2Form({
    customers: mergedCustomers,
    editingOrder,
    restoredTemp,
    onSavedAndShowA5,
    onSavedDraft,
    onBackToList,
    onCustomerAddedLocally: handleCustomerAddedLocally,
    onCustomerUpdatedLocally: handleCustomerUpdatedLocally
  });

  return (
    <ReceiptFormView
      form={form}
      customers={mergedCustomers}
      onRefreshCustomers={handleRefreshCustomers}
      isRefreshingCustomers={isRefreshingCustomers}
      onSyncCustomersDelta={syncCustomersDelta}
      isSyncingCustomersDelta={isSyncingCustomersDelta}
    />
  );
}
