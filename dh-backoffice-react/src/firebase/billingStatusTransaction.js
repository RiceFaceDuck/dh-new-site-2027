import { doc, serverTimestamp, runTransaction, increment, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from './config';
import { historyService } from './historyService';
import { resolveBillingStockSyncEnabled, handleStockDeduction, handleStockReturn } from './billing/statusStockHandler';
import { handleSalesStatsUpdate } from './billing/statusSalesHandler';
import { handleWalletRefundAndClawback, handlePointsEarned, handleWalletDeduction } from './billing/statusWalletHandler';
import { handlePromoFreebieReversal } from './billing/statusPromoHandler';
import { getCreditPreloadRefs } from './credit/creditActionService';
import { fetchAndCacheRoleTiers } from './credit/creditFormatService';
import { withToastError } from '../utils/safeAsync';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { syncRecentOrdersCatalog } from './orderSyncService';
import { fetchFullOrderById, removeOrderFromSearchIndex, upsertOrderInSearchIndex } from './orderSearchIndexService';
import { patchCachedCustomerLocally } from '../pages/Customers/services/customerCacheService';
import { applyOrderDeltaToActive30d } from '../pages/Customers/services/customerOrderStatsService';

const COLLECTION_NAME = getCollectionPath('orders');

export const billingStatusTransaction = {
  updateOrderStatus: async (orderId, newStatus, currentStatus, actorUid) => {
    return withToastError((async () => {
      const actualActorUid = actorUid || (typeof currentStatus === 'string' && currentStatus.length > 15 ? currentStatus : 'system');
      const normalizedNewStatus = (newStatus || '').toLowerCase();

      // ⚡ Preload Role Tier Config into memory cache (0 reads if already cached)
      if (['paid', 'approved', 'completed'].includes(normalizedNewStatus)) {
        await fetchAndCacheRoleTiers().catch(() => {});
      }

      // 🌟 ดึง Todos ที่เกี่ยวข้องกับบิลนี้ "ก่อน" เข้า Transaction
      let pendingTodoRefs = [];
      let paymentTodoRefs = [];
      const { collection, query, where, getDocs } = await import('firebase/firestore');
      const todosRef = collection(db, getCollectionPath('todos'));

      if (normalizedNewStatus === 'cancelled') {
        const q0 = query(todosRef, where('orderId', '==', orderId));
        const q1 = query(todosRef, where('referenceId', '==', orderId));
        const q2 = query(todosRef, where('payload.orderId', '==', orderId));
        const [snap0, snap1, snap2] = await Promise.all([getDocs(q0), getDocs(q1), getDocs(q2)]);
        const seenTodoIds = new Set();
        [snap0, snap1, snap2].forEach(snap => {
          snap.forEach(docSnap => {
            if (!seenTodoIds.has(docSnap.id)) {
              seenTodoIds.add(docSnap.id);
              pendingTodoRefs.push(docSnap.ref);
            }
          });
        });
      } else if (['paid', 'approved', 'completed'].includes(normalizedNewStatus)) {
        // Single-field queries + client status filter to avoid composite index dependency on Print/Approve
        try {
          const q0 = query(todosRef, where('orderId', '==', orderId));
          const q1 = query(todosRef, where('referenceId', '==', orderId));
          const [snap0, snap1] = await Promise.all([getDocs(q0), getDocs(q1)]);
          const seenTodoIds = new Set();
          [snap0, snap1].forEach(snap => {
            snap.forEach(docSnap => {
              if (!seenTodoIds.has(docSnap.id)) {
                seenTodoIds.add(docSnap.id);
                const tData = docSnap.data() || {};
                const tStat = String(tData.status || '').toLowerCase();
                if (['pending', 'todo', 'in_progress', 'pending_manager'].includes(tStat) && tData.type !== 'issue_tax_invoice') {
                  paymentTodoRefs.push(docSnap.ref);
                }
              }
            });
          });
        } catch (todoQueryErr) {
          console.warn('[billingStatusTransaction] Non-blocking todos lookup warning:', todoQueryErr);
        }
      }

      const result = await runTransaction(db, async (transaction) => {
          const docRef = doc(db, COLLECTION_NAME, orderId);
          const docSnap = await transaction.get(docRef);
          
          if (!docSnap.exists()) throw new Error("Document does not exist!");
          
          const orderData = docSnap.data();
          const normalizedCurrentStatus = (orderData.orderStatus || orderData.status || '').toLowerCase();

          const isCancelling = normalizedNewStatus === 'cancelled' && normalizedCurrentStatus !== 'cancelled';
          const isSettlingOnAccount = (normalizedCurrentStatus === 'on_account' || String(orderData.paymentStatus || '').toLowerCase() === 'on_account') && (normalizedNewStatus === 'paid' || normalizedNewStatus === 'approved' || normalizedNewStatus === 'completed');
          const wasAlreadyPaid = ['paid', 'approved', 'completed', 'shipped'].includes(normalizedCurrentStatus) || String(orderData.paymentStatus || '').toLowerCase() === 'paid';
          const isConfirmingPayment = (normalizedNewStatus === 'paid' || normalizedNewStatus === 'approved' || normalizedNewStatus === 'completed') && !wasAlreadyPaid && !isSettlingOnAccount;

          let inventorySettingsSnap = null;
          if (isCancelling || isConfirmingPayment) {
              inventorySettingsSnap = await transaction.get(doc(db, getCollectionPath('settings'), 'inventory'));
          }
          const isStockSyncEnabled = resolveBillingStockSyncEnabled(inventorySettingsSnap);
          const shouldMutateStockOnConfirm = isStockSyncEnabled && isConfirmingPayment && !orderData.isStockDeducted;
          const shouldMutateStockOnCancel = isStockSyncEnabled && isCancelling && Boolean(orderData.isStockDeducted);

          if (isCancelling && (normalizedCurrentStatus === 'approved' || normalizedCurrentStatus === 'completed' || normalizedCurrentStatus === 'shipped')) {
              throw new Error("ไม่อนุญาตให้ยกเลิกบิลที่อนุมัติ จัดส่งแล้ว หรือเสร็จสิ้นไปแล้ว กรุณาทำรายการคืนสินค้า (RTN) แทน");
          }

          const productRefs = [];
          const productSnaps = [];
          let userRef = null;
          let userSnap = null;
          let settingsRef = null;
          let settingsSnap = null;
          
          if (isCancelling || isConfirmingPayment || isSettlingOnAccount) {
              if (shouldMutateStockOnCancel || shouldMutateStockOnConfirm) {
              const aggregatedProductMap = new Map();
              for (const item of (orderData.items || [])) {
                  const itemIdentifier = item.id || item.sku;
                  if (!itemIdentifier) continue;
                  const qty = Math.max(1, Number(item.qty || 1));
                  if (aggregatedProductMap.has(itemIdentifier)) {
                      aggregatedProductMap.get(itemIdentifier).qty += qty;
                  } else {
                      aggregatedProductMap.set(itemIdentifier, {
                          ref: doc(db, getCollectionPath('products'), itemIdentifier),
                          itemIdentifier,
                          qty
                      });
                  }
              }

              for (const prod of aggregatedProductMap.values()) {
                  productRefs.push(prod);
                  productSnaps.push(await transaction.get(prod.ref));
              }
              }

              const customerUid = orderData.customerInfo?.uid || orderData.customer?.uid || orderData.customer?.id || orderData.userId || orderData.customerId || null;
              if (customerUid && customerUid !== 'WALK-IN') {
                  userRef = doc(db, getCollectionPath('users'), customerUid);
                  userSnap = await transaction.get(userRef);
              }
          }

          if (isCancelling) {
              const customerUid = orderData.customerInfo?.uid || orderData.customer?.uid || orderData.customer?.id || orderData.userId || orderData.customerId || null;
              if (customerUid && customerUid !== 'WALK-IN') {
                  settingsRef = doc(db, getCollectionPath('settings'), 'credit_config');
                  settingsSnap = await transaction.get(settingsRef);
              }
          }

          let promoFreebieSnaps = [];
          if (isCancelling || isConfirmingPayment) {
              if (orderData.appliedPromotions && Array.isArray(orderData.appliedPromotions)) {
                  for (const promo of orderData.appliedPromotions) {
                      if (promo.id) promoFreebieSnaps.push({ type: 'promo', ref: doc(db, getCollectionPath('promotions'), promo.id), snap: await transaction.get(doc(db, getCollectionPath('promotions'), promo.id)) });
                  }
              } else if (orderData.appliedPromotion && orderData.appliedPromotion.id) {
                  promoFreebieSnaps.push({ type: 'promo', ref: doc(db, getCollectionPath('promotions'), orderData.appliedPromotion.id), snap: await transaction.get(doc(db, getCollectionPath('promotions'), orderData.appliedPromotion.id)) });
              }

              if (orderData.appliedFreebies && Array.isArray(orderData.appliedFreebies)) {
                  for (const freebie of orderData.appliedFreebies) {
                      if (freebie.id) promoFreebieSnaps.push({ type: 'freebie', ref: doc(db, getCollectionPath('freebies'), freebie.id), snap: await transaction.get(doc(db, getCollectionPath('freebies'), freebie.id)) });
                  }
              }
          }

          const currentOrderId = orderData.orderId || orderId || '';
          const needsNewOrderId = !/^DH-\d{2}-\d+/.test(currentOrderId);
          const willUpgradeOrderId = needsNewOrderId && (normalizedNewStatus === 'paid' || normalizedNewStatus === 'approved' || normalizedNewStatus === 'completed');

          // 🔢 Pre-read counter during READ phase so TXP_{resolvedOrderId} uses official DH-YY-XXXX ID
          let counterRef = null;
          let nextSeqNumber = null;
          let counterYearStr = null;
          let resolvedOrderIdForCredit = currentOrderId || orderId;
          if (willUpgradeOrderId) {
              counterYearStr = new Date().getFullYear().toString();
              counterRef = doc(db, getCollectionPath('counters'), `receipt_sequence_global`);
              const counterSnap = await transaction.get(counterRef);
              nextSeqNumber = counterSnap.exists() ? ((counterSnap.data()[counterYearStr] || 0) + 1) : 1;
              const seqStr = String(nextSeqNumber);
              const paddedSeq = seqStr.length >= 5 ? seqStr : seqStr.padStart(4, '0');
              resolvedOrderIdForCredit = `DH-${counterYearStr.slice(2)}-${paddedSeq}`;
          }
          
          let creditPreloadSnaps = null;
          const totalSaleAmount = Number(orderData.summary?.finalTotal || orderData.finalTotal || orderData.netTotal || orderData.finalPayable || 0);
          const walletUsed = Number(orderData.summary?.walletUsed || orderData.walletUsedAmount || orderData.walletUsed || 0);
          const amountForPoints = Math.max(0, totalSaleAmount - walletUsed);
          const shouldPreloadEarn = (isConfirmingPayment || isSettlingOnAccount) && !orderData.pointsAwarded && (amountForPoints > 0 || Number(orderData.pendingCredits || 0) > 0);
          
          let earnedPoints = Number(orderData.pendingCredits || 0);
          if (earnedPoints <= 0 && amountForPoints > 0) {
              earnedPoints = Math.floor(amountForPoints / 100); // เช็คขั้นต่ำเพื่อเปิดทางไปสู่การ Preload settings
          }

          let clawbackPoints = 0; 
          if (orderData.pointsAwarded) {
              clawbackPoints = Number(orderData.pendingCredits || orderData.earnedPoints || 0);
          } else if (orderData.pendingCredits && orderData.pendingCredits > 0 && normalizedCurrentStatus !== 'received') {
              clawbackPoints = 0; 
          }
          
          const customerUid = orderData.customerInfo?.uid || orderData.customer?.uid || orderData.customer?.id || orderData.userId || orderData.customerId || null;
          if (customerUid && customerUid !== 'WALK-IN') {
              let typeForPreload = null;
              let refForPreload = null;

              if (shouldPreloadEarn) {
                  typeForPreload = 'earn';
                  refForPreload = `TXP_${resolvedOrderIdForCredit}`;
              } else if (isCancelling && clawbackPoints > 0) {
                  typeForPreload = 'clawback';
                  refForPreload = `CB_${currentOrderId || orderId}`;
              }

              if (typeForPreload) {
                  const creditRefs = getCreditPreloadRefs(customerUid, typeForPreload, refForPreload);
                  const [txSnap, settingsSnap2, userSnap2, activePartnerSnap] = await Promise.all([
                      creditRefs.txRef ? transaction.get(creditRefs.txRef) : Promise.resolve(null),
                      settingsSnap ? Promise.resolve(settingsSnap) : transaction.get(creditRefs.settingsRef),
                      userSnap ? Promise.resolve(userSnap) : transaction.get(creditRefs.userRef),
                      // creditRefs.walletRef removed (Phase 4 Quota Optimization)
                      transaction.get(creditRefs.activePartnerRef)
                  ]);
                  creditPreloadSnaps = { txSnap, settingsSnap: settingsSnap2, userSnap: userSnap2, activePartnerSnap };
              }
          }

          let updatedCreditPoints = null;

          let updates = { 
            orderStatus: normalizedNewStatus, 
            status: normalizedNewStatus, 
            updatedAt: serverTimestamp() 
          };

          if (willUpgradeOrderId && counterRef && nextSeqNumber !== null) {
             transaction.set(counterRef, { [counterYearStr]: nextSeqNumber, updatedAt: serverTimestamp() }, { merge: true });
             updates.orderId = resolvedOrderIdForCredit;
          }


          if (isConfirmingPayment) {
             if (shouldMutateStockOnConfirm) {
               const canBypassBuffer = Boolean(
                 orderData?.canBypassBuffer ||
                 orderData?.canBypassBufferStock ||
                 orderData?.actorName === 'POS' ||
                 orderData?.channel === 'pos' ||
                 orderData?.source === 'pos'
               );
               handleStockDeduction(transaction, db, productRefs, productSnaps, inventorySettingsSnap, canBypassBuffer);
               updates.isStockDeducted = true;
             }

             // 🎯 Deduct Promo/Freebie Quota on Approved/Paid (with double-deduction guard)
             if (!orderData.isPromoQuotaDeducted) {
               for (const item of promoFreebieSnaps) {
                   if (item.snap && item.snap.exists()) {
                       const data = item.snap.data();
                       if (data.quotaLimit && data.quotaLimit > 0) {
                           const currentUsed = data.quotaUsed || 0;
                           const qtyToDeduct = item.type === 'freebie' ? ((orderData.appliedFreebies || []).find(f => f.id === item.snap.id)?.qty || 1) : 1;
                           if (currentUsed + qtyToDeduct > data.quotaLimit) {
                               throw new Error(`ไม่อนุมัติบิล: สิทธิ์${item.type === 'promo' ? 'โปรโมชัน' : 'ของแถม'} "${data.title || data.name || item.snap.id}" เต็มแล้ว (มีบิลอื่นแย่งสิทธิ์ไปแล้ว) กรุณายกเลิกบิลนี้`);
                           }
                       }
                       transaction.update(item.ref, { quotaUsed: increment(item.type === 'freebie' ? ((orderData.appliedFreebies || []).find(f => f.id === item.snap.id)?.qty || 1) : 1) });
                   }
               }
               updates.isPromoQuotaDeducted = true;
             }

             const totalSaleAmount = Number(orderData.summary?.finalTotal || orderData.finalTotal || orderData.netTotal || orderData.finalPayable || 0);
             handleSalesStatsUpdate(transaction, db, totalSaleAmount, orderData, false);

             if (userSnap && userSnap.exists()) {
                 handleWalletDeduction(transaction, db, orderId, orderData, userSnap, userRef, actualActorUid, updates);
                 const earnedNewBal = await handlePointsEarned(transaction, db, orderId, totalSaleAmount, orderData, userSnap, userRef, actualActorUid, updates, creditPreloadSnaps);
                 if (typeof earnedNewBal === 'number') updatedCreditPoints = earnedNewBal;
             }
             
             updates.paymentStatus = 'paid';
             updates.paidAt = serverTimestamp();
          } else if (isSettlingOnAccount) {
             const totalSaleAmount = Number(orderData.summary?.finalTotal || orderData.finalTotal || orderData.netTotal || orderData.finalPayable || 0);
             handleSalesStatsUpdate(transaction, db, totalSaleAmount, orderData, false);
             if (userSnap && userSnap.exists()) {
                 handleWalletDeduction(transaction, db, orderId, orderData, userSnap, userRef, actualActorUid, updates);
                 const earnedNewBal = await handlePointsEarned(transaction, db, orderId, totalSaleAmount, orderData, userSnap, userRef, actualActorUid, updates, creditPreloadSnaps);
                 if (typeof earnedNewBal === 'number') updatedCreditPoints = earnedNewBal;
             }
             updates.paymentStatus = 'paid';
             updates.paidAt = serverTimestamp();
          }

          if (isCancelling) {
             if (shouldMutateStockOnCancel) {
                 handleStockReturn(transaction, db, productRefs, productSnaps);
                 updates.isStockDeducted = false;
             }
             if (normalizedCurrentStatus === 'paid') {
                 const totalSaleAmount = Number(orderData.summary?.finalTotal || orderData.finalTotal || orderData.netTotal || orderData.finalPayable || 0);
                 handleSalesStatsUpdate(transaction, db, totalSaleAmount, orderData, true);
             }

             if (userSnap && userSnap.exists()) {
                 const clawbackNewBal = await handleWalletRefundAndClawback(
                     transaction, db, orderId, orderData, userSnap, userRef, 
                     settingsSnap, settingsRef, actualActorUid, normalizedCurrentStatus, updates, creditPreloadSnaps,
                     currentOrderId || orderId
                 );
                 if (typeof clawbackNewBal === 'number') updatedCreditPoints = clawbackNewBal;
             }
             
             await handlePromoFreebieReversal(transaction, db, orderData, promoFreebieSnaps);

              // 🎯 ATOMIC REFUND TODO: Create Manual Refund To-do inside transaction
              const manualRefundAmt = (totalSaleAmount - walletUsed);
              if (manualRefundAmt > 0 && normalizedCurrentStatus === 'paid') {
                const refundTodoRef = doc(collection(db, getCollectionPath('todos')));
                const cUid = orderData.customer?.uid || orderData.customerInfo?.uid || 'Unknown';
                const cName = orderData.customer?.name || orderData.customer?.displayName || 'ลูกค้า';
                transaction.set(refundTodoRef, {
                  id: refundTodoRef.id,
                  type: 'REFUND_MANUAL',
                  status: 'pending_manager',
                  title: `รอโอนเงินคืนลูกค้า (ยกเลิกบิล ${orderId})`,
                  description: `บิล ${orderId} ถูกยกเลิก แต่มีการจ่ายผ่านเงินสด/โอนเงิน โปรดโอนเงินคืนลูกค้าจำนวน ฿${manualRefundAmt.toLocaleString()} และแนบสลิป`,
                  referenceId: orderId,
                  customerUid: cUid,
                  customerName: cName,
                  payload: {
                    orderId: orderId,
                    refundAmount: manualRefundAmt,
                    walletRefunded: walletUsed
                  },
                  priority: 'high',
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp()
                });
              }
           }

           // 🎯 Auto-Cancel related pending todos INSIDE transaction
           if (isCancelling && pendingTodoRefs.length > 0) {
               for (const tRef of pendingTodoRefs) {
                   transaction.update(tRef, {
                      status: 'cancelled',
                      updatedAt: serverTimestamp(),
                      handledBy: actualActorUid,
                      internalNote: 'Auto-cancelled due to order cancellation.'
                   });
               }
           }

           // 🎯 Auto-Complete verify_slip and related payment todos when order is paid/approved
           if (paymentTodoRefs.length > 0) {
               for (const tRef of paymentTodoRefs) {
                   transaction.update(tRef, {
                      status: 'completed',
                      completedAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                      handledBy: actualActorUid,
                      internalNote: 'Auto-completed via Billing status update.'
                   });
               }
           }

          const finalResultOrderId = updates.orderId || orderId;

          if (updates.orderId && updates.orderId !== orderId) {
             // 🧹 Atomic Migration: Move document from TEMP draft ID to official Order ID
             const newDocRef = doc(db, COLLECTION_NAME, updates.orderId);
             transaction.set(newDocRef, { 
               ...orderData, 
               ...updates, 
               id: updates.orderId,
               draftOrderId: orderId,
               originalDraftId: orderData.originalDraftId || orderId
             });
             transaction.set(docRef, {
               status: 'superseded',
               orderStatus: 'superseded',
               isDraft: false,
               isVoid: true,
               supersededBy: updates.orderId,
               updatedAt: serverTimestamp()
             }, { merge: true });
          } else {
             transaction.update(docRef, updates);
          }
          
          const resolvedOrderTotal = Number(orderData.netTotal ?? orderData.totals?.netTotal ?? orderData.summary?.finalTotal ?? orderData.finalTotal ?? orderData.finalPayable ?? 0);
          let sales30Delta = 0;
          let count30Delta = 0;
          if ((isConfirmingPayment || isSettlingOnAccount) && !wasAlreadyPaid && resolvedOrderTotal > 0) {
              sales30Delta = resolvedOrderTotal;
              count30Delta = 1;
          } else if (isCancelling && wasAlreadyPaid && resolvedOrderTotal > 0) {
              sales30Delta = -resolvedOrderTotal;
              count30Delta = -1;
          }

          // Return necessary data for outside-transaction side-effects
          return {
              finalOrderId: finalResultOrderId,
              manualRefundAmount: isCancelling ? (totalSaleAmount - walletUsed) : 0,
              customerUid: customerUid || 'Unknown',
              customerAccountId: orderData.customer?.accountId || orderData.customerInfo?.accountId || null,
              customerName: orderData.customer?.name || orderData.customer?.displayName || orderData.customer?.accountName || 'ลูกค้า',
              customerPhone: orderData.customer?.phone || orderData.customerInfo?.phone || '',
              walletUsed,
              normalizedCurrentStatus,
              updatedCreditPoints,
              orderCreatedAt: orderData.createdAt || null,
              sales30Delta,
              count30Delta
          };
      }, { maxAttempts: 15 });

      const finalOrderId = result?.finalOrderId || orderId;
      let logMessage = `เปลี่ยนสถานะบิลเป็น: ${normalizedNewStatus}`;
      if (normalizedNewStatus === 'cancelled') {
        logMessage += ' (และปรับปรุงสต็อก/คืนเงิน/ดึงแต้ม/ยกเลิกคำร้อง กลับสู่ระบบเรียบร้อยแล้ว)';
      }
      if (normalizedNewStatus === 'paid') logMessage += ' (ตัดสต๊อกและเก็บสถิติเรียบร้อยแล้ว)';

      await historyService.addLog('Billing', 'Update', finalOrderId, logMessage, actorUid);

      // ⚡ Background Cache Sync: Refresh catalogs/recent_orders without blocking UI
      syncRecentOrdersCatalog().catch(e => console.warn("[OrderSync] Background catalog sync error:", e));
      if (finalOrderId !== orderId) {
        removeOrderFromSearchIndex(orderId).catch(() => {});
      }
      fetchFullOrderById(finalOrderId)
        .then((fresh) => {
          if (fresh) return upsertOrderInSearchIndex(fresh, finalOrderId);
        })
        .catch(() => {});

      // ⚡ Zero-Write Local Customer Cache Patch (authoritative users/{uid} already updated in transaction)
      if (result?.updatedCreditPoints !== null && typeof result?.updatedCreditPoints === 'number' && result?.customerUid && result.customerUid !== 'Unknown' && result.customerUid !== 'WALK-IN') {
        patchCachedCustomerLocally({
          uid: result.customerUid,
          id: result.customerUid,
          creditPoints: result.updatedCreditPoints,
          points: result.updatedCreditPoints
        }).catch(() => {});
      }

      // ⚡ Real-Time 30D PAID OUT Delta Sync (1 Read + 1 Write to catalogs/customers_active_30d)
      if (result && (result.sales30Delta !== 0 || result.count30Delta !== 0)) {
        applyOrderDeltaToActive30d({
          customerUid: result.customerUid,
          accountId: result.customerAccountId,
          phone: result.customerPhone,
          salesDelta: result.sales30Delta,
          countDelta: result.count30Delta,
          orderTimestamp: result.orderCreatedAt || Date.now()
        }).catch(() => {});
      }

      // 🧹 Best-effort cleanup of old temp draft (firestore.rules allows deleting superseded / DH-TEMP-* directly — saves 1 extra write)
      if (result?.finalOrderId && result.finalOrderId !== orderId && String(orderId).startsWith('DH-TEMP-')) {
        deleteDoc(doc(db, COLLECTION_NAME, orderId)).catch(() => {});
      }

      return finalOrderId;
    })(), "เกิดข้อผิดพลาดในการอัปเดตสถานะบิล");
  },

  markOrderAsShipped: async (orderId, trackingNumber, courier, actorUid) => {
    return withToastError((async () => {
      const actualActorUid = actorUid || 'system';
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, COLLECTION_NAME, orderId);
        const docSnap = await transaction.get(docRef);
        if (!docSnap.exists()) throw new Error("Document does not exist!");
        
        const prevData = docSnap.data() || {};
        const prevPayStat = String(prevData.paymentStatus || '').toLowerCase();
        const resolvedPaymentStatus = prevPayStat === 'on_account' ? 'on_account' : 'paid';
        transaction.update(docRef, {
          status: 'shipped',
          orderStatus: 'shipped',
          paymentStatus: resolvedPaymentStatus,
          trackingNumber: trackingNumber || null,
          shippingMethod: courier || prevData.shippingMethod || null,
          shippedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }, { maxAttempts: 15 });

      await historyService.addLog('Billing', 'Update', orderId, `อัปเดตสถานะเป็น "จัดส่งแล้ว" (ขนส่ง: ${courier}, เลขพัสดุ: ${trackingNumber})`, actualActorUid);
      
      // ⚡ Background Cache Sync
      syncRecentOrdersCatalog().catch(e => console.warn("[OrderSync] Background catalog sync error:", e));

      return orderId;
    })(), "เกิดข้อผิดพลาดในการบันทึกข้อมูลจัดส่ง");
  },

  /**
   * Update only the trackingNumber (and optional trackingImageUrl) on an order (0 Reads, 1 Write),
   * sync Search Index, and record an audit log without touching stock/totals/status.
   */
  updateOrderTrackingNumber: async (docId, trackingNumber, currentOrder = null, actorUid = 'system', actorName = '', trackingImageUrl = undefined) => {
    return withToastError((async () => {
      if (!docId) throw new Error('ไม่พบรหัสเอกสารของบิล');
      const actualActorUid = actorUid || 'system';
      const cleanTracking = String(trackingNumber || '').trim();
      const docRef = doc(db, COLLECTION_NAME, docId);

      const updatePayload = {
        trackingNumber: cleanTracking,
        updatedAt: serverTimestamp(),
        trackingUpdatedAt: serverTimestamp(),
        trackingUpdatedBy: actorName || actualActorUid
      };
      if (trackingImageUrl !== undefined) {
        updatePayload.trackingImageUrl = trackingImageUrl || '';
      }

      await updateDoc(docRef, updatePayload);

      if (currentOrder && typeof currentOrder === 'object') {
        const syncedOrder = { ...currentOrder, id: docId, trackingNumber: cleanTracking };
        if (trackingImageUrl !== undefined) {
          syncedOrder.trackingImageUrl = trackingImageUrl || '';
        }
        upsertOrderInSearchIndex(
          syncedOrder,
          docId
        ).catch((e) => console.warn('[OrderSync] Search index tracking sync error:', e));
      }

      const displayId = currentOrder?.orderId || docId;
      await historyService.addLog(
        'Billing',
        'Update',
        displayId,
        cleanTracking ? `อัปเดตเลขพัสดุ: ${cleanTracking}` : 'อัปเดตข้อมูลพัสดุ',
        actualActorUid
      );

      return cleanTracking;
    })(), 'เกิดข้อผิดพลาดในการบันทึกเลขพัสดุ');
  },

  /**
   * Update only receiptOverlayNotes on an order (0 Reads, 1 Write)
   * without touching stock, financial totals, or order status.
   */
  updateOrderOverlayNotes: async (docId, overlayNotes = [], currentOrder = null, actorUid = 'system', actorName = '') => {
    return withToastError((async () => {
      if (!docId) throw new Error('ไม่พบรหัสเอกสารของบิล');
      const actualActorUid = actorUid || 'system';
      const safeNotes = Array.isArray(overlayNotes) ? overlayNotes : [];
      const docRef = doc(db, COLLECTION_NAME, docId);

      await updateDoc(docRef, {
        receiptOverlayNotes: safeNotes,
        updatedAt: serverTimestamp(),
        overlayNotesUpdatedAt: serverTimestamp(),
        overlayNotesUpdatedBy: actorName || actualActorUid
      });

      const displayId = currentOrder?.orderId || docId;
      await historyService.addLog(
        'Billing',
        'Update',
        displayId,
        safeNotes.length > 0
          ? `บันทึกข้อความโน๊ตบนบิล (${safeNotes.length} รายการ)`
          : 'ล้างข้อความโน๊ตบนบิล',
        actualActorUid
      );

      return safeNotes;
    })(), 'เกิดข้อผิดพลาดในการบันทึกโน๊ตบนบิล');
  },

  markOrderAsCompleted: async (orderId, actorUid) => {
    return withToastError((async () => {
      const actualActorUid = actorUid || 'system';
      await runTransaction(db, async (transaction) => {
        const docRef = doc(db, COLLECTION_NAME, orderId);
        const docSnap = await transaction.get(docRef);
        if (!docSnap.exists()) throw new Error("Document does not exist!");
        
        transaction.update(docRef, {
          status: 'completed',
          orderStatus: 'completed',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }, { maxAttempts: 15 });

      await historyService.addLog('Billing', 'Update', orderId, `อัปเดตสถานะเป็น "ส่งมอบสินค้าสำเร็จ" (รับหน้าร้าน)`, actualActorUid);
      
      // ⚡ Background Cache Sync
      syncRecentOrdersCatalog().catch(e => console.warn("[OrderSync] Background catalog sync error:", e));

      return orderId;
    })(), "เกิดข้อผิดพลาดในการอัปเดตสถานะส่งมอบ");
  },

  assignStaffHandler: async (orderId, staffUid, staffNickname) => {
    if (!orderId || !staffUid) return null;
    try {
      const docRef = doc(db, COLLECTION_NAME, orderId);
      const assignedResult = await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(docRef);
        if (!snap.exists()) return null;
        const data = snap.data();

        // 🔒 First-Touch Guard: หากมีเจ้าหน้าที่รับผิดชอบอยู่แล้ว ให้คงคนแรกไว้ ไม่เขียนทับ
        if (data.openedBy || data.staffNickname) {
          return {
            assigned: false,
            staffUid: data.staffUid || data.openedBy,
            staffNickname: data.staffNickname
          };
        }

        const effectiveNickname = staffNickname || 'พนักงาน';
        transaction.update(docRef, {
          staffUid,
          staffNickname: effectiveNickname,
          openedBy: staffUid,
          openedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        return {
          assigned: true,
          staffUid,
          staffNickname: effectiveNickname
        };
      });

      if (assignedResult?.assigned) {
        syncRecentOrdersCatalog().catch(() => {});
      }
      return assignedResult;
    } catch (e) {
      console.warn("⚠️ [assignStaffHandler] Error assigning staff:", e);
      return null;
    }
  }
};
