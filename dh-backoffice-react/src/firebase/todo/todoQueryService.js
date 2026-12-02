import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../config';
import { collection, query, where, orderBy, limit, getDocs, onSnapshot } from 'firebase/firestore';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

// ⚡ Shared Singleton Feed for Pending Todos (eliminates duplicate `todos` listeners across AdminLayout, Overview, and ManagerTodo)
let singletonRawTodos = null;
let singletonTodosUnsub = null;
let singletonAuthCleanupAttached = false;
const rawTodoSubscribers = new Set();

export function resetPendingTodosSingleton() {
  if (typeof singletonTodosUnsub === 'function') {
    try { singletonTodosUnsub(); } catch { /* ignore */ }
    singletonTodosUnsub = null;
  }
  singletonRawTodos = null;
  rawTodoSubscribers.clear();
}

function attachTodosAuthCleanup() {
  if (singletonAuthCleanupAttached || !auth) return;
  singletonAuthCleanupAttached = true;
  try {
    onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        resetPendingTodosSingleton();
      }
    });
  } catch {
    // Ignore in test environments
  }
}

export function subscribeRawPendingTodos(onData, onError) {
  attachTodosAuthCleanup();
  const entry = { onData, onError };
  rawTodoSubscribers.add(entry);

  if (!singletonTodosUnsub) {
    try {
      const q = query(
        collection(db, getCollectionPath('todos')),
        where('status', 'in', ['todo', 'in_progress', 'pending', 'pending_manager', 'waiting_item', 'processing']),
        orderBy('createdAt', 'desc'),
        limit(200)
      );
      singletonTodosUnsub = onSnapshot(q, (snapshot) => {
        singletonRawTodos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        rawTodoSubscribers.forEach((sub) => {
          try { sub.onData?.(singletonRawTodos); } catch { /* ignore */ }
        });
      }, (error) => {
        console.error("🔥 Snapshot Error (Pending Todos Singleton):", error);
        rawTodoSubscribers.forEach((sub) => {
          try { sub.onError?.(error); } catch { /* ignore */ }
        });
      });
    } catch (err) {
      console.error("🔥 Query Setup Error (Pending Todos Singleton):", err);
      onError?.(err);
    }
  } else if (Array.isArray(singletonRawTodos)) {
    onData?.(singletonRawTodos);
  }

  return () => {
    rawTodoSubscribers.delete(entry);
  };
}

export const todoQueryService = {
  // 📥 1. ระบบ Subscribe งาน "ส่วนกลาง" (แชร์ Singleton Listener 0 Extra Reads)
  subscribePendingTodos: (callback, onError) => {
    return subscribeRawPendingTodos((rawList) => {
      const pendingTodos = (rawList || [])
        .filter(t => {
          const currentType = t.type || t.taskType;
          if (!currentType) return false; // สกัดกั้น: งานที่ไม่มี Type (งานขยะ)
          const s = typeof t.status === 'string' ? t.status.toLowerCase() : '';
          if (['completed', 'cancelled', 'rejected', 'done'].includes(s)) return false;
          return true;
        })
        .sort((a, b) => {
          const timeA = a.createdAt?.toMillis?.() || a.requestedAt?.toMillis?.() || 0;
          const timeB = b.createdAt?.toMillis?.() || b.requestedAt?.toMillis?.() || 0;
          return timeB - timeA;
        })
        .slice(0, 50);
      callback(pendingTodos);
    }, () => {
      if (onError) onError(new Error("เกิดปัญหาการเชื่อมต่อ ดึงรายการงานส่วนกลางไม่สำเร็จ"));
    });
  },

  getCompletedTodos: async (limitCount = 50, dateRange = null) => {
      let qArgs = [
          collection(db, getCollectionPath('todos')),
          where('status', 'in', ['completed', 'rejected', 'cancelled'])
      ];

      if (dateRange?.start) {
          const start = new Date(dateRange.start); 
          start.setHours(0, 0, 0, 0);
          qArgs.push(where('completedAt', '>=', start));
      }
      if (dateRange?.end) {
          const end = new Date(dateRange.end); 
          end.setHours(23, 59, 59, 999);
          qArgs.push(where('completedAt', '<=', end));
      }

      qArgs.push(orderBy('completedAt', 'desc'));
      qArgs.push(limit(limitCount));

      const q = query(...qArgs);
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }
};
