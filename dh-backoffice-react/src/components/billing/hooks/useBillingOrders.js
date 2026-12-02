import { useState, useEffect, useCallback, useRef } from 'react';
import { billingService } from '../../../firebase/billingService';
import { getStaffNickname } from 'dh-shared/src/utils/staffUtils';
import { readCachedOrders, writeCachedOrders } from '../../../firebase/orderCacheService';

// ⚡ Plan A: Persistent Singleton Realtime Feed (Cold Start: 50 reads once | Warm navigation: 0 reads | New bill delta: 1 read)
let singletonOrders = null;
let singletonUnsubscribe = null;
const singletonOrderListeners = new Set();

let singletonServiceMap = {};
let singletonTodosUnsubscribe = null;
const singletonTodoListeners = new Set();

let singletonStaffMap = null;
let singletonStaffPromise = null;

function ensureSingletonOrdersFeed(forceRestart = false) {
    if (forceRestart && typeof singletonUnsubscribe === 'function') {
        singletonUnsubscribe();
        singletonUnsubscribe = null;
    }
    if (!singletonUnsubscribe) {
        singletonUnsubscribe = billingService.subscribeRecentOrders(50, { start: '', end: '' }, (data) => {
            singletonOrders = data;
            writeCachedOrders(data);
            singletonOrderListeners.forEach((cb) => cb(data));
        });
    }
}

/**
 * Subscribe to the shared Singleton 50-order realtime feed (0 extra Firestore reads).
 */
export function subscribeSingletonRecentOrders(listener) {
    if (typeof listener !== 'function') return () => {};
    singletonOrderListeners.add(listener);
    ensureSingletonOrdersFeed();
    if (singletonOrders && singletonOrders.length > 0) {
        listener(singletonOrders);
    }
    return () => {
        singletonOrderListeners.delete(listener);
    };
}

function ensureSingletonTodosFeed() {
    if (!singletonTodosUnsubscribe && typeof billingService.subscribeActiveServiceTodos === 'function') {
        singletonTodosUnsubscribe = billingService.subscribeActiveServiceTodos((map) => {
            singletonServiceMap = map || {};
            singletonTodoListeners.forEach((cb) => cb(singletonServiceMap));
        });
    }
}

function getCachedStaffMap() {
    if (singletonStaffMap) return Promise.resolve(singletonStaffMap);
    if (singletonStaffPromise) return singletonStaffPromise;
    singletonStaffPromise = import('../../../firebase/userStaffService')
        .then(({ getAllStaff }) => getAllStaff())
        .then((staffList) => {
            const map = {};
            if (Array.isArray(staffList)) {
                staffList.forEach((s) => {
                    if (s.id || s.uid) map[s.id || s.uid] = s;
                });
            }
            singletonStaffMap = map;
            return map;
        })
        .catch((err) => {
            singletonStaffPromise = null;
            console.error('Error loading staff data:', err);
            return {};
        });
    return singletonStaffPromise;
}

export default function useBillingOrders({ initialDateRange = null } = {}) {
    const hasCustomInitialRange = Boolean(initialDateRange?.start || initialDateRange?.end);
    const [orders, setOrders] = useState(() => (hasCustomInitialRange ? [] : singletonOrders || readCachedOrders().orders || []));
    const [loading, setLoading] = useState(() => (hasCustomInitialRange ? true : !(singletonOrders && singletonOrders.length > 0)));
    const [filter, setFilter] = useState('All'); 
    const initialSearch = new URLSearchParams(window.location.search).get('search') || '';
    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [limitAmount, setLimitAmount] = useState(50); 
    const [isSearching, setIsSearching] = useState(false);
    const [recentOrders, setRecentOrders] = useState(() => (hasCustomInitialRange ? [] : singletonOrders || readCachedOrders().orders || []));
    const [dateRange, setDateRange] = useState(() => ({
        start: initialDateRange?.start || '',
        end: initialDateRange?.end || ''
    }));
    const [serviceMap, setServiceMap] = useState(() => singletonServiceMap);
    const [staffMap, setStaffMap] = useState(() => singletonStaffMap || {});

    // Load staff map once per session (0 reads on subsequent mounts)
    useEffect(() => {
        let isMounted = true;
        if (singletonStaffMap) {
            setStaffMap(singletonStaffMap);
            return;
        }
        getCachedStaffMap().then((map) => {
            if (isMounted) setStaffMap(map);
        });
        return () => { isMounted = false; };
    }, []);

    // Attach to Singleton active service todos feed (0 extra reads on navigation)
    useEffect(() => {
        const listener = (map) => setServiceMap(map);
        singletonTodoListeners.add(listener);
        ensureSingletonTodosFeed();
        if (Object.keys(singletonServiceMap).length > 0) {
            setServiceMap(singletonServiceMap);
        }
        return () => {
            singletonTodoListeners.delete(listener);
        };
    }, []);

    // ⚡ Tier 1 + Tier 2: Persistent Singleton Feed for default 50 orders (0 reads on tab switch),
    //    Scoped direct query only when custom dateRange or limit > 50 is requested
    useEffect(() => {
        const isDefaultFeed = limitAmount === 50 && !dateRange.start && !dateRange.end;

        if (isDefaultFeed) {
            if (singletonOrders && singletonOrders.length > 0) {
                setRecentOrders(singletonOrders);
                setLoading(false);
            } else {
                const { orders: cached } = readCachedOrders();
                if (cached && cached.length > 0) {
                    setRecentOrders(cached);
                    setLoading(false);
                } else {
                    setLoading(true);
                }
            }

            const listener = (data) => {
                setRecentOrders(data);
                setLoading(false);
            };
            singletonOrderListeners.add(listener);
            ensureSingletonOrdersFeed(false);

            return () => {
                singletonOrderListeners.delete(listener);
            };
        }

        // Custom dateRange ('today' / 'month') or expanded limit (> 50)
        setLoading(true);
        const unsubscribe = billingService.subscribeRecentOrders(limitAmount, dateRange, (data) => {
            setRecentOrders(data);
            setLoading(false);
        });

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, [limitAmount, dateRange]);

    // Enrich order with active service tasks and resolved staff nickname
    const enrichOrder = (order) => {
        const key = order.orderId || order.id;
        const svc = serviceMap[key] || serviceMap[order.id] || serviceMap[order.orderId] || {};
        const staffNickname = getStaffNickname(order, staffMap);
        return {
            ...order,
            staffNickname,
            hasPendingClaim: order.hasPendingClaim || svc.hasPendingClaim || false,
            hasPendingExchange: order.hasPendingExchange || svc.hasPendingExchange || false,
            hasPendingReturn: order.hasPendingReturn || svc.hasPendingReturn || false,
            hasPendingTax: order.hasPendingTax || svc.hasPendingTax || false
        };
    };

    // Handle normal view when searchQuery is empty
    useEffect(() => {
        if (!isSearching && (!searchQuery || searchQuery.trim().length < 2)) {
            setOrders(recentOrders);
        }
    }, [recentOrders, isSearching, searchQuery]);

    // Keep a stable ref to recentOrders for fallback without re-triggering Firestore query
    const recentOrdersRef = useRef(recentOrders);
    useEffect(() => {
        recentOrdersRef.current = recentOrders;
    }, [recentOrders]);

    // Search logic triggered strictly on searchQuery update (Enter / submit)
    useEffect(() => {
        const trimmedQuery = (searchQuery || '').trim();
        if (!trimmedQuery || trimmedQuery.length < 2) {
            setIsSearching(false);
            setOrders(recentOrdersRef.current); 
            return;
        }

        let isCancelled = false;
        const fetchSearchResults = async () => {
            setIsSearching(true);
            const searchResults = await billingService.searchOrders(trimmedQuery);
            if (!isCancelled) {
                if (searchResults) setOrders(searchResults);
                else setOrders(recentOrdersRef.current); 
                setIsSearching(false);
            }
        };

        fetchSearchResults();

        return () => { isCancelled = true; };
    }, [searchQuery]);

    const enrichedOrders = orders.map(enrichOrder);

    // Derived filtered orders
    const filteredOrders = enrichedOrders.filter(o => {
        const stat = (o.orderStatus || o.status || '').toLowerCase();
        if (stat === 'superseded') return false;
        const payStat = (o.paymentStatus || '').toLowerCase();

        const isCancelled = stat === 'cancelled' || stat === 'void';
        const isPaidOrCompleted = !isCancelled && (stat === 'paid' || stat === 'completed' || stat === 'approved' || stat === 'shipped' || payStat === 'paid');
        const isDraftOrPending = !isCancelled && !isPaidOrCompleted && (
            stat === 'draft' ||
            stat === 'pending' ||
            stat === 'pending_payment' ||
            stat === 'pending_payment_verification' ||
            stat === 'waiting_payment' ||
            stat === 'waiting_verification' ||
            stat === 'on_account' ||
            payStat === 'unpaid' ||
            payStat === 'pending' ||
            payStat === 'pending_verification' ||
            payStat === 'on_account'
        );

        const matchesFilter = filter === 'All' || 
            (filter === 'Paid' && isPaidOrCompleted) || 
            (filter === 'Draft' && isDraftOrPending) ||
            (filter === 'Cancelled' && isCancelled);
        
        const searchTarget = (searchQuery || '').toLowerCase().trim();
        const matchesSearch = !searchTarget || 
                              String(o.orderId || '').toLowerCase().includes(searchTarget) || 
                              String(o.customer?.accountName || '').toLowerCase().includes(searchTarget) ||
                              String(o.customer?.firstName || '').toLowerCase().includes(searchTarget) ||
                              String(o.customer?.lastName || '').toLowerCase().includes(searchTarget) ||
                              String(o.customer?.phone || '').includes(searchTarget) ||
                              String(o.customerInfo?.fullName || '').toLowerCase().includes(searchTarget) ||
                              String(o.customerInfo?.phone || '').includes(searchTarget) ||
                              String(o.walkInName || '').toLowerCase().includes(searchTarget) ||
                              String(o.walkInPhone || '').includes(searchTarget) ||
                              String(o.staffNickname || '').toLowerCase().includes(searchTarget) ||
                              String(o.createdBy || '').toLowerCase().includes(searchTarget) ||
                              String(o.trackingNumber || o.trackingNo || o.shippingTracking || '').toLowerCase().includes(searchTarget) ||
                              String(o.taxInvoiceInfo?.taxId || o.taxId || o.companyTaxId || '').toLowerCase().includes(searchTarget) ||
                              String(o.taxInvoiceInfo?.companyName || '').toLowerCase().includes(searchTarget) ||
                              String(o.billNote || o.notes || o.remark || o.memo || '').toLowerCase().includes(searchTarget) ||
                              String(o.paymentMethod || o.paymentType || '').toLowerCase().includes(searchTarget) ||
                              (Array.isArray(o.items) && o.items.some(item => 
                                  String(item.sku || item.productCode || item.code || '').toLowerCase().includes(searchTarget) ||
                                  String(item.name || item.productName || item.title || '').toLowerCase().includes(searchTarget) ||
                                  String(item.model || item.brand || '').toLowerCase().includes(searchTarget) ||
                                  String(item.sn || item.serialNumber || '').toLowerCase().includes(searchTarget)
                              ));
        
        let matchesDate = true;
        if (dateRange.start || dateRange.end) {
            let orderDate = null;
            if (o.createdAt) {
                if (typeof o.createdAt.toDate === 'function') {
                    orderDate = o.createdAt.toDate();
                } else if (o.createdAt.seconds) {
                    orderDate = new Date(o.createdAt.seconds * 1000);
                } else {
                    orderDate = new Date(o.createdAt);
                }
            }
            
            if (orderDate && !isNaN(orderDate.getTime())) {
                if (dateRange.start) {
                    const start = new Date(dateRange.start); start.setHours(0,0,0,0);
                    if (orderDate < start) matchesDate = false;
                }
                if (dateRange.end) {
                    const end = new Date(dateRange.end); end.setHours(23,59,59,999);
                    if (orderDate > end) matchesDate = false;
                }
            } else {
                matchesDate = false; // Exclude invalid or missing dates when filtering by date
            }
        }
                              
        return matchesFilter && matchesSearch && matchesDate;
    }).sort((a, b) => {
        const getTs = (o) => {
            if (!o) return 0;
            const t = o.createdAt || o.updatedAt || o.date;
            if (!t) return 0;
            if (typeof t.toDate === 'function') return t.toDate().getTime();
            if (t.seconds) return t.seconds * 1000;
            if (typeof t === 'number') return t;
            const n = new Date(t).getTime();
            return isNaN(n) ? 0 : n;
        };
        return getTs(b) - getTs(a);
    });

    const refreshOrders = useCallback(async () => {
        setLoading(true);
        try {
            ensureSingletonOrdersFeed(true);
        } catch (e) {
            console.warn("Manual refresh warning:", e);
            setLoading(false);
        }
    }, []);

    return {
        orders: enrichedOrders,
        filteredOrders,
        rawOrdersCount: recentOrders.length,
        loading,
        isSearching,
        filter,
        setFilter,
        searchQuery,
        setSearchQuery,
        limitAmount,
        setLimitAmount,
        dateRange,
        setDateRange,
        refreshOrders
    };
}

