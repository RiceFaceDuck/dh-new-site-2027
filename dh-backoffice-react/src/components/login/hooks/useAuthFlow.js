import { useState } from 'react';
import { signInWithPopup, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, googleProvider, db } from '../../../firebase/config';
import { userService, SUPER_ADMINS } from '../../../firebase/userService';
import { VALID_STAFF_ROLES } from '../../../firebase/userStaffService';
import { todoService } from '../../../firebase/todoService';
import { gasHistoryService } from '../../../firebase/gasHistoryService';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const PENDING_ROLES = ['pending', 'pending_approval', 'pending-staff'];
const ACTIVE_STAFF_ROLES = VALID_STAFF_ROLES.filter(r => !PENDING_ROLES.includes(r));

export const useAuthFlow = () => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [statusText, setStatusText] = useState('');
    const [attemptedEmail, setAttemptedEmail] = useState('');
    const [viewMode, setViewMode] = useState('login'); // 'login', 'register', 'status'
    const [statusData, setStatusData] = useState({ type: '', title: '', message: '' }); // type: 'pending', 'unauthorized', 'success'

    // ==========================================
    // 🔐 1. โหมดเข้าสู่ระบบ (UNIFIED GOOGLE SIGN-IN)
    // ==========================================
    const handleGoogleLogin = async () => {
        setError('');
        setLoading(true);
        setStatusText('กำลังเชื่อมต่อบัญชี Google...');
        setAttemptedEmail('');

        try {
            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;
            // 🔄 อัปเดตเวลาใช้งานทันทีหลัง Login ป้องกัน 12-Hour Inactivity Guard ใน AuthContext เตะออกด้วยค่าเก่า
            localStorage.setItem('dh_last_activity', Date.now().toString());
            setAttemptedEmail(user.email);

            setStatusText('กำลังตรวจสอบสิทธิ์ในระบบ...');
            // 🛡️ Unified Sign-In: อ่านโปรไฟล์จริงก่อน ห้ามแอบสร้าง role: 'user' (ลูกค้า) ที่ประตูหลังบ้าน
            const profile = await userService.getUserProfile(user.uid);
            const roleLower = String(profile?.role || '').toLowerCase().trim();

            // 🛡️ 1. ตรวจสอบกลุ่มเจ้าของร้าน / ผู้ดูแลสูงสุดก่อนเสมอ (ป้องกัน Owner ติดสถานะ Pending)
            const userEmail = (user.email || '').toLowerCase().trim();
            const isOwner = SUPER_ADMINS.map(e => e.toLowerCase().trim()).includes(userEmail);

            if (isOwner) {
                const hasCompleteOwnerProfile =
                    Boolean(profile) &&
                    profile.isStaff === true &&
                    profile.isActive === true &&
                    profile.isApproved === true &&
                    roleLower === 'owner';

                if (!hasCompleteOwnerProfile) {
                    setStatusText('กำลังเปิดสิทธิ์ระดับผู้ดูแลสูงสุด (Owner)...');
                    try {
                        if (!profile) {
                            await userService.syncUserProfile(user);
                        }
                        await userService.updateUserRole(user.uid, 'owner');
                        const userRef = doc(db, getCollectionPath('users'), user.uid);
                        await updateDoc(userRef, { isStaff: true, isActive: true, isApproved: true, role: 'owner', roles: ['Owner'] });
                    } catch (e) { console.error("Force owner role failed", e); }
                } else {
                    const userRef = doc(db, getCollectionPath('users'), user.uid);
                    updateDoc(userRef, { 'metadata.lastLogin': serverTimestamp() }).catch(() => {});
                }
            } else if (PENDING_ROLES.includes(roleLower) || profile?.status === 'pending') {
                // 🛑 พนักงานรายนี้ส่งคำขอไว้แล้ว อยู่ระหว่างรออนุมัติ
                await signOut(auth);
                setStatusData({
                    type: 'pending',
                    title: 'ผู้มีอำนาจกำลังตัดสินใจ',
                    message: 'บัญชีของคุณอยู่ระหว่างรอการตรวจสอบและอนุมัติจากผู้จัดการ'
                });
                setViewMode('status');
                setLoading(false);
                return;
            } else if (profile && (profile.isActive === false || profile.status === 'suspended')) {
                // 🚫 บัญชีถูกระงับการใช้งาน
                await signOut(auth);
                setStatusData({
                    type: 'unauthorized',
                    title: 'บัญชีถูกระงับการใช้งาน',
                    message: 'บัญชีของคุณถูกระงับสิทธิ์การเข้าถึง กรุณาติดต่อผู้จัดการระบบ'
                });
                setViewMode('status');
                setLoading(false);
                return;
            } else if (!profile?.isStaff && !ACTIVE_STAFF_ROLES.includes(roleLower)) {
                // ✨ บัญชีใหม่ หรือยังไม่มีสิทธิ์พนักงาน -> ปล่อยผ่านไปหน้า ProfileSetup อัตโนมัติ (ไม่สร้าง role: 'user' และไม่ signOut)
                setStatusText('พบบัญชีใหม่ กำลังเปิดหน้าลงทะเบียนพนักงาน...');
                setLoading(false);
                return;
            } else {
                // อัปเดตเวลาเข้าสู่ระบบล่าสุดแบบ non-blocking สำหรับพนักงานที่มีสิทธิ์แล้ว
                const userRef = doc(db, getCollectionPath('users'), user.uid);
                updateDoc(userRef, { 'metadata.lastLogin': serverTimestamp() }).catch(() => {});
            }

            setStatusData({
                type: 'success',
                title: 'ยืนยันตัวตนสำเร็จ',
                message: 'กำลังพาท่านเข้าสู่พื้นที่ทำงาน...',
                user: { name: user.displayName || 'พนักงาน', photo: user.photoURL }
            });
            setViewMode('status');

            gasHistoryService.log({
                level: 'INFO',
                module: 'AUTH',
                action: 'LOGIN',
                target: { id: user.uid, name: user.email },
                details: { method: 'Google' },
                actorOverride: { uid: user.uid, email: user.email, name: profile?.firstName || user.displayName || 'Staff' }
            });

            // 🔄 ปล่อยให้ AuthContext + React Router พาเข้าพื้นที่ทำงานรอบเดียวจบ (ไม่ใช้ window.location.replace เพื่อกันโหลดซ้ำ)
            localStorage.setItem('dh_last_activity', Date.now().toString());
            setLoading(false);

        } catch (err) {
            console.error("Login Error:", err);
            if (err.code === 'auth/popup-closed-by-user') {
                setError('คุณได้ยกเลิกการเข้าระบบก่อนทำรายการเสร็จ');
            } else {
                setError('เกิดข้อผิดพลาดในการเชื่อมต่อกับ Google กรุณาลองใหม่');
            }
            setLoading(false);
        }
    };

    const handleEmailLogin = async (email, password) => {
        setError('');
        setLoading(true);
        setStatusText('กำลังเข้าสู่ระบบด้วยอีเมล...');
        setAttemptedEmail(email);

        try {
            const result = await signInWithEmailAndPassword(auth, email, password);
            const user = result.user;
            localStorage.setItem('dh_last_activity', Date.now().toString());

            setStatusText('กำลังตรวจสอบข้อมูลในระบบ...');
            const profile = await userService.getUserProfile(user.uid);
            const roleLower = String(profile?.role || '').toLowerCase().trim();

            // 🛡️ 1. ตรวจสอบกลุ่มเจ้าของร้าน / ผู้ดูแลสูงสุดก่อนเสมอ (ป้องกัน Owner ติดสถานะ Pending)
            const userEmail = (user.email || '').toLowerCase().trim();
            const isOwner = SUPER_ADMINS.map(e => e.toLowerCase().trim()).includes(userEmail);

            if (isOwner) {
                const hasCompleteOwnerProfile =
                    Boolean(profile) &&
                    profile.isStaff === true &&
                    profile.isActive === true &&
                    profile.isApproved === true &&
                    roleLower === 'owner';

                if (!hasCompleteOwnerProfile) {
                    setStatusText('กำลังเปิดสิทธิ์ระดับผู้ดูแลสูงสุด (Owner)...');
                    try {
                        if (!profile) {
                            await userService.syncUserProfile(user);
                        }
                        await userService.updateUserRole(user.uid, 'owner');
                        const userRef = doc(db, getCollectionPath('users'), user.uid);
                        await updateDoc(userRef, { isStaff: true, isActive: true, isApproved: true, role: 'owner', roles: ['Owner'] });
                    } catch (e) { console.error("Force owner role failed", e); }
                } else {
                    const userRef = doc(db, getCollectionPath('users'), user.uid);
                    updateDoc(userRef, { 'metadata.lastLogin': serverTimestamp() }).catch(() => {});
                }
            } else if (PENDING_ROLES.includes(roleLower) || profile?.status === 'pending') {
                await signOut(auth);
                setStatusData({
                    type: 'pending',
                    title: 'ผู้มีอำนาจกำลังตัดสินใจ',
                    message: 'บัญชีของคุณอยู่ระหว่างรอการตรวจสอบและอนุมัติจากผู้จัดการ'
                });
                setViewMode('status');
                setLoading(false);
                return;
            } else if (!profile?.isStaff && !ACTIVE_STAFF_ROLES.includes(roleLower)) {
                await signOut(auth);
                setStatusData({
                    type: 'unauthorized',
                    title: 'คุณไม่มีสิทธิ์',
                    message: 'คุณไม่ใช่เจ้าหน้าที่พนักงานของ DH Notebook'
                });
                setViewMode('status');
                setLoading(false);
                return;
            } else {
                const userRef = doc(db, getCollectionPath('users'), user.uid);
                updateDoc(userRef, { 'metadata.lastLogin': serverTimestamp() }).catch(() => {});
            }

            setStatusData({
                type: 'success',
                title: 'ยืนยันตัวตนสำเร็จ',
                message: 'กำลังพาท่านเข้าสู่พื้นที่ทำงาน...',
                user: { name: user.displayName || 'พนักงาน', photo: user.photoURL }
            });
            setViewMode('status');

            gasHistoryService.log({
                level: 'INFO',
                module: 'AUTH',
                action: 'LOGIN',
                target: { id: user.uid, name: user.email },
                details: { method: 'Email' },
                actorOverride: { uid: user.uid, email: user.email, name: profile?.firstName || 'Staff' }
            });

            localStorage.setItem('dh_last_activity', Date.now().toString());
            setLoading(false);

        } catch (err) {
            console.error("Login Error:", err);
            if (err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
                setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
            } else if (err.code === 'auth/operation-not-allowed') {
                setError('ระบบล็อกอินด้วยอีเมลยังไม่เปิดใช้งานใน Firebase (Operation Not Allowed)');
            } else {
                setError('เกิดข้อผิดพลาด กรุณาลองใหม่: ' + err.message);
            }
            setLoading(false);
        }
    };

    // ==========================================
    // 📝 2. โหมดลงทะเบียนพนักงานใหม่ (REGISTER)
    // ==========================================
    const handleStaffRegistration = async (regForm) => {
        // Basic Validation
        if (!regForm.firstName || !regForm.lastName || !regForm.nickname || !regForm.startDate || !regForm.age) {
            setError('กรุณากรอกข้อมูลให้ครบถ้วนทุกช่อง');
            return;
        }

        setError('');
        setLoading(true);
        setStatusText('กำลังเชื่อมต่อบัญชี Google ของคุณ...');

        try {
            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;
            setAttemptedEmail(user.email);

            // เช็คว่ามีบัญชีแล้วหรือยัง
            const existingProfile = await userService.getUserProfile(user.uid);
            const existingRole = String(existingProfile?.role || '').toLowerCase().trim();
            if (existingProfile && existingRole && !['user', 'customer', 'retail'].includes(existingRole)) {
                if (PENDING_ROLES.includes(existingRole)) {
                    setStatusData({
                        type: 'pending',
                        title: 'ส่งคำขอสำเร็จแล้ว',
                        message: 'บัญชีของคุณเคยส่งคำขอแล้ว และผู้มีอำนาจกำลังตัดสินใจ'
                    });
                    setViewMode('status');
                    await signOut(auth);
                    setLoading(false);
                    return;
                } else {
                    // ถ้าเป็นพนักงานอยู่แล้ว ปล่อยให้ AuthContext พาเข้าพื้นที่ทำงานอัตโนมัติ (ไม่สั่งรีโหลดซ้ำ)
                    localStorage.setItem('dh_last_activity', Date.now().toString());
                    setLoading(false);
                    return;
                }
            }

            setStatusText('กำลังส่งคำร้องขอเข้าทำงานไปยังผู้จัดการ...');
            
            // 1. ลงทะเบียนเป็นสถานะ Pending
            await userService.registerPendingStaff(user.uid, user.email, {
                ...regForm,
                photoURL: user.photoURL || null
            });
            
            // 2. สร้าง To-do ให้ผู้จัดการอนุมัติ
            await todoService.createStaffApprovalTask({
                uid: user.uid,
                email: user.email,
                ...regForm
            });

            setStatusData({
                type: 'pending',
                title: 'ส่งคำขอสำเร็จ',
                message: 'ข้อมูลของคุณถูกส่งไปยังผู้จัดการแล้ว คุณจะสามารถเข้าใช้งานระบบได้ทันทีหลังจากได้รับการอนุมัติ',
                user: { name: `${regForm.firstName} ${regForm.lastName}`, photo: user.photoURL }
            });
            setViewMode('status');
            
            // เตะออกจากระบบ Auth ป้องกันไม่ให้แอบเข้าแอปโดยไม่ตั้งใจ
            await signOut(auth);

        } catch (err) {
            console.error("Registration Error:", err);
            if (err.code === 'auth/popup-closed-by-user') {
              setError('คุณได้ยกเลิกการเข้าระบบก่อนทำรายการเสร็จ');
            } else {
              setError('ไม่สามารถลงทะเบียนได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
            }
            setLoading(false);
        }
    };

    const resetFlow = () => {
        setViewMode('login');
        setError('');
        setAttemptedEmail('');
    };

    return {
        viewMode,
        setViewMode,
        loading,
        error,
        setError,
        statusText,
        attemptedEmail,
        statusData,
        handleGoogleLogin,
        handleEmailLogin,
        handleStaffRegistration,
        resetFlow
    };
};
