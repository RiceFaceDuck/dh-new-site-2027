import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchTopSkuSales30Days } from '../../../firebase/overviewSalesService';

/**
 * Custom Hook จัดการข้อมูลและตัวกรองของวิดเจ็ต Top 20 SKU ขายดี 30 วันล่าสุด
 */
export const useTopSkuSales = () => {
  const [rawItems, setRawItems] = useState([]);
  const [orderCount, setOrderCount] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('qty'); // 'qty' | 'revenue'
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTopSkuSales30Days({ forceRefresh });
      setRawItems(Array.isArray(result?.items) ? result.items : []);
      setOrderCount(Number(result?.orderCount || 0));
      setUpdatedAt(result?.updatedAt || Date.now());
    } catch (err) {
      console.error('🔥 Error loading Top 20 SKU sales:', err);
      setError(err?.message || 'ไม่สามารถโหลดข้อมูลยอดขายได้');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const items = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const sorted = [...rawItems].sort((a, b) => b[sortBy] - a[sortBy]);
    const ranked = sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
    if (!q) return ranked;
    return ranked.filter(
      (item) =>
        String(item.sku || '').toLowerCase().includes(q) ||
        String(item.name || '').toLowerCase().includes(q)
    );
  }, [rawItems, sortBy, searchTerm]);

  const maxMetric = useMemo(() => {
    if (rawItems.length === 0) return 1;
    return Math.max(...rawItems.map((item) => Number(item[sortBy] || 0)), 1);
  }, [rawItems, sortBy]);

  return {
    items,
    totalCount: rawItems.length,
    orderCount,
    updatedAt,
    loading,
    error,
    sortBy,
    setSortBy,
    searchTerm,
    setSearchTerm,
    maxMetric,
    refresh: () => loadData(true),
  };
};
