import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  runTransaction,
  writeBatch,
  serverTimestamp,
  increment
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { compressImageWithCanvas } from 'dh-shared/src/utils/imageProcessingUtils.js';
import { fetchAllActivePartners } from './partnerLocationService';

const POSTS_COL = 'community_posts';
const REPORTS_COL = 'community_reports';
const STAFF_ROLES = new Set([
  'admin',
  'manager',
  'owner',
  'staff',
  'vp',
  'vp 1',
  'developer',
  'แอดมิน',
  'ผู้จัดการ',
  'เจ้าของ'
]);

const partnerEligibilityCache = new Map();

const toIsoString = (ts) => {
  if (!ts) return '';
  if (typeof ts?.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  if (ts instanceof Date) return ts.toISOString();
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'number') return new Date(ts).toISOString();
  return '';
};

const normalizePostDoc = (docSnap) => {
  const data = docSnap.data() || {};
  return {
    id: docSnap.id,
    categoryId: data.categoryId || 'case_repair',
    isPinned: Boolean(data.isPinned),
    status: data.status || 'published',
    title: data.title || '',
    summary: data.summary || '',
    structuredData: data.structuredData || {},
    images: Array.isArray(data.images) ? data.images : [],
    youtubeUrl: data.youtubeUrl || '',
    authorId: data.authorId || '',
    authorName: data.authorName || 'ช่างพาร์ทเนอร์',
    authorRole: data.authorRole || 'partner',
    authorPartnerId: data.authorPartnerId || '',
    authorAvatar: data.authorAvatar || '',
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt)
  };
};

const normalizeCommentDoc = (docSnap) => {
  const data = docSnap.data() || {};
  return {
    id: docSnap.id,
    userId: data.userId || '',
    authorName: data.authorName || 'สมาชิก',
    authorRole: data.authorRole || 'member',
    authorPartnerId: data.authorPartnerId || '',
    text: data.text || '',
    status: data.status || 'published',
    createdAt: toIsoString(data.createdAt)
  };
};

/**
 * ตรวจสอบสิทธิ์ผู้สร้างโพสต์ (อนุญาตเฉพาะ Admin/Staff หรือร้านพาร์ทเนอร์ใน ActivePartners)
 */
export const checkCommunityAuthorEligibility = async (user, profile) => {
  if (!user?.uid) {
    return {
      canPost: false,
      authorRole: 'guest',
      partnerId: '',
      authorName: '',
      authorAvatar: ''
    };
  }

  const roleLower = String(profile?.role || '').trim().toLowerCase();
  if (profile?.isStaff === true || STAFF_ROLES.has(roleLower)) {
    return {
      canPost: true,
      authorRole: 'admin',
      partnerId: '',
      authorName: profile?.displayName || user.displayName || 'ทีมเทคนิค DH-Servicehub',
      authorAvatar: profile?.photoURL || user.photoURL || ''
    };
  }

  if (partnerEligibilityCache.has(user.uid)) {
    return partnerEligibilityCache.get(user.uid);
  }

  try {
    const cachedPartners = await fetchAllActivePartners();
    const matched = (cachedPartners || []).find(
      (p) => p.id === user.uid || p.partnerId === user.uid
    );
    if (matched && matched.isActive !== false) {
      const res = {
        canPost: true,
        authorRole: 'partner',
        partnerId: matched.id || user.uid,
        authorName: matched.storeName || matched.partnerName || user.displayName || 'ร้านพาร์ทเนอร์',
        authorAvatar: matched.storeImage || user.photoURL || ''
      };
      partnerEligibilityCache.set(user.uid, res);
      return res;
    }

    const directSnap = await getDoc(doc(db, getCollectionPath('ActivePartners'), user.uid));
    if (directSnap.exists() && directSnap.data()?.isActive !== false) {
      const pData = directSnap.data() || {};
      const res = {
        canPost: true,
        authorRole: 'partner',
        partnerId: directSnap.id,
        authorName: pData.storeName || pData.partnerName || user.displayName || 'ร้านพาร์ทเนอร์',
        authorAvatar: pData.storeImage || user.photoURL || ''
      };
      partnerEligibilityCache.set(user.uid, res);
      return res;
    }
  } catch (err) {
    console.warn('⚠️ [communityService] Partner eligibility check fallback:', err?.message);
  }

  const memberRes = {
    canPost: false,
    authorRole: 'member',
    partnerId: '',
    authorName: profile?.displayName || user.displayName || user.email?.split('@')[0] || 'สมาชิก',
    authorAvatar: profile?.photoURL || user.photoURL || ''
  };
  partnerEligibilityCache.set(user.uid, memberRes);
  return memberRes;
};

/**
 * ดึงฟีดโพสต์แบบแบ่งหน้า (limit(15) + cursor)
 */
export const fetchCommunityPostsPage = async ({
  categoryId = 'all',
  pageSize = 15,
  lastDoc = null
} = {}) => {
  const colRef = collection(db, getCollectionPath(POSTS_COL));
  const constraints = [where('status', '==', 'published')];

  if (categoryId && categoryId !== 'all') {
    constraints.push(where('categoryId', '==', categoryId));
  }

  constraints.push(orderBy('isPinned', 'desc'), orderBy('createdAt', 'desc'));
  if (lastDoc) constraints.push(startAfter(lastDoc));
  constraints.push(limit(pageSize));

  try {
    const snap = await getDocs(query(colRef, ...constraints));
    const items = snap.docs.map(normalizePostDoc);
    const nextCursor = snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null;
    return { items, nextCursor, hasMore: Boolean(nextCursor) };
  } catch (err) {
    if (err?.code === 'failed-precondition') {
      const fallbackConstraints = [where('status', '==', 'published'), limit(pageSize)];
      const snap = await getDocs(query(colRef, ...fallbackConstraints));
      const items = snap.docs
        .map(normalizePostDoc)
        .filter((item) => !categoryId || categoryId === 'all' || item.categoryId === categoryId)
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return String(b.createdAt).localeCompare(String(a.createdAt));
        });
      return { items, nextCursor: null, hasMore: false };
    }
    throw err;
  }
};

export const fetchCommunityPostById = async (postId) => {
  if (!postId) return null;
  const snap = await getDoc(doc(db, getCollectionPath(POSTS_COL), postId));
  if (!snap.exists()) return null;
  const post = normalizePostDoc(snap);
  if (post.status !== 'published') return null;
  return post;
};

export const fetchPostCommentsPage = async ({
  postId,
  pageSize = 20,
  lastDoc = null
}) => {
  if (!postId) return { items: [], nextCursor: null, hasMore: false };
  const commentsCol = collection(db, getCollectionPath(POSTS_COL), postId, 'comments');
  const constraints = [
    where('status', '==', 'published'),
    orderBy('createdAt', 'asc')
  ];
  if (lastDoc) constraints.push(startAfter(lastDoc));
  constraints.push(limit(pageSize));

  try {
    const snap = await getDocs(query(commentsCol, ...constraints));
    const items = snap.docs.map(normalizeCommentDoc);
    const nextCursor = snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null;
    return { items, nextCursor, hasMore: Boolean(nextCursor) };
  } catch (err) {
    if (err?.code === 'failed-precondition') {
      const snap = await getDocs(query(commentsCol, limit(pageSize)));
      const items = snap.docs
        .map(normalizeCommentDoc)
        .filter((c) => c.status === 'published')
        .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      return { items, nextCursor: null, hasMore: false };
    }
    throw err;
  }
};

export const checkUserLikedPost = async (postId, userId) => {
  if (!postId || !userId) return false;
  const likeSnap = await getDoc(doc(db, getCollectionPath(POSTS_COL), postId, 'likes', userId));
  return likeSnap.exists();
};

export const togglePostLike = async (postId, userId) => {
  if (!postId || !userId) throw new Error('กรุณาเข้าสู่ระบบก่อนกดถูกใจ');
  const postRef = doc(db, getCollectionPath(POSTS_COL), postId);
  const likeRef = doc(db, getCollectionPath(POSTS_COL), postId, 'likes', userId);

  return runTransaction(db, async (tx) => {
    const [postSnap, likeSnap] = await Promise.all([tx.get(postRef), tx.get(likeRef)]);
    if (!postSnap.exists()) throw new Error('ไม่พบโพสต์นี้');

    const currentLikes = Number(postSnap.data()?.likesCount || 0);
    if (likeSnap.exists()) {
      const nextLikes = Math.max(0, currentLikes - 1);
      tx.delete(likeRef);
      tx.update(postRef, { likesCount: nextLikes, updatedAt: serverTimestamp() });
      return { liked: false, likesCount: nextLikes };
    }

    const nextLikes = currentLikes + 1;
    tx.set(likeRef, { userId, createdAt: serverTimestamp() });
    tx.update(postRef, { likesCount: nextLikes, updatedAt: serverTimestamp() });
    return { liked: true, likesCount: nextLikes };
  });
};

export const uploadCommunityImage = async (file, userId) => {
  if (!file) throw new Error('ไม่พบไฟล์รูปภาพ');
  if (file.type?.startsWith('video/')) {
    throw new Error('ไม่อนุญาตให้อัปโหลดไฟล์วิดีโอดิบ กรุณาวางลิงก์ YouTube แทน');
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WebP');
  }
  if (!userId) throw new Error('กรุณาเข้าสู่ระบบก่อนอัปโหลดภาพ');

  const compressed = await compressImageWithCanvas(file, {
    maxWidth: 1280,
    maxHeight: 1280,
    quality: 0.78,
    fileType: 'image/webp'
  });

  const rand = Math.random().toString(36).substring(2, 8);
  const path = `stores/${userId}/community/post_${Date.now()}_${rand}.webp`;
  const fileRef = ref(storage, path);

  const snapshot = await uploadBytes(fileRef, compressed, {
    contentType: compressed.type || 'image/webp',
    cacheControl: 'public, max-age=31536000, immutable',
    customMetadata: { uploadedBy: userId, folder: 'community' }
  });

  return getDownloadURL(snapshot.ref);
};

export const createCommunityPost = async ({
  categoryId,
  title,
  summary,
  structuredData,
  youtubeUrl = '',
  imageFiles = [],
  authorInfo
}) => {
  if (!authorInfo?.uid) throw new Error('กรุณาเข้าสู่ระบบก่อนสร้างโพสต์');

  const uploadedUrls = [];
  for (const file of (imageFiles || []).slice(0, 4)) {
    const url = await uploadCommunityImage(file, authorInfo.uid);
    uploadedUrls.push(url);
  }

  const payload = {
    categoryId,
    isPinned: false,
    status: 'published',
    title: String(title || '').trim(),
    summary: String(summary || '').trim(),
    structuredData: structuredData || {},
    images: uploadedUrls,
    youtubeUrl: String(youtubeUrl || '').trim(),
    authorId: authorInfo.uid,
    authorName: authorInfo.authorName || 'ร้านพาร์ทเนอร์',
    authorRole: authorInfo.authorRole || 'partner',
    authorPartnerId: authorInfo.partnerId || '',
    authorAvatar: authorInfo.authorAvatar || '',
    likesCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const docRef = await addDoc(collection(db, getCollectionPath(POSTS_COL)), payload);
  return {
    id: docRef.id,
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
};

export const addCommunityComment = async ({ postId, text, authorInfo }) => {
  if (!postId) throw new Error('ไม่พบโพสต์');
  if (!authorInfo?.uid) throw new Error('กรุณาเข้าสู่ระบบก่อนแสดงความคิดเห็น');

  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('กรุณากรอกข้อความความคิดเห็น');

  const postRef = doc(db, getCollectionPath(POSTS_COL), postId);
  const commentRef = doc(collection(db, getCollectionPath(POSTS_COL), postId, 'comments'));

  const commentPayload = {
    userId: authorInfo.uid,
    authorName: authorInfo.authorName || 'สมาชิก',
    authorRole: authorInfo.authorRole || 'member',
    authorPartnerId: authorInfo.partnerId || '',
    text: cleanText,
    status: 'published',
    createdAt: serverTimestamp()
  };

  const batch = writeBatch(db);
  batch.set(commentRef, commentPayload);
  batch.update(postRef, {
    commentsCount: increment(1),
    updatedAt: serverTimestamp()
  });
  await batch.commit();

  return {
    id: commentRef.id,
    ...commentPayload,
    createdAt: new Date().toISOString()
  };
};

export const submitCommunityReport = async ({
  postId,
  postTitle = '',
  postAuthorId = '',
  reason,
  note = '',
  reporter
}) => {
  if (!postId) throw new Error('ไม่พบโพสต์ที่ต้องการรายงาน');
  if (!reporter?.uid) throw new Error('กรุณาเข้าสู่ระบบก่อนส่งรายงาน');

  await addDoc(collection(db, getCollectionPath(REPORTS_COL)), {
    postId,
    postTitle: String(postTitle || '').slice(0, 200),
    postAuthorId: String(postAuthorId || ''),
    reason,
    note: String(note || '').trim().slice(0, 1000),
    reporterId: reporter.uid,
    reporterName: reporter.authorName || 'สมาชิก',
    status: 'open',
    createdAt: serverTimestamp()
  });
};
