import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './config';
import { historyService } from './historyService';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

export const bufferService = {
  async getBufferConfig() {
    try {
      const invSnap = await getDoc(doc(db, getCollectionPath('settings'), 'inventory'));
      if (invSnap.exists()) {
        const data = invSnap.data() || {};
        return {
          defaultBufferStock: data.defaultBufferStock ?? 2,
          enableBillingStockSync: Boolean(data.enableBillingStockSync === true),
          ...data
        };
      }
      return { defaultBufferStock: 2, enableBillingStockSync: false };
    } catch (error) {
      console.error("🔥 Error fetching buffer config:", error);
      throw error;
    }
  },

  async updateBufferConfig(bufferStock, diffMsg, uid, enableBillingStockSync = false) {
    try {
      const numStock = parseInt(bufferStock, 10);
      if (isNaN(numStock) || numStock < 0) {
        return { success: false, message: 'จำนวนบัฟเฟอร์ต้องเป็นตัวเลขถ้วนไม่ติดลบ' };
      }
      const stockSyncFlag = Boolean(enableBillingStockSync);
      await setDoc(
        doc(db, getCollectionPath('settings'), 'inventory'),
        { defaultBufferStock: numStock, enableBillingStockSync: stockSyncFlag },
        { merge: true }
      );
      if (diffMsg && uid) {
        await historyService.addLog(
          'SystemConfig', 
          'Update', 
          'inventory', 
          `อัปเดตตั้งค่าคลังสินค้า (Buffer: ${numStock} ชิ้น, ตัดสต็อกบิลอัตโนมัติ: ${stockSyncFlag ? 'เปิด' : 'ปิด'}) | ${diffMsg}`, 
          uid
        );
      }
      return { success: true };
    } catch (error) {
      console.error("🔥 Error updating buffer config:", error);
      return { success: false, message: error.message };
    }
  }
};
