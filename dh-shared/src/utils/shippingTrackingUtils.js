/**
 * Pure shipping courier visual & tracking helpers shared across Backoffice and Storefront.
 * Zero Firebase/business-rule imports (Clean Architecture Shared Layer).
 */

export function extractTrackingNumber(order) {
  if (!order || typeof order !== 'object') return '';
  return String(
    order.trackingNumber || order.trackingNo || order.shippingTracking || ''
  ).trim();
}

export function normalizeCourierKey(order) {
  if (!order || typeof order !== 'object') return 'OTHER';
  const raw = [
    order.courier,
    order.shippingMethod,
    order.fulfillmentType
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (!raw) return 'OTHER';
  if (raw.includes('kex') || raw.includes('kerry')) return 'KEX';
  if (raw.includes('flash')) return 'FLASH';
  if (raw.includes('j&t') || raw.includes('jnt') || /\bjt\b/.test(raw)) return 'JT';
  if (raw.includes('ems') || raw.includes('thailand post') || raw.includes('ไปรษณีย์')) return 'EMS';
  if (
    raw.includes('grab') ||
    raw.includes('lalamove') ||
    raw.includes('lineman') ||
    raw.includes('แมสเซนเจอร์')
  ) {
    return 'GRAB';
  }
  if (raw.includes('zeer') || raw.includes('เซียร์')) return 'ZeerBranch';
  if (
    raw.includes('storepickup') ||
    raw.includes('pickup') ||
    raw.includes('หน้าร้าน') ||
    raw.includes('รามอินทรา')
  ) {
    return 'StorePickup';
  }
  return 'OTHER';
}

const COURIER_PRESETS = {
  KEX: {
    key: 'KEX',
    label: 'KEX',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    accentBorderClass: 'border-orange-400',
    isDelivery: true,
    getTrackingUrl: (n) =>
      n ? `https://th.kex-express.com/th/track/?track=${encodeURIComponent(n)}` : ''
  },
  FLASH: {
    key: 'FLASH',
    label: 'Flash',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    accentBorderClass: 'border-amber-400',
    isDelivery: true,
    getTrackingUrl: (n) =>
      n ? `https://www.flashexpress.co.th/fle/tracking?se=${encodeURIComponent(n)}` : ''
  },
  JT: {
    key: 'JT',
    label: 'J&T',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    accentBorderClass: 'border-rose-400',
    isDelivery: true,
    getTrackingUrl: (n) =>
      n ? `https://www.jtexpress.co.th/service/track?bills=${encodeURIComponent(n)}` : ''
  },
  EMS: {
    key: 'EMS',
    label: 'EMS',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    accentBorderClass: 'border-blue-400',
    isDelivery: true,
    getTrackingUrl: (n) =>
      n ? `https://track.thailandpost.co.th/?trackNumber=${encodeURIComponent(n)}` : ''
  },
  GRAB: {
    key: 'GRAB',
    label: 'GRAB',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentBorderClass: 'border-emerald-400',
    isDelivery: true,
    getTrackingUrl: () => ''
  },
  ZeerBranch: {
    key: 'ZeerBranch',
    label: 'รับสาขาเซียร์',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    accentBorderClass: 'border-slate-300',
    isDelivery: false,
    getTrackingUrl: () => ''
  },
  StorePickup: {
    key: 'StorePickup',
    label: 'รับหน้าร้าน',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    accentBorderClass: 'border-slate-300',
    isDelivery: false,
    getTrackingUrl: () => ''
  }
};

export function getCourierVisualInfo(order) {
  const key = normalizeCourierKey(order);
  if (COURIER_PRESETS[key]) {
    return COURIER_PRESETS[key];
  }
  const fallbackRaw = String(order?.courier || order?.shippingMethod || '').trim();
  const label =
    !fallbackRaw || fallbackRaw.toLowerCase() === 'standard' ? 'จัดส่ง' : fallbackRaw;
  return {
    key: 'OTHER',
    label,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accentBorderClass: 'border-indigo-400',
    isDelivery: true,
    getTrackingUrl: () => ''
  };
}

export async function copyTextSafely(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(ok);
  } catch {
    return false;
  }
}
