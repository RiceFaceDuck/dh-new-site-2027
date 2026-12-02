import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import useBillingOrders from '../../components/billing/hooks/useBillingOrders';
import { useCustomerData } from '../Customers/hooks/useCustomerData';
import { useBillingV2Form } from './hooks/useBillingV2Form';
import ReceiptListView from './components/ReceiptListView';
import ReceiptSplitView from './components/ReceiptSplitView';
import ReceiptFormView from './components/form/ReceiptFormView';
import './styles/billing-v2.css';

/**
 * Scoped wrapper: loads Customer Directory Cache (0 Read warm) ONLY when Form View is mounted
 * Disables 30-day sales stats & focus-refetch + throttles users delta to 5 min for 0-read form open
 */
function BillingV2FormContainer({ editingOrder, onSavedAndShowA5, onBackToList }) {
  const { customers: cachedCustomers } = useCustomerData({
    enableActiveStats: false,
    enableFocusRefresh: false,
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

  const form = useBillingV2Form({
    customers: mergedCustomers,
    editingOrder,
    onSavedAndShowA5,
    onBackToList,
    onCustomerAddedLocally: handleCustomerAddedLocally
  });

  return <ReceiptFormView form={form} customers={mergedCustomers} />;
}

const getTodayIsoDate = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export default function BillingV2Main() {
  const location = useLocation();
  const navigate = useNavigate();

  const [initialDateRange] = useState(() => {
    const todayStr = getTodayIsoDate();
    return { start: todayStr, end: todayStr };
  });
  const [periodPreset, setPeriodPreset] = useState('today'); // 'recent' | 'today' | 'month'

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
    refreshOrders
  } = useBillingOrders({ initialDateRange, enableServiceTodos: false });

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

  const handleSavedAndShowA5 = useCallback((finalOrderId, fallbackOrderObj) => {
    setOptimisticOrder(fallbackOrderObj || null);
    setEditingOrder(null);
    setSelectedOrderId(finalOrderId);
    setView('list');
  }, []);

  const handleBackToList = useCallback(() => {
    setEditingOrder(null);
    setView('list');
  }, []);

  return (
    <ErrorBoundary>
      <div className="billing-v2-root">
        {view === 'form' ? (
          <BillingV2FormContainer
            editingOrder={editingOrder}
            onSavedAndShowA5={handleSavedAndShowA5}
            onBackToList={handleBackToList}
          />
        ) : selectedOrder ? (
          <ReceiptSplitView
            filteredOrders={filteredOrders}
            selectedOrder={selectedOrder}
            onSelectOrder={(order) => {
              setOptimisticOrder(null);
              setSelectedOrderId(order.orderId || order.id);
            }}
            onClose={() => {
              setSelectedOrderId(null);
              setOptimisticOrder(null);
            }}
            onNewBill={openNewBill}
            onEditOrder={(order) => {
              setEditingOrder(order);
              setSelectedOrderId(null);
              setView('form');
            }}
            onOrderMutated={() => {
              // Realtime onSnapshot already delivers the delta update (1 read); no need to tear down & re-read 50 docs
            }}
          />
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
            onRefresh={refreshOrders}
            onNewBill={openNewBill}
            onSelectOrder={(order) => {
              setOptimisticOrder(null);
              setSelectedOrderId(order.orderId || order.id);
            }}
            onEditOrder={(order) => {
              setEditingOrder(order);
              setSelectedOrderId(null);
              setView('form');
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
