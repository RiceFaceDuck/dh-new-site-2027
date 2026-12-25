import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  checkCommunityAuthorEligibility,
  fetchCommunityPostsPage,
  checkUserLikedPost,
  togglePostLike,
  createCommunityPost,
  submitCommunityReport
} from '../firebase/communityService';

export const useCommunityFeed = () => {
  const { currentUser, profile } = useAuth();
  const { showToast } = useToast();
  const userId = currentUser?.uid || '';
  const userDisplayName = currentUser?.displayName || '';

  const [posts, setPosts] = useState([]);
  const [likedIds, setLikedIds] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [eligibility, setEligibility] = useState({
    canPost: false,
    authorRole: 'guest',
    partnerId: '',
    authorName: '',
    authorAvatar: ''
  });

  useEffect(() => {
    let active = true;
    checkCommunityAuthorEligibility(currentUser, profile).then((res) => {
      if (active) setEligibility(res);
    });
    return () => {
      active = false;
    };
  }, [currentUser, profile]);

  const loadInitialFeed = useCallback(async (categoryId) => {
    setLoading(true);
    try {
      const res = await fetchCommunityPostsPage({ categoryId, pageSize: 15 });
      setPosts(res.items);
      setCursor(res.nextCursor);
      setHasMore(res.hasMore);

      if (userId && res.items.length > 0) {
        const checks = await Promise.all(
          res.items.map(async (p) => {
            try {
              const liked = await checkUserLikedPost(p.id, userId);
              return liked ? p.id : null;
            } catch {
              return null;
            }
          })
        );
        setLikedIds(checks.filter(Boolean));
      } else {
        setLikedIds([]);
      }
    } catch (err) {
      console.error('Failed to load community feed:', err);
      showToast('ไม่สามารถโหลดฟีดชุมชนช่างได้ในขณะนี้', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    loadInitialFeed(selectedCategory);
  }, [selectedCategory, loadInitialFeed]);

  const loadMore = useCallback(async () => {
    if (!hasMore || !cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchCommunityPostsPage({
        categoryId: selectedCategory,
        pageSize: 15,
        lastDoc: cursor
      });
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const nextItems = res.items.filter((p) => !seen.has(p.id));
        return [...prev, ...nextItems];
      });
      setCursor(res.nextCursor);
      setHasMore(res.hasMore);

      if (userId && res.items.length > 0) {
        const checks = await Promise.all(
          res.items.map(async (p) => {
            try {
              const liked = await checkUserLikedPost(p.id, userId);
              return liked ? p.id : null;
            } catch {
              return null;
            }
          })
        );
        const added = checks.filter(Boolean);
        if (added.length > 0) {
          setLikedIds((prev) => Array.from(new Set([...prev, ...added])));
        }
      }
    } catch (err) {
      console.error('Failed to load more posts:', err);
      showToast('โหลดโพสต์เพิ่มเติมไม่สำเร็จ', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, cursor, loadingMore, selectedCategory, userId, showToast]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((p) => {
      const haystack = [
        p.title,
        p.summary,
        p.authorName,
        ...Object.values(p.structuredData || {}).flat()
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, searchQuery]);

  const handleToggleLike = useCallback(async (postId) => {
    if (!userId) {
      showToast('กรุณาเข้าสู่ระบบสมาชิกก่อนกดถูกใจโพสต์', 'info');
      return;
    }

    const wasLiked = likedIds.includes(postId);
    setLikedIds((prev) => (wasLiked ? prev.filter((id) => id !== postId) : [...prev, postId]));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likesCount: Math.max(0, Number(p.likesCount || 0) + (wasLiked ? -1 : 1)) }
          : p
      )
    );

    try {
      const res = await togglePostLike(postId, userId);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likesCount: res.likesCount } : p))
      );
    } catch (err) {
      setLikedIds((prev) => (wasLiked ? [...prev, postId] : prev.filter((id) => id !== postId)));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likesCount: Math.max(0, Number(p.likesCount || 0) + (wasLiked ? 1 : -1)) }
            : p
        )
      );
      showToast(err?.message || 'กดถูกใจไม่สำเร็จ', 'error');
    }
  }, [userId, likedIds, showToast]);

  const handleCreatePost = useCallback(async (postInput) => {
    if (!userId || !eligibility.canPost) {
      showToast('เฉพาะร้านพาร์ทเนอร์หรือแอดมินจึงสามารถสร้างโพสต์ได้', 'error');
      return false;
    }

    setIsSubmitting(true);
    try {
      const created = await createCommunityPost({
        ...postInput,
        authorInfo: {
          uid: userId,
          authorName: eligibility.authorName,
          authorRole: eligibility.authorRole,
          partnerId: eligibility.partnerId,
          authorAvatar: eligibility.authorAvatar
        }
      });
      setPosts((prev) => [created, ...prev]);
      showToast('เผยแพร่โพสต์ในชุมชนช่างเรียบร้อยแล้ว', 'success');
      return true;
    } catch (err) {
      console.error('Failed to create post:', err);
      showToast(err?.message || 'ไม่สามารถสร้างโพสต์ได้', 'error');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [userId, eligibility, showToast]);

  const handleSubmitReport = useCallback(async ({ postId, postTitle, postAuthorId, reason, note }) => {
    if (!userId) {
      showToast('กรุณาเข้าสู่ระบบก่อนส่งรายงานโพสต์', 'info');
      return false;
    }
    try {
      await submitCommunityReport({
        postId,
        postTitle,
        postAuthorId,
        reason,
        note,
        reporter: {
          uid: userId,
          authorName: eligibility.authorName || userDisplayName || 'สมาชิก'
        }
      });
      showToast('ส่งรายงานให้ทีมผู้ดูแลเรียบร้อยแล้ว', 'success');
      return true;
    } catch (err) {
      console.error('Failed to submit report:', err);
      showToast('ส่งรายงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 'error');
      return false;
    }
  }, [userId, userDisplayName, eligibility.authorName, showToast]);

  return {
    posts: filteredPosts,
    totalLoadedCount: posts.length,
    likedIds,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    loading,
    loadingMore,
    isSubmitting,
    hasMore,
    loadMore,
    eligibility,
    isAuthenticated: Boolean(currentUser?.uid),
    handleToggleLike,
    handleCreatePost,
    handleSubmitReport
  };
};
