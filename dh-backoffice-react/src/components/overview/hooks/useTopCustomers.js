import { useState, useMemo, useCallback } from 'react';
import { useCustomerData } from '../../../pages/Customers/hooks/useCustomerData';

const METRIC_KEY_MAP = {
  sales30d: 'sales30Days',
  bills30d: 'orderCount30Days',
  points: 'creditPoints',
};

const toSafeNumber = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
};

const resolveDisplayName = (c) => {
  if (c.storeName) return c.storeName;
  if (c.displayName) return c.displayName;
  if (c.accountName) return c.accountName;
  if (c.firstName) return `${c.firstName} ${c.lastName || ''}`.trim();
  if (c.email) return c.email.split('@')[0];
  if (c.phone || c.phoneNumber) return c.phone || c.phoneNumber;
  return 'Unknown Account';
};

/**
 * Custom Hook ดึงสถิติ Top 20 ลูกค้า จาก Pipeline เดียวกับหน้า /customers
 * แชร์แคช dh_customers_data_cache_v11 และ catalogs/customers_active_30d (0 Read เมื่อแคชยังสด)
 */
export const useTopCustomers = () => {
  const {
    customers,
    loading,
    isRefreshing,
    fetchCustomers,
  } = useCustomerData({
    enableActiveStats: true,
    enableFocusRefresh: false,
    deltaThrottleMs: 5 * 60 * 1000,
  });

  const [activeTab, setActiveTab] = useState('sales30d');
  const [searchTerm, setSearchTerm] = useState('');

  const normalizedCustomers = useMemo(() => {
    if (!Array.isArray(customers)) return [];
    return customers.map((c) => ({
      id: c.id || c.uid,
      displayName: resolveDisplayName(c),
      displayCode:
        c.accountId ||
        c.customerCode ||
        c.id?.substring(0, 8)?.toUpperCase() ||
        '-',
      phone: c.phone || c.phoneNumber || '',
      sales30Days: toSafeNumber(
        c.sales30Days !== undefined
          ? c.sales30Days
          : c.stats?.sales30Days || c.stats?.monthlySales || 0
      ),
      orderCount30Days: toSafeNumber(
        c.orderCount30Days !== undefined
          ? c.orderCount30Days
          : c.stats?.orderCount30Days || 0
      ),
      creditPoints: toSafeNumber(
        c.totalAccumulatedPoints ||
          c.creditPoints ||
          c.stats?.totalAccumulatedPoints ||
          0
      ),
    }));
  }, [customers]);

  const metricKey = METRIC_KEY_MAP[activeTab] || 'sales30Days';

  const top20 = useMemo(() => {
    return normalizedCustomers
      .filter((item) => item[metricKey] > 0)
      .sort((a, b) => {
        const diff = b[metricKey] - a[metricKey];
        if (diff !== 0) return diff;
        const salesDiff = b.sales30Days - a.sales30Days;
        if (salesDiff !== 0) return salesDiff;
        return b.creditPoints - a.creditPoints;
      })
      .slice(0, 20)
      .map((item, idx) => ({
        ...item,
        rank: idx + 1,
      }));
  }, [normalizedCustomers, metricKey]);

  const items = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return top20;
    return top20.filter(
      (item) =>
        item.displayName.toLowerCase().includes(query) ||
        item.displayCode.toLowerCase().includes(query) ||
        String(item.phone).toLowerCase().includes(query)
    );
  }, [top20, searchTerm]);

  const maxMetric = useMemo(() => {
    if (top20.length === 0) return 1;
    return Math.max(1, ...top20.map((item) => item[metricKey] || 0));
  }, [top20, metricKey]);

  const refresh = useCallback(() => {
    fetchCustomers(false);
  }, [fetchCustomers]);

  return {
    items,
    totalCount: top20.length,
    loading: loading || isRefreshing,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    maxMetric,
    refresh,
  };
};
