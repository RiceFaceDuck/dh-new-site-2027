import { db, auth } from './config';
import { limit, collection, doc, getDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { historyService } from './historyService';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { creditCacheManager, CREDIT_CACHE_KEYS, CREDIT_CACHE_TTL } from './credit/creditCacheManager';
import { resolveSmartUid } from './credit/creditActionService';
import { readCachedCustomers } from '../pages/Customers/services/customerCacheService';



const getUserDocRef = (uid) => doc(db, getCollectionPath('users'), uid);

export const updateUserProfile = async (uid, data) => {
    try {
        const userRef = getUserDocRef(uid);
        await updateDoc(userRef, {
            ...data,
            'metadata.updatedAt': serverTimestamp()
        });
        
        await historyService.addLog('UserManagement', 'UpdateProfile', uid, `แก้ไขโปรไฟล์ผู้ใช้ UID: ${uid}`, auth.currentUser?.uid);
        return { success: true };
    } catch (error) {
        console.error("❌ [UserManagementService] Update Profile Error:", error);
        throw error;
    }
};

export const updateUserRole = async (arg1, arg2, arg3) => {
    try {
        let adminId;
        let targetUid;
        let newRole;

        if (arg3 !== undefined) {
            // 3 arguments signature: (adminId, targetUid, newRole)
            adminId = arg1;
            targetUid = arg2;
            newRole = arg3;
        } else {
            // 2 arguments signature: (targetUid, newRole)
            targetUid = arg1;
            newRole = arg2;
            adminId = auth.currentUser?.uid || null;
        }

        if (!targetUid || typeof targetUid !== 'string' || !newRole) {
            throw new Error(`Invalid arguments to updateUserRole: targetUid=${targetUid}, newRole=${newRole}`);
        }

        const userRef = getUserDocRef(targetUid);
        await updateDoc(userRef, { 
            role: newRole,
            'metadata.roleUpdatedAt': serverTimestamp(),
            'metadata.roleUpdatedBy': adminId
        });
        
        await historyService.addLog('UserManagement', 'UpdateRole', targetUid, `เปลี่ยนตำแหน่งผู้ใช้ UID: ${targetUid} เป็น ${newRole}`, adminId || auth.currentUser?.uid);
        console.log(`✅ [UserManagementService] Role updated to ${newRole} for UID: ${targetUid}`);
        return { success: true };
    } catch (error) {
        console.error("❌ [UserManagementService] Update Role Error:", error);
        throw error;
    }
};

const runCascadeUserDeactivation = async (targetUid, actorUid) => {
    try {
        const { query, where, getDocs, writeBatch } = await import('firebase/firestore');
        const batch = writeBatch(db);
        let hasUpdates = false;

        // 1. Disable in partners collection
        const partnersRef = collection(db, getCollectionPath('partners'));
        const partnersQ = query(partnersRef, where('ownerId', '==', targetUid), limit(300));
        const partnersSnap = await getDocs(partnersQ);
        partnersSnap.forEach(docSnap => {
            batch.update(docSnap.ref, { isActive: false, updatedAt: serverTimestamp() });
            hasUpdates = true;
        });

        // 2. Delete from ActivePartners (Frontend Map Pins)
        const activePartnerRef = doc(db, getCollectionPath('ActivePartners'), targetUid);
        batch.delete(activePartnerRef);
        hasUpdates = true;

        // 3. Pause active ads
        const adCols = ['partner_ads', 'billboard_ads', 'user_sku_ads'];
        const adPromises = adCols.map(col => {
            const adsRef = collection(db, getCollectionPath(col));
            const adsQ = query(adsRef, where('ownerId', '==', targetUid), limit(300));
            return getDocs(adsQ);
        });
        
        const adSnapshots = await Promise.all(adPromises);
        adSnapshots.forEach(adsSnap => {
            adsSnap.forEach(adDoc => {
                batch.update(adDoc.ref, {
                    status: 'paused',
                    isActive: false,
                    pauseReason: 'Owner account was deleted/suspended',
                    updatedAt: serverTimestamp()
                });
                hasUpdates = true;
            });
        });

        // 4. Cancel active/pending todos (as creator, assignee, or customer)
        const todosRef = collection(db, getCollectionPath('todos'));
        const activeStatuses = ['todo', 'in_progress', 'pending', 'pending_manager', 'waiting_item', 'processing'];
        
        const q1 = query(todosRef, where('createdByUid', '==', targetUid), where('status', 'in', activeStatuses), limit(300));
        const q2 = query(todosRef, where('customerUid', '==', targetUid), where('status', 'in', activeStatuses), limit(300));
        const q3 = query(todosRef, where('assignedTo', '==', targetUid), where('status', 'in', activeStatuses), limit(300));
        const q4 = query(todosRef, where('payload.customerUid', '==', targetUid), where('status', 'in', activeStatuses), limit(300));

        const [snap1, snap2, snap3, snap4] = await Promise.all([
            getDocs(q1), getDocs(q2), getDocs(q3), getDocs(q4)
        ]);

        const processedTodoIds = new Set();
        const processSnap = (snap) => {
            snap.forEach((docSnap) => {
                if (!processedTodoIds.has(docSnap.id)) {
                    processedTodoIds.add(docSnap.id);
                    batch.update(docSnap.ref, {
                        status: 'cancelled',
                        cancelReason: 'Creator/assignee/customer account was suspended or deleted',
                        updatedAt: serverTimestamp()
                    });
                    hasUpdates = true;
                }
            });
        };

        processSnap(snap1);
        processSnap(snap2);
        processSnap(snap3);
        processSnap(snap4);

        if (hasUpdates) {
            await batch.commit();
            await historyService.addLog('UserManagement', 'CascadeDeactivate', targetUid, `ลบร้านช่างบนแผนที่ ระงับโฆษณา และยกเลิกงาน Todo ที่เกี่ยวข้องกับ UID: ${targetUid}`, actorUid);
        }
    } catch (err) {
        console.error("🔥 Error during cascade deactivation:", err);
    }
};

export const suspendUser = async (adminId, targetUid) => {
    try {
        const userRef = getUserDocRef(targetUid);
        await updateDoc(userRef, { 
            status: 'suspended',
            isActive: false
        });
        
        await historyService.addLog('UserManagement', 'SuspendUser', targetUid, `ระงับบัญชีผู้ใช้ UID: ${targetUid}`, adminId || auth.currentUser?.uid);
        
        // 🔒 Cascade deactivation for partners, ActivePartners, ads, and todos
        await runCascadeUserDeactivation(targetUid, adminId || auth.currentUser?.uid || 'system');
        
        return { success: true };
    } catch (error) {
        throw error;
    }
};

export const restoreUser = async (adminId, targetUid) => {
    try {
        const userRef = getUserDocRef(targetUid);
        const userSnap = await getDoc(userRef);
        const isStaffUser = userSnap.exists() ? (userSnap.data().isStaff === true) : false;

        await updateDoc(userRef, { 
            status: 'active',
            isDeleted: false,
            isActive: isStaffUser,
            ...(isStaffUser ? { isApproved: true } : {})
        });
        
        await historyService.addLog('UserManagement', 'RestoreUser', targetUid, `ยกเลิกระงับบัญชีผู้ใช้ UID: ${targetUid}`, adminId || auth.currentUser?.uid);
        return { success: true };
    } catch (error) {
        throw error;
    }
};

export const deleteUser = async (adminId, targetUid, options = {}) => {
    try {
        const userRef = getUserDocRef(targetUid);
        
        // 🔒 Strict Data Relations: Check wallet balance before deleting
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const data = userSnap.data();
            const credits = Number(data.creditPoints || data.stats?.rewardPoints || data.walletBalance || 0);
            // บล็อกเฉพาะกรณีไม่ใช่การปลดพนักงาน (ป้องกัน Orphan Data สำหรับลูกค้าทั่วไป)
            if (!options.isStaffRemoval && credits > 0) {
                throw new Error("ไม่อนุญาตให้ลบรายชื่อที่มีเครดิต/เงินค้างอยู่ในระบบ (Orphan Data Prevention)");
            }
        }

        // 🗑️ Soft Delete & Demote Staff Access
        const updatePayload = {
            isStaff: false,
            isActive: false,
            status: 'deleted',
            isDeleted: true,
            deletedAt: serverTimestamp(),
            deletedBy: adminId || auth.currentUser?.uid || 'system'
        };

        // หากเป็นการลบพนักงาน ปลดสิทธิ์หลังบ้านกลับเป็นลูกค้าทั่วไป ไม่ให้เข้าถึงระบบจัดการ
        if (options.isStaffRemoval) {
            updatePayload.role = 'customer';
            updatePayload.roles = ['Customer'];
            updatePayload['metadata.staffRevokedAt'] = serverTimestamp();
            updatePayload['metadata.staffRevokedBy'] = adminId || auth.currentUser?.uid || 'system';
        }

        await updateDoc(userRef, updatePayload);
        
        const logActionText = options.isStaffRemoval 
            ? `ปลดสิทธิ์และลบบัญชีพนักงาน UID: ${targetUid} (Soft Delete)`
            : `ลบบัญชีผู้ใช้ UID: ${targetUid} (Soft Delete สงวนประวัติบิล/เคลมเดิม)`;
            
        await historyService.addLog('UserManagement', 'DeleteUser', targetUid, logActionText, adminId || auth.currentUser?.uid);
        
        // 🔒 Cascade deactivation for partners, ActivePartners, ads, and todos
        await runCascadeUserDeactivation(targetUid, adminId || auth.currentUser?.uid || 'system');
        
        return { success: true };
    } catch (error) {
        throw error;
    }
};

export const updateUserLoginStatus = async (uid, isOnline) => {
    try {
        const userRef = getUserDocRef(uid);
        await updateDoc(userRef, { isOnline });
    } catch (error) {
    console.error("🔥 Error:", error);

        // เงียบไว้เพื่อไม่ให้รก Console
    }
};

export const updateUserEcosystem = async (uid, ecoData) => {
    try {
        const userRef = getUserDocRef(uid);
        await updateDoc(userRef, { ecosystem: ecoData });
        return { success: true };
    } catch (error) {
        console.error("❌ [UserManagementService] Update Ecosystem Error:", error);
        throw error;
    }
};

export const updateUserPreferences = async (uid, preferences) => {
    try {
        const userRef = getUserDocRef(uid);
        const updateData = {};
        for (const [key, value] of Object.entries(preferences)) {
            updateData[`preferences.${key}`] = value;
        }
        await updateDoc(userRef, updateData);
        return { success: true };
    } catch (error) {
        console.error("❌ [UserManagementService] Update Preferences Error:", error);
        throw error;
    }
};

// The remaining file ends here. Extracted functions removed.

export const getPartnersWithCredits = async (options = false) => {
    const isForce = typeof options === 'boolean' ? options : !!options?.forceRefresh;
    const pageSize = (typeof options === 'object' && options?.pageSize) ? options.pageSize : 50;
    const cursor = (typeof options === 'object' && options?.cursor) ? options.cursor : null;

    try {
        if (!isForce && !cursor) {
            const cached = creditCacheManager.get(CREDIT_CACHE_KEYS.PARTNER_CREDITS, CREDIT_CACHE_TTL.PARTNER_CREDITS);
            if (cached) return cached;
        }

        const { query, where, or, getDocs, startAfter, limit } = await import('firebase/firestore');
        const usersRef = collection(db, getCollectionPath('users'));
        
        let q;
        if (cursor) {
            q = query(usersRef, or(
                where('creditPoints', '>', 0),
                where('role', '==', 'partner')
            ), startAfter(cursor), limit(pageSize));
        } else {
            q = query(usersRef, or(
                where('creditPoints', '>', 0),
                where('role', '==', 'partner')
            ), limit(pageSize));
        }
        
        const snap = await getDocs(q);
        const data = [];
        snap.forEach(doc => {
            const d = doc.data();
            const balance = Number(d.creditPoints || 0);
            
            if (d.role === 'partner' || balance > 0) {
                data.push({
                    id: doc.id,
                    accountId: d.accountId || d.customerCode || doc.id.substring(0, 8).toUpperCase(),
                    name: getCustomerDisplayName(d, d) || (d.firstName ? `${d.firstName} ${d.lastName || ''}`.trim() : null) || (d.email ? d.email.split('@')[0] : null) || d.phone || d.phoneNumber || 'Unknown Account',
                    phone: d.phone || d.phoneNumber || '-',
                    email: d.email || '-',
                    role: d.role || 'user',
                    balance: balance,
                    status: d.status || 'active',
                });
            }
        });

        data.sort((a, b) => b.balance - a.balance);
        data.lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
        data.hasMore = snap.docs.length >= pageSize;

        if (!cursor) {
            creditCacheManager.set(CREDIT_CACHE_KEYS.PARTNER_CREDITS, data);
        }
        return data;
    } catch (error) {
        console.error("🔥 [UserManagementService] getPartnersWithCredits Error:", error);
        throw error;
    }
};

/**
 * 🔍 ค้นหาบัญชีลูกค้าใน Credit Ledger ด้วย Account ID / ชื่อ / เบอร์โทร / อีเมล / UID
 * ใช้ Local Customer Cache ก่อน (0 Firestore Reads) และ fallback ไป resolveSmartUid + getDoc (1 Read)
 */
export const searchPartnerCreditByQuery = async (searchText) => {
    const clean = String(searchText || '').trim();
    if (!clean || clean.length < 2) return [];

    const lower = clean.toLowerCase();
    const cleanDigits = clean.replace(/\D/g, '');
    const isPhoneLike = /^[\d\s\-+()]+$/.test(lower) && cleanDigits.length >= 4;
    const resultsMap = new Map();

    const mapUserDoc = (id, d) => ({
        id,
        accountId: d.accountId || d.customerCode || String(id).substring(0, 8).toUpperCase(),
        name: getCustomerDisplayName(d, d) || (d.firstName ? `${d.firstName} ${d.lastName || ''}`.trim() : null) || (d.email ? d.email.split('@')[0] : null) || d.phone || d.phoneNumber || 'Unknown Account',
        phone: d.phone || d.phoneNumber || '-',
        email: d.email || '-',
        role: d.role || 'user',
        balance: Number(d.creditPoints || 0),
        status: d.status || 'active',
    });

    try {
        // 1. ค้นใน Local Directory Cache ก่อน (0 Firestore Reads)
        const { cachedUsers } = await readCachedCustomers();
        if (Array.isArray(cachedUsers) && cachedUsers.length > 0) {
            for (const c of cachedUsers) {
                if (!c || c.status === 'merged' || c.status === 'deleted') continue;
                const cId = c.uid || c.id;
                if (!cId) continue;

                const nameStr = String(c.storeName || c.displayName || c.accountName || c.name || '').toLowerCase();
                const accStr = String(c.accountId || c.customerCode || '').toLowerCase();
                const idStr = String(cId).toLowerCase();
                const emailStr = String(c.email || '').toLowerCase();
                const phoneDigits = String(c.phone || c.phoneNumber || '').replace(/\D/g, '');

                const matched =
                    accStr.includes(lower) ||
                    idStr.includes(lower) ||
                    nameStr.includes(lower) ||
                    emailStr.includes(lower) ||
                    (isPhoneLike && phoneDigits.includes(cleanDigits));

                if (matched) {
                    const mapped = mapUserDoc(cId, c);
                    if (mapped.role === 'partner' || mapped.balance > 0) {
                        resultsMap.set(cId, mapped);
                    }
                    if (resultsMap.size >= 25) break;
                }
            }
        }

        // 2. Fallback: ถ้ายังไม่เจอใน Cache ลอง resolveSmartUid แล้วดึงเอกสารจริงจาก Firestore (1-2 Reads)
        if (resultsMap.size === 0) {
            const resolvedUid = await resolveSmartUid(clean);
            if (resolvedUid && resolvedUid.length >= 15) {
                const snap = await getDoc(getUserDocRef(resolvedUid));
                if (snap.exists()) {
                    const d = snap.data();
                    if (d.status !== 'merged' && d.status !== 'deleted') {
                        resultsMap.set(snap.id, mapUserDoc(snap.id, d));
                    }
                }
            }
        }

        return Array.from(resultsMap.values()).sort((a, b) => b.balance - a.balance);
    } catch (error) {
        console.error("🔥 [UserManagementService] searchPartnerCreditByQuery Error:", error);
        return [];
    }
};
