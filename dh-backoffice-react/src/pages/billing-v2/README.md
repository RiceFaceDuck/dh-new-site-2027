# Billing v2 (`/billing-v2`) — คู่มือโครงสร้างสำหรับนักพัฒนา

ระบบเปิดบิลการขายเวอร์ชัน 2 (สไตล์ Zoho Invoice: Linear Form + Master-Detail Split View A5) ที่เชื่อมกับฐานข้อมูลเดิม (`orders`, `products/{sku}`, `billingService.createOrder`)

---

## 1. โครงสร้างโฟลเดอร์และกฎเหล็ก

```text
src/pages/billing-v2/
├── BillingV2Main.jsx            # Entry หลัก: สลับ 3 โหมด (List / SplitView / Form) + รับ Router & CustomEvent
├── components/
│   ├── ReceiptListView.jsx      # ตารางรายการบิล + ตัวกรองช่วงเวลา (Default: วันนี้)
│   ├── ReceiptSplitView.jsx     # Master-Detail + ตัวอย่างใบเสร็จ A5 Auto-Fit + ปุ่มสนิปภาพ/พิมพ์
│   ├── form/                    # Pure UI ของหน้าเปิด/แก้ไขบิล (ห้าม import firebase ในนี้เด็ดขาด)
│   │   ├── BillingV2FormContainer.jsx  # ตัวเชื่อม Hook (useCustomerData + useBillingV2Form)
│   │   ├── ReceiptFormView.jsx         # โครงฟอร์มเอกสาร + Sticky Footer
│   │   ├── FormHeaderSection.jsx       # ลูกค้า / วันที่ / พนักงานขาย (ล็อก) / ขนส่ง
│   │   ├── LineItemsTable.jsx          # ตารางสินค้า + บาร์โค้ด + Portal ค้นหา + หมายเหตุรายแถว
│   │   ├── SummarySlab.jsx             # แผงสรุปยอด / VAT / ส่วนลด / ค่าส่ง / ยอดอื่นๆ หลัง VAT
│   │   └── PaymentAndSlipSection.jsx   # ช่องทางชำระเงิน / แนบสลิป / OCR
│   └── modals/                  # หน้าต่างย่อย (เพิ่มลูกค้า, สร้าง SKU ด่วน, โปรโมชัน, ของแถม, Lightbox)
├── hooks/                       # Controllers & Firebase/Service calls ทั้งหมดอยู่ที่นี่
│   ├── useBillingV2Form.js      # State หลักของฟอร์ม + Save Order
│   ├── useBillingV2Catalogs.js  # โหลดแคตตาล็อกสินค้า / โปรโมชัน / ของแถม / กติกาค่าส่ง (ประหยัด Read)
│   ├── useBillingV2SlipOcr.js   # อัปโหลดสลิป + Cloud Vision OCR + ลบสลิปค้างเมื่อยกเลิก
│   ├── useBillingV2Shortcuts.js # คีย์ลัด (Ctrl+V แปะสลิป, Ctrl+Enter เซฟ ฯลฯ)
│   └── useReceiptSplitActions.js# พิมพ์ A5, สนิปภาพลง Clipboard, รับเรื่องออเดอร์หน้าเว็บ, Void/Delete
├── utils/                       # Pure Functions (ไม่ผูก React/Firestore — เขียน Unit Test ได้ตรงๆ)
│   ├── billingV2Calculations.js # สมองคำนวณยอดเงิน, VAT, ค่าส่ง, โปรโมชัน, Wallet, แต้ม
│   ├── billingV2DraftMapper.js  # แปลงข้อมูลไป-กลับ: Order (Firestore) <-> Draft (Form) <-> Payload
│   ├── billingV2Formatters.js   # ฟอร์แมตเงิน/วันที่, จัดกลุ่มสถานะบิล, สนิปภาพ A5
│   └── productSearchRanker.js   # ค้นหาและจัดอันดับสินค้าในหน่วยความจำ (0 Firestore Reads)
├── types/
│   └── billingV2Types.js        # JSDoc @typedef ของ Draft, LineItem, Totals (0 Runtime Cost)
└── styles/
    └── billing-v2.css           # CSS Variables & คลาสเฉพาะหน้า (ครอบใต้ .billing-v2-root ไม่รั่ว)
```

---

## 2. เส้นทางข้อมูลและ CustomEvent ข้ามคอมโพเนนต์

- **Data Flow หลัก:** `BillingV2Main` (ใช้ `useBillingOrders`) ➔ กดดูบิลไป `ReceiptSplitView` ➔ กดเปิด/แก้บิลไป `BillingV2FormContainer` (`useBillingV2Form`) ➔ บันทึกผ่าน `billingService.createOrder()` ➔ กลับไปโชว์ใบเสร็จ A5 ใน `ReceiptSplitView` ทันที
- **Global `window.CustomEvent` ที่เชื่อมกับ App Shell:**
  - `dh_open_new_bill_v2` — ยิงจาก `Sidebar.jsx` เพื่อเปิดฟอร์มบิลใหม่ทันที
  - `dh_open_billing_v2_order` (`{ detail: { orderId } }`) — ยิงจาก `useWebOrderNotifier.jsx` เพื่อกระโดดเปิดบิลหน้าเว็บใน Split View
  - `dh_billing_v2_nav_click` — ยิงจาก `Sidebar.jsx` หรือ `Alt+N` เพื่อกลับหน้าตาราง (หรือเด้งยืนยันออกถ้ากำลังเปิดฟอร์มอยู่)

---

## 3. กฎธุรกิจและการบัญชีที่ห้ามละเมิด

1. **ความแม่นยำระดับสตางค์ (Satang Precision):** ปัดเศษทศนิยม 2 ตำแหน่งเสมอ ยอดหน้าฟอร์ม (`billingV2Calculations.js`) ต้องตรงกับหลังบ้าน (`billingTransactionService.js`) 100%
2. **ยอดอื่นๆ (`otherFeeAmount` / `otherFeeItems`):** ต้องคำนวณ **หลัง VAT และค่าจัดส่งเสมอ** (ห้ามนำมาหักฐาน VAT)
3. **R20 Default OFF:** ทั้ง `autoPromoEnabled` และ `autoFreebieEnabled` ต้องเริ่มต้นเป็น `false` เสมอ
4. **First-Touch Web Order Ownership:** ออเดอร์จากหน้าเว็บ (`isWebOrder: true`) ที่ยังไม่มีเจ้าหน้าที่รับเรื่องต้องเก็บแฟล็กไว้ครบแม้แปลงเป็นบิลทางการ `DH-26-XXXX`
5. **Pure UI:** ห้าม import `firebase/firestore` ใน `components/` ให้เรียกผ่าน `hooks/` เท่านั้น

---

## 4. การรันชุดทดสอบอัตโนมัติ (Unit Tests)

ไฟล์เทสต์อยู่ที่ศูนย์กลาง `Management System/tests/verifications/`:
- `billingV2Calculations.test.js` — ทดสอบสูตรคำนวณ VAT, โปรโมชัน, ของแถม, ยอดอื่นๆ หลัง VAT, Wallet
- `billingV2DraftMapper.test.js` — ทดสอบการแปลงข้อมูลไป-กลับ (`hydrateDraftFromOrder` ↔ `buildBillingV2OrderPayload`), สถานะบิล, และตัวจัดอันดับค้นหาสินค้า

รันจากโฟลเดอร์ `Management System`:
```bash
npx vitest run tests/verifications/billingV2Calculations.test.js tests/verifications/billingV2DraftMapper.test.js
```
