import { collection, onSnapshot, query, orderBy, limit, startAfter, getDocs, where, Timestamp, doc, getDoc } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { readCachedOrders } from './orderCacheService';

const getOrdersColRef = () => collection(db, getCollectionPath('orders'));

const isShortDateWindow = (dateRange, maxDays = 7) => {
  if (!dateRange?.start || !dateRange?.end) return false;
  const start = new Date(dateRange.start);
  const end = new Date(dateRange.end);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
  const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= maxDays;
};

const mergeAndDedupeOrders = (primaryList = [], secondaryList = []) => {
  const byId = new Map();
  for (const item of primaryList) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of secondaryList) {
    if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
  }
  return Array.from(byId.values());
};

export const billingQueryService = {
  /**
   * Single-field range query on `receiptDate` (YYYY-MM-DD) — requires no composite index.
   * Used on short date windows (<= 7 days) so bills whose `receiptDate` was edited across days are never missed.
   */
  fetchOrdersByReceiptDateRange: async (dateRange, maxLimit = 100) => {
    try {
      if (!dateRange?.start && !dateRange?.end) return [];
      const qArgs = [getOrdersColRef()];
      if (dateRange.start) {
        qArgs.push(where('receiptDate', '>=', String(dateRange.start).trim()));
      }
      if (dateRange.end) {
        qArgs.push(where('receiptDate', '<=', String(dateRange.end).trim()));
      }
      qArgs.push(limit(maxLimit));
      const snap = await getDocs(query(...qArgs));
      return snap.docs
        .map((d) => {
          const data = d.data();
          delete data.id;
          return { ...data, id: d.id };
        })
        .filter((o) => String(o.orderStatus || o.status || '').toLowerCase() !== 'superseded');
    } catch (error) {
      console.warn('fetchOrdersByReceiptDateRange warning:', error);
      return [];
    }
  },

  subscribeRecentOrders: (maxLimit = 100, dateRange = null, callback) => {
    let qArgs = [getOrdersColRef()];
    
    if (dateRange?.start) {
      const start = new Date(dateRange.start); 
      start.setHours(0, 0, 0, 0);
      qArgs.push(where('createdAt', '>=', Timestamp.fromDate(start)));
    }
    if (dateRange?.end) {
      const end = new Date(dateRange.end); 
      end.setHours(23, 59, 59, 999);
      qArgs.push(where('createdAt', '<=', Timestamp.fromDate(end)));
    }
    
    qArgs.push(orderBy('createdAt', 'desc'));
    qArgs.push(limit(maxLimit));

    const q = query(...qArgs);
    const shouldIncludeReceiptDate = isShortDateWindow(dateRange, 7);
    let receiptDateFallback = [];
    let isCancelled = false;

    if (shouldIncludeReceiptDate) {
      billingQueryService.fetchOrdersByReceiptDateRange(dateRange, maxLimit).then((extra) => {
        if (isCancelled) return;
        receiptDateFallback = extra || [];
      });
    }

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const orders = snapshot.docs.map(doc => {
        const data = doc.data();
        delete data.id; // Ensure we don't accidentally keep a null/invalid id from data
        return { ...data, id: doc.id };
      });
      if (shouldIncludeReceiptDate) {
        if (receiptDateFallback.length === 0) {
          receiptDateFallback = await billingQueryService.fetchOrdersByReceiptDateRange(dateRange, maxLimit);
          if (isCancelled) return;
        }
        if (callback) callback(mergeAndDedupeOrders(orders, receiptDateFallback));
        return;
      }
      if (callback) callback(orders);
    }, (error) => {
      console.error("subscribeRecentOrders Error:", error);
      if (callback) callback([]); // Send empty array on error to clear loading state and prevent stuck UI
    });

    return () => {
      isCancelled = true;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  },

  /**
   * Cursor-based paginated fetch (limit + 1 probe for exact hasMore)
   * Keeps Firestore reads strictly bounded to pageSize (+1) per page.
   */
  fetchOrdersPage: async ({ pageSize = 100, dateRange = null, cursorDoc = null } = {}) => {
    try {
      const qArgs = [getOrdersColRef()];
      if (dateRange?.start) {
        const start = new Date(dateRange.start);
        start.setHours(0, 0, 0, 0);
        qArgs.push(where('createdAt', '>=', Timestamp.fromDate(start)));
      }
      if (dateRange?.end) {
        const end = new Date(dateRange.end);
        end.setHours(23, 59, 59, 999);
        qArgs.push(where('createdAt', '<=', Timestamp.fromDate(end)));
      }
      qArgs.push(orderBy('createdAt', 'desc'));
      if (cursorDoc) {
        qArgs.push(startAfter(cursorDoc));
      }
      qArgs.push(limit(pageSize + 1));

      const shouldIncludeReceiptDate = !cursorDoc && isShortDateWindow(dateRange, 7);
      const [snapshot, receiptDateOrders] = await Promise.all([
        getDocs(query(...qArgs)),
        shouldIncludeReceiptDate
          ? billingQueryService.fetchOrdersByReceiptDateRange(dateRange, pageSize)
          : Promise.resolve([])
      ]);
      const docs = snapshot.docs;
      const hasMore = docs.length > pageSize;
      const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
      const orders = pageDocs.map((d) => {
        const data = d.data();
        delete data.id;
        return { ...data, id: d.id };
      });
      const mergedOrders = shouldIncludeReceiptDate
        ? mergeAndDedupeOrders(orders, receiptDateOrders)
        : orders;
      const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
      return { orders: mergedOrders, lastDoc, hasMore };
    } catch (error) {
      console.error('fetchOrdersPage Error:', error);
      return { orders: [], lastDoc: null, hasMore: false };
    }
  },

  searchOrders: async (searchTerm, options = {}) => {
    try {
      const { forceServer = false } = options || {};
      if (!searchTerm || searchTerm.trim().length < 2) return [];
      
      const term = searchTerm.trim();
      const termLower = term.toLowerCase();
      const termUpper = term.toUpperCase();
      const isPhone = /^[0-9]+$/.test(term);
      const isOrderNum = termUpper.startsWith('DH-') || termUpper.startsWith('TEMP-');
      
      let results = [];
      const colRef = getOrdersColRef();

      // ⚡ 1. Check in-memory/session cached orders for instant matches (0 Reads)
      const { orders: cached } = readCachedOrders();
      const cachedMatches = (Array.isArray(cached) && cached.length > 0)
        ? cached.filter(o => {
            const inOrderId = String(o.orderId || '').toLowerCase().includes(termLower);
            const inCustomer = String(o.customer?.accountName || '').toLowerCase().includes(termLower) ||
                               String(o.customer?.name || '').toLowerCase().includes(termLower) ||
                               String(o.customer?.displayName || '').toLowerCase().includes(termLower) ||
                               String(o.customer?.firstName || '').toLowerCase().includes(termLower) ||
                               String(o.customer?.lastName || '').toLowerCase().includes(termLower) ||
                               String(o.customer?.phone || '').includes(termLower) ||
                               String(o.customerInfo?.fullName || '').toLowerCase().includes(termLower) ||
                               String(o.customerInfo?.phone || '').includes(termLower) ||
                               String(o.walkInName || '').toLowerCase().includes(termLower) ||
                               String(o.walkInPhone || '').includes(termLower);
            const inStaff = String(o.staffNickname || '').toLowerCase().includes(termLower) ||
                            String(o.createdBy || '').toLowerCase().includes(termLower);
            const inTracking = String(o.trackingNumber || o.trackingNo || o.shippingTracking || '').toLowerCase().includes(termLower);
            const inTax = String(o.taxInvoiceInfo?.taxId || o.taxId || o.companyTaxId || '').toLowerCase().includes(termLower) ||
                          String(o.taxInvoiceInfo?.companyName || '').toLowerCase().includes(termLower);
            const inNotes = String(o.notes || o.remark || o.memo || '').toLowerCase().includes(termLower);
            const inItems = (Array.isArray(o.itemSkus) && o.itemSkus.some(s => String(s).toLowerCase().includes(termLower))) ||
                            (Array.isArray(o.items) && o.items.some(i => 
                              String(i.sku || i.productCode || i.code || '').toLowerCase().includes(termLower) ||
                              String(i.name || i.productName || i.title || '').toLowerCase().includes(termLower) ||
                              String(i.model || i.brand || '').toLowerCase().includes(termLower) ||
                              String(i.sn || i.serialNumber || '').toLowerCase().includes(termLower)
                            ));
            return inOrderId || inCustomer || inStaff || inTracking || inTax || inNotes || inItems;
          })
        : [];

      // 🛡️ Quota Shield: If local cache already has matches and user did not force a deep server search, return immediately (0 Firestore Reads)
      if (!forceServer && cachedMatches.length > 0) {
        return cachedMatches.filter(o => {
          const stat = String(o.orderStatus || o.status || '').toLowerCase();
          return stat !== 'superseded';
        });
      }

      if (isOrderNum) {
        // Avoid querying incomplete order prefixes like "DH-"
        if (termUpper.length >= 6 || forceServer) {
          const q = query(colRef, where('orderId', '==', termUpper), limit(50));
          const snap = await getDocs(q);
          results = snap.docs.map(doc => {
            const data = doc.data();
            delete data.id;
            return { ...data, id: doc.id };
          });
        }
      } else if (isPhone) {
        // Only query Firestore for full/meaningful phone or tracking numbers (>= 8 digits unless forced)
        if (term.length >= 8 || forceServer) {
          const q1 = query(colRef, where('customer.phone', '==', term), limit(50));
          const q2 = query(colRef, where('walkInPhone', '==', term), limit(50));
          const q3 = query(colRef, where('trackingNumber', '==', term), limit(50));

          const [snap1, snap2, snap3] = await Promise.all([getDocs(q1), getDocs(q2), getDocs(q3)]);
          results = [
            ...snap1.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; }),
            ...snap2.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; }),
            ...snap3.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; })
          ];
        }
      } else {
        // Targeted queries
        const queryPromises = [];
        
        // 1. SKU query (Exact uppercase matching in itemSkus array)
        queryPromises.push(
          getDocs(query(colRef, where('itemSkus', 'array-contains', termUpper), limit(50)))
            .then(s => s.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; }))
            .catch(() => [])
        );

        // 2. Customer name exact match
        queryPromises.push(
          getDocs(query(colRef, where('customer.accountName', '==', term), limit(50)))
            .then(s => s.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; }))
            .catch(() => [])
        );

        // 3. Check customer directory cache (v11 with v10 fallback) to resolve partial name to customer UIDs
        let matchedCustomerUids = [];
        if (typeof window !== 'undefined') {
          try {
            const rawCustData =
              window.sessionStorage.getItem('dh_customers_data_cache_v11') ||
              localStorage.getItem('dh_customers_data_cache_v11') ||
              window.sessionStorage.getItem('dh_customers_data_cache_v10') ||
              localStorage.getItem('dh_customers_data_cache_v10');
            if (rawCustData) {
              const parsedCusts = JSON.parse(rawCustData);
              if (Array.isArray(parsedCusts)) {
                matchedCustomerUids = parsedCusts
                  .filter(c => {
                    const name = String(c.storeName || c.accountName || c.displayName || c.name || c.firstName || '').toLowerCase();
                    return name.includes(termLower);
                  })
                  .map(c => c.id || c.uid)
                  .filter(Boolean)
                  .slice(0, 10);
              }
            }
          } catch {
            // Ignore malformed customer cache
          }
        }

        if (matchedCustomerUids.length > 0) {
          queryPromises.push(
            getDocs(query(colRef, where('customer.uid', 'in', matchedCustomerUids), limit(50)))
              .then(s => s.docs.map(d => { const data = d.data(); delete data.id; return { ...data, id: d.id }; }))
              .catch(() => [])
          );
        }

        const queryResults = await Promise.all(queryPromises);
        results = queryResults.flat();
      }

      // Merge Firestore results with local cached matches
      const combined = [...results, ...cachedMatches];
      const uniqueResults = combined
        .filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i)
        .filter(o => {
          const stat = String(o.orderStatus || o.status || '').toLowerCase();
          return stat !== 'superseded';
        });
      return uniqueResults.length > 0 ? uniqueResults : null;
    } catch (error) {
      console.error("🔥 Error searching orders:", error);
      return [];
    }
  },

  getOrderHistory: async (orderId) => {
      try {
          const q = query(
              collection(db, getCollectionPath('history_logs')), 
              where('targetId', '==', orderId), 
              orderBy('timestamp', 'desc'),
              limit(100)
          );
          const snap = await getDocs(q);
          return snap.docs.map(d => {
            const data = d.data();
            delete data.id;
            return { ...data, id: d.id };
          });
      } catch (error) {
          console.error("Error fetching order history:", error);
          return [];
      }
  },

  getOrderById: async (orderId) => {
    try {
      if (!orderId) return null;
      const docRef = doc(db, getCollectionPath('orders'), orderId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        delete data.id;
        return { ...data, id: snap.id };
      }
      return null;
    } catch (error) {
      console.error("🔥 Error fetching order by ID:", error);
      return null;
    }
  },
  
  getOrderByOrderId: async (orderIdString) => {
    try {
      if (!orderIdString) return null;
      const q = query(getOrdersColRef(), where('orderId', '==', orderIdString.trim().toUpperCase()), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const data = snap.docs[0].data();
        delete data.id;
        return { ...data, id: snap.docs[0].id };
      }
      return null;
    } catch (error) {
      console.error("🔥 Error fetching order by Order ID:", error);
      throw error;
    }
  },

  subscribeActiveServiceTodos: (callback) => {
    try {
      let todoDocs = [];
      let claimDocs = [];

      const emitMergedMap = () => {
        const serviceMap = {};
        const ensureEntry = (key) => {
          if (!key) return null;
          if (!serviceMap[key]) {
            serviceMap[key] = {
              hasPendingClaim: false,
              hasPendingExchange: false,
              hasPendingReturn: false,
              hasPendingTax: false
            };
          }
          return serviceMap[key];
        };

        const applyDoc = (t) => {
          const keys = [t.referenceId, t.orderId, t.payload?.orderId, t.payload?.orderDocId].filter(Boolean);
          if (keys.length === 0) return;
          const typeUpper = String(t.type || '').toUpperCase();
          const typeLower = String(t.type || '').toLowerCase();
          keys.forEach((k) => {
            const entry = ensureEntry(k);
            if (!entry) return;
            if (typeUpper === 'CLAIM_APPROVAL' || typeUpper === 'CANCEL_CLAIM_APPROVAL') {
              entry.hasPendingClaim = true;
            }
            if (typeUpper === 'EXCHANGE_APPROVAL' || typeUpper === 'CANCEL_EXCHANGE_APPROVAL') {
              entry.hasPendingExchange = true;
            }
            if (typeUpper === 'RETURN_APPROVAL' || typeUpper === 'CANCEL_RETURN_APPROVAL') {
              entry.hasPendingReturn = true;
            }
            if (typeUpper === 'TAX_INVOICE' || typeLower === 'issue_tax_invoice') {
              entry.hasPendingTax = true;
            }
          });
        };

        todoDocs.forEach(applyDoc);
        claimDocs.forEach(applyDoc);
        if (callback) callback(serviceMap);
      };

      const qTodos = query(
        collection(db, getCollectionPath('todos')),
        where('status', 'in', ['pending_manager', 'waiting_item', 'processing', 'pending', 'todo', 'in_progress']),
        limit(100)
      );
      const qClaims = query(
        collection(db, getCollectionPath('claims')),
        where('status', 'in', ['pending_manager', 'waiting_item', 'processing', 'pending']),
        limit(100)
      );

      const unsubTodos = onSnapshot(qTodos, (snapshot) => {
        todoDocs = snapshot.docs.map(d => d.data());
        emitMergedMap();
      }, (err) => {
        console.error("subscribeActiveServiceTodos (todos) error:", err);
      });

      const unsubClaims = onSnapshot(qClaims, (snapshot) => {
        claimDocs = snapshot.docs.map(d => d.data());
        emitMergedMap();
      }, (err) => {
        console.error("subscribeActiveServiceTodos (claims) error:", err);
      });

      return () => {
        try { unsubTodos(); } catch { /* ignore */ }
        try { unsubClaims(); } catch { /* ignore */ }
      };
    } catch (err) {
      console.error("Error setting up subscribeActiveServiceTodos:", err);
      if (callback) callback({});
      return () => {};
    }
  }
};

