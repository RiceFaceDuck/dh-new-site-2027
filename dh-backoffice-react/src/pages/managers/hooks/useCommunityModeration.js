import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../contexts/AuthContext';
import { communityModerationService } from '../../../firebase/communityModerationService';

export const useCommunityModeration = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('reports');
  const [reportFilter, setReportFilter] = useState('open');
  const [postFilter, setPostFilter] = useState('all');
  const [reports, setReports] = useState([]);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [rList, pList] = await Promise.all([
        communityModerationService.listReports({ statusFilter: reportFilter, pageSize: 25 }),
        communityModerationService.listPosts({ statusFilter: postFilter, pageSize: 25 })
      ]);
      setReports(rList);
      setPosts(pList);
    } catch (err) {
      console.error('Failed to load community moderation data:', err);
      toast.error('โหลดข้อมูลชุมชนช่างไม่สำเร็จ');
    } finally {
      setIsLoading(false);
    }
  }, [reportFilter, postFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTogglePostStatus = async (post) => {
    const nextStatus = post.status === 'hidden' ? 'published' : 'hidden';
    setBusyId(post.id);
    try {
      await communityModerationService.updatePostStatus(post.id, nextStatus);
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, status: nextStatus } : p))
      );
      toast.success(nextStatus === 'hidden' ? 'ซ่อนโพสต์เรียบร้อยแล้ว' : 'เปิดเผยแพร่โพสต์แล้ว');
    } catch (err) {
      console.error(err);
      toast.error('อัปเดตสถานะโพสต์ไม่สำเร็จ');
    } finally {
      setBusyId('');
    }
  };

  const handleTogglePin = async (post) => {
    const nextPin = !post.isPinned;
    setBusyId(post.id);
    try {
      await communityModerationService.togglePostPin(post.id, nextPin);
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, isPinned: nextPin } : p))
      );
      toast.success(nextPin ? 'ปักหมุดโพสต์แล้ว' : 'ยกเลิกการปักหมุดแล้ว');
    } catch (err) {
      console.error(err);
      toast.error('เปลี่ยนสถานะปักหมุดไม่สำเร็จ');
    } finally {
      setBusyId('');
    }
  };

  const handleDeletePost = async (postId) => {
    setBusyId(postId);
    try {
      await communityModerationService.deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setConfirmDeleteId('');
      toast.success('ลบโพสต์เรียบร้อยแล้ว');
    } catch (err) {
      console.error(err);
      toast.error('ลบโพสต์ไม่สำเร็จ');
    } finally {
      setBusyId('');
    }
  };

  const handleResolveReport = async (reportId, nextStatus) => {
    setBusyId(reportId);
    try {
      await communityModerationService.updateReportStatus(
        reportId,
        nextStatus,
        user?.email || ''
      );
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus } : r))
      );
      toast.success(nextStatus === 'resolved' ? 'ปิดรายงานเรียบร้อยแล้ว' : 'ปัดตกรายงานแล้ว');
    } catch (err) {
      console.error(err);
      toast.error('อัปเดตสถานะรายงานไม่สำเร็จ');
    } finally {
      setBusyId('');
    }
  };

  return {
    activeTab,
    setActiveTab,
    reportFilter,
    setReportFilter,
    postFilter,
    setPostFilter,
    reports,
    posts,
    isLoading,
    busyId,
    confirmDeleteId,
    setConfirmDeleteId,
    loadData,
    handleTogglePostStatus,
    handleTogglePin,
    handleDeletePost,
    handleResolveReport
  };
};
