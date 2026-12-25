import {
  collection,
  doc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { db } from './config';

const POSTS_COL = 'community_posts';
const REPORTS_COL = 'community_reports';

const toIsoString = (ts) => {
  if (!ts) return '';
  if (typeof ts?.toDate === 'function') return ts.toDate().toISOString();
  if (ts instanceof Date) return ts.toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'number') return new Date(ts).toISOString();
  return '';
};

export const communityModerationService = {
  listReports: async ({ statusFilter = 'open', pageSize = 25 } = {}) => {
    const colRef = collection(db, REPORTS_COL);
    const constraints = [];
    if (statusFilter && statusFilter !== 'all') {
      constraints.push(where('status', '==', statusFilter));
    }
    constraints.push(orderBy('createdAt', 'desc'), limit(pageSize));

    try {
      const snap = await getDocs(query(colRef, ...constraints));
      return snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: toIsoString(d.data()?.createdAt)
      }));
    } catch (err) {
      if (err?.code === 'failed-precondition') {
        const snap = await getDocs(query(colRef, limit(pageSize)));
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data(), createdAt: toIsoString(d.data()?.createdAt) }))
          .filter((r) => statusFilter === 'all' || r.status === statusFilter)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      }
      throw err;
    }
  },

  listPosts: async ({ statusFilter = 'all', pageSize = 25 } = {}) => {
    const colRef = collection(db, POSTS_COL);
    const constraints = [];
    if (statusFilter && statusFilter !== 'all') {
      constraints.push(where('status', '==', statusFilter));
    }
    constraints.push(orderBy('createdAt', 'desc'), limit(pageSize));

    try {
      const snap = await getDocs(query(colRef, ...constraints));
      return snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: toIsoString(d.data()?.createdAt)
      }));
    } catch (err) {
      if (err?.code === 'failed-precondition') {
        const snap = await getDocs(query(colRef, limit(pageSize)));
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data(), createdAt: toIsoString(d.data()?.createdAt) }))
          .filter((p) => statusFilter === 'all' || p.status === statusFilter)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      }
      throw err;
    }
  },

  updatePostStatus: async (postId, status) => {
    await updateDoc(doc(db, POSTS_COL, postId), {
      status,
      updatedAt: serverTimestamp()
    });
  },

  togglePostPin: async (postId, isPinned) => {
    await updateDoc(doc(db, POSTS_COL, postId), {
      isPinned: Boolean(isPinned),
      updatedAt: serverTimestamp()
    });
  },

  deletePost: async (postId) => {
    await deleteDoc(doc(db, POSTS_COL, postId));
  },

  updateReportStatus: async (reportId, status, actorEmail = '') => {
    await updateDoc(doc(db, REPORTS_COL, reportId), {
      status,
      resolvedBy: actorEmail || '',
      resolvedAt: serverTimestamp()
    });
  }
};

export default communityModerationService;
