import { Award, CalendarClock, Crown, MapPin, Phone, ShieldCheck, Truck, User, Wrench } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { formatMoney } from '../../utils/billingV2Formatters';

const MAX_VALID_FUTURE_MS = 86_400_000; // +24h guard against corrupted Year 0001 / 3995 epochs

function getCustomerPassTheme(roleRaw) {
  const r = String(roleRaw || '').toLowerCase();
  if (r.includes('vip') || r.includes('platinum') || r.includes('gold')) {
    return {
      headerBg: 'linear-gradient(135deg, #16161a 0%, #2a2117 55%, #463214 100%)',
      sheenBg: 'radial-gradient(circle at 90% 12%, rgba(251, 191, 36, 0.30), transparent 56%)',
      crestClass: 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/35',
      baseClass: 'bg-gradient-to-b from-[#fffdf7] to-[#f7f2e7]',
      Icon: Crown
    };
  }
  if (r.includes('ช่าง') || r.includes('mechanic') || r.includes('technician') || r.includes('shop') || r.includes('ร้าน')) {
    return {
      headerBg: 'linear-gradient(135deg, #0b1b3f 0%, #163375 58%, #1d4ed8 100%)',
      sheenBg: 'radial-gradient(circle at 90% 12%, rgba(56, 189, 248, 0.32), transparent 56%)',
      crestClass: 'bg-sky-400/15 text-sky-100 ring-1 ring-sky-300/35',
      baseClass: 'bg-gradient-to-b from-[#f8fbff] to-[#edf4fc]',
      Icon: Wrench
    };
  }
  if (r.includes('ส่ง') || r.includes('wholesale') || r.includes('dealer')) {
    return {
      headerBg: 'linear-gradient(135deg, #052e2b 0%, #065f46 58%, #047857 100%)',
      sheenBg: 'radial-gradient(circle at 90% 12%, rgba(52, 211, 153, 0.28), transparent 56%)',
      crestClass: 'bg-emerald-400/15 text-emerald-100 ring-1 ring-emerald-300/35',
      baseClass: 'bg-gradient-to-b from-[#f5fcf8] to-[#eaf7f0]',
      Icon: Award
    };
  }
  return {
    headerBg: 'linear-gradient(135deg, #1e293b 0%, #293548 58%, #334155 100%)',
    sheenBg: 'radial-gradient(circle at 90% 12%, rgba(148, 163, 184, 0.22), transparent 56%)',
    crestClass: 'bg-white/10 text-slate-200 ring-1 ring-white/20',
    baseClass: 'bg-gradient-to-b from-[#f8fafc] to-[#eef2f6]',
    Icon: ShieldCheck
  };
}

function formatSafeOrderDate(rawDate) {
  if (!rawDate) return '-';
  let ms = null;
  if (typeof rawDate === 'number') {
    ms = rawDate;
  } else if (typeof rawDate?.toMillis === 'function') {
    ms = rawDate.toMillis();
  } else if (typeof rawDate?.seconds === 'number') {
    ms = rawDate.seconds * 1000;
  } else if (typeof rawDate === 'string') {
    const parsed = Date.parse(rawDate);
    if (!Number.isNaN(parsed)) ms = parsed;
  }
  if (!ms || ms <= 0 || ms > Date.now() + MAX_VALID_FUTURE_MS) return '-';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      year: '2-digit'
    }).format(new Date(ms));
  } catch {
    return '-';
  }
}

function formatCompactAddress(address) {
  if (!address) return '';
  if (typeof address === 'string') return address.trim();
  if (typeof address !== 'object') return '';
  const parts = [
    address.addressLine,
    address.subDistrict,
    address.district,
    address.province,
    address.zipCode || address.postalCode
  ]
    .map((v) => (v ? String(v).trim() : ''))
    .filter(Boolean);
  return parts.join(' ');
}

/**
 * Pure presentational Two-Tone Executive Identity Pass for Billing v2 Section 1.
 * Renders only when a customer is selected, with optional future action slots.
 */
export default function CustomerBadgeCard({
  customer,
  headerActionSlot = null,
  footerSlot = null,
  className = ''
}) {
  if (!customer) return null;

  const displayName = getCustomerDisplayName(customer, 'ไม่ระบุชื่อ');
  const code = customer.accountId || customer.customerCode || '';
  const contactName = customer.contactName || customer.firstName || '';
  const showContactName = contactName && contactName.trim() !== displayName.trim();

  const roleLabel = customer.role || customer.rank || 'Member / General';
  const tierLabel = customer.tier || '';
  const showTier = tierLabel && tierLabel.toLowerCase() !== String(roleLabel).toLowerCase();

  const walletBalance = Number(customer.walletBalance ?? customer.dhWallet ?? 0);
  const points = Number(customer.totalAccumulatedPoints ?? customer.creditPoints ?? 0);

  const phone = customer.phone || customer.phoneNumber || '-';
  const courier = customer.logisticProvider || customer.preferredCourier || customer.courier || '-';
  const lastOrderText = formatSafeOrderDate(customer.lastOrderDate);
  const orderCount30d = Number(customer.orderCount30Days ?? 0);
  const addressText = formatCompactAddress(customer.address);

  const theme = getCustomerPassTheme(roleLabel);
  const RoleIcon = theme.Icon;

  return (
    <div
      className={`rounded-[10px] overflow-hidden shadow-[0_10px_26px_-10px_rgba(15,23,42,0.34),0_2px_6px_-1px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/10 ${className}`}
    >
      {/* Top Rich Metallic Pass Header */}
      <div
        className="relative px-4 pt-3.5 pb-3 overflow-hidden"
        style={{ background: theme.headerBg }}
      >
        {/* Directional specular sheen */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: theme.sheenBg }}
          aria-hidden="true"
        />

        {/* Subtle geometric watermark in top-right */}
        <svg
          className="pointer-events-none absolute -right-4 -top-4 w-32 h-32 text-white opacity-[0.09]"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="96" cy="24" r="30" stroke="currentColor" strokeWidth="1" />
          <circle cx="96" cy="24" r="50" stroke="currentColor" strokeWidth="1" />
          <circle cx="96" cy="24" r="70" stroke="currentColor" strokeWidth="0.75" />
        </svg>

        <div className="relative">
          {/* Row 1: Unified Crest + Customer Code */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold whitespace-nowrap ${theme.crestClass}`}
            >
              <RoleIcon size={11} className="shrink-0" />
              <span>{roleLabel}</span>
              {showTier && <span className="opacity-80 font-medium">· {tierLabel}</span>}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {code && (
                <span className="bv2-num text-[11px] font-medium tracking-wider text-white/75">
                  {code}
                </span>
              )}
              {headerActionSlot}
            </div>
          </div>

          {/* Row 2: Hero Identity */}
          <h3 className="mt-2 text-[15.5px] font-semibold text-white leading-snug line-clamp-2 break-words">
            {displayName}
          </h3>

          {showContactName && (
            <div className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-white/70 truncate max-w-full">
              <User size={11} className="opacity-80 shrink-0" />
              <span className="truncate">{contactName}</span>
            </div>
          )}

          {/* Row 3: Embedded Financial Metrics (No nested boxes) */}
          <div className="mt-3 pt-2.5 border-t border-white/15 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-medium tracking-wide text-white/60">
                DH มียอดค้างลูกค้า (WALLET)
              </div>
              <div
                className={`bv2-num text-[16px] font-bold leading-tight flex items-center gap-1.5 ${
                  walletBalance > 0 ? 'text-emerald-300' : 'text-white/40'
                }`}
              >
                {walletBalance > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                )}
                <span>฿{formatMoney(walletBalance)}</span>
              </div>
            </div>

            <div className="min-w-0 text-right">
              <div className="text-[10px] font-medium tracking-wider text-white/60">
                แต้มสะสม
              </div>
              <div
                className={`bv2-num text-[15px] font-bold leading-tight ${
                  points > 0 ? 'text-white' : 'text-white/40'
                }`}
              >
                {points.toLocaleString('en-US')}{' '}
                <span className="text-[11px] font-medium text-white/65">pts</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Soft-Tinted Data Base */}
      <div className={`px-4 py-2.5 ${theme.baseClass}`}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
          <div className="flex items-center gap-1.5 min-w-0 text-slate-700">
            <Phone size={12} className="text-slate-400 shrink-0" />
            <span className="bv2-num truncate">{phone}</span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 text-slate-700 justify-end">
            <Truck size={12} className="text-slate-400 shrink-0" />
            <span className="truncate">{courier}</span>
          </div>

          <div className="col-span-2 flex items-center justify-between gap-2 text-slate-600">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <CalendarClock size={12} className="text-slate-400 shrink-0" />
              <span className="truncate">
                บิลล่าสุด: <span className="bv2-num font-medium text-slate-800">{lastOrderText}</span>
              </span>
            </span>
            {orderCount30d > 0 && (
              <span className="bv2-num text-[11px] text-slate-500 shrink-0">
                30 วัน: {orderCount30d} บิล
              </span>
            )}
          </div>

          {addressText && (
            <div
              className="col-span-2 flex items-center gap-1.5 min-w-0 text-slate-500"
              title={addressText}
            >
              <MapPin size={12} className="text-slate-400 shrink-0" />
              <span className="line-clamp-1 break-words">{addressText}</span>
            </div>
          )}
        </div>

        {/* Future Extensibility Slot (Hidden in Phase 1 unless provided) */}
        {footerSlot && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 flex items-center gap-2 flex-wrap">
            {footerSlot}
          </div>
        )}
      </div>
    </div>
  );
}
