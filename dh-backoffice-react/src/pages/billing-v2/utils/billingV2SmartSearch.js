import {
  extractTrackingNumber,
  getCourierVisualInfo
} from 'dh-shared/src/utils/shippingTrackingUtils';
import {
  classifyOrderStatus,
  isOrderFromWeb,
  isOrderTaxInvoice,
  resolveOrderNetTotal,
  resolvePaymentChannelLabel,
  sanitizeStaffNickname
} from './billingV2Formatters';

export const DEFAULT_ADVANCED_FILTERS = {
  bank: 'All',
  courier: 'All',
  trackingState: 'All',
  fulfillment: 'All',
  channel: 'All',
  staff: 'All',
  taxOnly: false,
  creditOnly: false,
  pendingPaymentOnly: false,
  minAmount: '',
  maxAmount: ''
};

function resolveBankKeywordMatch(bankLabel, keyword) {
  const label = String(bankLabel || '').toLowerCase();
  const kw = String(keyword || '').toLowerCase();
  if (!kw) return true;
  if (kw === 'scb') return label.includes('scb') || label.includes('ไทยพาณิชย์');
  if (kw === 'kbank') return label.includes('kbank') || label.includes('กสิกร');
  if (kw === 'bay') return label.includes('bay') || label.includes('กรุงศรี');
  if (kw === 'bbl') return label.includes('bbl') || label.includes('กรุงเทพ');
  if (kw === 'ktb') return label.includes('ktb') || label.includes('กรุงไทย');
  if (kw === 'cash') return label.includes('เงินสด');
  return label === kw || label.includes(kw);
}

export function extractDynamicFilterOptions(orders) {
  const bankSet = new Set();
  const courierSet = new Set();
  const staffSet = new Set();

  for (const order of orders || []) {
    if (!order) continue;
    const stat = String(order.orderStatus || order.status || '').toLowerCase();
    if (stat === 'superseded') continue;

    const bankLabel = resolvePaymentChannelLabel(order);
    if (bankLabel && bankLabel !== 'ยังไม่ชำระเงิน') {
      bankSet.add(bankLabel);
    }

    const courierInfo = getCourierVisualInfo(order);
    if (courierInfo && !courierInfo.isPickup && courierInfo.label) {
      courierSet.add(courierInfo.label);
    }

    const staff = sanitizeStaffNickname(order.staffNickname);
    if (staff) {
      staffSet.add(staff);
    }
  }

  return {
    banks: Array.from(bankSet).sort((a, b) => a.localeCompare(b, 'th')),
    couriers: Array.from(courierSet).sort((a, b) => a.localeCompare(b, 'th')),
    staffList: Array.from(staffSet).sort((a, b) => a.localeCompare(b, 'th'))
  };
}

export function parseSmartQuery(rawText, staffList = [], bankList = []) {
  const tokens = String(rawText || '').trim().split(/\s+/).filter(Boolean);
  const parsedFilters = {};
  const detectedTokens = [];
  const freeTokens = [];

  const staffLookup = new Map(
    (staffList || []).map((name) => [String(name).trim().toLowerCase(), name])
  );

  const findBankLabel = (keyword, fallbackLabel) => {
    const found = (bankList || []).find((b) => resolveBankKeywordMatch(b, keyword));
    return found || fallbackLabel;
  };

  for (const rawToken of tokens) {
    const low = rawToken.toLowerCase();

    // Banks / payment channels
    if (low === 'scb' || low === 'ไทยพาณิชย์') {
      const resolved = findBankLabel('scb', 'scb');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ธนาคาร: SCB', rawToken, filterPatch: { bank: resolved } });
      continue;
    }
    if (low === 'kbank' || low === 'กสิกร' || low === 'กสิกรไทย') {
      const resolved = findBankLabel('kbank', 'kbank');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ธนาคาร: กสิกรไทย', rawToken, filterPatch: { bank: resolved } });
      continue;
    }
    if (low === 'bay' || low === 'กรุงศรี') {
      const resolved = findBankLabel('bay', 'bay');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ธนาคาร: กรุงศรี', rawToken, filterPatch: { bank: resolved } });
      continue;
    }
    if (low === 'bbl' || low === 'กรุงเทพ') {
      const resolved = findBankLabel('bbl', 'bbl');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ธนาคาร: กรุงเทพ', rawToken, filterPatch: { bank: resolved } });
      continue;
    }
    if (low === 'ktb' || low === 'กรุงไทย') {
      const resolved = findBankLabel('ktb', 'ktb');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ธนาคาร: กรุงไทย', rawToken, filterPatch: { bank: resolved } });
      continue;
    }
    if (low === 'เงินสด' || low === 'cash') {
      const resolved = findBankLabel('cash', 'cash');
      parsedFilters.bank = resolved;
      detectedTokens.push({ key: 'bank', label: 'ชำระ: เงินสด', rawToken, filterPatch: { bank: resolved } });
      continue;
    }

    // Tracking & fulfillment
    if (low === 'รอพัสดุ' || low === 'รอเลขพัสดุ') {
      parsedFilters.trackingState = 'pending';
      detectedTokens.push({ key: 'trackingState', label: 'พัสดุ: รอเลขพัสดุ', rawToken, filterPatch: { trackingState: 'pending' } });
      continue;
    }
    if (low === 'ส่งแล้ว' || low === 'มีพัสดุ') {
      parsedFilters.trackingState = 'has_tracking';
      detectedTokens.push({ key: 'trackingState', label: 'พัสดุ: มีเลขแล้ว', rawToken, filterPatch: { trackingState: 'has_tracking' } });
      continue;
    }
    if (low === 'รับหน้าร้าน' || low === 'หน้าร้าน') {
      parsedFilters.fulfillment = 'StorePickup';
      detectedTokens.push({ key: 'fulfillment', label: 'จัดส่ง: รับหน้าร้าน', rawToken, filterPatch: { fulfillment: 'StorePickup' } });
      continue;
    }

    // Couriers
    if (low === 'kex' || low === 'kerry') {
      parsedFilters.courier = 'KEX';
      detectedTokens.push({ key: 'courier', label: 'ขนส่ง: KEX', rawToken, filterPatch: { courier: 'KEX' } });
      continue;
    }
    if (low === 'flash') {
      parsedFilters.courier = 'Flash';
      detectedTokens.push({ key: 'courier', label: 'ขนส่ง: Flash', rawToken, filterPatch: { courier: 'Flash' } });
      continue;
    }
    if (low === 'j&t' || low === 'jt') {
      parsedFilters.courier = 'J&T';
      detectedTokens.push({ key: 'courier', label: 'ขนส่ง: J&T', rawToken, filterPatch: { courier: 'J&T' } });
      continue;
    }
    if (low === 'ไปรษณีย์' || low === 'ems' || low === 'thp') {
      parsedFilters.courier = 'ไปรษณีย์';
      detectedTokens.push({ key: 'courier', label: 'ขนส่ง: ไปรษณีย์', rawToken, filterPatch: { courier: 'ไปรษณีย์' } });
      continue;
    }

    // Flags & channels
    if (low === 'รอตรวจ' || low === 'รอสลิป' || low === 'รอตรวจสลิป') {
      parsedFilters.pendingPaymentOnly = true;
      detectedTokens.push({ key: 'pendingPaymentOnly', label: 'รอตรวจสลิป', rawToken, filterPatch: { pendingPaymentOnly: true } });
      continue;
    }
    if (low === 'ภาษี' || low === 'ใบกำกับ' || low === 'vat') {
      parsedFilters.taxOnly = true;
      detectedTokens.push({ key: 'taxOnly', label: 'ใบกำกับภาษี', rawToken, filterPatch: { taxOnly: true } });
      continue;
    }
    if (low === 'เครดิต' || low === 'ค้างจ่าย') {
      parsedFilters.creditOnly = true;
      detectedTokens.push({ key: 'creditOnly', label: 'บิลเครดิต', rawToken, filterPatch: { creditOnly: true } });
      continue;
    }
    if (low === 'เว็บ' || low === 'หน้าเว็บ' || low === 'web') {
      parsedFilters.channel = 'storefront';
      detectedTokens.push({ key: 'channel', label: 'ช่องทาง: หน้าเว็บ', rawToken, filterPatch: { channel: 'storefront' } });
      continue;
    }
    if (low === 'pos') {
      parsedFilters.channel = 'pos';
      detectedTokens.push({ key: 'channel', label: 'ช่องทาง: POS', rawToken, filterPatch: { channel: 'pos' } });
      continue;
    }

    // Amount ranges: >1000, >=1000, <500, <=500, 500-2000
    const minMatch = low.match(/^>=?(\d+)$/);
    if (minMatch) {
      parsedFilters.minAmount = minMatch[1];
      detectedTokens.push({
        key: 'minAmount',
        label: `ยอด ≥ ฿${Number(minMatch[1]).toLocaleString()}`,
        rawToken,
        filterPatch: { minAmount: minMatch[1] }
      });
      continue;
    }
    const maxMatch = low.match(/^<=?(\d+)$/);
    if (maxMatch) {
      parsedFilters.maxAmount = maxMatch[1];
      detectedTokens.push({
        key: 'maxAmount',
        label: `ยอด ≤ ฿${Number(maxMatch[1]).toLocaleString()}`,
        rawToken,
        filterPatch: { maxAmount: maxMatch[1] }
      });
      continue;
    }
    const rangeMatch = low.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      parsedFilters.minAmount = rangeMatch[1];
      parsedFilters.maxAmount = rangeMatch[2];
      detectedTokens.push({
        key: 'amountRange',
        label: `ยอด ฿${Number(rangeMatch[1]).toLocaleString()}–฿${Number(rangeMatch[2]).toLocaleString()}`,
        rawToken,
        filterPatch: { minAmount: rangeMatch[1], maxAmount: rangeMatch[2] }
      });
      continue;
    }

    // Staff nickname exact match
    if (staffLookup.has(low)) {
      const matchedStaff = staffLookup.get(low);
      parsedFilters.staff = matchedStaff;
      detectedTokens.push({
        key: 'staff',
        label: `พนักงาน: ${matchedStaff}`,
        rawToken,
        filterPatch: { staff: matchedStaff }
      });
      continue;
    }

    freeTokens.push(low);
  }

  return { parsedFilters, detectedTokens, freeTokens };
}

export function applyBillingV2AdvancedFilters(orders, uiFilters, parsedQuery) {
  const p = parsedQuery?.parsedFilters || {};

  const effective = {
    bank: uiFilters.bank !== 'All' ? uiFilters.bank : p.bank || 'All',
    courier: uiFilters.courier !== 'All' ? uiFilters.courier : p.courier || 'All',
    trackingState: uiFilters.trackingState !== 'All' ? uiFilters.trackingState : p.trackingState || 'All',
    fulfillment: uiFilters.fulfillment !== 'All' ? uiFilters.fulfillment : p.fulfillment || 'All',
    channel: uiFilters.channel !== 'All' ? uiFilters.channel : p.channel || 'All',
    staff: uiFilters.staff !== 'All' ? uiFilters.staff : p.staff || 'All',
    taxOnly: Boolean(uiFilters.taxOnly || p.taxOnly),
    creditOnly: Boolean(uiFilters.creditOnly || p.creditOnly),
    pendingPaymentOnly: Boolean(uiFilters.pendingPaymentOnly || p.pendingPaymentOnly),
    minAmount: uiFilters.minAmount !== '' ? uiFilters.minAmount : p.minAmount ?? '',
    maxAmount: uiFilters.maxAmount !== '' ? uiFilters.maxAmount : p.maxAmount ?? ''
  };

  const minVal = effective.minAmount !== '' ? Number(effective.minAmount) : null;
  const maxVal = effective.maxAmount !== '' ? Number(effective.maxAmount) : null;

  const matched = (orders || []).filter((order) => {
    if (!order) return false;
    const statusInfo = classifyOrderStatus(order);
    const courierInfo = getCourierVisualInfo(order);
    const isPickup = Boolean(courierInfo?.isPickup || order.fulfillmentType === 'StorePickup');
    const trackingNum = extractTrackingNumber(order);
    const fromWeb = isOrderFromWeb(order);

    if (effective.bank !== 'All') {
      const bankLabel = resolvePaymentChannelLabel(order);
      if (!resolveBankKeywordMatch(bankLabel, effective.bank)) return false;
    }

    if (effective.courier !== 'All') {
      const cLabel = String(courierInfo?.label || order.courier || '').toLowerCase();
      const target = String(effective.courier).toLowerCase();
      if (!cLabel.includes(target)) return false;
    }

    if (effective.fulfillment === 'StorePickup' && !isPickup) return false;
    if (effective.fulfillment === 'Delivery' && isPickup) return false;

    if (effective.trackingState === 'pending') {
      if (isPickup || Boolean(trackingNum) || statusInfo.key !== 'paid') return false;
    } else if (effective.trackingState === 'has_tracking') {
      if (!trackingNum) return false;
    }

    if (effective.channel === 'storefront' && !fromWeb) return false;
    if (effective.channel === 'pos' && fromWeb) return false;

    if (effective.staff !== 'All') {
      const nick = sanitizeStaffNickname(order.staffNickname);
      if (nick !== effective.staff) return false;
    }

    if (effective.taxOnly && !isOrderTaxInvoice(order)) return false;

    if (effective.creditOnly) {
      const isCredit = Boolean(
        order.isCreditBill ||
        statusInfo.key === 'on_account' ||
        order.bankAccount === 'CREDIT_UNPAID'
      );
      if (!isCredit) return false;
    }

    if (effective.pendingPaymentOnly && statusInfo.key !== 'pending') return false;

    const total = resolveOrderNetTotal(order);
    if (minVal !== null && !Number.isNaN(minVal) && total < minVal) return false;
    if (maxVal !== null && !Number.isNaN(maxVal) && total > maxVal) return false;

    return true;
  });

  const totalAmount = matched.reduce((sum, o) => sum + resolveOrderNetTotal(o), 0);
  return {
    rows: matched,
    count: matched.length,
    totalAmount,
    effective
  };
}

export function computeBillingV2PresetCounts(orders) {
  let pending_tracking = 0;
  let pending_payment = 0;
  let web_orders = 0;
  let credit_bills = 0;
  let tax_invoice = 0;

  for (const o of orders || []) {
    if (!o) continue;
    const stat = String(o.orderStatus || o.status || '').toLowerCase();
    if (stat === 'superseded') continue;

    const statusInfo = classifyOrderStatus(o);
    const courierInfo = getCourierVisualInfo(o);
    const isPickup = Boolean(courierInfo?.isPickup || o.fulfillmentType === 'StorePickup');
    const trackingNum = extractTrackingNumber(o);

    if (!isPickup && !trackingNum && statusInfo.key === 'paid') {
      pending_tracking += 1;
    }
    if (statusInfo.key === 'pending') pending_payment += 1;
    if (isOrderFromWeb(o)) web_orders += 1;
    if (o.isCreditBill || statusInfo.key === 'on_account' || o.bankAccount === 'CREDIT_UNPAID') {
      credit_bills += 1;
    }
    if (isOrderTaxInvoice(o)) tax_invoice += 1;
  }

  return {
    pending_tracking,
    pending_payment,
    web_orders,
    credit_bills,
    tax_invoice
  };
}
