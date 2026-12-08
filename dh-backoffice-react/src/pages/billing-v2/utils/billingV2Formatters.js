import { getBankLabel } from '../../../constants/bankConstants';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { calculateCanonicalTotals } from 'dh-shared/src/priceEngine';

export const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export const getTodayIsoDate = (date = new Date()) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const SYSTEM_STAFF_NAMES = new Set(['pos', 'system', 'frontend', 'web']);

export const sanitizeStaffNickname = (rawName) => {
  const clean = String(rawName || '').trim();
  if (!clean || SYSTEM_STAFF_NAMES.has(clean.toLowerCase())) return null;
  return clean;
};

export const resolveStaffNickname = (profile, user, fallback = 'พนักงาน') =>
  profile?.nickname ||
  profile?.displayName ||
  user?.displayName ||
  user?.email?.split('@')[0] ||
  fallback;

export const formatMoney = (n) =>
  Number(n || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

export const resolveOrderTimestamp = (order) => {
  const isoStr = typeof (order?.receiptDate || order?.date) === 'string'
    ? String(order.receiptDate || order.date).trim()
    : '';
  const isoMatch = isoStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const raw = order?.createdAt || order?.updatedAt || order?.date;
  if (!raw) return null;
  if (typeof raw?.toDate === 'function') return raw.toDate();
  if (raw?.seconds) return new Date(raw.seconds * 1000);
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

export const formatOrderDateTH = (order) => {
  const isoStr = typeof (order?.receiptDate || order?.date) === 'string'
    ? String(order.receiptDate || order.date).trim()
    : '';
  const isoMatch = isoStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const d = resolveOrderTimestamp(order);
  if (!d) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

export const resolveOrderCustomerName = (order) => {
  if (!order) return 'ลูกค้าทั่วไป';
  const fromCustomer = getCustomerDisplayName(order.customer);
  if (fromCustomer && fromCustomer !== 'ลูกค้าทั่วไป') return fromCustomer;
  const fromInfo = getCustomerDisplayName(order.customerInfo);
  if (fromInfo && fromInfo !== 'ลูกค้าทั่วไป') return fromInfo;
  return order.walkInName || order.customerName || 'ลูกค้าทั่วไป';
};

export const resolveOrderCustomerPhone = (order) => {
  if (!order) return '-';
  return (
    order.customer?.phone ||
    order.customer?.phoneNumber ||
    order.customerInfo?.phone ||
    order.walkInPhone ||
    order.customerPhone ||
    '-'
  );
};

export const resolveOrderNetTotal = (order) => {
  if (!order) return 0;
  try {
    const canonical = calculateCanonicalTotals(order);
    if (canonical && typeof canonical.netTotal === 'number') {
      const walletUsed = Number(
        order.walletUsed ??
          order.walletUsedAmount ??
          order.summary?.walletUsed ??
          order.calculationLog?.usedWallet ??
          0
      );
      return Math.max(0, round2(canonical.netTotal - walletUsed));
    }
  } catch {
    // Fallback to raw order totals
  }
  return round2(
    order.remainingToPay ??
      order.netTotal ??
      order.finalTotal ??
      order.totals?.netTotal ??
      order.summary?.finalTotal ??
      0
  );
};

export const classifyOrderStatus = (order) => {
  const stat = String(order?.orderStatus || order?.status || '').toLowerCase();
  const payStat = String(order?.paymentStatus || '').toLowerCase();
  const orderId = String(order?.orderId || order?.id || '');
  const hasTracking = Boolean(order?.trackingNumber || order?.trackingNo || order?.shippingTracking);

  if (stat === 'cancelled' || stat === 'void') {
    return { key: 'void', label: 'ยกเลิกแล้ว', className: 'bv2-status-void' };
  }
  if (stat === 'shipped' || stat === 'completed' || hasTracking) {
    return { key: 'paid', label: 'ส่งแล้ว', className: 'bv2-status-paid' };
  }
  if (stat === 'paid' || stat === 'approved' || payStat === 'paid') {
    const label = order?.isPrinted || order?.printed ? 'ชำระแล้ว · พิมพ์แล้ว' : 'ชำระแล้ว';
    return { key: 'paid', label, className: 'bv2-status-paid' };
  }
  if (stat === 'on_account' || payStat === 'on_account') {
    return { key: 'on_account', label: 'ค้างชำระ (เครดิต)', className: 'bv2-status-draft' };
  }
  if (stat === 'draft' || orderId.startsWith('DH-TEMP-')) {
    return { key: 'draft', label: 'ฉบับร่าง (Draft)', className: 'bv2-status-draft' };
  }
  return { key: 'pending', label: 'รอตรวจสอบชำระเงิน', className: 'bv2-status-draft' };
};

export const isOrderDraftGroup = (statusKey) =>
  statusKey === 'draft' || statusKey === 'pending' || statusKey === 'on_account';

export const resolvePaymentChannelLabel = (order) => {
  const method = String(order?.paymentMethod || order?.paymentType || '').toLowerCase();
  if (method === 'cash' || method === 'เงินสด') return 'เงินสด (หน้าร้าน)';
  const bank = order?.bankAccount || order?.paymentDetails?.bankAccount;
  if (bank === 'CREDIT_UNPAID' || String(order?.paymentStatus || '').toLowerCase() === 'on_account') {
    return 'ค้างชำระ (เครดิต)';
  }
  if (!bank || bank === 'UNPAID') return 'ยังไม่ชำระเงิน';
  if (bank === 'CUSTOM') return order?.customBankAccount || 'บัญชีอื่น';
  return getBankLabel(bank);
};

export const resolveShippingLabel = (order) => {
  const fulfillment = String(order?.fulfillmentType || '').toLowerCase();
  if (fulfillment === 'storepickup') return 'รับหน้าร้าน (รามอินทรา)';
  if (fulfillment === 'zeerbranch') return 'รับสาขาเซียร์รังสิต';
  return order?.courier || order?.shippingMethod || 'จัดส่งพัสดุ';
};

export const isOrderFromWeb = (order) =>
  Boolean(
    order?.isWebOrder ||
      ['storefront', 'web'].includes(String(order?.channel || '').toLowerCase()) ||
      ['storefront', 'web'].includes(String(order?.source || '').toLowerCase()) ||
      order?.actorName === 'ลูกค้าหน้าเว็บ'
  );

export const isWebOrderUnassigned = (order) => {
  if (!isOrderFromWeb(order)) {
    return false;
  }
  return !sanitizeStaffNickname(order?.staffNickname);
};

export const isOrderTaxInvoice = (order) => {
  if (!order) return false;
  const rawVat =
    order.vatAmount ??
    order.totals?.vatAmount ??
    order.totals?.vat ??
    order.summary?.vatAmount ??
    order.summary?.vat;
  const vatAmount = Number(rawVat || 0);
  if (vatAmount > 0) {
    return true;
  }
  if (rawVat !== undefined && rawVat !== null && vatAmount <= 0) {
    return false;
  }
  const rawVatType = String(order.vatType || order.summary?.vatType || '').trim().toLowerCase();
  if (
    rawVatType === 'include' ||
    rawVatType === 'exclude' ||
    rawVatType === 'included' ||
    rawVatType === 'excluded' ||
    rawVatType === 'รวม vat' ||
    rawVatType === 'แยก vat'
  ) {
    return true;
  }
  const taxStat = String(order.taxInvoiceStatus || '').toLowerCase();
  return Boolean(
    order.isTaxInvoice ||
      order.taxInvoiceNeeded ||
      order.hasPendingTax ||
      order.taxInvoiceRequested ||
      order.requestTaxInvoice ||
      order.isTaxRequested ||
      order.customer?.isTaxRequested ||
      order.taxInvoiceNeedInfo ||
      order.taxInvoiceUrl ||
      order.taxInvoice ||
      order.taxData ||
      order.taxInvoice?.taxId ||
      taxStat === 'pending' ||
      taxStat === 'issued' ||
      taxStat === 'need_customer_info'
  );
};

export const SHIPPING_METHOD_OPTIONS = [
  { value: 'KEX', label: 'KEX / Kerry Express', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'FLASH', label: 'Flash Express', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'JT', label: 'J&T Express', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'SPX', label: 'SPX Express (Shopee)', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'EMS', label: 'ไปรษณีย์ไทย (EMS)', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'GRAB', label: 'แมสเซนเจอร์ (Grab / Lalamove)', fulfillmentType: 'Delivery', defaultFee: 0 },
  { value: 'StorePickup', label: 'รับสินค้าเองหน้าร้าน', fulfillmentType: 'StorePickup', defaultFee: 0 },
  { value: 'ZeerBranch', label: 'ส่ง ZEER', fulfillmentType: 'ZeerBranch', defaultFee: 0 },
  { value: 'OTHER', label: 'อื่นๆ (ระบุเอง)', fulfillmentType: 'Delivery', defaultFee: 0 }
];

export const PAYMENT_MODE_OPTIONS = [
  { value: 'UNPAID', label: 'ยังไม่ชำระเงิน (รอโอน / Draft)', paymentMethod: 'Transfer' },
  { value: 'BAY', label: 'โอนเงินเข้า กรุงศรี (BAY)', paymentMethod: 'Transfer' },
  { value: 'KBANK_CO', label: 'โอนเงินเข้า กสิกร (บจก.)', paymentMethod: 'Transfer' },
  { value: 'SCB', label: 'โอนเงินเข้า ไทยพาณิชย์ (SCB)', paymentMethod: 'Transfer' },
  { value: 'KBANK', label: 'โอนเงินเข้า กสิกรไทย (KBANK)', paymentMethod: 'Transfer' },
  { value: 'KTB', label: 'โอนเงินเข้า กรุงไทย (KTB)', paymentMethod: 'Transfer' },
  { value: 'BBL', label: 'โอนเงินเข้า กรุงเทพ (BBL)', paymentMethod: 'Transfer' },
  { value: 'TTB', label: 'โอนเงินเข้า ทหารไทยธนชาต (TTB)', paymentMethod: 'Transfer' },
  { value: 'GSB', label: 'โอนเงินเข้า ออมสิน (GSB)', paymentMethod: 'Transfer' },
  { value: 'PROMPTPAY', label: 'โอนเงินเข้า พร้อมเพย์ (PromptPay)', paymentMethod: 'Transfer' },
  { value: 'CUSTOM', label: 'โอนเข้าบัญชีอื่น (ระบุเอง)', paymentMethod: 'Transfer' },
  { value: 'CASH', label: 'เงินสด (หน้าร้าน)', paymentMethod: 'Cash' },
  { value: 'CREDIT_UNPAID', label: 'ค้างชำระ (ลูกค้าเครดิต)', paymentMethod: 'Transfer' }
];

export const OCR_SUPPORTED_BANK_CODES = new Set(
  PAYMENT_MODE_OPTIONS.filter(
    (opt) =>
      opt.paymentMethod === 'Transfer' &&
      !['UNPAID', 'CREDIT_UNPAID', 'CUSTOM'].includes(opt.value)
  ).map((opt) => opt.value)
);

export const DEFAULT_WARRANTY_TERMS =
  'สินค้าอะไหล่โน้ตบุ๊ครับประกันตามเงื่อนไขบริษัท หากพบปัญหาภายใน 7 วันเปลี่ยนตัวใหม่ได้ (วอยด์ประกันต้องไม่ฉีกขาด ไม่แตกหัก ไม่โดนน้ำ)';

export const NOTE_COLORS = [
  { key: 'rose', hex: '#e11d48', label: 'สีแดง' },
  { key: 'blue', hex: '#2563eb', label: 'สีน้ำเงิน' },
  { key: 'amber', hex: '#d97706', label: 'สีส้ม' },
  { key: 'slate', hex: '#0f172a', label: 'สีเทาเข้ม' }
];

/**
 * R11: Snip A5 Receipt element as crisp 2x PNG directly into Clipboard (fallback to PNG download)
 */
export async function snipA5ElementToClipboard(element, filename = 'DH-Receipt.png') {
  if (!element) throw new Error('ไม่พบแผ่นบิลสำหรับสนิปภาพ');

  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(element, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    fontEmbedCSS: '',
    style: {
      transform: 'none',
      margin: '0'
    }
  });

  if (!blob) throw new Error('ไม่สามารถสร้างไฟล์ภาพ PNG ได้');

  const canWriteClipboard =
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof window.ClipboardItem !== 'undefined';

  if (canWriteClipboard) {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      return { mode: 'clipboard' };
    } catch (clipErr) {
      console.warn('[BillingV2] Clipboard write fallback to download:', clipErr);
    }
  }

  // Fallback: trigger PNG download
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { mode: 'download' };
}
