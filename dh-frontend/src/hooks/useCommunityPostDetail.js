import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  checkCommunityAuthorEligibility,
  fetchCommunityPostById,
  fetchPostCommentsPage,
  checkUserLikedPost,
  togglePostLike,
  addCommunityComment,
  submitCommunityReport
} from '../firebase/communityService';

export const useCommunityPostDetail = (postId) => {
  const { currentUser, profile } = useAuth();
  const { showToast } = useToast();
  const userId = currentUser?.uid || '';
  const userDisplayName = currentUser?.displayName || '';

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [isLiked, setIsLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [commentCursor, setCommentCursor] = useState(null);
  const [hasMoreComments, setHasMoreComments] = useState(false);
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

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      try {
        const fetchedPost = await fetchCommunityPostById(postId);
        if (!active) return;

        setPost(fetchedPost);
        if (!fetchedPost) {
          setComments([]);
          setIsLiked(false);
          return;
        }

        const [commentsRes, liked] = await Promise.all([
          fetchPostCommentsPage({ postId, pageSize: 20 }),
          userId ? checkUserLikedPost(postId, userId) : Promise.resolve(false)
        ]);
        if (!active) return;

        setComments(commentsRes.items);
        setCommentCursor(commentsRes.nextCursor);
        setHasMoreComments(commentsRes.hasMore);
        setIsLiked(Boolean(liked));
      } catch (err) {
        console.error('Failed to load post detail:', err);
        if (active) setPost(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [postId, userId]);

  const loadMoreComments = useCallback(async () => {
    if (!hasMoreComments || !commentCursor || loadingMoreComments) return;
    setLoadingMoreComments(true);
    try {
      const res = await fetchPostCommentsPage({
        postId,
        pageSize: 20,
        lastDoc: commentCursor
      });
      setComments((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...res.items.filter((c) => !seen.has(c.id))];
      });
      setCommentCursor(res.nextCursor);
      setHasMoreComments(res.hasMore);
    } catch (err) {
      console.error('Failed to load more comments:', err);
      showToast('โหลดความคิดเห็นเพิ่มเติมไม่สำเร็จ', 'error');
    } finally {
      setLoadingMoreComments(false);
    }
  }, [hasMoreComments, commentCursor, loadingMoreComments, postId, showToast]);

  const handleToggleLike = useCallback(async () => {
    if (!userId) {
      showToast('กรุณาเข้าสู่ระบบสมาชิกก่อนกดถูกใจโพสต์', 'info');
      return;
    }
    if (!post) return;

    const prevLiked = isLiked;
    const prevCount = Number(post.likesCount || 0);
    setIsLiked(!prevLiked);
    setPost((prev) => (prev ? { ...prev, likesCount: Math.max(0, prevCount + (prevLiked ? -1 : 1)) } : prev));

    try {
      const res = await togglePostLike(post.id, userId);
      setIsLiked(res.liked);
      setPost((prev) => (prev ? { ...prev, likesCount: res.likesCount } : prev));
    } catch (err) {
      setIsLiked(prevLiked);
      setPost((prev) => (prev ? { ...prev, likesCount: prevCount } : prev));
      showToast(err?.message || 'กดถูกใจไม่สำเร็จ', 'error');
    }
  }, [userId, isLiked, post, showToast]);

  const handleAddComment = useCallback(async (text) => {
    if (!userId) {
      showToast('กรุณาเข้าสู่ระบบก่อนแสดงความคิดเห็น', 'info');
      return;
    }
    if (!post) return;

    try {
      const created = await addCommunityComment({
        postId: post.id,
        text,
        authorInfo: {
          uid: userId,
          authorName: eligibility.authorName || userDisplayName || 'สมาชิก',
          authorRole: eligibility.authorRole === 'guest' ? 'member' : eligibility.authorRole,
          partnerId: eligibility.partnerId
        }
      });
      setComments((prev) => [...prev, created]);
      setPost((prev) => (prev ? { ...prev, commentsCount: Number(prev.commentsCount || 0) + 1 } : prev));
      showToast('ส่งความคิดเห็นเรียบร้อยแล้ว', 'success');
    } catch (err) {
      console.error('Failed to add comment:', err);
      showToast(err?.message || 'ส่งความคิดเห็นไม่สำเร็จ', 'error');
    }
  }, [userId, userDisplayName, eligibility, post, showToast]);

  const handleSubmitReport = useCallback(async ({ reason, note }) => {
    if (!userId) {
      showToast('กรุณาเข้าสู่ระบบก่อนส่งรายงานโพสต์', 'info');
      return false;
    }
    if (!post) return false;

    try {
      await submitCommunityReport({
        postId: post.id,
        postTitle: post.title,
        postAuthorId: post.authorId,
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
  }, [userId, userDisplayName, eligibility.authorName, post, showToast]);

  return {
    post,
    comments,
    isLiked,
    loading,
    loadingMoreComments,
    hasMoreComments,
    loadMoreComments,
    isAuthenticated: Boolean(currentUser?.uid),
    handleToggleLike,
    handleAddComment,
    handleSubmitReport
  };
};
