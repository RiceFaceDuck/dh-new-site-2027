import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import useBillingOrders from '../../components/billing/hooks/useBillingOrders';
import { fetchFullOrderById } from '../../firebase/orderSearchIndexService';
import ReceiptListView from './components/ReceiptListView';
import './styles/billing-v2.css';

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

  const [initialDateRange] = useState(() => ({ start: '', end: '' }));
  const [periodPreset, setPeriodPreset] = useState('recent'); // 'recent' | 'today' | 'month'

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
    initialDateRange,
    initialLimit: 200,
    enableServiceTodos: false,
    autoServerSearch: false,
    enableDatePagination: true,
    enableFullSearchIndex: true
  });

  const [view, setView] = useState('list'); // 'list' | 'form'
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [optimisticOrder, setOptimisticOrder] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);

  const openNewBill = useCallback(() => {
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
      setEditingOrder(null);
      setSelectedOrderId(finalOrderId);
      setView('list');
    },
    [upsertOrderLocally]
  );

  const handleSavedDraft = useCallback(
    (finalOrderId, fallbackOrderObj) => {
      if (fallbackOrderObj) upsertOrderLocally(fallbackOrderObj);
      setOptimisticOrder(fallbackOrderObj || null);
      setEditingOrder(null);
      setView('list');
    },
    [upsertOrderLocally]
  );

  const handleBackToList = useCallback(() => {
    setEditingOrder(null);
    setView('list');
  }, []);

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
              onSavedAndShowA5={handleSavedAndShowA5}
              onSavedDraft={handleSavedDraft}
              onBackToList={handleBackToList}
            />
          </Suspense>
        ) : selectedOrder ? (
          <Suspense fallback={<ViewFallback />}>
            <ReceiptSplitView
              filteredOrders={filteredOrders}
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
            orders={dateScopedOrders || orders}
            filteredOrders={filteredOrders}
            loading={loading}
            isSearching={isSearching}
            filter={filter}
            setFilter={setFilter}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onTriggerServerSearch={triggerServerSearch}
            dateRange={dateRange}
            setDateRange={setDateRange}
            periodPreset={periodPreset}
            setPeriodPreset={setPeriodPreset}
            currentPage={currentPage}
            hasNextPage={hasNextPage}
            isDatePaginated={isDatePaginated}
            onNextPage={goToNextPage}
            onPrevPage={goToPrevPage}
            onRefresh={refreshOrders}
            onNewBill={openNewBill}
            onSelectOrder={handleSelectOrder}
            onEditOrder={handleEditOrder}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
