import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const COLLECTION_NAME = getCollectionPath('carts');

export const cartService = {
  /**
   * 🛒 ดึงข้อมูลตะกร้าสินค้าปัจจุบัน (ใช้โควต้า 1 Read)
   */
  getCart: async (uid) => {
    if (!uid) return { items: [], total: 0, totalQty: 0 };
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      const snap = await getDoc(cartRef);
      
      if (snap.exists()) {
        return snap.data();
      }
      return { items: [], total: 0, totalQty: 0 };
    } catch (error) {
      console.error("🔥 Error fetching cart:", error);
      throw error;
    }
  },

  /**
   * ➕ หยิบสินค้าใส่ตะกร้า (Smart Update)
   * ถ้ามีสินค้าเดิมอยู่แล้ว จะทำการบวกจำนวนเพิ่มให้ ไม่สร้างรายการซ้ำซ้อน
   */
  addToCart: async (uid, product, qty = 1) => {
    if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
    
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      const snap = await getDoc(cartRef);
      
      let currentItems = [];
      if (snap.exists()) {
        currentItems = snap.data().items || [];
      }

      // เช็คว่ามีสินค้านี้ในตะกร้าหรือยัง (อิงจาก ID หรือ SKU)
      const productId = product.id || product.sku;
      const existingItemIndex = currentItems.findIndex(item => (item.id || item.sku) === productId);

      if (existingItemIndex > -1) {
        // มีอยู่แล้ว -> บวกจำนวนเพิ่ม
        currentItems[existingItemIndex].qty += qty;
      } else {
        const unitPrice = product.retailPrice !== undefined
          ? Number(product.retailPrice || 0)
          : (product.Price === undefined && product.wholesalePrice === undefined ? Number(product.price || 0) : 0);
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          throw new Error("สินค้านี้ยังไม่ได้กำหนดราคาขายปลีก ไม่สามารถเพิ่มลงตะกร้าได้");
        }
        // ยังไม่มี -> เพิ่มรายการใหม่
        currentItems.push({
          id: productId,
          sku: product.sku || '-',
          parentId: product.parentId || null,
          variantAttributes: product.variantAttributes || null,
          salePrice: product.salePrice || null,
          name: product.name,
          price: unitPrice, // ใช้ราคาขายปลีกเท่านั้น ห้าม fallback ไปใช้ราคาส่ง
          image: product.images?.[0] || product.image || product.imageUrl || '',
          category: product.category || product.type || '',
          type: product.type || product.category || '',
          qty: qty
        });
      }

      // คำนวณยอดรวมใหม่ทั้งหมดในหน่วยความจำ ก่อนส่งขึ้น Cloud
      const totalSummary = currentItems.reduce(
        (acc, item) => {
          const effectivePrice = (item.salePrice && item.salePrice > 0) ? item.salePrice : (item.price || 0);
          acc.total += effectivePrice * item.qty;
          acc.totalQty += item.qty;
          return acc;
        },
        { total: 0, totalQty: 0 }
      );

      // บันทึกทับ Document เดิม (ใช้โควต้า 1 Write)
      await setDoc(cartRef, {
        uid: uid,
        items: currentItems,
        total: totalSummary.total,
        totalQty: totalSummary.totalQty,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return { success: true, cartTotal: totalSummary.totalQty };
    } catch (error) {
      console.error("🔥 Error adding to cart:", error);
      throw error;
    }
  },

  /**
   * 🚀 รวมตะกร้า (Guest -> User) รวดเดียวใน 1 Write / 1 Read
   * (Performance Optimization)
   */
  mergeGuestCart: async (uid, guestItems) => {
    if (!uid || !guestItems || guestItems.length === 0) return;
    
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      const snap = await getDoc(cartRef);
      
      let currentItems = [];
      if (snap.exists()) {
        currentItems = snap.data().items || [];
      }

      guestItems.forEach(guestItem => {
        const productId = guestItem.id || guestItem.sku;
        const existingItemIndex = currentItems.findIndex(item => (item.id || item.sku) === productId);

        if (existingItemIndex > -1) {
          currentItems[existingItemIndex].qty += (guestItem.qty || guestItem.quantity || 1);
        } else {
            const guestUnitPrice = guestItem.retailPrice !== undefined
              ? Number(guestItem.retailPrice || 0)
              : (guestItem.Price === undefined && guestItem.wholesalePrice === undefined ? Number(guestItem.price || 0) : 0);
            if (!Number.isFinite(guestUnitPrice) || guestUnitPrice <= 0) return;
            currentItems.push({
              id: productId,
              sku: guestItem.sku || '-',
              parentId: guestItem.parentId || null,
              variantAttributes: guestItem.variantAttributes || null,
              salePrice: guestItem.salePrice || null,
              name: guestItem.name,
              price: guestUnitPrice,
            image: guestItem.image || guestItem.images?.[0] || guestItem.imageUrl || '',
            category: guestItem.category || guestItem.type || '',
            type: guestItem.type || guestItem.category || '',
            qty: guestItem.qty || guestItem.quantity || 1
          });
        }
      });

      const totalSummary = currentItems.reduce(
        (acc, item) => {
          const effectivePrice = (item.salePrice && item.salePrice > 0) ? item.salePrice : (item.price || 0);
          acc.total += effectivePrice * item.qty;
          acc.totalQty += item.qty;
          return acc;
        },
        { total: 0, totalQty: 0 }
      );

      await setDoc(cartRef, {
        uid: uid,
        items: currentItems,
        total: totalSummary.total,
        totalQty: totalSummary.totalQty,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return true;
    } catch (error) {
      console.error("🔥 Error merging guest cart:", error);
      throw error;
    }
  },

  /**
   * 🗑️ ลบสินค้าออกจากตะกร้า
   */
  removeItem: async (uid, productId) => {
    if (!uid) return;
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      const snap = await getDoc(cartRef);
      if (!snap.exists()) return;

      let currentItems = snap.data().items || [];
      currentItems = currentItems.filter(item => (item.id || item.sku) !== productId);

      const totalSummary = currentItems.reduce(
        (acc, item) => {
          const effectivePrice = (item.salePrice && item.salePrice > 0) ? item.salePrice : (item.price || 0);
          acc.total += effectivePrice * item.qty;
          acc.totalQty += item.qty;
          return acc;
        },
        { total: 0, totalQty: 0 }
      );

      await setDoc(cartRef, {
        items: currentItems,
        total: totalSummary.total,
        totalQty: totalSummary.totalQty,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return true;
    } catch (error) {
      console.error("🔥 Error removing item from cart:", error);
      throw error;
    }
  },

  /**
   * ➖ อัปเดตจำนวนในหน้าตะกร้า
   */
  updateCartItemQty: async (uid, productId, newQty) => {
    if (!uid) return;

    if (newQty <= 0) {
      return cartService.removeItem(uid, productId);
    }
    
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      const snap = await getDoc(cartRef);
      if (!snap.exists()) return;

      let currentItems = snap.data().items || [];
      
      // อัปเดตจำนวน
      const existingItemIndex = currentItems.findIndex(item => (item.id || item.sku) === productId);
      if (existingItemIndex > -1) {
        currentItems[existingItemIndex].qty = newQty;
      }

      const totalSummary = currentItems.reduce(
        (acc, item) => {
          const effectivePrice = (item.salePrice && item.salePrice > 0) ? item.salePrice : (item.price || 0);
          acc.total += effectivePrice * item.qty;
          acc.totalQty += item.qty;
          return acc;
        },
        { total: 0, totalQty: 0 }
      );

      await setDoc(cartRef, {
        items: currentItems,
        total: totalSummary.total,
        totalQty: totalSummary.totalQty,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return true;
    } catch (error) {
      console.error("🔥 Error updating cart qty:", error);
      throw error;
    }
  },

  /**
   * 🧹 ล้างตะกร้า (เรียกใช้หลังจากสร้างออเดอร์ (Checkout) สำเร็จ)
   */
  clearCart: async (uid) => {
    try {
      const cartRef = doc(db, COLLECTION_NAME, uid);
      await setDoc(cartRef, {
        items: [],
        total: 0,
        totalQty: 0,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.error("🔥 Error clearing cart:", error);
    }
  }
};
