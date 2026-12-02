import { useEffect, useRef } from 'react';
import { collection, query, where, getDocs, Timestamp, limit } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase/config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
const PENDING_TIMEOUT_HOURS = 24;

export const useAutoCleanup = () => {
  const hasRun = useRef(false);

  useEffect(() => {
    const runCleanup = async () => {
      try {
        const lastRun = localStorage.getItem('lastAutoCleanup');
        const now = Date.now();
        
        if (lastRun && now - parseInt(lastRun) < CLEANUP_INTERVAL_MS) {
          return; // Skip if run recently
        }
        
        console.log('🧹 [AutoCleanup] Starting background cleanup for expired Pending orders...');
        
        // Calculate timestamp for 24 hours ago
        const timeoutDate = new Date(now - (PENDING_TIMEOUT_HOURS * 60 * 60 * 1000));
        const timeoutTimestamp = Timestamp.fromDate(timeoutDate);
        
        const ordersRef = collection(db, getCollectionPath('orders'));
        const q = query(
          ordersRef,
          where('orderStatus', 'in', ['pending', 'pending_payment', 'pending_payment_verification']),
          where('createdAt', '<', timeoutTimestamp),
          limit(100)
        );
        
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
          console.log('🧹 [AutoCleanup] No expired pending orders found.');
        } else {
          console.log(`🧹 [AutoCleanup] Found ${querySnapshot.size} expired orders. Processing cancellations...`);
          const { billingStatusTransaction } = await import('../firebase/billingStatusTransaction');
          
          const cancelPromises = querySnapshot.docs.map(async (docSnap) => {
            const orderId = docSnap.id;
            const d = docSnap.data() || {};
            if (d.isDraft || String(d.orderId || orderId).startsWith('DH-TEMP-') || String(d.orderStatus || '').toLowerCase() === 'draft') {
              return;
            }
            try {
              await billingStatusTransaction.updateOrderStatus(
                orderId, 
                'cancelled', 
                'pending', 
                'system-auto-cleanup'
              );
              console.log(`✅ [AutoCleanup] Successfully cancelled order ${orderId}`);
            } catch (err) {
              console.error(`❌ [AutoCleanup] Failed to cancel order ${orderId}`, err);
            }
          });
          
          await Promise.all(cancelPromises);
        }
        
        localStorage.setItem('lastAutoCleanup', now.toString());
      } catch (error) {
        console.error('🔥 [AutoCleanup] Error during cleanup execution:', error);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser || hasRun.current) return;
      hasRun.current = true;
      runCleanup();
    });

    return () => unsubscribe();
  }, []);
};
