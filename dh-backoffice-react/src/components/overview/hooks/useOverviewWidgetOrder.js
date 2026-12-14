import { useState, useEffect, useCallback } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { useAuth } from '../../../contexts/AuthContext';
import { saveUserOverviewLayout } from '../../../firebase/overviewSalesService';

export const DEFAULT_OVERVIEW_WIDGET_ORDER = ['web_traffic', 'top_20_sku', 'top_20_customers'];

const normalizeOrder = (candidate) => {
  if (!Array.isArray(candidate) || candidate.length === 0) {
    return DEFAULT_OVERVIEW_WIDGET_ORDER;
  }
  const valid = candidate.filter((id) => DEFAULT_OVERVIEW_WIDGET_ORDER.includes(id));
  const missing = DEFAULT_OVERVIEW_WIDGET_ORDER.filter((id) => !valid.includes(id));
  return [...valid, ...missing];
};

const getStorageKey = (uid) => `dh_overview_widget_order_${uid || 'guest'}`;

const readLocalOrder = (uid) => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return null;
    return normalizeOrder(JSON.parse(raw));
  } catch {
    return null;
  }
};

const writeLocalOrder = (uid, order) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(order));
  } catch {
    // ignore storage errors
  }
};

/**
 * Custom Hook จัดการลำดับวิดเจ็ตบนกระดาน /overview แยกตาม Account
 * อ่านจาก profile.overviewLayout (0 Reads เพิ่ม) + แคชใน localStorage
 */
export const useOverviewWidgetOrder = () => {
  const { user, profile } = useAuth();
  const uid = user?.uid || null;

  const [widgetOrder, setWidgetOrder] = useState(() => {
    const local = readLocalOrder(uid);
    if (local) return local;
    return normalizeOrder(profile?.overviewLayout);
  });

  useEffect(() => {
    const local = readLocalOrder(uid);
    if (local) {
      setWidgetOrder(local);
      return;
    }
    if (Array.isArray(profile?.overviewLayout)) {
      const normalized = normalizeOrder(profile.overviewLayout);
      setWidgetOrder(normalized);
      writeLocalOrder(uid, normalized);
    }
  }, [uid, profile?.overviewLayout]);

  const persistOrder = useCallback(
    (nextOrder) => {
      writeLocalOrder(uid, nextOrder);
      if (uid) {
        saveUserOverviewLayout(uid, nextOrder).catch((err) => {
          console.warn('⚠️ Failed to save overview layout to profile:', err?.message);
        });
      }
    },
    [uid]
  );

  const reorderWidgets = useCallback(
    (activeId, overId) => {
      if (!activeId || !overId || activeId === overId) return;
      setWidgetOrder((prev) => {
        const oldIndex = prev.indexOf(activeId);
        const newIndex = prev.indexOf(overId);
        if (oldIndex === -1 || newIndex === -1) return prev;
        const nextOrder = arrayMove(prev, oldIndex, newIndex);
        persistOrder(nextOrder);
        return nextOrder;
      });
    },
    [persistOrder]
  );

  const resetOrder = useCallback(() => {
    setWidgetOrder(DEFAULT_OVERVIEW_WIDGET_ORDER);
    persistOrder(DEFAULT_OVERVIEW_WIDGET_ORDER);
  }, [persistOrder]);

  return {
    widgetOrder,
    reorderWidgets,
    resetOrder,
  };
};
