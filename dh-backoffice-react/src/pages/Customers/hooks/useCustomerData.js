import { useState, useEffect, useCallback, useRef } from 'react';
import {
  CUSTOMER_CACHE_KEY,
  readCachedCustomers,
  writeCachedCustomers,
  clearCachedCustomers,
  fetchCustomerDirectoryChunkWithMeta,
  fetchCustomersFromFirestore,
  filterAndSortCustomers,
  applyActiveStatsDelta,
  reconcileCustomerLastOrderDates
} from '../services/customerCacheService';
import { fetchActiveCustomerStats, clearCustomerStatsCache } from '../services/customerOrderStatsService';
import { clearCustomerAdsCache } from '../services/customerSearchService';

export const useCustomerData = (options = {}) => {
  const {
    enableActiveStats = true,
    enableFocusRefresh = true,
    enableOrderReconcileOnRefresh = true,
    deltaThrottleMs = 0
  } = options || {};
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncingDelta, setIsSyncingDelta] = useState(false);
  const lastActiveCheckRef = useRef(0);
  const isCheckingActiveRef = useRef(false);
  const isSyncingDeltaRef = useRef(false);

  const CACHE_KEY = CUSTOMER_CACHE_KEY;

  // 🎯 อัปเดตข้อมูลสถิติบิลล่าสุดและ 30D Paid Out ของกลุ่มลูกค้าในหน้าปัจจุบัน
  const enrichCustomersWithOrderStats = useCallback((orderStatsMap) => {
    if (!orderStatsMap || Object.keys(orderStatsMap).length === 0) return;

    setCustomers(prev => {
      const { updatedList, isChanged } = applyActiveStatsDelta(prev, orderStatsMap);
      if (isChanged) {
        writeCachedCustomers(updatedList, null, { advanceSyncTime: false });
        return updatedList;
      }
      return prev;
    });
  }, []);

  // ⚡ ตรวจสอบและอัปเดตสถิติบิล 30 วันจาก catalogs/customers_active_30d แบบ 0-1 Read
  const validateAndRefreshActiveStats = useCallback(async (force = false) => {
    if (!enableActiveStats && !force) return;
    const now = Date.now();
    if (isCheckingActiveRef.current) return;
    if (!force && lastActiveCheckRef.current > 0 && now - lastActiveCheckRef.current < 30000) return; // 30s throttle

    lastActiveCheckRef.current = now;
    isCheckingActiveRef.current = true;

    try {
      const { hasChanges, customersMap } = await fetchActiveCustomerStats(force);
      if (!customersMap || Object.keys(customersMap).length === 0) return;

      setCustomers(prev => {
        const { updatedList, isChanged } = applyActiveStatsDelta(prev, customersMap, true);
        if (isChanged) {
          writeCachedCustomers(updatedList, null, { advanceSyncTime: false });
          return updatedList;
        }
        return prev;
      });
    } catch (err) {
      console.warn("⚠️ [useCustomerData] Auto-refresh active stats warning:", err);
    } finally {
      isCheckingActiveRef.current = false;
    }
  }, [enableActiveStats]);

  // 🚀 โฟลว์หลักการดึงข้อมูลลูกค้า (Cold-Start Directory -> Bounded Delta Query)
  const fetchCustomers = useCallback(async (useCache = true) => {
    if (!useCache) {
      setIsRefreshing(true);
      clearCachedCustomers();
      clearCustomerStatsCache();
      clearCustomerAdsCache();
    }

    try {
      let cachedUsers = [];
      let lastSync = 0;

      // 1. อ่านแคชจาก SessionStorage / LocalStorage ก่อนเพื่อแสดงผลแบบ Instant (0 Read)
      if (useCache) {
        const cached = await readCachedCustomers();
        cachedUsers = cached?.cachedUsers || [];
        lastSync = cached?.lastSync || 0;

        if (cachedUsers.length > 0) {
          setCustomers(filterAndSortCustomers(cachedUsers));
          setLoading(false);
        }
      }

      let currentUsers = cachedUsers;
      let loadedFromDirectory = false;

      // 2. Cold Start: ถ้าไม่มีแคชในเครื่อง หรือผู้ใช้สั่งรีเฟรช ให้ดึงจาก catalogs/customers_directory (1 Read ครบ 100% รายการ)
      if (currentUsers.length === 0 || !useCache) {
        const dirMeta = await fetchCustomerDirectoryChunkWithMeta();
        if (dirMeta?.customers && dirMeta.customers.length > 0) {
          currentUsers = dirMeta.customers;
          const sorted = filterAndSortCustomers(dirMeta.customers);
          setCustomers(sorted);
          const anchorMs =
            dirMeta.generatedAtMs > 0
              ? dirMeta.generatedAtMs
              : Math.max(0, Date.now() - 24 * 60 * 60 * 1000);
          writeCachedCustomers(sorted, anchorMs, { advanceSyncTime: true, syncTimeMs: anchorMs });
          lastSync = anchorMs;
          loadedFromDirectory = true;
          setLoading(false);
        }
      }

      // 3. Bounded Delta Fetch: ตรวจสอบข้อมูลที่มีการเปลี่ยนแปลงล่าสุดจาก users collection
      // ถ้า lastSync > 0 จะคิวรีเฉพาะ updatedAt > lastSync - buffer (0-3 Reads)
      // 🛡️ Throttle Guard: หากเพิ่งซิงก์ไม่เกิน deltaThrottleMs (เช่น โหมดฟอร์ม POS 5 นาที) ให้ข้ามไปเลย (0 Reads)
      const isDeltaFresh =
        useCache &&
        !loadedFromDirectory &&
        deltaThrottleMs > 0 &&
        lastSync > 0 &&
        Date.now() - lastSync < deltaThrottleMs;

      if (currentUsers.length > 0 && lastSync > 0 && !isDeltaFresh) {
        const { updatedUsers, hasChanges } = await fetchCustomersFromFirestore(lastSync, currentUsers);
        if (hasChanges && updatedUsers && updatedUsers.length > 0) {
          const sorted = filterAndSortCustomers(updatedUsers);
          setCustomers(sorted);
          writeCachedCustomers(sorted, null, { advanceSyncTime: true });
        } else {
          // 🛡️ Sliding Window Keeper: Always advance lastSync timestamp to prevent stale query window expansion
          writeCachedCustomers(currentUsers, null, { advanceSyncTime: true });
        }
      } else if (currentUsers.length === 0) {
        // Fallback กรณีไม่มีทั้งแคชและ directory chunk
        const { updatedUsers } = await fetchCustomersFromFirestore(0, []);
        if (updatedUsers && updatedUsers.length > 0) {
          const sorted = filterAndSortCustomers(updatedUsers);
          setCustomers(sorted);
          writeCachedCustomers(sorted, null, { advanceSyncTime: true });
        }
      }

      // 4. On Manual Refresh: Run non-blocking historical order reconciliation if enabled (Customers page only)
      if (!useCache && enableOrderReconcileOnRefresh) {
        reconcileCustomerLastOrderDates().then(res => {
          if (res?.updatedCount > 0) {
            console.log(`🎉 [Reconcile] Updated ${res.updatedCount} customer last order dates from orders collection`);
            readCachedCustomers().then(({ cachedUsers }) => {
              if (cachedUsers && cachedUsers.length > 0) {
                setCustomers(filterAndSortCustomers(cachedUsers));
              }
            });
          }
        }).catch(err => console.warn("Background order reconciliation notice:", err));
      }

      if (enableActiveStats) {
        validateAndRefreshActiveStats(!useCache);
      }
    } catch (error) {
      console.error("Error fetching customers from DB:", error);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [validateAndRefreshActiveStats, deltaThrottleMs, enableActiveStats, enableOrderReconcileOnRefresh]);

  // ⚡ Lightweight Delta Sync (0-5 Reads, no full directory wipe, no 500-read order scan)
  const syncCustomersDelta = useCallback(async (minIntervalMs = 0) => {
    if (isSyncingDeltaRef.current) return { hasChanges: false, skipped: true };
    isSyncingDeltaRef.current = true;
    setIsSyncingDelta(true);
    try {
      const { cachedUsers, lastSync } = await readCachedCustomers();
      if (!Array.isArray(cachedUsers) || cachedUsers.length === 0) {
        await fetchCustomers(true);
        return { hasChanges: true };
      }
      if (minIntervalMs > 0 && lastSync > 0 && Date.now() - lastSync < minIntervalMs) {
        return { hasChanges: false, skipped: true };
      }
      const { updatedUsers, hasChanges } = await fetchCustomersFromFirestore(lastSync, cachedUsers);
      if (hasChanges && Array.isArray(updatedUsers) && updatedUsers.length > 0) {
        const sorted = filterAndSortCustomers(updatedUsers);
        setCustomers(sorted);
        writeCachedCustomers(sorted, null, { advanceSyncTime: true });
        return { hasChanges: true };
      }
      writeCachedCustomers(cachedUsers, null, { advanceSyncTime: true });
      return { hasChanges: false };
    } catch (err) {
      console.warn("⚠️ [useCustomerData] Delta sync warning:", err);
      return { hasChanges: false, error: err?.message };
    } finally {
      isSyncingDeltaRef.current = false;
      setIsSyncingDelta(false);
    }
  }, [fetchCustomers]);

  useEffect(() => {
    fetchCustomers(true);
  }, [fetchCustomers]);

  // 🔄 ตรวจสอบเมื่อสลับแท็บบราวเซอร์ (Visibility Change / Focus)
  useEffect(() => {
    if (!enableFocusRefresh || !enableActiveStats) return;
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      validateAndRefreshActiveStats(false);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('focus', handleVisibility);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('focus', handleVisibility);
      }
    };
  }, [validateAndRefreshActiveStats, enableFocusRefresh, enableActiveStats]);

  return {
    customers,
    setCustomers,
    loading,
    isRefreshing,
    isSyncingDelta,
    fetchCustomers,
    syncCustomersDelta,
    validateAndRefreshActiveStats,
    enrichCustomersWithOrderStats,
    CACHE_KEY
  };
};