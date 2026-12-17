import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { useAuth } from '../../contexts/AuthContext';
import useBillingOrders from '../../components/billing/hooks/useBillingOrders';
import { fetchFullOrderById } from '../../firebase/orderSearchIndexService';
import { updateUserPreferences } from '../../firebase/userManagementService';
import ReceiptListView from './components/ReceiptListView';
import { getTodayIsoDate } from './utils/billingV2Formatters';
import {
  clearAllTempDrafts,
  getTempStorageKey,
  loadTempDrafts,
  removeTempDraft
} from './utils/billingV2LocalTempStorage';
import {
  DEFAULT_ADVANCED_FILTERS,
  applyBillingV2AdvancedFilters,
  computeBillingV2PresetCounts,
  extractDynamicFilterOptions,
  parseSmartQuery
} from './utils/billingV2SmartSearch';
import './styles/billing-v2.css';

const VALID_FILTERS = new Set(['All', 'Paid', 'Draft', 'Cancelled']);
const VALID_PRESETS = new Set(['recent', 'today', 'month', 'custom']);
const PREFS_STORAGE_PREFIX = 'dh_bv2_list_prefs_v1_';

function resolveDateRangeForPreset(preset, savedRange) {
  const now = new Date();
  const todayStr = getTodayIsoDate(now);
  if (preset === 'today') return { start: todayStr, end: todayStr };
  if (preset === 'month') {
    const firstOfMonth = getTodayIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    return { start: firstOfMonth, end: todayStr };
  }
  if (preset === 'custom') {
    return { start: savedRange?.start || '', end: savedRange?.end || '' };
  }
  return { start: '', end: '' };
}

function normalizePrefs(raw) {
  const filter = VALID_FILTERS.has(raw?.filter) ? raw.filter : 'All';
  const periodPreset = VALID_PRESETS.has(raw?.periodPreset) ? raw.periodPreset : 'recent';
  const dateRange = resolveDateRangeForPreset(periodPreset, raw?.dateRange);
  return { filter, periodPreset, dateRange };
}

function readLocalPrefs(uid) {
  if (!uid || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PREFS_STORAGE_PREFIX}${uid}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalPrefs(uid, prefs) {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PREFS_STORAGE_PREFIX}${uid}`, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

const BillingV2FormContainer = lazy(() => import('./components/form/BillingV2FormContainer'));
const ReceiptSplitView = lazy(() => import('./components/ReceiptSplitView'));

const ViewFallback = () => (
  <div className="flex flex-1 items-center justify-center min-h-[320px] bg-white text-slate-400 text-[13.5px]">
    กำลังโหลดหน้าต่างใบเสร็จ...
  </div>
);

export default function BillingV2Main() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const uid = user?.uid || '';

  const [initialPrefs] = useState(() =>
    normalizePrefs(profile?.preferences?.billingV2List || readLocalPrefs(uid))
  );
  const [periodPreset, setPeriodPreset] = useState(initialPrefs.periodPreset); // 'recent' | 'today' | 'month' | 'custom'

  const {
    orders,
    dateScopedOrders,
    filteredOrders,
    loading,
    isSearching,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    triggerServerSearch,
    dateRange,
    setDateRange,
    currentPage,
    hasNextPage,
    isDatePaginated,
    goToNextPage,
    goToPrevPage,
    refreshOrders,
    upsertOrderLocally
  } = useBillingOrders({
    initialDateRange: initialPrefs.dateRange,
    initialFilter: initialPrefs.filter,
    initialLimit: 200,
    enableServiceTodos: false,
    autoServerSearch: false,
    enableDatePagination: true,
    enableFullSearchIndex: true
  });

  const hydratedUidRef = useRef('');
  const latestPrefsRef = useRef({
    filter: initialPrefs.filter,
    periodPreset: initialPrefs.periodPreset,
    dateRange: initialPrefs.dateRange
  });
  const saveTimerRef = useRef(null);

  useEffect(() => {
    latestPrefsRef.current = { filter, periodPreset, dateRange };
  }, [filter, periodPreset, dateRange]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Hydrate per-staff preferences from profile once per uid (0 extra reads, 0 writes)
  useEffect(() => {
    if (!uid) return;
    const profilePrefs = profile?.preferences?.billingV2List;
    if (!profilePrefs && hydratedUidRef.current === uid) return;
    if (hydratedUidRef.current === uid && profilePrefs) return;

    const source = profilePrefs || readLocalPrefs(uid);
    if (profilePrefs) hydratedUidRef.current = uid;
    if (!source) return;

    const normalized = normalizePrefs(source);
    latestPrefsRef.current = normalized;
    setFilter(normalized.filter);
    setPeriodPreset(normalized.periodPreset);
    setDateRange(normalized.dateRange);
    writeLocalPrefs(uid, normalized);
  }, [uid, profile?.preferences?.billingV2List, setFilter, setDateRange]);

  const schedulePersistPrefs = useCallback(
    (patch) => {
      const next = {
        ...latestPrefsRef.current,
        ...patch
      };
      latestPrefsRef.current = next;
      if (!uid) return;
      writeLocalPrefs(uid, next);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        const payload = {
          filter: latestPrefsRef.current.filter,
          periodPreset: latestPrefsRef.current.periodPreset,
          dateRange:
            latestPrefsRef.current.periodPreset === 'custom'
              ? latestPrefsRef.current.dateRange
              : { start: '', end: '' }
        };
        updateUserPreferences(uid, { billingV2List: payload }).catch(() => {});
      }, 250);
    },
    [uid]
  );

  const handleSetFilter = useCallback(
    (nextFilter) => {
      setFilter(nextFilter);
      schedulePersistPrefs({ filter: nextFilter });
    },
    [setFilter, schedulePersistPrefs]
  );

  const handleSetPeriodPreset = useCallback(
    (nextPreset) => {
      setPeriodPreset(nextPreset);
      schedulePersistPrefs({ periodPreset: nextPreset });
    },
    [schedulePersistPrefs]
  );

  const handleSetDateRange = useCallback(
    (nextRange) => {
      setDateRange(nextRange);
      schedulePersistPrefs({ dateRange: nextRange });
    },
    [setDateRange, schedulePersistPrefs]
  );

  const [view, setView] = useState('list'); // 'list' | 'form'
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [optimisticOrder, setOptimisticOrder] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [restoredTemp, setRestoredTemp] = useState(null);
  const [tempDrafts, setTempDrafts] = useState(() => (uid ? loadTempDrafts(uid) : []));

  const refreshTempDrafts = useCallback(() => {
    setTempDrafts(uid ? loadTempDrafts(uid) : []);
  }, [uid]);

  useEffect(() => {
    if (view === 'list') {
      refreshTempDrafts();
    }
  }, [view, refreshTempDrafts]);

  useEffect(() => {
    if (!uid || typeof window === 'undefined') return undefined;
    const expectedKey = getTempStorageKey(uid);
    const onStorage = (e) => {
      if (!e.key || e.key === expectedKey) {
        refreshTempDrafts();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [uid, refreshTempDrafts]);

  const [smartQueryText, setSmartQueryText] = useState(() => searchQuery || '');
  const [advancedFilters, setAdvancedFilters] = useState(DEFAULT_ADVANCED_FILTERS);

  const scopedOrders = dateScopedOrders || orders;
  const dynamicOptions = useMemo(() => extractDynamicFilterOptions(scopedOrders), [scopedOrders]);
  const presetCounts = useMemo(() => computeBillingV2PresetCounts(scopedOrders), [scopedOrders]);
  const parsedQuery = useMemo(
    () => parseSmartQuery(smartQueryText, dynamicOptions.staffList, dynamicOptions.banks),
    [smartQueryText, dynamicOptions.staffList, dynamicOptions.banks]
  );

  const handleChangeSmartQuery = useCallback(
    (nextText) => {
      setSmartQueryText(nextText);
      const nextParsed = parseSmartQuery(nextText, dynamicOptions.staffList, dynamicOptions.banks);
      setSearchQuery(nextParsed.freeTokens.join(' '));
    },
    [dynamicOptions.staffList, dynamicOptions.banks, setSearchQuery]
  );

  const handleResetAllFilters = useCallback(() => {
    setSmartQueryText('');
    setSearchQuery('');
    setAdvancedFilters(DEFAULT_ADVANCED_FILTERS);
  }, [setSearchQuery]);

  const advancedResult = useMemo(
    () => applyBillingV2AdvancedFilters(filteredOrders, advancedFilters, parsedQuery),
    [filteredOrders, advancedFilters, parsedQuery]
  );

  const openNewBill = useCallback(() => {
    setRestoredTemp(null);
    setEditingOrder(null);
    setSelectedOrderId(null);
    setOptimisticOrder(null);
    setView('form');
  }, []);

  // Listen to router state { newBill: true } or { openOrderId } from Sidebar / Web Order Notification Toast
  useEffect(() => {
    if (location.state?.newBill) {
      openNewBill();
      navigate(location.pathname, { replace: true, state: {} });
    } else if (location.state?.openOrderId) {
      setEditingOrder(null);
      setOptimisticOrder(null);
      setSelectedOrderId(location.state.openOrderId);
      setView('list');
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate, openNewBill]);

  // Listen to global CustomEvent 'dh_open_new_bill_v2', 'dh_open_billing_v2_order', and Alt+N shortcut
  useEffect(() => {
    const handleOpenNew = () => openNewBill();
    const handleOpenOrder = (e) => {
      const targetId = e?.detail?.orderId;
      if (!targetId) return;
      setEditingOrder(null);
      setOptimisticOrder(null);
      setSelectedOrderId(targetId);
      setView('list');
    };
    const handleNavClick = () => {
      // If currently in Split View, return directly to List View
      // (If in Form View, ReceiptFormView listens and shows Exit Confirmation Pop-up)
      if (view !== 'form') {
        setSelectedOrderId(null);
        setOptimisticOrder(null);
      }
    };
    const handleKey = (e) => {
      if (e.altKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        if (view === 'form') {
          window.dispatchEvent(new CustomEvent('dh_billing_v2_nav_click'));
        } else {
          openNewBill();
        }
      }
    };
    window.addEventListener('dh_open_new_bill_v2', handleOpenNew);
    window.addEventListener('dh_open_billing_v2_order', handleOpenOrder);
    window.addEventListener('dh_billing_v2_nav_click', handleNavClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('dh_open_new_bill_v2', handleOpenNew);
      window.removeEventListener('dh_open_billing_v2_order', handleOpenOrder);
      window.removeEventListener('dh_billing_v2_nav_click', handleNavClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openNewBill, view]);

  const matchesOrderId = (o, targetId) =>
    Boolean(
      o &&
      targetId &&
      (o.orderId === targetId ||
        o.id === targetId ||
        o.draftOrderId === targetId ||
        o.originalDraftId === targetId)
    );

  const selectedOrder = selectedOrderId
    ? orders.find((o) => matchesOrderId(o, selectedOrderId)) ||
      (matchesOrderId(optimisticOrder, selectedOrderId) ? optimisticOrder : null)
    : null;

  const handleSavedAndShowA5 = useCallback(
    (finalOrderId, fallbackOrderObj) => {
      if (fallbackOrderObj) upsertOrderLocally(fallbackOrderObj);
      setOptimisticOrder(fallbackOrderObj || null);
      setRestoredTemp(null);
      setEditingOrder(null);
      setSelectedOrderId(finalOrderId);
      setView('list');
      refreshTempDrafts();
    },
    [upsertOrderLocally, refreshTempDrafts]
  );

  const handleSavedDraft = useCallback(
    (finalOrderId, fallbackOrderObj) => {
      if (fallbackOrderObj) upsertOrderLocally(fallbackOrderObj);
      setOptimisticOrder(fallbackOrderObj || null);
      setRestoredTemp(null);
      setEditingOrder(null);
      setView('list');
      refreshTempDrafts();
    },
    [upsertOrderLocally, refreshTempDrafts]
  );

  const handleBackToList = useCallback(() => {
    setRestoredTemp(null);
    setEditingOrder(null);
    setView('list');
    refreshTempDrafts();
  }, [refreshTempDrafts]);

  const handleRecoverTemp = useCallback((entry) => {
    if (!entry?.draft) return;
    setEditingOrder(entry.editingOrder || null);
    setRestoredTemp(entry);
    setSelectedOrderId(null);
    setOptimisticOrder(null);
    setView('form');
  }, []);

  const handleDeleteTemp = useCallback(
    (tempId) => {
      if (!uid) return;
      setTempDrafts(removeTempDraft(uid, tempId));
    },
    [uid]
  );

  const handleClearAllTemps = useCallback(() => {
    if (!uid) return;
    setTempDrafts(clearAllTempDrafts(uid));
  }, [uid]);

  const ensureFullOrder = useCallback(
    async (order) => {
      if (!order) return null;
      if (!order._isSearchIndexStub) return order;
      const full = await fetchFullOrderById(order.id || order.orderId);
      if (full) {
        upsertOrderLocally(full);
        return full;
      }
      return order;
    },
    [upsertOrderLocally]
  );

  const handleSelectOrder = useCallback(
    async (order) => {
      if (!order) return;
      const resolved = await ensureFullOrder(order);
      if (!resolved) return;
      setOptimisticOrder(resolved);
      setSelectedOrderId(resolved.orderId || resolved.id);
    },
    [ensureFullOrder]
  );

  const handleEditOrder = useCallback(
    async (order) => {
      if (!order) return;
      const resolved = await ensureFullOrder(order);
      if (!resolved) return;
      setRestoredTemp(null);
      setEditingOrder(resolved);
      setSelectedOrderId(null);
      setView('form');
    },
    [ensureFullOrder]
  );

  return (
    <ErrorBoundary>
      <div className="billing-v2-root">
        {view === 'form' ? (
          <Suspense fallback={<ViewFallback />}>
            <BillingV2FormContainer
              editingOrder={editingOrder}
              restoredTemp={restoredTemp}
              onSavedAndShowA5={handleSavedAndShowA5}
              onSavedDraft={handleSavedDraft}
              onBackToList={handleBackToList}
            />
          </Suspense>
        ) : selectedOrder ? (
          <Suspense fallback={<ViewFallback />}>
            <ReceiptSplitView
              filteredOrders={advancedResult.rows}
              selectedOrder={selectedOrder}
              onSelectOrder={handleSelectOrder}
              onClose={() => {
                setSelectedOrderId(null);
                setOptimisticOrder(null);
              }}
              onNewBill={openNewBill}
              onEditOrder={handleEditOrder}
              onOrderMutated={() => {
                // Realtime onSnapshot already delivers the delta update (1 read); no need to tear down & re-read 50 docs
              }}
              onTrackingUpdated={(updatedOrder) => {
                upsertOrderLocally(updatedOrder);
                setOptimisticOrder(updatedOrder);
              }}
            />
          </Suspense>
        ) : (
          <ReceiptListView
            orders={scopedOrders}
            filteredOrders={filteredOrders}
            loading={loading}
            isSearching={isSearching}
            filter={filter}
            setFilter={handleSetFilter}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onTriggerServerSearch={triggerServerSearch}
            dateRange={dateRange}
            setDateRange={handleSetDateRange}
            periodPreset={periodPreset}
            setPeriodPreset={handleSetPeriodPreset}
            smartQueryText={smartQueryText}
            onChangeSmartQuery={handleChangeSmartQuery}
            advancedFilters={advancedFilters}
            setAdvancedFilters={setAdvancedFilters}
            dynamicOptions={dynamicOptions}
            presetCounts={presetCounts}
            parsedQuery={parsedQuery}
            advancedResult={advancedResult}
            onResetAllFilters={handleResetAllFilters}
            currentPage={currentPage}
            hasNextPage={hasNextPage}
            isDatePaginated={isDatePaginated}
            onNextPage={goToNextPage}
            onPrevPage={goToPrevPage}
            onRefresh={refreshOrders}
            onNewBill={openNewBill}
            onSelectOrder={handleSelectOrder}
            onEditOrder={handleEditOrder}
            tempDrafts={tempDrafts}
            onRecoverTemp={handleRecoverTemp}
            onDeleteTemp={handleDeleteTemp}
            onClearAllTemps={handleClearAllTemps}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
