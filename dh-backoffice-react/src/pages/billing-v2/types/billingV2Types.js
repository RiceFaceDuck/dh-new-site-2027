/**
 * Billing v2 — JSDoc Type Contracts (Zero Runtime Impact)
 *
 * ใช้เป็นป้ายบอกชนิดข้อมูลสำหรับ IDE Autocomplete และนักพัฒนาคนใหม่
 * อ้างอิงในไฟล์อื่นด้วย:
 *   @typedef {import('../types/billingV2Types').BillingV2Draft} BillingV2Draft
 */

/**
 * @typedef {Object} BillingV2LineItem
 * @property {string} rowKey - คีย์ชั่วคราวสำหรับ React list
 * @property {string} sku - รหัสสินค้า (ว่างได้หากเป็นรายการพิมพ์เอง)
 * @property {string} name - ชื่อรายการสินค้า
 * @property {string} type - ประเภทสินค้า (ใช้เช็คเงื่อนไขโปรโมชัน)
 * @property {string} category - หมวดหมู่สินค้า
 * @property {number} qty - จำนวนชิ้น (>= 1)
 * @property {number} price - ราคาขายต่อหน่วย
 * @property {number} baseWholesale - ราคาขายส่งตั้งต้น
 * @property {number} baseRetail - ราคาขายปลีกตั้งต้น
 * @property {number} discount - ส่วนลดต่อชิ้น (บาท)
 * @property {number} taxRate - อัตราภาษีรายบรรทัด (0 หรือ 7)
 * @property {number|null} stock - สต็อกคงเหลือ ณ ตอนเลือกสินค้า (null = รายการพิมพ์เอง)
 * @property {boolean} isFreebie - true หากเป็นของแถม (ราคา 0)
 * @property {string} note - หมายเหตุเฉพาะบรรทัด (พิมพ์ลงใบเสร็จ A5)
 * @property {'rose'|'blue'|'amber'|'slate'} noteColor - สีข้อความหมายเหตุ
 * @property {boolean} noteOpen - สถานะเปิด/พับกล่องกรอกหมายเหตุในฟอร์ม
 * @property {boolean} [isCustom] - true หากเป็นรายการพิมพ์เองไม่มีในคลัง
 * @property {string|null} [image] - URL รูปสินค้า
 */

/**
 * @typedef {Object} BillingV2OtherFee
 * @property {string} id - คีย์ชั่วคราวของแถวรายการเพิ่มเติม
 * @property {string} name - คำอธิบาย (เช่น หักใบลดหนี้, ค่าบริการเพิ่ม)
 * @property {number} amount - ยอดเงิน (+/-) คิดหลัง VAT และค่าส่งเสมอ
 */

/**
 * @typedef {Object} BillingV2Draft
 * @property {boolean} isEditing - true เมื่อกำลังแก้ไขบิลเดิม
 * @property {string|null} docId - Firestore Document ID ของบิลเดิม
 * @property {string} orderId - เลขที่บิล (DH-26-XXXX หรือ DH-TEMP-XXXX)
 * @property {string} date - วันที่ออกบิล รูปแบบ YYYY-MM-DD
 * @property {Object|null} customer - ออบเจกต์ลูกค้าสมาชิก (null = Walk-in)
 * @property {string} walkInName - ชื่อลูกค้าทั่วไป (กรณีไม่เลือกลูกค้าสมาชิก)
 * @property {string} walkInPhone - เบอร์โทรลูกค้าทั่วไป
 * @property {boolean} hidePhone - ซ่อนเบอร์โทรบนใบเสร็จ
 * @property {'wholesale'|'retail'} priceMode - โหมดราคาขายส่ง/ปลีก
 * @property {string} staffNickname - ชื่อเล่นพนักงานขาย (ล็อก Read-only)
 * @property {string|null} openedBy - UID พนักงานผู้เปิด/รับเรื่องบิล
 * @property {boolean} isWebOrder - true หากเป็นออเดอร์ที่สั่งจากหน้าร้านเว็บ
 * @property {boolean} isStockDeducted - true หากบิลนี้ตัดสต็อกไปแล้ว
 * @property {boolean} isWalletDeducted - true หากบิลนี้หักเงิน Wallet ไปแล้ว
 * @property {boolean} isPromoQuotaDeducted - true หากบิลนี้ตัดโควต้าโปรโมชันไปแล้ว
 * @property {Array<Object>|null} originalDeductedItems - รายการสินค้าเดิมที่ตัดสต็อกไว้ (ใช้คำนวณส่วนต่างเมื่อแก้บิล Paid)
 * @property {string} channel - ช่องทาง ('pos' | 'storefront')
 * @property {string} source - แหล่งที่มา ('pos' | 'storefront')
 * @property {'Delivery'|'StorePickup'|'ZeerBranch'} fulfillmentType - รูปแบบการรับ/จัดส่ง
 * @property {string} courier - ขนส่ง (KEX, FLASH, JT, SPX, EMS, GRAB, StorePickup, ZeerBranch)
 * @property {number|string} shippingFee - ค่าจัดส่ง (บาท หรือ '' ค่าเริ่มต้น)
 * @property {boolean} autoShippingEnabled - เปิดคำนวณค่าส่งอัตโนมัติตามกติกา
 * @property {'exempt'|'included'|'excluded'} vatType - รูปแบบภาษี (ไม่มี VAT / รวม VAT / แยก VAT)
 * @property {boolean} vatOnShipping - คิด VAT 7% รวมค่าจัดส่งด้วยหรือไม่
 * @property {number} overallDiscount - ค่าส่วนลดท้ายบิล (บาท หรือ % ตาม overallDiscountType)
 * @property {'BAHT'|'PERCENT'} overallDiscountType - หน่วยส่วนลดท้ายบิล
 * @property {string} otherFeeName - ชื่อย่อรายการเพิ่มเติม (Legacy fallback)
 * @property {number} otherFeeAmount - ยอดรวมรายการเพิ่มเติมหลัง VAT (+/-)
 * @property {BillingV2OtherFee[]} otherFeeItems - รายการเพิ่มเติมหลายบรรทัด
 * @property {boolean} useWallet - ใช้ยอดเงินในกระเป๋า Wallet หักชำระหรือไม่
 * @property {boolean} autoPromoEnabled - เปิดใช้โปรโมชันอัตโนมัติ (Default OFF ตาม R20)
 * @property {string|null} manualPromoId - ID โปรโมชันที่พนักงานเลือกเอง
 * @property {Object|null} appliedPromoDetails - รายละเอียดโปรโมชันที่ถูกใช้งาน
 * @property {boolean} autoFreebieEnabled - เปิดใช้ของแถมอัตโนมัติ (Default OFF ตาม R20)
 * @property {string[]} disabledFreebieIds - ID ของแถมอัตโนมัติที่พนักงานกดปิด
 * @property {string[]} manualFreebieIds - ID ของแถมที่พนักงานกดเลือกเอง
 * @property {Array<Object>} savedAppliedFreebies - ของแถมที่เคยบันทึกไว้ตอนเปิดแก้บิลเดิม
 * @property {'Transfer'|'Cash'} paymentMethod - วิธีชำระเงิน
 * @property {string} bankAccount - รหัสบัญชีรับโอน (UNPAID, CASH, CREDIT_UNPAID, CUSTOM, หรือรหัสธนาคาร)
 * @property {string} customBankAccount - ชื่อบัญชีรับโอนที่กรอกเองเมื่อเลือก CUSTOM
 * @property {string} transactionRef - เลขอ้างอิงการโอน/หมายเหตุการชำระ
 * @property {string} trackingNumber - เลขพัสดุ
 * @property {string} cashReceived - เงินสดที่รับมา (สำหรับคำนวณเงินทอน)
 * @property {string|null} slipImage - URL รูปสลิปที่แสดงในฟอร์ม
 * @property {string|null} slipUrl - URL รูปสลิปหลัก
 * @property {string|null} slipStoragePath - Path ใน Firebase Storage (ใช้ลบรูปขยะเมื่อยกเลิก/เปลี่ยนสลิป)
 * @property {'none'|'unverified'|'verified'|'mismatch'|'error'} slipVerificationStatus - สถานะตรวจสลิป OCR
 * @property {Object|null} ocrResult - ผลลัพธ์จาก Cloud Vision OCR
 * @property {string} billNote - หมายเหตุท้ายบิล
 * @property {string} terms - ข้อกำหนดและเงื่อนไขการรับประกัน
 * @property {'short'|'full'} receiptFormat - รูปแบบใบเสร็จ A5 (ฉบับย่อ / ฉบับเต็ม)
 * @property {BillingV2LineItem[]} items - รายการสินค้าในบิล
 */

/**
 * @typedef {Object} BillingV2Totals
 * @property {number} itemSubTotal - ยอดรวมสินค้าหลังหักส่วนลดรายชิ้น
 * @property {number} manualDiscount - ส่วนลดท้ายบิลที่คำนวณเป็นบาทแล้ว
 * @property {number} promoDiscount - ส่วนลดจากโปรโมชัน (บาท)
 * @property {number} totalDiscount - รวมส่วนลดท้ายบิล + โปรโมชัน
 * @property {number} shippingFee - ค่าจัดส่งสุทธิ
 * @property {number} vatAmount - ยอดภาษีมูลค่าเพิ่ม 7%
 * @property {number} otherFeeAmount - ยอดรายการเพิ่มเติมหลัง VAT (+/-)
 * @property {number} netTotal - ยอดสุทธิทั้งบิล
 * @property {number} walletUsed - ยอดที่หักจากกระเป๋า Wallet
 * @property {number} remainingToPay - ยอดที่ลูกค้าต้องชำระเพิ่มจริง
 * @property {number} changeAmount - เงินทอน (กรณีจ่ายเงินสด)
 * @property {number} earnedPoints - แต้มสะสมที่จะได้รับเมื่อชำระเงิน
 * @property {Object|null} appliedPromo - โปรโมชันที่ใช้งานจริง
 * @property {Array<Object>} activeAutoFreebies - ของแถมที่ใช้งานจริง
 */

export {};
