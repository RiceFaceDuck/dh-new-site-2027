import { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore'; 
import { db } from '../../../firebase/config';
import { userService, SUPER_ADMINS } from '../../../firebase/userService';
import { resolveStaffStatus } from '../../../firebase/userStaffService';
import { historyService } from '../../../firebase/historyService';
import { auth } from '../../../firebase/config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export function useStaffManagement() {
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'active' | 'pending' | 'suspended'
  const [showSuspended, setShowSuspended] = useState(false);
  
  const [toast, setToast] = useState(null);
  const [modalConfig, setModalConfig] = useState(null);
  
  const [editingStaff, setEditingStaff] = useState(null);
  const [viewingStaff, setViewingStaff] = useState(null); 
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: staffList = [], isLoading: loading, refetch: fetchStaff } = useQuery({
    queryKey: ['staffList', 'all'],
    queryFn: async () => {
      const data = await userService.getAllStaff(true);
      return data.sort((a, b) => {
        if (SUPER_ADMINS.includes(a.email)) return -1;
        if (SUPER_ADMINS.includes(b.email)) return 1;
        return 0;
      });
    }
  });

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const openModal = (title, desc, actionFn, isDanger = false) => {
    setModalConfig({
      isOpen: true, title, desc, action: actionFn, type: isDanger ? 'danger' : 'warning'
    });
  };
  const closeModal = () => setModalConfig(null);

  const handleRoleChange = async (uid, newRole, email) => {
    if (SUPER_ADMINS.includes(email)) {
      return showToast('error', 'ไม่อนุญาตให้เปลี่ยนสิทธิ์ของเจ้าของระบบ');
    }
    openModal(
      'ยืนยันการปรับเปลี่ยนตำแหน่ง',
      `คุณต้องการเปลี่ยนตำแหน่งของ ${email} เป็น ${newRole} ใช่หรือไม่?`,
      async () => {
        try {
          await userService.updateUserRole(auth.currentUser?.uid || uid, uid, newRole);
          
          let isStaffNew = true;
          if (newRole === 'pending' || newRole === 'pending_approval') {
              isStaffNew = false;
          }

          try {
            const userRef = doc(db, getCollectionPath('users'), uid);
            await updateDoc(userRef, { 
              isStaff: isStaffNew, 
              isActive: isStaffNew,
              isApproved: isStaffNew,
              ...(isStaffNew ? { status: 'active', isDeleted: false } : {})
            });
          } catch(e) { console.error("Force update isStaff failed", e); }
          
          // Log role change
          await historyService.addLog('StaffManagement', 'UpdateRole', uid, `เปลี่ยนตำแหน่งพนักงาน ${email} เป็น ${newRole}`, auth.currentUser?.uid);

          // Update React Query Cache directly for instant UI update
          queryClient.setQueryData(['staffList', 'all'], (old) => 
            old ? old.map(staff => 
              staff.id === uid ? {
                ...staff,
                role: newRole,
                computedRole: newRole.toLowerCase(),
                roles: [newRole],
                isStaff: isStaffNew,
                isActive: isStaffNew,
                isApproved: isStaffNew,
                ...(isStaffNew ? { status: 'active', isDeleted: false } : {})
              } : staff
            ) : []
          );
          showToast('success', 'อัปเดตตำแหน่งสำเร็จ');
        } catch (error) {
          console.error("Update Role Failed:", error);
          showToast('error', 'เกิดข้อผิดพลาดในการอัปเดตตำแหน่ง');
        }
      }
    );
  };

  const handleToggleStatus = async (uid, currentStatus, email) => {
    if (SUPER_ADMINS.includes(email)) {
      return showToast('error', 'ไม่อนุญาตให้ระงับการใช้งานเจ้าของระบบ');
    }
    const isSuspending = currentStatus === true;
    const actionText = isSuspending ? 'ระงับการใช้งาน' : 'ปลดแบน/คืนสิทธิ์';
    
    openModal(
      `ยืนยันการ${actionText}`,
      `คุณแน่ใจหรือไม่ที่จะ${actionText}บัญชี ${email}?`,
      async () => {
        try {
          if (isSuspending) {
            await userService.suspendUser(uid, uid);
          } else {
            await userService.restoreUser(uid, uid);
          }

          // Log status change
          await historyService.addLog('StaffManagement', isSuspending ? 'Suspend' : 'Restore', uid, `${actionText}บัญชีพนักงาน ${email}`, auth.currentUser?.uid);

          // Update React Query Cache directly
          queryClient.setQueryData(['staffList', 'all'], (old) => 
            old ? old.map(staff => 
              staff.id === uid ? { ...staff, isActive: !isSuspending } : staff
            ) : []
          );
          showToast('success', `ดำเนินการ${actionText}สำเร็จ`);
        } catch (error) {
    console.error("🔥 Error:", error);

          showToast('error', `ไม่สามารถ${actionText}ได้`);
        }
      },
      isSuspending
    );
  };

  const handleDeleteStaff = (uid, email) => {
    if (SUPER_ADMINS.includes(email)) {
      return showToast('error', 'ไม่อนุญาตให้ลบเจ้าของระบบ');
    }
    openModal(
      'ยืนยันการลบพนักงาน',
      `คำเตือน: คุณกำลังจะลบ ${email} ออกจากระบบ ข้อมูลนี้จะไม่สามารถกู้คืนได้ ยืนยันหรือไม่?`,
      async () => {
        try {
          const currentAdminUid = auth.currentUser?.uid || 'system';
          await userService.deleteUser(currentAdminUid, uid, { isStaffRemoval: true });
          
          // Log delete
          await historyService.addLog('StaffManagement', 'Delete', uid, `ลบบัญชีพนักงาน ${email}`, currentAdminUid);

          // Update React Query Cache directly
          queryClient.setQueryData(['staffList', 'all'], (old) => 
            old ? old.filter(staff => staff.id !== uid) : []
          );
          showToast('success', 'ลบพนักงานสำเร็จ');
        } catch (error) {
          console.error("🔥 Error:", error);
          showToast('error', error.message || 'ลบพนักงานล้มเหลว');
        }
      },
      true 
    );
  };

  const emailCounts = useMemo(() => {
    const counts = {};
    staffList.forEach((s) => {
      const em = String(s.email || '').trim().toLowerCase();
      if (em) counts[em] = (counts[em] || 0) + 1;
    });
    return counts;
  }, [staffList]);

  const statusCounts = useMemo(() => {
    const out = { all: 0, active: 0, pending: 0, suspended: 0 };
    staffList.forEach((s) => {
      const st = resolveStaffStatus(s);
      if (st === 'deleted') return;
      out.all += 1;
      if (st === 'pending' || st === 'suspended' || st === 'active') {
        out[st] += 1;
      }
    });
    return out;
  }, [staffList]);

  const filteredStaff = staffList.filter(staff => {
    const st = resolveStaffStatus(staff);
    if (st === 'deleted') return false;
    if (statusTab !== 'all' && st !== statusTab) return false;
    
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = !q || [staff.email, staff.displayName, staff.firstName, staff.lastName, staff.nickname, staff.role]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
    
    const staffRole = staff.computedRole || staff.role || (staff.roles ? staff.roles[0] : '');
    const matchesRole = roleFilter === 'all' || 
      (staffRole && staffRole.toLowerCase() === roleFilter.toLowerCase());

    return matchesSearch && matchesRole;
  });

  return {
    loading,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    statusTab,
    setStatusTab,
    statusCounts,
    emailCounts,
    showSuspended,
    setShowSuspended,
    toast,
    modalConfig,
    closeModal,
    editingStaff,
    setEditingStaff,
    viewingStaff,
    setViewingStaff,
    showAddModal,
    setShowAddModal,
    filteredStaff,
    handleRoleChange,
    handleToggleStatus,
    handleDeleteStaff,
    fetchStaff,
    showToast
  };
}
