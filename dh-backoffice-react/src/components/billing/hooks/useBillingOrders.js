import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../../firebase/config';
import { billingQueryService } from '../../../firebase/billingQueryService';
import { getStaffNickname } from 'dh-shared/src/utils/staffUtils';
import { readCachedOrders, writeCachedOrders } from '../../../firebase/orderCacheService';
import {
    fetchFullOrderById,
    formatReceiptDateSearchTokens,
    getOrderSearchIndexCount,
    getOrdersByReceiptDateRangeFromLocalIndex,
    getRecentOrdersFromLocalIndex,
    hydrateOrderSearchIndex,
    searchOrdersInLocalIndex,
    upsertOrderInSearchIndex
} from '../../../firebase/orderSearchIndexService';

const probedMissingReceiptIds = new Set();

const resolveCandidateReceiptId = (rawTerm) => {
    const q = String(rawTerm || '').trim();
    if (!q) return null;
    const yy = String(new Date().getFullYear()).slice(-2);
    if (/^\d{3,5}$/.test(q)) {
        return `DH-${yy}-${q.padStart(4, '0')}`;
    }
    const shortMatch = q.match(/^(\d{2})-(\d{3,5})$/);
    if (shortMatch) {
        return `DH-${shortMatch[1]}-${shortMatch[2].padStart(4, '0')}`;
    }
    const fullMatch = q.match(/^dh-?(\d{2})-?(\d{3,5})$/i);
    if (fullMatch) {
        return `DH-${fullMatch[1]}-${fullMatch[2].padStart(4, '0')}`;
    }
    return null;
};

const getTodayIsoLocal = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const parseLocalDateBoundary = (isoDateStr, isEnd = false) => {
    if (!isoDateStr || typeof isoDateStr !== 'string') return null;
    const match = isoDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
            isEnd ? 23 : 0,
            isEnd ? 59 : 0,
            isEnd ? 59 : 0,
            isEnd ? 999 : 0
        ).getTime();
    }
    const d = new Date(isoDateStr);
    if (isNaN(d.getTime())) return null;
    if (isEnd) d.setHours(23, 59, 59, 999);
    else d.setHours(0, 0, 0, 0);
    return d.getTime();
};

const getOrderCreatedMs = (o) => {
    if (!o) return 0;
    const t = o.createdAt || o.updatedAt || o.date;
    if (!t) return 0;
    if (typeof t.toDate === 'function') return t.toDate().getTime();
    if (t.seconds) return t.seconds * 1000;
    if (typeof t === 'number') return t;
    const n = new Date(t).getTime();
    return isNaN(n) ? 0 : n;
};

const getOrderEffectiveDateMs = (o) => {
    if (!o) return 0;
    const rawStr = typeof (o.receiptDate || o.date) === 'string'
        ? String(o.receiptDate || o.date).trim()
        : '';
    const isoMatch = rawStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
        return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0, 0).getTime();
    }
    return getOrderCreatedMs(o);
};

const isTodayRange = (range) => {
    if (!range?.start || !range?.end) return false;
    const today = getTodayIsoLocal();
    return range.start === today && range.end === today;
};

const canSingletonCoverToday = (ordersList) => {
    if (!Array.isArray(ordersList) || ordersList.length < 50) return true;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const oldestMs = getOrderCreatedMs(ordersList[ordersList.length - 1]);
    // If the 50th newest order is strictly before today's midnight, all of today's orders are guaranteed to be inside the 50-order singleton.
    return oldestMs > 0 && oldestMs < startOfToday.getTime();
};

// ⚡ Plan A: Persistent Singleton Realtime Feed (Cold Start: 50 reads once | Warm navigation: 0 reads | New bill delta: 1 read)
let singletonOrders = null;
let singletonUnsubscribe = null;
const singletonOrderListeners = new Set();

let singletonServiceMap = {};
let singletonTodosUnsubscribe = null;
const singletonTodoListeners = new Set();

let singletonStaffMap = null;
let singletonStaffPromise = null;
let singletonAuthCleanupAttached = false;

const STAFF_MAP_CACHE_KEY = 'dh_staff_map_cache_v2';
const STAFF_MAP_CACHE_TIME_KEY = 'dh_staff_map_cache_time_v2';
const STAFF_MAP_CACHE_TTL = 60 * 60 * 1000; // 60 minutes

export function resetBillingOrdersSingleton() {
    if (typeof singletonUnsubscribe === 'function') {
        try { singletonUnsubscribe(); } catch { /* ignore */ }
        singletonUnsubscribe = null;
    }
    if (typeof singletonTodosUnsubscribe === 'function') {
        try { singletonTodosUnsubscribe(); } catch { /* ignore */ }
        singletonTodosUnsubscribe = null;
    }
    singletonOrders = null;
    singletonServiceMap = {};
    singletonStaffMap = null;
    singletonStaffPromise = null;
    probedMissingReceiptIds.clear();
    singletonOrderListeners.clear();
    singletonTodoListeners.clear();
    if (typeof window !== 'undefined') {
        try {
            window.sessionStorage.removeItem(STAFF_MAP_CACHE_KEY);
            window.sessionStorage.removeItem(STAFF_MAP_CACHE_TIME_KEY);
        } catch { /* ignore */ }
    }
}

function attachSingletonAuthCleanup() {
    if (singletonAuthCleanupAttached || !auth) return;
    singletonAuthCleanupAttached = true;
    try {
        onAuthStateChanged(auth, (currentUser) => {
            if (!currentUser) {
                resetBillingOrdersSingleton();
            }
        });
    } catch {
        // Ignore if auth is not initialized in test environments
    }
}

function ensureSingletonOrdersFeed(forceRestart = false) {
    attachSingletonAuthCleanup();
    if (forceRestart && typeof singletonUnsubscribe === 'function') {
        singletonUnsubscribe();
        singletonUnsubscribe = null;
    }
    if (!singletonUnsubscribe) {
        singletonUnsubscribe = billingQueryService.subscribeRecentOrders(50, { start: '', end: '' }, (data) => {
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
    if (!singletonTodosUnsubscribe && typeof billingQueryService.subscribeActiveServiceTodos === 'function') {
        singletonTodosUnsubscribe = billingQueryService.subscribeActiveServiceTodos((map) => {
            singletonServiceMap = map || {};
            singletonTodoListeners.forEach((cb) => cb(singletonServiceMap));
        });
    }
}

function getCachedStaffMap() {
    if (singletonStaffMap) return Promise.resolve(singletonStaffMap);
    if (typeof window !== 'undefined') {
        try {
            const cachedTime = Number(window.sessionStorage.getItem(STAFF_MAP_CACHE_TIME_KEY) || 0);
            if (cachedTime && Date.now() - cachedTime < STAFF_MAP_CACHE_TTL) {
                const raw = window.sessionStorage.getItem(STAFF_MAP_CACHE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
                        singletonStaffMap = parsed;
                        return Promise.resolve(singletonStaffMap);
                    }
                }
            }
        } catch { /* ignore storage errors */ }
    }
    if (singletonStaffPromise) return singletonStaffPromise;
    singletonStaffPromise = import('../../../firebase/userStaffService')
        .then(({ getActiveStaffDirectory, getAllStaff }) =>
            typeof getActiveStaffDirectory === 'function' ? getActiveStaffDirectory() : getAllStaff()
        )
        .then((staffList) => {
            const map = {};
            if (Array.isArray(staffList)) {
                staffList.forEach((s) => {
                    if (s.id || s.uid) map[s.id || s.uid] = s;
                });
            }
            singletonStaffMap = map;
            if (typeof window !== 'undefined' && Object.keys(map).length > 0) {
                try {
                    window.sessionStorage.setItem(STAFF_MAP_CACHE_KEY, JSON.stringify(map));
                    window.sessionStorage.setItem(STAFF_MAP_CACHE_TIME_KEY, String(Date.now()));
                } catch { /* ignore storage errors */ }
            }
            return map;
        })
        .catch((err) => {
            singletonStaffPromise = null;
            console.error('Error loading staff data:', err);
            return {};
        });
    return singletonStaffPromise;
}

const isSameOrderEntry = (entry, targetId, draftIds = []) => {
    if (!entry) return false;
    const keys = [entry.id, entry.orderId].filter(Boolean);
    if (targetId && keys.includes(targetId)) return true;
    return draftIds.some((dId) => dId && keys.includes(dId));
};

const mergeOrderIntoList = (list, incomingOrder) => {
    if (!incomingOrder) return Array.isArray(list) ? list : [];
    const targetId = incomingOrder.orderId || incomingOrder.id;
    if (!targetId) return Array.isArray(list) ? list : [];

    const supersededDraftIds = [incomingOrder.originalDraftId, incomingOrder.draftOrderId].filter(
        (id) => id && id !== targetId
    );
    const safeList = Array.isArray(list) ? list : [];
    const existing = safeList.find((o) => isSameOrderEntry(o, targetId));
    const mergedOrder = {
        ...(existing || {}),
        ...incomingOrder,
        id: incomingOrder.id || existing?.id || targetId,
        orderId: incomingOrder.orderId || existing?.orderId || targetId,
        createdAt: existing?.createdAt || incomingOrder.createdAt || Date.now()
    };

    let replaced = false;
    const nextList = [];
    for (const item of safeList) {
        if (isSameOrderEntry(item, targetId)) {
            if (!replaced) {
                nextList.push(mergedOrder);
                replaced = true;
            }
            continue;
        }
        if (supersededDraftIds.length > 0 && isSameOrderEntry(item, null, supersededDraftIds)) {
            continue;
        }
        nextList.push(item);
    }
    if (!replaced) {
        nextList.unshift(mergedOrder);
    }
    return nextList;
};

export default function useBillingOrders({
    initialDateRange = null,
    initialFilter = 'All',
    initialLimit = 50,
    enableServiceTodos = true,
    autoServerSearch = true,
    enableDatePagination = false,
    enableFullSearchIndex = false
} = {}) {
    const initialRange = {
        start: initialDateRange?.start || '',
        end: initialDateRange?.end || ''
    };
    const initialCanUseSingleton =
        initialLimit === 50 &&
        (
            (!initialRange.start && !initialRange.end) ||
            (isTodayRange(initialRange) && canSingletonCoverToday(singletonOrders || readCachedOrders().orders || []))
        );

    const [orders, setOrders] = useState(() => (initialCanUseSingleton ? (singletonOrders || readCachedOrders().orders || []) : []));
    const [loading, setLoading] = useState(() => (initialCanUseSingleton ? !(singletonOrders && singletonOrders.length > 0) : true));
    const [filter, setFilter] = useState(initialFilter || 'All'); 
    const initialSearch = new URLSearchParams(window.location.search).get('search') || '';
    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [limitAmount, setLimitAmount] = useState(initialLimit); 
    const [isSearching, setIsSearching] = useState(false);
    const [recentOrders, setRecentOrders] = useState(() => (initialCanUseSingleton ? (singletonOrders || readCachedOrders().orders || []) : []));
    const [dateRange, setDateRangeState] = useState(() => initialRange);
    const [refreshNonce, setRefreshNonce] = useState(0);
    const [serviceMap, setServiceMap] = useState(() => (enableServiceTodos ? singletonServiceMap : {}));
    const [staffMap, setStaffMap] = useState(() => singletonStaffMap || {});

    // Cursor-based pagination state (used for date-scoped queries when enableDatePagination is true)
    const [currentPage, setCurrentPage] = useState(1);
    const [hasNextPage, setHasNextPage] = useState(false);
    const pageCacheRef = useRef(new Map());

    const setDateRange = useCallback((nextRange) => {
        pageCacheRef.current.clear();
        setCurrentPage(1);
        setHasNextPage(false);
        setDateRangeState(nextRange);
    }, []);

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

    // Attach to Singleton active service todos feed ONLY when enabled (0 extra reads when disabled in /billing-v2)
    useEffect(() => {
        if (!enableServiceTodos) return;
        const listener = (map) => setServiceMap(map);
        singletonTodoListeners.add(listener);
        ensureSingletonTodosFeed();
        if (Object.keys(singletonServiceMap).length > 0) {
            setServiceMap(singletonServiceMap);
        }
        return () => {
            singletonTodoListeners.delete(listener);
        };
    }, [enableServiceTodos]);

    const useSingletonFeed =
        limitAmount === 50 &&
        (
            (!dateRange.start && !dateRange.end) ||
            (isTodayRange(dateRange) && canSingletonCoverToday(singletonOrders || recentOrders))
        );

    const useIndexRecentFeed =
        enableFullSearchIndex &&
        !useSingletonFeed &&
        !dateRange.start &&
        !dateRange.end;

    const isDatePaginated =
        enableDatePagination &&
        !useSingletonFeed &&
        Boolean(dateRange.start || dateRange.end) &&
        !isTodayRange(dateRange);

    // ⚡ Tier 1 + Tier 2: Persistent Singleton Feed for default 50 orders & Today (0 extra reads on tab switch),
    //    Local Search Index Feed for expanded recent list (e.g. 200 orders, 0 reads on Warm Cache),
    //    Cursor-paginated query for 'month' / custom date ranges (100/page), or realtime subscription otherwise
    useEffect(() => {
        if (useSingletonFeed) {
            setHasNextPage(false);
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

        if (useIndexRecentFeed) {
            let cancelled = false;
            let fallbackUnsub = null;
            setHasNextPage(false);

            const mergeLiveWithIndex = (liveList, indexList) => {
                const byKey = new Map();
                for (const item of liveList || []) {
                    if (!item) continue;
                    const key = item.id || item.orderId;
                    if (key) byKey.set(key, item);
                }
                for (const stub of indexList || []) {
                    if (!stub) continue;
                    const key = stub.id || stub.orderId;
                    if (key && !byKey.has(key)) {
                        byKey.set(key, stub);
                    }
                }
                return Array.from(byKey.values())
                    .sort((a, b) => getOrderCreatedMs(b) - getOrderCreatedMs(a))
                    .slice(0, limitAmount);
            };

            const initialLive = singletonOrders || readCachedOrders().orders || [];
            const initialIndex = getOrderSearchIndexCount() > 0 ? getRecentOrdersFromLocalIndex(limitAmount) : [];
            const initialMerged = mergeLiveWithIndex(initialLive, initialIndex);
            if (initialMerged.length > 0) {
                setRecentOrders(initialMerged);
                setLoading(false);
            } else {
                setLoading(true);
            }

            const singletonListener = (liveData) => {
                if (cancelled) return;
                const indexRows = getOrderSearchIndexCount() > 0 ? getRecentOrdersFromLocalIndex(limitAmount) : [];
                const merged = mergeLiveWithIndex(liveData, indexRows);
                if (merged.length > 0) {
                    setRecentOrders(merged);
                    setLoading(false);
                }
            };
            singletonOrderListeners.add(singletonListener);
            ensureSingletonOrdersFeed(refreshNonce > 0);

            hydrateOrderSearchIndex({ forceCheck: refreshNonce > 0 })
                .then(() => {
                    if (cancelled) return;
                    const indexRows = getRecentOrdersFromLocalIndex(limitAmount);
                    const liveRows = singletonOrders || readCachedOrders().orders || [];
                    const merged = mergeLiveWithIndex(liveRows, indexRows);
                    if (merged.length > 0) {
                        setRecentOrders(merged);
                        setLoading(false);
                    } else {
                        // Safety fallback if search index has never been built yet
                        fallbackUnsub = billingQueryService.subscribeRecentOrders(limitAmount, dateRange, (data) => {
                            if (cancelled) return;
                            setRecentOrders(data);
                            setLoading(false);
                        });
                    }
                })
                .catch(() => {
                    if (cancelled) return;
                    if (!singletonOrders || singletonOrders.length === 0) {
                        fallbackUnsub = billingQueryService.subscribeRecentOrders(limitAmount, dateRange, (data) => {
                            if (cancelled) return;
                            setRecentOrders(data);
                            setLoading(false);
                        });
                    }
                });

            return () => {
                cancelled = true;
                singletonOrderListeners.delete(singletonListener);
                if (typeof fallbackUnsub === 'function') fallbackUnsub();
            };
        }

        if (isDatePaginated) {
            let cancelled = false;
            const cachedPage = pageCacheRef.current.get(currentPage);
            if (cachedPage) {
                setRecentOrders(cachedPage.orders);
                setHasNextPage(cachedPage.hasMore);
                setLoading(false);
                return () => { cancelled = true; };
            }

            const prevPageData = currentPage > 1 ? pageCacheRef.current.get(currentPage - 1) : null;
            const cursorDoc = prevPageData?.lastDoc || null;

            setLoading(true);
            billingQueryService
                .fetchOrdersPage({ pageSize: limitAmount, dateRange, cursorDoc })
                .then((res) => {
                    if (cancelled) return;
                    pageCacheRef.current.set(currentPage, res);
                    setRecentOrders(res.orders);
                    setHasNextPage(res.hasMore);
                    setLoading(false);
                })
                .catch(() => {
                    if (cancelled) return;
                    setRecentOrders([]);
                    setHasNextPage(false);
                    setLoading(false);
                });

            return () => {
                cancelled = true;
            };
        }

        // Custom dateRange (today / non-paginated) or expanded limit (e.g. recent 100)
        setHasNextPage(false);
        setLoading(true);
        const unsubscribe = billingQueryService.subscribeRecentOrders(limitAmount, dateRange, (data) => {
            setRecentOrders(data);
            setLoading(false);
        });

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, [limitAmount, dateRange, useSingletonFeed, useIndexRecentFeed, isDatePaginated, currentPage, refreshNonce]);

    const hasServerSearchResultsRef = useRef(false);

    // Handle normal view when searchQuery is empty OR when local-filtering (!autoServerSearch) without active server search
    useEffect(() => {
        const isEmptyQuery = !searchQuery || searchQuery.trim().length < 2;
        if (!isSearching && (isEmptyQuery || (!autoServerSearch && !hasServerSearchResultsRef.current))) {
            setOrders(recentOrders);
        }
    }, [recentOrders, isSearching, searchQuery, autoServerSearch]);

    // Keep a stable ref to recentOrders for fallback without re-triggering Firestore query
    const recentOrdersRef = useRef(recentOrders);
    useEffect(() => {
        recentOrdersRef.current = recentOrders;
    }, [recentOrders]);

    // Hydrate full order search index in background (0 reads on Warm Cache, monthly chunks on Cold Start)
    useEffect(() => {
        if (!enableFullSearchIndex) return;
        hydrateOrderSearchIndex().catch(() => {});
    }, [enableFullSearchIndex]);

    const mergeIndexMatchesWithRecent = useCallback((indexMatches) => {
        const byId = new Map();
        // Prefer full recent orders over lightweight index stubs
        for (const o of recentOrdersRef.current || []) {
            const key = o.id || o.orderId;
            if (key) byId.set(key, o);
        }
        for (const stub of indexMatches || []) {
            const key = stub.id || stub.orderId;
            if (key && !byId.has(key)) {
                byId.set(key, stub);
            }
        }
        return Array.from(byId.values());
    }, []);

    const runSearchQuery = useCallback(async (rawTerm, forceServer = false) => {
        const trimmedQuery = String(rawTerm || '').trim();
        if (!trimmedQuery || trimmedQuery.length < 2) {
            hasServerSearchResultsRef.current = false;
            setIsSearching(false);
            setOrders(recentOrdersRef.current);
            return;
        }
        setIsSearching(true);
        try {
            if (enableFullSearchIndex) {
                await hydrateOrderSearchIndex({ forceCheck: forceServer });
                const indexMatches = searchOrdersInLocalIndex(trimmedQuery);
                if (indexMatches.length > 0) {
                    hasServerSearchResultsRef.current = true;
                    setOrders(mergeIndexMatchesWithRecent(indexMatches));
                    return;
                }
            }
            const searchResults = await billingQueryService.searchOrders(trimmedQuery, { forceServer });
            if (searchResults) {
                hasServerSearchResultsRef.current = true;
                setOrders(searchResults);
            } else {
                hasServerSearchResultsRef.current = false;
                setOrders(recentOrdersRef.current);
            }
        } finally {
            setIsSearching(false);
        }
    }, [enableFullSearchIndex, mergeIndexMatchesWithRecent]);

    // Debounced search:
    // - If enableFullSearchIndex is true (e.g. /billing-v2), search ALL orders in local IndexedDB index immediately (0 Reads)
    // - Otherwise, if autoServerSearch is false, filter recentOrders locally until Enter
    useEffect(() => {
        const trimmedQuery = (searchQuery || '').trim();
        if (!trimmedQuery || trimmedQuery.length < 2) {
            hasServerSearchResultsRef.current = false;
            setIsSearching(false);
            setOrders(recentOrdersRef.current); 
            return;
        }

        if (enableFullSearchIndex) {
            let isCancelled = false;
            const runLocalIndexSearch = async () => {
                if (getOrderSearchIndexCount() === 0) {
                    setIsSearching(true);
                    await hydrateOrderSearchIndex();
                    if (isCancelled) return;
                    setIsSearching(false);
                }
                const indexMatches = searchOrdersInLocalIndex(trimmedQuery);
                if (isCancelled) return;
                const merged = mergeIndexMatchesWithRecent(indexMatches);
                hasServerSearchResultsRef.current = indexMatches.length > 0;
                setOrders(merged);

                // Auto 1-Read Smart Lookup: if user typed 3-5 digits (e.g. "0634") or partial/full DH-XX-XXXX
                // and the exact receipt is missing from local cache, fetch that single doc directly and auto-heal index.
                const candidateId = resolveCandidateReceiptId(trimmedQuery);
                const alreadyInResults = candidateId && merged.some(
                    (o) => String(o.orderId || o.id || '').toUpperCase() === candidateId
                );
                if (candidateId && !alreadyInResults && !probedMissingReceiptIds.has(candidateId)) {
                    const directOrder = await fetchFullOrderById(candidateId);
                    if (isCancelled) return;
                    const stat = String(directOrder?.orderStatus || directOrder?.status || '').toLowerCase();
                    if (directOrder && stat !== 'superseded') {
                        upsertOrderInSearchIndex(directOrder, candidateId).catch(() => {});
                        hasServerSearchResultsRef.current = true;
                        setOrders(mergeOrderIntoList(merged, directOrder));
                    } else {
                        probedMissingReceiptIds.add(candidateId);
                    }
                }
            };
            const timer = setTimeout(runLocalIndexSearch, 180);
            return () => {
                isCancelled = true;
                clearTimeout(timer);
            };
        }

        if (!autoServerSearch) {
            hasServerSearchResultsRef.current = false;
            setIsSearching(false);
            setOrders(recentOrdersRef.current);
            return;
        }

        let isCancelled = false;
        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const searchResults = await billingQueryService.searchOrders(trimmedQuery, { forceServer: false });
                if (!isCancelled) {
                    if (searchResults) setOrders(searchResults);
                    else setOrders(recentOrdersRef.current);
                }
            } catch (err) {
                console.warn('[useBillingOrders] Search error:', err);
                if (!isCancelled) {
                    setOrders(recentOrdersRef.current);
                }
            } finally {
                if (!isCancelled) {
                    setIsSearching(false);
                }
            }
        }, 450);

        return () => {
            isCancelled = true;
            clearTimeout(timer);
        };
    }, [searchQuery, autoServerSearch, enableFullSearchIndex, mergeIndexMatchesWithRecent]);

    const triggerServerSearch = useCallback((overrideQuery) => {
        const target = typeof overrideQuery === 'string' ? overrideQuery : searchQuery;
        return runSearchQuery(target, true);
    }, [runSearchQuery, searchQuery]);

    // Memoize enriched orders to avoid rebuilding objects on every UI re-render
    const enrichedOrders = useMemo(() => {
        return (orders || []).map((order) => {
            const key = order.orderId || order.id;
            const svc = enableServiceTodos
                ? (serviceMap[key] || serviceMap[order.id] || serviceMap[order.orderId] || {})
                : {};
            const staffNickname = getStaffNickname(order, staffMap);
            return {
                ...order,
                staffNickname,
                hasPendingClaim: order.hasPendingClaim || svc.hasPendingClaim || false,
                hasPendingExchange: order.hasPendingExchange || svc.hasPendingExchange || false,
                hasPendingReturn: order.hasPendingReturn || svc.hasPendingReturn || false,
                hasPendingTax: order.hasPendingTax || svc.hasPendingTax || false
            };
        });
    }, [orders, serviceMap, staffMap, enableServiceTodos]);

    // Memoized date-scoped orders (ensures tab counts match the selected dateRange even when riding the 50-order singleton)
    // When actively searching (>= 2 chars), bypass dateRange so historical search results are never hidden by 'today' preset
    const dateScopedOrders = useMemo(() => {
        if ((searchQuery || '').trim().length >= 2) return enrichedOrders;
        if (!dateRange.start && !dateRange.end) return enrichedOrders;
        const startMs = dateRange.start ? parseLocalDateBoundary(dateRange.start, false) : null;
        const endMs = dateRange.end ? parseLocalDateBoundary(dateRange.end, true) : null;

        const byId = new Map();
        for (const o of enrichedOrders) {
            if (!o) continue;
            const key = o.id || o.orderId;
            if (key) byId.set(key, o);
        }

        // Supplement with live singleton cache and local search index (0 Reads) so cross-day edited receiptDate orders always appear
        const supplementalSources = [
            ...(Array.isArray(singletonOrders) ? singletonOrders : []),
            ...(enableFullSearchIndex ? getOrdersByReceiptDateRangeFromLocalIndex(dateRange.start, dateRange.end) : [])
        ];
        for (const rawOrder of supplementalSources) {
            if (!rawOrder) continue;
            const key = rawOrder.id || rawOrder.orderId;
            if (!key || byId.has(key)) continue;
            const svc = enableServiceTodos
                ? (serviceMap[key] || serviceMap[rawOrder.id] || serviceMap[rawOrder.orderId] || {})
                : {};
            byId.set(key, {
                ...rawOrder,
                staffNickname: getStaffNickname(rawOrder, staffMap),
                hasPendingClaim: rawOrder.hasPendingClaim || svc.hasPendingClaim || false,
                hasPendingExchange: rawOrder.hasPendingExchange || svc.hasPendingExchange || false,
                hasPendingReturn: rawOrder.hasPendingReturn || svc.hasPendingReturn || false,
                hasPendingTax: rawOrder.hasPendingTax || svc.hasPendingTax || false
            });
        }

        return Array.from(byId.values()).filter((o) => {
            const orderMs = getOrderEffectiveDateMs(o);
            if (!orderMs) return false;
            if (startMs !== null && orderMs < startMs) return false;
            if (endMs !== null && orderMs > endMs) return false;
            return true;
        });
    }, [enrichedOrders, dateRange.start, dateRange.end, searchQuery, enableFullSearchIndex, enableServiceTodos, serviceMap, staffMap]);

    // Memoized derived filtered & sorted orders
    const filteredOrders = useMemo(() => {
        const searchTarget = (searchQuery || '').toLowerCase().trim();

        return dateScopedOrders.filter(o => {
            const stat = (o.orderStatus || o.status || '').toLowerCase();
            if (stat === 'superseded') return false;
            const payStat = (o.paymentStatus || '').toLowerCase();
            const hasTracking = Boolean(o.trackingNumber || o.trackingNo || o.shippingTracking);

            const isCancelled = stat === 'cancelled' || stat === 'void';
            const isPaidOrCompleted = !isCancelled && (
                stat === 'paid' ||
                stat === 'completed' ||
                stat === 'approved' ||
                stat === 'shipped' ||
                payStat === 'paid' ||
                hasTracking
            );
            const isDraftOrPending = !isCancelled && !isPaidOrCompleted;

            const matchesFilter = filter === 'All' || 
                (filter === 'Paid' && isPaidOrCompleted) || 
                (filter === 'Draft' && isDraftOrPending) ||
                (filter === 'Cancelled' && isCancelled);
            if (!matchesFilter) return false;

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
                                  formatReceiptDateSearchTokens(
                                      typeof (o.receiptDate || o.date) === 'string' ? String(o.receiptDate || o.date).trim() : ''
                                  ).toLowerCase().includes(searchTarget) ||
                                  String(o.itemKeywords || '').toLowerCase().includes(searchTarget) ||
                                  (Array.isArray(o.itemSkus) && o.itemSkus.some(s => String(s || '').toLowerCase().includes(searchTarget))) ||
                                  (Array.isArray(o.items) && o.items.some(item => 
                                      String(item.sku || item.productCode || item.code || '').toLowerCase().includes(searchTarget) ||
                                      String(item.name || item.productName || item.title || '').toLowerCase().includes(searchTarget) ||
                                      String(item.model || item.brand || '').toLowerCase().includes(searchTarget) ||
                                      String(item.sn || item.serialNumber || '').toLowerCase().includes(searchTarget)
                                  ));
            return matchesSearch;
        }).sort((a, b) => getOrderCreatedMs(b) - getOrderCreatedMs(a));
    }, [dateScopedOrders, filter, searchQuery]);

    const refreshOrders = useCallback(async () => {
        setLoading(true);
        try {
            if (useSingletonFeed) {
                ensureSingletonOrdersFeed(true);
            } else {
                pageCacheRef.current.clear();
                setCurrentPage(1);
                setRefreshNonce((n) => n + 1);
            }
        } catch (e) {
            console.warn("Manual refresh warning:", e);
            setLoading(false);
        }
    }, [useSingletonFeed]);

    const goToNextPage = useCallback(() => {
        if (!isDatePaginated || !hasNextPage || loading) return;
        setCurrentPage((p) => p + 1);
    }, [isDatePaginated, hasNextPage, loading]);

    const goToPrevPage = useCallback(() => {
        if (!isDatePaginated || currentPage <= 1 || loading) return;
        setCurrentPage((p) => Math.max(1, p - 1));
    }, [isDatePaginated, currentPage, loading]);

    const upsertOrderLocally = useCallback((updatedOrder) => {
        if (!updatedOrder) return;
        const targetId = updatedOrder.orderId || updatedOrder.id;
        if (!targetId) return;

        if (Array.isArray(singletonOrders)) {
            const nextSingleton = mergeOrderIntoList(singletonOrders, updatedOrder);
            singletonOrders = nextSingleton;
            writeCachedOrders(nextSingleton);
            singletonOrderListeners.forEach((cb) => cb(nextSingleton));
        } else {
            const { orders: cached } = readCachedOrders();
            if (Array.isArray(cached) && cached.length > 0) {
                writeCachedOrders(mergeOrderIntoList(cached, updatedOrder));
            }
        }

        setRecentOrders((prev) => mergeOrderIntoList(prev, updatedOrder));
        setOrders((prev) => mergeOrderIntoList(prev, updatedOrder));
    }, []);

    return {
        orders: enrichedOrders,
        dateScopedOrders,
        filteredOrders,
        rawOrdersCount: recentOrders.length,
        loading,
        isSearching,
        filter,
        setFilter,
        searchQuery,
        setSearchQuery,
        triggerServerSearch,
        limitAmount,
        setLimitAmount,
        dateRange,
        setDateRange,
        currentPage,
        hasNextPage,
        isDatePaginated,
        goToNextPage,
        goToPrevPage,
        refreshOrders,
        upsertOrderLocally
    };
}

