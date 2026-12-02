import { collection, getDocs, addDoc, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { historyService } from './historyService';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const invalidateShippingCache = () => {
  try {
    sessionStorage.removeItem('dh_pos_shipping_rules_cache_v1');
    sessionStorage.removeItem('dh_pos_shipping_config_cache_v1');
    sessionStorage.removeItem('dh_pos_shipping_cache_time_v1');
  } catch {
    // Ignore storage errors
  }
};

export const shippingService = {
  async getShippingRules() {
    try {
      const snap = await getDocs(collection(db, getCollectionPath('shipping_rules')));
      const data = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(r => !r.deletedAt);
      // Sort: Active first, then ascending by minQty
      data.sort((a, b) => (b.isActive - a.isActive) || (a.minQty - b.minQty));
      return data;
    } catch (error) {
      console.error("🔥 Error fetching shipping rules:", error);
      throw error;
    }
  },

  async getActiveShippingRules() {
    try {
      const { query, where } = await import('firebase/firestore');
      const q = query(collection(db, getCollectionPath('shipping_rules')), where('isActive', '==', true));
      const snap = await getDocs(q);
      return snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(r => !r.deletedAt);
    } catch (error) {
      console.error("🔥 Error loading active shipping rules:", error);
      throw error;
    }
  },

  async addShippingRule(ruleData, uid) {
    try {
      const docRef = await addDoc(collection(db, getCollectionPath('shipping_rules')), {
        ...ruleData,
        minQty: Number(ruleData.minQty),
        maxQty: Number(ruleData.maxQty),
        shippingFee: Number(ruleData.shippingFee),
        updatedAt: serverTimestamp()
      });
      
      if (uid) {
        const isInsurance = ruleData.ruleType === 'insurance';
        const logMsg = isInsurance 
          ? `เพิ่มกฎค่าประกันภัยใหม่: ${ruleData.matchType === 'sku' ? `SKU ${ruleData.sku}` : 'ทุกสินค้า'} (${ruleData.minQty}-${ruleData.maxQty} ชิ้น) ค่าประกัน ${ruleData.shippingFee}บ.`
          : `เพิ่มกฎค่าจัดส่งใหม่: ${ruleData.company} (${ruleData.matchType === 'sku' ? `SKU ${ruleData.sku}` : ruleData.productType}) (${ruleData.minQty}-${ruleData.maxQty} ชิ้น) ค่าจัดส่ง ${ruleData.shippingFee}บ.`;

        await historyService.addLog(
          'SystemConfig', 
          'Create', 
          'shipping', 
          logMsg, 
          uid
        );
      }
      invalidateShippingCache();
      return { success: true, id: docRef.id };
    } catch (error) {
      console.error("🔥 Error adding shipping rule:", error);
      return { success: false, message: error.message };
    }
  },

  async updateShippingRule(ruleId, ruleData, uid) {
    try {
      await updateDoc(doc(db, getCollectionPath('shipping_rules'), ruleId), {
        ...ruleData,
        minQty: Number(ruleData.minQty),
        maxQty: Number(ruleData.maxQty),
        shippingFee: Number(ruleData.shippingFee),
        updatedAt: serverTimestamp()
      });
      
      if (uid) {
        const isInsurance = ruleData.ruleType === 'insurance';
        const logMsg = isInsurance 
          ? `แก้ไขกฎค่าประกันภัย: ${ruleData.matchType === 'sku' ? `SKU ${ruleData.sku}` : 'ทุกสินค้า'} (${ruleData.minQty}-${ruleData.maxQty} ชิ้น) ค่าประกัน ${ruleData.shippingFee}บ.`
          : `แก้ไขกฎค่าจัดส่ง: ${ruleData.company} (${ruleData.matchType === 'sku' ? `SKU ${ruleData.sku}` : ruleData.productType}) (${ruleData.minQty}-${ruleData.maxQty} ชิ้น) ค่าจัดส่ง ${ruleData.shippingFee}บ.`;

        await historyService.addLog(
          'SystemConfig', 
          'Update', 
          'shipping', 
          logMsg, 
          uid
        );
      }
      invalidateShippingCache();
      return { success: true };
    } catch (error) {
      console.error("🔥 Error updating shipping rule:", error);
      return { success: false, message: error.message };
    }
  },

  async toggleShippingRuleActive(ruleId, currentStatus, ruleDesc, uid) {
    try {
      await updateDoc(doc(db, getCollectionPath('shipping_rules'), ruleId), { isActive: !currentStatus });
      
      if (uid) {
        const actionText = !currentStatus ? "เปิดใช้งาน" : "ปิดใช้งาน";
        await historyService.addLog(
          'SystemConfig', 
          'Update', 
          'shipping', 
          `${actionText}กฎจัดส่ง: ${ruleDesc}`, 
          uid
        );
      }
      invalidateShippingCache();
      return { success: true };
    } catch (error) {
      console.error("🔥 Error updating shipping rule status:", error);
      return { success: false, message: error.message };
    }
  },

  async deleteShippingRule(ruleId, ruleDesc, uid) {
    try {
      await updateDoc(doc(db, getCollectionPath('shipping_rules'), ruleId), { isActive: false, deletedAt: serverTimestamp() });
      
      if (uid) {
        await historyService.addLog(
          'SystemConfig', 
          'Delete', 
          'shipping', 
          `ลบกฎจัดส่ง/ประกันภัยออกจากระบบ: ${ruleDesc}`, 
          uid
        );
      }
      invalidateShippingCache();
      return { success: true };
    } catch (error) {
      console.error("🔥 Error deleting shipping rule:", error);
      return { success: false, message: error.message };
    }
  },

  /**
   * 🚚 ดึงค่าคอนฟิกจัดส่งส่วนกลาง (เช่น ค่าส่งเริ่มต้น Default Shipping Fee 60 บาท)
   */
  async getShippingConfig() {
    try {
      const { getDoc } = await import('firebase/firestore');
      const docRef = doc(db, getCollectionPath('settings'), 'shipping');
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data();
      }
    } catch (error) {
      console.warn("⚠️ Failed to load shipping config, fallback to default 60:", error);
    }
    return { defaultShippingFee: 60 };
  },

  /**
   * 🚚 บันทึกค่าคอนฟิกจัดส่งส่วนกลาง
   */
  async updateShippingConfig(configData, uid) {
    try {
      const { setDoc } = await import('firebase/firestore');
      const docRef = doc(db, getCollectionPath('settings'), 'shipping');
      const parsedDefault = Number(configData.defaultShippingFee);
      const safeDefaultFee = Number.isFinite(parsedDefault) && parsedDefault >= 0 ? parsedDefault : 60;
      await setDoc(docRef, {
        ...configData,
        defaultShippingFee: safeDefaultFee,
        updatedAt: serverTimestamp()
      }, { merge: true });

      if (uid) {
        await historyService.addLog(
          'SystemConfig',
          'Update',
          'shipping',
          `อัปเดตการตั้งค่าจัดส่งส่วนกลาง: ค่าส่งเริ่มต้น ${safeDefaultFee} บาท`,
          uid
        );
      }
      invalidateShippingCache();
      return { success: true };
    } catch (error) {
      console.error("🔥 Error updating shipping config:", error);
      return { success: false, message: error.message };
    }
  }
};
