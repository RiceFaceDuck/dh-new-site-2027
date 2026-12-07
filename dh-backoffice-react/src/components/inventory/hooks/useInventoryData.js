import { useState, useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { inventoryService } from '../../../firebase/inventoryService';
import { categoryService } from '../../../firebase/categoryService';
import { catalogHydrationService } from '../../../firebase/catalogHydrationService';

export default function useInventoryData(PAGE_LIMIT = 50) {
  const queryClient = useQueryClient();
  const [loadingMore, setLoadingMore] = useState(false);
  const forceRefreshRef = useRef(false);
  const bypassShardsRef = useRef(false);

  const { data, isLoading: loading, refetch } = useQuery({
    queryKey: ['inventoryInitial', PAGE_LIMIT],
    queryFn: async () => {
      const isForce = forceRefreshRef.current;
      const bypassShards = bypassShardsRef.current;
      forceRefreshRef.current = false;
      bypassShardsRef.current = false;

      // 🚀 Zero-Read Optimization: Hydrate catalog from 3-Tier Cache (0-8 Reads for all items)
      // Eliminates redundant direct collection reads on cold start, while supporting instant force-refresh
      const catalogPromise = (isForce || bypassShards)
        ? catalogHydrationService.hydrateCatalog({ forceRefresh: isForce, bypassShards })
        : catalogHydrationService.hydrateCatalog();

      const [settingsResult, catalogResult, categoriesResult] = await Promise.all([
        inventoryService.getInventorySettings(),
        catalogPromise.catch(() => ({ products: [] })),
        categoryService.getAllCategories()
      ]);

      let rawProducts = catalogResult?.products || [];
      // Graceful Fallback: Only issue paginated direct query if catalog cache is completely empty
      if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
        const fallbackRes = await inventoryService.getPaginatedProducts(PAGE_LIMIT);
        rawProducts = fallbackRes.products || [];
      }
      // Warm IndexedDB stats snapshot once (at most 1 read on cold start), then hydrate all 4 periods at 0 extra reads
      const stats30 = await inventoryService.fetchProductStats(rawProducts, '30');
      const [stats7, stats90, stats365] = await Promise.all(
        ['7', '90', '365'].map((period) => inventoryService.fetchProductStats(rawProducts, period))
      );

      const emptyStats = { stockIn: 0, sales: 0, claim: 0, adjustment: 0 };
      const productsWithStats = rawProducts.map(p => {
        const s7 = stats7[p.sku] || emptyStats;
        const s30 = stats30[p.sku] || emptyStats;
        const s90 = stats90[p.sku] || emptyStats;
        const s365 = stats365[p.sku] || emptyStats;

        // 🛡️ Preserve authentic product adjustments (e.g. from live stock-take / Excel import) over static snapshot
        const liveAdj30 = p.adjustmentHistory?.['30'] ?? p.adjustment30D;
        const finalAdj30 = (liveAdj30 !== undefined && !isNaN(Number(liveAdj30))) ? Number(liveAdj30) : s30.adjustment;

        return {
          ...p,
          stockInHistory: { ...p.stockInHistory, '7': s7.stockIn, '30': s30.stockIn, '90': s90.stockIn, '365': s365.stockIn },
          salesHistory: { ...p.salesHistory, '7': s7.sales, '30': s30.sales, '90': s90.sales, '365': s365.sales },
          claimHistory: { ...p.claimHistory, '7': s7.claim, '30': s30.claim, '90': s90.claim, '365': s365.claim },
          adjustmentHistory: { ...p.adjustmentHistory, '7': s7.adjustment, '30': finalAdj30, '90': s90.adjustment, '365': s365.adjustment }
        };
      });
      
      // Deduplicate strictly by name to avoid UI duplicates
      const uniqueData = Array.from(new Map(categoriesResult.map(item => [
        (item.name || '').trim().toLowerCase(), 
        item
      ])).values());
      
      return {
        globalBufferStock: settingsResult.defaultBufferStock !== undefined ? settingsResult.defaultBufferStock : 2,
        products: productsWithStats,
        categories: uniqueData,
        lastVisibleDoc: null,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 mins for instant loads
  });

  const loadMore = async () => {
    if (!data?.lastVisibleDoc || loadingMore || !data?.hasMore) return;
    setLoadingMore(true);
    
    try {
      const { products: newProducts, lastDoc } = await inventoryService.getPaginatedProducts(PAGE_LIMIT, data.lastVisibleDoc);
      
      // Update cache directly
      queryClient.setQueryData(['inventoryInitial', PAGE_LIMIT], (old) => {
        if (!old) return old;
        return {
          ...old,
          products: [...old.products, ...newProducts],
          lastVisibleDoc: lastDoc,
          hasMore: newProducts.length === PAGE_LIMIT
        };
      });
    } catch (error) {
      console.error("Error loading more products:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  const updateProductInState = (productData, isEdit) => {
    queryClient.setQueryData(['inventoryInitial', PAGE_LIMIT], (old) => {
      if (!old) return old;
      let newProducts;
      if (isEdit) {
        newProducts = old.products.map(p => p.sku === productData.sku ? productData : p);
      } else {
        newProducts = [productData, ...old.products];
      }
      return { ...old, products: newProducts };
    });
  };

  const fetchInitialProducts = useCallback(async (options = {}) => {
    const isForce = options === true || !!options?.forceRefresh;
    const bypassShards = !!options?.bypassShards;
    if (isForce || bypassShards) {
      forceRefreshRef.current = isForce;
      bypassShardsRef.current = bypassShards;
      await catalogHydrationService.clearCatalogCache();
    }
    return refetch();
  }, [refetch]);

  return {
    products: data?.products || [],
    categories: data?.categories || [],
    loading,
    loadingMore,
    globalBufferStock: data?.globalBufferStock ?? 2,
    hasMore: data?.hasMore || false,
    loadMore,
    fetchInitialProducts,
    updateProductInState
  };
}
