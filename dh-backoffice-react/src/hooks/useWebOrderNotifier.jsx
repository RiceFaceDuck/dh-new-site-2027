import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Globe, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { subscribeSingletonRecentOrders } from '../components/billing/hooks/useBillingOrders';

const SOUND_PREF_KEY = 'dh_web_order_sound_enabled';
const FINISHED_STATUSES = new Set([
  'paid',
  'approved',
  'completed',
  'shipped',
  'cancelled',
  'void',
  'superseded'
]);

export function isUnassignedWebOrder(order) {
  if (!order) return false;
  const isWeb = Boolean(
    order.isWebOrder ||
      order.channel === 'storefront' ||
      order.source === 'storefront'
  );
  if (!isWeb) return false;

  const status = String(order.orderStatus || order.status || '').toLowerCase();
  if (FINISHED_STATUSES.has(status) || order.isVoid) return false;

  const rawStaff = String(order.staffNickname || '').trim();
  const hasAssignedStaff =
    Boolean(order.openedBy) ||
    (Boolean(rawStaff) && rawStaff !== 'POS' && rawStaff !== 'System');

  return !hasAssignedStaff;
}

export function playGentleWebOrderChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 659.25, start: 0, dur: 0.14 },   // E5
      { freq: 880.0, start: 0.12, dur: 0.24 }  // A5
    ];

    notes.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.09, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restriction errors before user gesture
  }
}

function resolveOrderAmount(order) {
  const num = Number(
    order?.netTotal ??
      order?.finalTotal ??
      order?.totals?.netTotal ??
      order?.summary?.finalTotal ??
      0
  );
  return Number.isFinite(num)
    ? num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '0.00';
}

function resolveCustomerLabel(order) {
  return (
    order?.customer?.displayName ||
    order?.customer?.accountName ||
    order?.customer?.name ||
    order?.customerInfo?.name ||
    order?.shippingAddress?.name ||
    'ลูกค้าหน้าเว็บ'
  );
}

/**
 * Global Web Order Notification Hook (0 Extra Firestore Reads)
 * Piggybacks on the Singleton 50-order realtime feed from useBillingOrders.
 * - Counts unassigned storefront orders for Sidebar Calm UI badge
 * - Plays a soft Web Audio chime + Calm UI toast with 1-click jump to /billing-v2 Split View
 * - Updates browser tab title with pending count
 */
export function useWebOrderNotifier({ enabled = false } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [unassignedWebOrderCount, setUnassignedWebOrderCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem(SOUND_PREF_KEY);
    return saved === null ? true : saved === 'true';
  });

  const soundEnabledRef = useRef(soundEnabled);
  const locationPathRef = useRef(location.pathname);
  const hasSeededRef = useRef(false);
  const seenIdsRef = useRef(new Set());
  const baseTitleRef = useRef(
    typeof document !== 'undefined' ? document.title : 'DH Backoffice System'
  );

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    locationPathRef.current = location.pathname;
  }, [location.pathname]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) {
        playGentleWebOrderChime();
      }
      return next;
    });
  }, []);

  const openWebOrderInBillingV2 = useCallback(
    (orderId) => {
      if (!orderId) return;
      if (locationPathRef.current === '/billing-v2') {
        window.dispatchEvent(
          new CustomEvent('dh_open_billing_v2_order', { detail: { orderId } })
        );
      } else {
        navigate('/billing-v2', { state: { openOrderId: orderId } });
      }
    },
    [navigate]
  );

  const showNewWebOrderToast = useCallback(
    (order) => {
      const orderId = order.orderId || order.id;
      const customerName = resolveCustomerLabel(order);
      const amountText = resolveOrderAmount(order);

      toast.custom(
        (t) => (
          <div
            className={`max-w-[360px] w-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 border-l-4 border-l-sky-500 rounded-xl shadow-lg p-3.5 flex items-start gap-3 transition-opacity duration-200 ${
              t.visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Globe size={18} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-sky-700 dark:text-sky-300">
                  ออเดอร์ใหม่จากหน้าเว็บ
                </span>
                <button
                  type="button"
                  onClick={() => toast.dismiss(t.id)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded"
                  aria-label="ปิดการแจ้งเตือน"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                {customerName}
              </div>

              <div className="flex items-center justify-between gap-2 mt-1.5">
                <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  ฿{amountText}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    toast.dismiss(t.id);
                    openWebOrderInBillingV2(orderId);
                  }}
                  className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-semibold transition-colors cursor-pointer"
                >
                  เปิดตรวจสลิป
                </button>
              </div>
            </div>
          </div>
        ),
        {
          id: `web-order-${orderId}`,
          duration: 9000,
          position: 'top-right'
        }
      );
    },
    [openWebOrderInBillingV2]
  );

  // Subscribe to shared Singleton 50-order realtime feed (0 extra reads)
  useEffect(() => {
    if (!enabled) return undefined;

    const unsubscribe = subscribeSingletonRecentOrders((orders) => {
      if (!Array.isArray(orders)) return;

      const unassigned = orders.filter(isUnassignedWebOrder);
      setUnassignedWebOrderCount(unassigned.length);

      if (!hasSeededRef.current) {
        orders.forEach((o) => {
          const id = o.orderId || o.id;
          if (id) seenIdsRef.current.add(id);
        });
        hasSeededRef.current = true;
        return;
      }

      const newlyArrived = unassigned.filter((o) => {
        const id = o.orderId || o.id;
        return id && !seenIdsRef.current.has(id);
      });

      orders.forEach((o) => {
        const id = o.orderId || o.id;
        if (id) seenIdsRef.current.add(id);
      });

      if (newlyArrived.length > 0) {
        if (soundEnabledRef.current) {
          playGentleWebOrderChime();
        }
        newlyArrived.slice(0, 3).forEach((order) => {
          showNewWebOrderToast(order);
        });
      }
    });

    return () => unsubscribe();
  }, [enabled, showNewWebOrderToast]);

  // Update browser tab title cleanly (Calm UI)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const baseTitle = baseTitleRef.current;
    if (unassignedWebOrderCount > 0) {
      document.title = `(${unassignedWebOrderCount}) ออเดอร์ออนไลน์ · ${baseTitle}`;
    } else {
      document.title = baseTitle;
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.title = baseTitle;
      }
    };
  }, [unassignedWebOrderCount]);

  return {
    unassignedWebOrderCount,
    soundEnabled,
    toggleSound
  };
}
