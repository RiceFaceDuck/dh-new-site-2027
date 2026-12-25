import { db, auth } from './config';
import { limit, collection, doc, updateDoc, serverTimestamp, setDoc, getDoc } from 'firebase/firestore';
import { historyService } from './historyService';
import { generateAccountId } from './customer/accountIdService';
import { gasHistoryService } from './gasHistoryService';
import { computeCustomerChanges } from '../utils/customerDiffUtils';
import { cascadeDisableCustomer, cleanupOrphanedTodos, cascadeDeleteCustomer, commitBatchChunks } from './customer/customerCascadeService';
import { getCollectionPath, formatCurrency } from 'dh-shared';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { syncCustomerToDirectoryChunk } from '../pages/Customers/services/customerCacheService';
import { clearCustomerStatsCache, recomputeActive30dCatalog } from '../pages/Customers/services/customerOrderStatsService';
import { clearCustomerAdsCache } from '../pages/Customers/services/customerSearchService';

const getUserDocRef = (uid) => doc(db, getCollectionPath('users'), uid);

export const createManualCustomer = async (data) => {
    try {
        const usersRef = collection(db, getCollectionPath('users'));
        
        // 1. สร้าง Document ใหม่เพื่อให้ Firestore สุ่ม ID ให้ก่อน
        const docRef = doc(usersRef);

        const accountId = data.accountId || data.customerCode || docRef.id.substring(0, 8).toUpperCase();
        const resolvedName = data.accountName || data.displayName || data.name || 'ลูกค้าใหม่';
        const resolvedContact = data.contactName || data.firstName || resolvedName;

        // Ensure address object has dual-key postalCode and zipCode
        let normalizedAddress = data.address;
        if (normalizedAddress && typeof normalizedAddress === 'object') {
            const zip = normalizedAddress.zipCode || normalizedAddress.postalCode || '';
            normalizedAddress = {
                ...normalizedAddress,
                zipCode: zip,
                postalCode: zip
            };
        }

        await setDoc(docRef, {
            ...data,
            uid: docRef.id,
            id: docRef.id,
            accountId: accountId,
            customerCode: accountId,
            name: resolvedName,
            accountName: resolvedName,
            displayName: resolvedName,
            storeName: resolvedName,
            contactName: resolvedContact,
            firstName: resolvedContact,
            ...(normalizedAddress ? { address: normalizedAddress } : {}),
            logisticProvider: data.logisticProvider || data.preferredCourier || '',
            preferredCourier: data.preferredCourier || data.logisticProvider || '',
            logisticNote: data.logisticNote || data.shippingNotes || '',
            shippingNotes: data.shippingNotes || data.logisticNote || '',
            facebook: data.facebook || data.facebookUrl || '',
            facebookUrl: data.facebookUrl || data.facebook || '',
            isManualCustomer: true,
            role: data.rank || data.role || 'Customer',
            rank: data.rank || data.role || 'Customer',
            status: 'active',
            // 💰 เตรียมโครงสร้างการเงินให้พร้อมคำนวณ (ป้องกัน NaN)
            walletBalance: 0,
            creditPoints: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            source: 'manual_entry'
        });

        if (typeof window !== 'undefined') {
            sessionStorage.removeItem('dh_cache_customers');
        }
        
        // 3. บันทึก History Log ตามกฎของระบบ Backoffice
        const customerName = getCustomerDisplayName(data, resolvedName);
        await historyService.addLog('Customer', 'Create', docRef.id, `เพิ่มรายชื่อลูกค้าใหม่: ${customerName} (Account ID: ${accountId})`, auth.currentUser?.uid);

        // 4. Non-blocking sync to catalogs/customers_directory chunk
        try {
            await syncCustomerToDirectoryChunk({
                ...data,
                id: docRef.id,
                uid: docRef.id,
                accountId,
                customerCode: accountId,
                name: resolvedName,
                accountName: resolvedName,
                displayName: resolvedName,
                storeName: resolvedName,
                contactName: resolvedContact,
                firstName: resolvedContact,
                address: normalizedAddress,
                logisticProvider: data.logisticProvider || data.preferredCourier || '',
                preferredCourier: data.preferredCourier || data.logisticProvider || '',
                logisticNote: data.logisticNote || data.shippingNotes || '',
                shippingNotes: data.shippingNotes || data.logisticNote || '',
                facebook: data.facebook || data.facebookUrl || '',
                facebookUrl: data.facebookUrl || data.facebook || '',
                role: data.rank || data.role || 'Customer',
                rank: data.rank || data.role || 'Customer',
                isManualCustomer: true,
                source: 'manual_entry',
                status: 'active',
                isActive: true
            }, 'upsert');
        } catch (syncErr) {
            console.warn("⚠️ [CustomerAdminService] Non-blocking directory chunk sync error on create:", syncErr);
        }

        console.log(`✅ [CustomerAdminService] Created manual customer with ID: ${docRef.id} and Account ID: ${accountId}`);
        return docRef.id;
    } catch (error) {
        console.error("❌ [CustomerAdminService] Create Manual Customer Error:", error);
        throw error;
    }
};

export const updateCustomerProfile = async (uid, data, options = {}) => {
    try {
        const userRef = getUserDocRef(uid);
        
        let sanitizedData = Object.fromEntries(
            Object.entries(data || {}).filter(([_, v]) => v !== undefined)
        );
        if (options?.keepExistingFields) {
            sanitizedData = Object.fromEntries(
                Object.entries(sanitizedData).filter(([_, v]) => v !== '' && v !== undefined && v !== null)
            );
        }

        // 1. ดึงข้อมูลเก่า (Snapshot) มาเปรียบเทียบ
        const userSnap = await getDoc(userRef);
        let oldData = {};
        if (userSnap.exists()) {
            oldData = userSnap.data();
        }

        // 2. เปรียบเทียบความเปลี่ยนแปลง (Diffing Engine)
        const { changes, changeSummary } = computeCustomerChanges(oldData, sanitizedData);

        // 3. อัปเดตข้อมูลลง Firestore
        await updateDoc(userRef, {
            ...sanitizedData,
            updatedAt: serverTimestamp()
        });
        
        const customerName = getCustomerDisplayName(data, getCustomerDisplayName(oldData, uid));
        
        // 4. บันทึก History แบบละเอียด (ถ้ามีการเปลี่ยนแปลง)
        if (Object.keys(changes).length > 0) {
            const summaryText = changeSummary.length > 0 ? ` (แก้ไข: ${changeSummary.join(', ')})` : '';
            gasHistoryService.log({
                level: 'INFO',
                module: 'Customer',
                action: 'Update',
                target: { id: uid, name: customerName },
                details: {
                    legacy_details: `แก้ไขข้อมูลลูกค้า: ${customerName}${summaryText}`,
                    changes: changes
                }
            });
        } else {
            // Fallback กรณีไม่มีการเปลี่ยนฟิลด์หลัก
            await historyService.addLog('Customer', 'Update', uid, `แก้ไขข้อมูลลูกค้า: ${customerName}`, auth.currentUser?.uid);
        }

        // 🔒 Strict Data Relations: Cascade Disable Partner if suspended
        if (data.isActive === false || data.status === 'suspended' || data.status === 'deleted') {
            await cascadeDisableCustomer(uid, auth.currentUser?.uid);
            await cleanupOrphanedTodos(uid, auth.currentUser?.uid);
        }

        // 5. Non-blocking sync to catalogs/customers_directory chunk
        try {
            await syncCustomerToDirectoryChunk({
                ...oldData,
                ...data,
                id: uid,
                uid: uid
            }, 'upsert');
        } catch (syncErr) {
            console.warn("⚠️ [CustomerAdminService] Non-blocking directory chunk sync error on update:", syncErr);
        }

        return { success: true };
    } catch (error) {
        console.error("❌ [CustomerAdminService] Update Customer Profile Error:", error);
        throw error;
    }
};

export const deleteCustomer = async (targetUid, customerName) => {
    try {
        const userRef = getUserDocRef(targetUid);
        
        // 🔒 Strict Data Relations: Check wallet balance before deleting
        const { getDoc } = await import('firebase/firestore');
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const data = userSnap.data();
            const credits = Number(data.creditPoints || data.stats?.rewardPoints || data.walletBalance || 0);
            if (credits > 0) {
                throw new Error("ไม่อนุญาตให้ลบรายชื่อที่มีเครดิต/เงินค้างอยู่ในระบบ (Orphan Data Prevention)");
            }
        }

        // 🗑️ Soft Delete
        await updateDoc(userRef, {
            status: 'deleted',
            isActive: false,
            updatedAt: serverTimestamp(),
            deletedAt: serverTimestamp(),
            deletedBy: auth.currentUser?.uid
        });
        
        await historyService.addLog('Customer', 'Delete', targetUid, `ลบรายชื่อลูกค้า: ${customerName} (Soft Delete)`, auth.currentUser?.uid);

        // 🔒 Strict Data Relations: Cascade Disable Partner, Map Pin (ActivePartners), and Ads if deleted
        await cascadeDeleteCustomer(targetUid, auth.currentUser?.uid);

        // 🗑️ Non-blocking sync to catalogs/customers_directory chunk
        try {
            await syncCustomerToDirectoryChunk({
                id: targetUid,
                uid: targetUid
            }, 'delete');
        } catch (syncErr) {
            console.warn("⚠️ [CustomerAdminService] Non-blocking directory chunk sync error on delete:", syncErr);
        }

        console.log(`✅ [CustomerAdminService] Deleted customer ${customerName} (${targetUid})`);
        return { success: true };
    } catch (error) {
        console.error("❌ [CustomerAdminService] Delete Customer Error:", error);
        throw error;
    }
};

export const syncCustomerAccount = async (manualUid, targetAccountId, options = {}) => {
    const {
        mergeMode = 'full_merge', // 'full_merge' | 'transfer_stats_only'
        profileStrategy = 'keep_target_fill_empty', // 'keep_target_fill_empty' | 'prefer_source' | 'field_resolved'
        resolvedFields = null,
        transferPartnerData = true,
        transferPartnerAds = true,
        preserveSourceAccountId = false,
        targetUid: explicitTargetUid = null
    } = options || {};
    try {
        const { query, where, getDocs, runTransaction } = await import('firebase/firestore');
        const usersRef = collection(db, getCollectionPath('users'));
        
        // 1. หาบัญชี Web ปลายทาง (Target) — รองรับทั้ง explicitTargetUid, accountId และ customerCode
        let targetDoc = null;
        if (explicitTargetUid) {
            const directSnap = await getDoc(getUserDocRef(explicitTargetUid));
            if (directSnap.exists()) {
                const directData = directSnap.data() || {};
                if (directData.status !== 'merged' && directData.status !== 'deleted') {
                    targetDoc = directSnap;
                }
            }
        }

        if (!targetDoc) {
            let querySnapshot = await getDocs(query(usersRef, where('accountId', '==', targetAccountId), limit(300)));
            let activeTargetDocs = querySnapshot.docs.filter((d) => {
                const data = d.data() || {};
                return data.status !== 'merged' && data.status !== 'deleted';
            });

            if (activeTargetDocs.length === 0) {
                querySnapshot = await getDocs(query(usersRef, where('customerCode', '==', targetAccountId), limit(300)));
                activeTargetDocs = querySnapshot.docs.filter((d) => {
                    const data = d.data() || {};
                    return data.status !== 'merged' && data.status !== 'deleted';
                });
            }

            if (activeTargetDocs.length === 0) {
                throw new Error(`ไม่พบบัญชีลูกค้าระบบที่มี ID: ${targetAccountId}`);
            }
            targetDoc = activeTargetDocs[0];
        }
        const targetData = targetDoc.data();
        const targetUid = targetDoc.id;
        const targetDocRef = targetDoc.ref;

        if (manualUid === targetUid) {
            throw new Error(`ไม่สามารถซิงค์ข้อมูลเข้าตัวเองได้`);
        }

        const manualRef = getUserDocRef(manualUid);

        // 2. ดึงข้อมูลลูกหลานทั้งหมดไว้ก่อน (เตรียมความพร้อมก่อนเข้า Transaction)
        // --- B. ย้ายรายการ Orders (ดึงครบทั้ง customer.uid, userId, customerUid) ---
        const ordersRef = collection(db, getCollectionPath('orders'));
        const [ordersSnap1, ordersSnap2, ordersSnap3] = await Promise.all([
            getDocs(query(ordersRef, where('customer.uid', '==', manualUid), limit(300))),
            getDocs(query(ordersRef, where('userId', '==', manualUid), limit(300))),
            getDocs(query(ordersRef, where('customerUid', '==', manualUid), limit(300)))
        ]);
        const ordersMap = new Map();
        [ordersSnap1, ordersSnap2, ordersSnap3].forEach((snap) => {
            snap.forEach((docSnap) => {
                if (!ordersMap.has(docSnap.id)) ordersMap.set(docSnap.id, docSnap);
            });
        });

        // --- C. ย้ายรายการ Todos (รวม partnerId สำหรับงานอนุมัติร้าน/โฆษณา) ---
        const todosRef = collection(db, getCollectionPath('todos'));
        const [todosSnap1, todosSnap2, todosSnap3] = await Promise.all([
            getDocs(query(todosRef, where('customerUid', '==', manualUid), limit(300))),
            getDocs(query(todosRef, where('payload.customerUid', '==', manualUid), limit(300))),
            getDocs(query(todosRef, where('partnerId', '==', manualUid), limit(300)))
        ]);

        // --- D. ย้ายรายการ Claims (ทั้ง root และ payload.customerUid) ---
        const claimsRef = collection(db, getCollectionPath('claims'));
        const [claimsSnap1, claimsSnap2] = await Promise.all([
            getDocs(query(claimsRef, where('customerUid', '==', manualUid), limit(300))),
            getDocs(query(claimsRef, where('payload.customerUid', '==', manualUid), limit(300)))
        ]);
        const claimsMap = new Map();
        [claimsSnap1, claimsSnap2].forEach((snap) => {
            snap.forEach((docSnap) => {
                if (!claimsMap.has(docSnap.id)) claimsMap.set(docSnap.id, docSnap);
            });
        });

        // --- E. ย้ายรายการ Partners (Legacy) ---
        const partnersRef = collection(db, getCollectionPath('partners'));
        const partnersSnap = await getDocs(query(partnersRef, where('ownerId', '==', manualUid), limit(300)));
        
        // --- F.2 ย้ายรายการ Wallet Transactions ---
        const oldWalletTxRef = collection(db, getCollectionPath('users'), manualUid, 'wallet_transactions');
        const walletTxSnap = await getDocs(query(oldWalletTxRef, limit(300)));

        // --- G. ย้ายข้อมูลโฆษณา & สถิติร้าน Partner (partner_ads, storeProfile, ActivePartners, partner_reviews) ---
        let partnerAdsSnap = { docs: [], size: 0 };
        let srcStoreSnap = null;
        let tgtStoreSnap = null;
        let srcActivePartnerSnap = null;
        let tgtActivePartnerSnap = null;
        let reviewsSnap = { docs: [], size: 0 };

        if (transferPartnerData) {
            const partnerAdsRef = collection(db, getCollectionPath('partner_ads'));
            const srcStoreRef = doc(db, getCollectionPath('users'), manualUid, 'storeProfile', 'main');
            const tgtStoreRef = doc(db, getCollectionPath('users'), targetUid, 'storeProfile', 'main');
            const srcActiveRef = doc(db, getCollectionPath('ActivePartners'), manualUid);
            const tgtActiveRef = doc(db, getCollectionPath('ActivePartners'), targetUid);
            const reviewsRef = collection(db, getCollectionPath('partner_reviews'), manualUid, 'comments');

            [partnerAdsSnap, srcStoreSnap, tgtStoreSnap, srcActivePartnerSnap, tgtActivePartnerSnap, reviewsSnap] = await Promise.all([
                getDocs(query(partnerAdsRef, where('ownerId', '==', manualUid), limit(300))),
                getDoc(srcStoreRef),
                getDoc(tgtStoreRef),
                getDoc(srcActiveRef),
                getDoc(tgtActiveRef),
                getDocs(query(reviewsRef, limit(300)))
            ]);
        }

        let logManualData = {};
        let mergedTargetData = null;
        let finalTargetAccountId = targetAccountId;
        let combinedPointsResult = 0;

        // 3. เริ่มโอนย้ายบัญชีหลักและการเงินแบบ Pessimistic Lock (เฉพาะเอกสารหลัก ไม่ยัดลูกหลานกันชน Transaction 500 Limit)
        await runTransaction(db, async (transaction) => {
            const tTargetSnap = await transaction.get(targetDocRef);
            const tManualSnap = await transaction.get(manualRef);
            
            if (!tTargetSnap.exists() || !tManualSnap.exists()) {
                throw new Error("ข้อมูลบัญชีปลายทางหรือต้นทางสูญหายระหว่างทำรายการ");
            }

            const tTargetData = tTargetSnap.data();
            const tManualData = tManualSnap.data();
            logManualData = tManualData;

            const sourcePoints = Number(tManualData.creditPoints || tManualData.stats?.rewardPoints || 0);
            const combinedWallet = Number(tTargetData.walletBalance || 0) + Number(tManualData.walletBalance || 0);
            const combinedPoints = Number(tTargetData.creditPoints || tTargetData.stats?.rewardPoints || 0) + sourcePoints;
            const combinedAccumulated = Number(tTargetData.totalAccumulatedPoints || tTargetData.creditPoints || 0) + Number(tManualData.totalAccumulatedPoints || tManualData.creditPoints || 0);
            combinedPointsResult = combinedPoints;

            const updatePayload = {
                walletBalance: combinedWallet,
                creditPoints: combinedPoints,
                totalAccumulatedPoints: combinedAccumulated,
                updatedAt: serverTimestamp()
            };

            const pickSide = (fieldKey) => {
                if (resolvedFields && resolvedFields[fieldKey]) {
                    return resolvedFields[fieldKey] === 'source' ? 'source' : 'target';
                }
                if (profileStrategy === 'prefer_source') return 'source';
                return 'target';
            };

            const resolveVal = (fieldKey, getVal) => {
                const sVal = getVal(tManualData);
                const tVal = getVal(tTargetData);
                if (sVal && tVal) {
                    return pickSide(fieldKey) === 'source' ? sVal : tVal;
                }
                return tVal || sVal || '';
            };

            // ชื่อร้าน / ชื่อแสดงผล (ซิงค์ครบทุก key)
            const winningName = resolveVal('storeName', (d) => getCustomerDisplayName(d, ''));
            if (winningName) {
                updatePayload.storeName = winningName;
                updatePayload.displayName = winningName;
                updatePayload.accountName = winningName;
                updatePayload.name = winningName;
            }

            const winningPhone = resolveVal('phone', (d) => (d.phone && d.phone !== '-' ? d.phone : d.phoneNumber && d.phoneNumber !== '-' ? d.phoneNumber : ''));
            if (winningPhone) {
                updatePayload.phone = winningPhone;
                updatePayload.phoneNumber = winningPhone;
            }

            const winningAddress = resolveVal('address', (d) => d.address || d.legacyAddress || d.shippingAddress || null);
            if (winningAddress) {
                updatePayload.address = winningAddress;
                if (typeof winningAddress === 'object') {
                    updatePayload.shippingAddress = winningAddress;
                }
            }

            const winningTaxId = resolveVal('taxId', (d) => d.taxId || d.taxInvoice?.taxId || '');
            if (winningTaxId) {
                updatePayload.taxId = winningTaxId;
            }

            const winningRank = resolveVal('rank', (d) => d.rank || d.role || '');
            if (winningRank) {
                updatePayload.rank = winningRank;
                updatePayload.role = winningRank;
            }

            const winningCourier = resolveVal('logisticProvider', (d) => d.logisticProvider || d.preferredCourier || '');
            if (winningCourier) {
                updatePayload.logisticProvider = winningCourier;
                updatePayload.preferredCourier = winningCourier;
            }

            const winningEmail = resolveVal('email', (d) => d.email || '');
            if (winningEmail) {
                updatePayload.email = winningEmail;
            }

            // กรณีขอเก็บรหัส Account ID เดิมของฝั่งต้นทางไว้แสดงผลต่อบนบัญชีปลายทาง
            if (preserveSourceAccountId && mergeMode === 'full_merge' && (tManualData.accountId || tManualData.customerCode)) {
                const preservedCode = tManualData.accountId || tManualData.customerCode;
                updatePayload.accountId = preservedCode;
                updatePayload.customerCode = preservedCode;
                finalTargetAccountId = preservedCode;
            } else {
                finalTargetAccountId = tTargetData.accountId || tTargetData.customerCode || targetAccountId;
            }

            mergedTargetData = {
                ...tTargetData,
                ...updatePayload,
                id: targetUid,
                uid: targetUid
            };

            transaction.update(targetDocRef, updatePayload);

            // F. บันทึกรายการรับโอนแต้มแบบ Append-Only (ไม่แก้ไข credit_transactions เก่า)
            if (sourcePoints > 0) {
                const mergeCreditRef = doc(collection(db, getCollectionPath('credit_transactions')));
                const targetDisplayName = mergedTargetData.storeName || mergedTargetData.displayName || mergedTargetData.accountName || mergedTargetData.name || '';
                const operatorUid = auth.currentUser?.uid || null;
                transaction.set(mergeCreditRef, {
                    uid: targetUid,
                    accountId: mergedTargetData.accountId || mergedTargetData.customerCode || '',
                    partnerName: targetDisplayName,
                    type: 'MERGE_IN',
                    amount: sourcePoints,
                    balanceAfter: combinedPoints,
                    sourceUid: manualUid,
                    sourceAccountId: tManualData.accountId || '',
                    note: 'โอนย้ายแต้มจากการควบรวมบัญชี',
                    remark: 'โอนย้ายแต้มจากการควบรวมบัญชี',
                    timestamp: serverTimestamp(),
                    createdAt: serverTimestamp(),
                    operatorUid,
                    createdBy: operatorUid
                });
            }

            // G. อัปเดตสถานะบัญชีเดิม (Soft Delete & Zero Out Balance Invariant หรือคงบัญชีไว้ถ้าเป็น transfer_stats_only)
            const sourceUpdatePayload = {
                creditPoints: 0,
                totalAccumulatedPoints: 0,
                walletBalance: 0,
                updatedAt: serverTimestamp(),
                ...(mergeMode === 'transfer_stats_only'
                    ? {
                        lastTransferredInto: targetUid,
                        lastTransferredAt: serverTimestamp(),
                        lastTransferredBy: auth.currentUser?.uid || null
                    }
                    : {
                        status: 'merged',
                        isActive: false,
                        mergedInto: targetUid,
                        mergedIntoEmail: tTargetData.email || '',
                        ...(preserveSourceAccountId && tManualData.accountId ? {
                            previousAccountId: tManualData.accountId,
                            accountId: `MERGED_${tManualData.accountId}`,
                            customerCode: `MERGED_${tManualData.customerCode || tManualData.accountId}`
                        } : {}),
                        mergedAt: serverTimestamp(),
                        mergedBy: auth.currentUser?.uid || null
                    })
            };
            transaction.update(manualRef, sourceUpdatePayload);
        });

        // 4. Chunked Batch สำหรับข้อมูลลูกหลาน + ข้อมูลโฆษณาและสถิติ Partner ทั้งหมด
        const chunkOperations = [];
        const targetCustomerName = getCustomerDisplayName(mergedTargetData || targetData, 'ลูกค้าทั่วไป');
        const targetPhoneVal = (mergedTargetData?.phone || targetData.phone || '');

        ordersMap.forEach((docSnap) => {
            const currentCustomer = docSnap.data().customer || {};
            chunkOperations.push({
                type: 'update',
                ref: docSnap.ref,
                data: {
                    userId: targetUid,
                    customerUid: targetUid,
                    customer: {
                        ...currentCustomer,
                        uid: targetUid,
                        ...(finalTargetAccountId ? { accountId: finalTargetAccountId } : {}),
                        accountName: targetCustomerName,
                        storeName: targetCustomerName,
                        displayName: targetCustomerName,
                        name: targetCustomerName,
                        phone: targetPhoneVal || currentCustomer.phone || ''
                    },
                    updatedAt: serverTimestamp()
                }
            });
        });

        const seenTodoIds = new Set();
        todosSnap1.forEach((docSnap) => {
            seenTodoIds.add(docSnap.id);
            chunkOperations.push({ type: 'update', ref: docSnap.ref, data: { customerUid: targetUid } });
        });
        todosSnap2.forEach((docSnap) => {
            const currentPayload = docSnap.data().payload || {};
            const updateData = { payload: { ...currentPayload, customerUid: targetUid } };
            if (!seenTodoIds.has(docSnap.id)) {
                seenTodoIds.add(docSnap.id);
                updateData.customerUid = targetUid;
            }
            chunkOperations.push({ type: 'update', ref: docSnap.ref, data: updateData });
        });
        todosSnap3.forEach((docSnap) => {
            const tData = docSnap.data() || {};
            const updateData = {
                partnerId: targetUid,
                customerId: finalTargetAccountId,
                accountId: finalTargetAccountId
            };
            if (tData.targetSkuId === `AD-CARD-${manualUid}`) {
                updateData.targetSkuId = `AD-CARD-${targetUid}`;
            }
            chunkOperations.push({ type: 'update', ref: docSnap.ref, data: updateData });
        });

        claimsMap.forEach((docSnap) => {
            const cData = docSnap.data() || {};
            const updateData = { customerUid: targetUid };
            if (cData.payload) {
                updateData.payload = { ...cData.payload, customerUid: targetUid };
            }
            chunkOperations.push({ type: 'update', ref: docSnap.ref, data: updateData });
        });

        partnersSnap.forEach((docSnap) => {
            chunkOperations.push({ type: 'update', ref: docSnap.ref, data: { ownerId: targetUid } });
        });

        walletTxSnap.forEach((docSnap) => {
            const newTxRef = doc(collection(db, getCollectionPath('users'), targetUid, 'wallet_transactions'), docSnap.id);
            chunkOperations.push({ type: 'set', ref: newTxRef, data: docSnap.data() });
            chunkOperations.push({ type: 'delete', ref: docSnap.ref });
        });

        let partnerAdsMovedCount = 0;
        let storeProfileTransferred = false;
        let reviewsMovedCount = 0;

        if (transferPartnerData) {
            // 4.1 โอนป้ายโฆษณา + สินค้าฝาก + นามบัตร (partner_ads)
            const targetCardRef = doc(db, getCollectionPath('partner_ads'), `AD-CARD-${targetUid}`);
            let existingTargetCard = null;
            try {
                const targetCardSnap = await getDoc(targetCardRef);
                if (targetCardSnap.exists()) existingTargetCard = targetCardSnap.data();
            } catch (cardErr) {
                console.warn('⚠️ Check target business card warning:', cardErr?.message);
            }

            partnerAdsSnap.docs.forEach((docSnap) => {
                const ad = docSnap.data() || {};
                if (docSnap.id === `AD-CARD-${manualUid}` || ad.type === 'BUSINESS_CARD') {
                    partnerAdsMovedCount++;
                    const srcViews = Number(ad.stats?.views || 0);
                    const srcClicks = Number(ad.stats?.clicks || 0);
                    const srcRem = Number(ad.remainingViews || 0);
                    const srcSpent = Number(ad.spentBudget || 0);
                    const cardWinnerIsSource = resolvedFields?.storeProfileWinner === 'source';

                    if (existingTargetCard) {
                        const cardUpdate = {
                            accountId: finalTargetAccountId,
                            customerId: finalTargetAccountId,
                            stats: {
                                views: Number(existingTargetCard.stats?.views || 0) + srcViews,
                                clicks: Number(existingTargetCard.stats?.clicks || 0) + srcClicks
                            },
                            remainingViews: Number(existingTargetCard.remainingViews || 0) + srcRem,
                            spentBudget: Number(existingTargetCard.spentBudget || 0) + srcSpent,
                            updatedAt: serverTimestamp()
                        };
                        if (cardWinnerIsSource) {
                            const copyKeys = [
                                'title', 'partnerName', 'description', 'services', 'richDescription',
                                'imageUrl', 'galleryImages', 'address', 'landmarks', 'openHours',
                                'phone', 'latitude', 'longitude', 'googleMapLink', 'messengerUrl',
                                'lineUrl', 'websiteUrl', 'youtubeUrl', 'tiktokUrl', 'shopeeUrl', 'lazadaUrl'
                            ];
                            copyKeys.forEach((k) => {
                                if (ad[k] !== undefined) cardUpdate[k] = ad[k];
                            });
                        }
                        chunkOperations.push({
                            type: 'update',
                            ref: targetCardRef,
                            data: cardUpdate
                        });
                    } else {
                        chunkOperations.push({
                            type: 'set',
                            ref: targetCardRef,
                            data: {
                                ...ad,
                                id: `AD-CARD-${targetUid}`,
                                ownerId: targetUid,
                                accountId: finalTargetAccountId,
                                customerId: finalTargetAccountId,
                                updatedAt: serverTimestamp()
                            }
                        });
                    }
                    chunkOperations.push({ type: 'delete', ref: docSnap.ref });
                } else if (transferPartnerAds) {
                    partnerAdsMovedCount++;
                    chunkOperations.push({
                        type: 'update',
                        ref: docSnap.ref,
                        data: {
                            ownerId: targetUid,
                            accountId: finalTargetAccountId,
                            customerId: finalTargetAccountId,
                            updatedAt: serverTimestamp()
                        }
                    });
                }
            });

            // 4.2 โอนโปรไฟล์ร้านค้า (users/{uid}/storeProfile/main)
            if (srcStoreSnap && srcStoreSnap.exists()) {
                storeProfileTransferred = true;
                const srcStore = srcStoreSnap.data() || {};
                const tgtStore = tgtStoreSnap && tgtStoreSnap.exists() ? tgtStoreSnap.data() || {} : null;
                const tgtStoreRef = doc(db, getCollectionPath('users'), targetUid, 'storeProfile', 'main');
                const srcStoreRef = doc(db, getCollectionPath('users'), manualUid, 'storeProfile', 'main');
                const storeWinner = resolvedFields?.storeProfileWinner || 'target';

                const mergedStore = tgtStore
                    ? (storeWinner === 'source' ? { ...tgtStore, ...srcStore } : { ...srcStore, ...tgtStore })
                    : { ...srcStore };

                mergedStore.viewCount = Number(tgtStore?.viewCount || 0) + Number(srcStore.viewCount || 0);
                mergedStore.likeCount = Number(tgtStore?.likeCount || 0) + Number(srcStore.likeCount || 0);
                mergedStore.updatedAt = serverTimestamp();

                chunkOperations.push({ type: 'set', ref: tgtStoreRef, data: mergedStore, merge: true });
                chunkOperations.push({ type: 'update', ref: srcStoreRef, data: { isSupportActive: false, updatedAt: serverTimestamp() } });
            }

            // 4.3 โอนสถิติและหมุดร้านบนเรดาร์ (ActivePartners)
            if (srcActivePartnerSnap && srcActivePartnerSnap.exists()) {
                const srcAp = srcActivePartnerSnap.data() || {};
                const tgtAp = tgtActivePartnerSnap && tgtActivePartnerSnap.exists() ? tgtActivePartnerSnap.data() || {} : null;
                const tgtApRef = doc(db, getCollectionPath('ActivePartners'), targetUid);
                const srcApRef = doc(db, getCollectionPath('ActivePartners'), manualUid);

                const totalViews = Number(tgtAp?.viewCount || tgtAp?.views?.allTime || 0) + Number(srcAp.viewCount || srcAp.views?.allTime || 0);
                const totalLikes = Number(tgtAp?.likeCount || 0) + Number(srcAp.likeCount || 0);
                const apWinnerIsSource = resolvedFields?.storeProfileWinner === 'source';

                if (tgtAp) {
                    const apUpdate = {
                        points: combinedPointsResult,
                        viewCount: totalViews,
                        likeCount: totalLikes,
                        views: {
                            ...(tgtAp.views || {}),
                            allTime: Math.max(totalViews, Number(tgtAp.views?.allTime || 0) + Number(srcAp.views?.allTime || 0)),
                            today: Number(tgtAp.views?.today || 0) + Number(srcAp.views?.today || 0)
                        },
                        updatedAt: serverTimestamp()
                    };
                    if (apWinnerIsSource) {
                        const apCopyKeys = ['storeName', 'services', 'phone', 'address', 'latitude', 'longitude', 'storeImage', 'openHours', 'googleMapLink'];
                        apCopyKeys.forEach((k) => {
                            if (srcAp[k] !== undefined) apUpdate[k] = srcAp[k];
                        });
                    }
                    chunkOperations.push({
                        type: 'update',
                        ref: tgtApRef,
                        data: apUpdate
                    });
                } else {
                    chunkOperations.push({
                        type: 'set',
                        ref: tgtApRef,
                        data: {
                            ...srcAp,
                            id: targetUid,
                            partnerId: targetUid,
                            ownerId: targetUid,
                            points: combinedPointsResult,
                            viewCount: totalViews,
                            likeCount: totalLikes,
                            updatedAt: serverTimestamp()
                        }
                    });
                }
                chunkOperations.push({ type: 'delete', ref: srcApRef });

                // ซิงค์หมุดแผนที่หน้าเว็บ (catalogs/active_partners_bundle) ทันทีหลังย้าย ActivePartners
                try {
                    const bundleRef = doc(db, getCollectionPath('catalogs'), 'active_partners_bundle');
                    const bundleSnap = await getDoc(bundleRef);
                    if (bundleSnap.exists()) {
                        const bData = bundleSnap.data() || {};
                        const items = Array.isArray(bData.items) ? bData.items : [];
                        const filtered = items.filter((i) => i.id !== manualUid && i.partnerId !== manualUid);
                        const mergedSourceAp = apWinnerIsSource || !tgtAp ? srcAp : tgtAp;
                        const bundleEntry = {
                            ...(filtered.find((i) => i.id === targetUid || i.partnerId === targetUid) || {}),
                            id: targetUid,
                            partnerId: targetUid,
                            ownerId: targetUid,
                            storeName: mergedSourceAp.storeName || targetCustomerName,
                            services: mergedSourceAp.services || '',
                            phone: mergedSourceAp.phone || targetPhoneVal || '',
                            latitude: Number(mergedSourceAp.latitude || 0),
                            longitude: Number(mergedSourceAp.longitude || 0),
                            storeImage: mergedSourceAp.storeImage || '/logo.png',
                            points: combinedPointsResult,
                            viewCount: totalViews,
                            likeCount: totalLikes,
                            isActive: true
                        };
                        const withoutTarget = filtered.filter((i) => i.id !== targetUid && i.partnerId !== targetUid);
                        const nextItems = [...withoutTarget, bundleEntry];
                        chunkOperations.push({
                            type: 'set',
                            ref: bundleRef,
                            data: {
                                items: nextItems,
                                totalActivePartners: nextItems.length,
                                bundledCount: nextItems.length,
                                updatedAt: serverTimestamp()
                            },
                            merge: true
                        });
                    }
                } catch (bundleErr) {
                    console.warn('⚠️ Sync active_partners_bundle on merge warning:', bundleErr?.message);
                }
            }

            // 4.4 โอนรีวิวร้านค้า (partner_reviews/{uid}/comments)
            if (reviewsSnap && reviewsSnap.docs && reviewsSnap.docs.length > 0) {
                reviewsSnap.docs.forEach((docSnap) => {
                    reviewsMovedCount++;
                    const newRevRef = doc(collection(db, getCollectionPath('partner_reviews'), targetUid, 'comments'), docSnap.id);
                    chunkOperations.push({ type: 'set', ref: newRevRef, data: docSnap.data() });
                    chunkOperations.push({ type: 'delete', ref: docSnap.ref });
                });
            }
        }

        if (chunkOperations.length > 0) {
            await commitBatchChunks(db, chunkOperations);
        }

        // 5. บันทึก Audit Log อย่างละเอียด
        const sourceName = getCustomerDisplayName(logManualData, manualUid);
        const targetName = getCustomerDisplayName(mergedTargetData || targetData, targetUid);
        
        gasHistoryService.log({
            level: 'WARNING',
            module: 'Customer',
            action: 'Merge',
            target: { id: manualUid, name: sourceName },
            details: {
                legacy_details: `โอนย้ายข้อมูลจากบัญชี: ${sourceName} ไปยังบัญชี: ${targetName} (${finalTargetAccountId}) สำเร็จ [${mergeMode}]`,
                mergeMode,
                profileStrategy,
                merge_stats: {
                    walletTransferred: logManualData.walletBalance || 0,
                    pointsTransferred: logManualData.creditPoints || 0,
                    ordersMoved: ordersMap.size,
                    claimsMoved: claimsMap.size,
                    todosMoved: seenTodoIds.size,
                    partnersMoved: partnersSnap.size,
                    partnerAdsMoved: partnerAdsMovedCount,
                    storeProfileTransferred,
                    reviewsMoved: reviewsMovedCount
                }
            }
        });

        // 6. ซิงค์ Directory Chunk + ล้างแคชสถิติ 30D และโฆษณาทันที
        try {
            if (mergeMode === 'transfer_stats_only') {
                await syncCustomerToDirectoryChunk({
                    ...logManualData,
                    id: manualUid,
                    uid: manualUid,
                    creditPoints: 0,
                    totalAccumulatedPoints: 0,
                    walletBalance: 0
                }, 'upsert');
            } else {
                await syncCustomerToDirectoryChunk({ id: manualUid, uid: manualUid }, 'delete');
            }
            if (mergedTargetData) {
                await syncCustomerToDirectoryChunk(mergedTargetData, 'upsert');
            }
        } catch (syncErr) {
            console.warn("⚠️ [CustomerAdminService] Non-blocking directory chunk sync error on merge:", syncErr);
        }

        try {
            clearCustomerStatsCache();
            clearCustomerAdsCache();
            await recomputeActive30dCatalog();
        } catch (cacheErr) {
            console.warn('⚠️ Post-merge cache cleanup warning:', cacheErr?.message);
        }

        return { 
            success: true, 
            targetUid,
            targetAccountId: finalTargetAccountId,
            message: `โอนย้ายสำเร็จ (บิล ${ordersMap.size} รายการ, โฆษณา ${partnerAdsMovedCount} ป้าย, เงิน ${formatCurrency(logManualData.walletBalance || 0)} บาท)` 
        };
    } catch (error) {
        console.error("❌ [CustomerAdminService] Sync Customer Account Error:", error);
        throw error;
    }
};


