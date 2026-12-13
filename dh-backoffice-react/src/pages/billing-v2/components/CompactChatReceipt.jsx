import { Package } from 'lucide-react';
import { calculateCanonicalTotals } from 'dh-shared/src/priceEngine';
import {
  classifyOrderStatus,
  DEFAULT_WARRANTY_TERMS,
  formatMoney,
  formatOrderDateTH,
  NOTE_COLORS,
  resolveOrderCustomerName,
  resolveOrderCustomerPhone,
  resolveOrderNetTotal,
  resolveShippingLabel,
  round2
} from '../utils/billingV2Formatters';

const NOTE_COLOR_MAP = Object.fromEntries(NOTE_COLORS.map((c) => [c.key, c.hex]));

function resolveNoteColor(rawColor) {
  if (!rawColor) return '#2563eb';
  if (String(rawColor).startsWith('#')) return rawColor;
  return NOTE_COLOR_MAP[rawColor] || '#2563eb';
}

function resolveFullCustomerAddress(order) {
  if (!order) return '';
  const addr =
    order?.customer?.address ||
    order?.customer?.fullAddress ||
    order?.customerInfo?.address ||
    order?.customerInfo?.fullAddress ||
    order?.customerAddress ||
    order?.shippingAddress ||
    order?.address;

  if (!addr) return '';
  if (typeof addr === 'string') return addr.trim();
  if (typeof addr === 'object') {
    if (addr.fullAddress) return String(addr.fullAddress).trim();
    return [
      addr.addressLine || addr.address,
      addr.subDistrict ? `ต.${addr.subDistrict}` : '',
      addr.district ? `อ.${addr.district}` : '',
      addr.province ? `จ.${addr.province}` : '',
      addr.postalCode || addr.zipCode || ''
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
  }
  return '';
}

function getStatusStyles(statusKey) {
  if (statusKey === 'paid') {
    return {
      pill: 'bg-emerald-50 text-emerald-700',
      heroBg: 'bg-emerald-50/85',
      heroLabel: 'text-emerald-900',
      heroAmount: 'text-emerald-700'
    };
  }
  if (statusKey === 'void') {
    return {
      pill: 'bg-rose-50 text-rose-700',
      heroBg: 'bg-slate-100',
      heroLabel: 'text-slate-700',
      heroAmount: 'text-slate-700'
    };
  }
  return {
    pill: 'bg-amber-50 text-amber-700',
    heroBg: 'bg-amber-50/85',
    heroLabel: 'text-amber-900',
    heroAmount: 'text-amber-700'
  };
}

function resolveTotals(order) {
  const netTotal = resolveOrderNetTotal(order);
  const items = Array.isArray(order?.items) ? order.items : [];
  const computedItemsSum = round2(
    items.reduce((sum, item) => {
      const qty = Number(item?.qty ?? item?.quantity ?? 1);
      const price = Number(item?.price ?? item?.unitPrice ?? 0);
      const lineTotal = Number(item?.total ?? item?.lineTotal ?? round2(qty * price));
      return sum + lineTotal;
    }, 0)
  );
  const walletUsed = Number(
    order?.walletUsed ??
      order?.walletUsedAmount ??
      order?.summary?.walletUsed ??
      order?.calculationLog?.usedWallet ??
      0
  );

  try {
    const canonical = calculateCanonicalTotals(order);
    if (canonical) {
      const subtotal = round2(
        canonical.subtotal ||
          canonical.itemsTotal ||
          canonical.grossSubtotal ||
          order?.subtotal ||
          order?.summary?.subtotal ||
          computedItemsSum
      );
      const promoDiscount = round2(canonical.promoDiscount ?? order?.promoDiscount ?? 0);
      const manualDiscount = round2(canonical.manualDiscount ?? order?.manualDiscount ?? 0);
      const shippingFee = round2(canonical.shippingFee ?? order?.shippingFee ?? 0);
      const vatAmount = round2(
        canonical.vatAmount ?? order?.vatAmount ?? order?.summary?.vatAmount ?? 0
      );
      return {
        subtotal,
        discountTotal: round2(promoDiscount + manualDiscount),
        shippingFee,
        vatAmount,
        walletUsed: round2(walletUsed),
        netTotal
      };
    }
  } catch {
    // Fallback to raw fields below
  }

  const subtotal = round2(order?.subtotal || order?.summary?.subtotal || computedItemsSum);
  const discountTotal = round2(
    Number(order?.promoDiscount ?? 0) +
      Number(order?.manualDiscount ?? order?.discount ?? 0)
  );
  const shippingFee = round2(order?.shippingFee ?? order?.summary?.shippingFee ?? 0);
  const vatAmount = round2(order?.vatAmount ?? order?.summary?.vatAmount ?? 0);

  return {
    subtotal,
    discountTotal,
    shippingFee,
    vatAmount,
    walletUsed: round2(walletUsed),
    netTotal
  };
}

function formatPercentTag(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return '';
  const formatted = Number(num.toFixed(2)).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  return `-${formatted}%`;
}

function resolveDiscountLabel(order, totals) {
  const tags = [];

  const promo = order?.appliedPromoDetails || order?.appliedPromotion || null;
  if (promo) {
    const promoType = String(promo.type || promo.discountType || '').toUpperCase();
    const promoVal = Number(promo.value || promo.discountValue || promo.amount || 0);
    if (promoVal > 0 && (promoType.includes('PERCENT') || (promoVal <= 100 && !promoType))) {
      const tag = formatPercentTag(promoVal);
      if (tag) tags.push(tag);
    }
  }

  const manualType = String(order?.overallDiscountType || '').trim().toUpperCase();
  const manualVal = Number(order?.overallDiscountValue ?? 0);
  if (manualType === 'PERCENT' && manualVal > 0) {
    const tag = formatPercentTag(manualVal);
    if (tag) tags.push(tag);
  }

  if (tags.length === 0 && totals?.subtotal > 0 && totals?.discountTotal > 0) {
    const approxPct = round2((totals.discountTotal / totals.subtotal) * 100);
    if (approxPct > 0 && approxPct <= 100 && Math.abs(approxPct - Math.round(approxPct)) < 0.05) {
      tags.push(`-${Math.round(approxPct)}%`);
    }
  }

  return tags.length > 0 ? `ส่วนลด (${tags.join(', ')})` : 'ส่วนลด';
}

/**
 * Pure presentational Compact Chat Receipt (Style A+) for snipping & sending via LINE.
 */
export default function CompactChatReceipt({ order, receiptRef }) {
  if (!order) return null;

  const orderId = order?.orderId || order?.id || '-';
  const dateTH = formatOrderDateTH(order);
  const statusInfo = classifyOrderStatus(order);
  const statusStyles = getStatusStyles(statusInfo.key);
  const customerName = resolveOrderCustomerName(order);
  const rawPhone = resolveOrderCustomerPhone(order);
  const customerPhone = rawPhone && rawPhone !== '-' ? rawPhone : '';
  const fullAddress = resolveFullCustomerAddress(order);
  const courier = resolveShippingLabel(order);
  const trackingNo = order?.trackingNumber || order?.trackingNo || order?.shippingTracking || '';
  const items = Array.isArray(order?.items) ? order.items : [];
  const totalQty = items.reduce((sum, item) => sum + Number(item?.qty ?? item?.quantity ?? 0), 0);
  const totals = resolveTotals(order);
  const discountLabel = resolveDiscountLabel(order, totals);
  const warrantyNote = order?.warrantyTerms || order?.terms || DEFAULT_WARRANTY_TERMS;

  return (
    <div
      ref={receiptRef}
      style={{
        width: '396px',
        fontFamily: "'IBM Plex Sans Thai', 'Noto Sans Thai', system-ui, sans-serif"
      }}
      className="bg-white text-slate-800 rounded-2xl overflow-hidden"
    >
      {/* Top Brand & Status */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/dh-logo.png"
              alt="DH Notebook"
              className="h-8 w-auto object-contain shrink-0"
              loading="eager"
              decoding="sync"
            />
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-slate-900 leading-tight whitespace-nowrap">
                ดีเอช โน๊ตบุ๊ค (DH Notebook)
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 whitespace-nowrap">
                LINE: @dhnotebook · 087-515-3122
              </div>
            </div>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${statusStyles.pill}`}
          >
            {statusInfo.label}
          </span>
        </div>

        {/* Unified Meta Strip */}
        <div className="mt-4 bg-slate-50 rounded-xl px-4 py-3.5 space-y-2">
          {/* Row 1: Order & Date */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
            <div className="text-[13.5px] font-bold text-slate-900 tracking-tight whitespace-nowrap">
              สรุปรายการสั่งซื้อ {orderId}
            </div>
            <div className="text-[11.5px] font-medium text-slate-500 whitespace-nowrap shrink-0">
              {dateTH}
            </div>
          </div>

          {/* Row 2: Full-width Customer Name */}
          <div className="text-[13px] font-semibold text-slate-900 leading-normal break-words">
            {customerName}
          </div>

          {/* Row 3: Phone & Courier */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11.5px] font-medium text-slate-600 tabular-nums whitespace-nowrap">
              {customerPhone ? `โทร. ${customerPhone}` : 'ผู้รับสินค้า'}
            </div>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-slate-700 font-semibold text-[11px] whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
              <Package className="w-3 h-3 text-slate-500 shrink-0" />
              <span>
                {courier}
                {trackingNo ? ` · ${trackingNo}` : ''}
              </span>
            </div>
          </div>

          {/* Row 4: Full Shipping Address */}
          {fullAddress && (
            <div className="text-[11.5px] text-slate-600 leading-[1.55] break-words pt-0.5">
              {fullAddress}
            </div>
          )}
        </div>
      </div>

      {/* Items Section */}
      <div className="px-6 py-2">
        <div className="grid grid-cols-[1fr_48px_82px] items-center gap-2 text-[11px] font-semibold text-slate-400 pb-2.5">
          <span className="whitespace-nowrap">
            รายการสินค้า · {items.length} รายการ (
            <span className="font-bold text-slate-700">{totalQty} ชิ้น</span>)
          </span>
          <span className="text-center whitespace-nowrap">จำนวน</span>
          <span className="text-right whitespace-nowrap">รวมเงิน</span>
        </div>

        <div className="space-y-3.5">
          {items.map((item, idx) => {
            const sku = item?.sku || item?.code || '';
            const name = item?.name || item?.productName || item?.title || '-';
            const qty = Number(item?.qty ?? item?.quantity ?? 1);
            const price = Number(item?.price ?? item?.unitPrice ?? 0);
            const lineTotal = Number(item?.total ?? item?.lineTotal ?? round2(qty * price));
            const note = String(item?.note || item?.itemNote || item?.comment || '').trim();
            const noteColor = resolveNoteColor(item?.noteColor);
            const isMultiQty = qty > 1;

            return (
              <div
                key={`${sku || 'item'}_${idx}`}
                className="grid grid-cols-[1fr_48px_82px] items-start gap-2"
              >
                <div className="min-w-0">
                  <div
                    style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                    className="line-clamp-3 text-[13px] font-medium text-slate-800 leading-snug break-words"
                  >
                    {idx + 1}. {name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    {sku ? `${sku} · ` : ''}฿{formatMoney(price)}/ชิ้น
                  </div>
                  {note && (
                    <div
                      style={{ borderLeftColor: noteColor, color: noteColor }}
                      className="mt-1.5 pl-2 border-l-2 text-[11.5px] font-medium leading-snug break-words"
                    >
                      {note}
                    </div>
                  )}
                </div>

                <div className="text-center pt-0.5">
                  <span
                    className={`inline-flex items-center justify-center min-w-[30px] px-1.5 py-0.5 text-[12px] tabular-nums whitespace-nowrap ${
                      isMultiQty
                        ? 'rounded-full bg-emerald-50 text-emerald-700 font-bold'
                        : 'text-slate-600 font-semibold'
                    }`}
                  >
                    ×{qty}
                  </span>
                </div>

                <div className="text-right text-[13px] font-semibold text-slate-900 tabular-nums pt-0.5 whitespace-nowrap">
                  ฿{formatMoney(lineTotal)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dashed Separator */}
      <div className="border-t border-dashed border-slate-200 mx-6 mt-4" />

      {/* Summary & Hero Net Total Anchor */}
      <div className="px-6 pt-4 pb-5">
        <div className="space-y-1.5 text-[12px]">
          <div className="flex justify-between text-slate-500">
            <span className="whitespace-nowrap">รวมค่าสินค้า</span>
            <span className="tabular-nums text-slate-700 whitespace-nowrap">
              ฿{formatMoney(totals.subtotal)}
            </span>
          </div>
          {totals.discountTotal > 0 && (
            <div className="flex justify-between text-rose-600">
              <span className="whitespace-nowrap">{discountLabel}</span>
              <span className="tabular-nums whitespace-nowrap">
                -฿{formatMoney(totals.discountTotal)}
              </span>
            </div>
          )}
          {totals.shippingFee > 0 && (
            <div className="flex justify-between text-slate-500">
              <span className="whitespace-nowrap">ค่าจัดส่ง ({courier})</span>
              <span className="tabular-nums text-slate-700 whitespace-nowrap">
                ฿{formatMoney(totals.shippingFee)}
              </span>
            </div>
          )}
          {totals.vatAmount > 0 && (
            <div className="flex justify-between text-slate-500">
              <span className="whitespace-nowrap">ภาษีมูลค่าเพิ่ม (VAT 7%)</span>
              <span className="tabular-nums text-slate-700 whitespace-nowrap">
                ฿{formatMoney(totals.vatAmount)}
              </span>
            </div>
          )}
          {totals.walletUsed > 0 && (
            <div className="flex justify-between text-rose-600">
              <span className="whitespace-nowrap">หักยอดเงินคืน (Wallet)</span>
              <span className="tabular-nums whitespace-nowrap">
                -฿{formatMoney(totals.walletUsed)}
              </span>
            </div>
          )}
        </div>

        {/* Hero Net Total Anchor */}
        <div
          className={`mt-3.5 rounded-xl px-4 py-3 flex items-baseline justify-between gap-3 ${statusStyles.heroBg}`}
        >
          <span className={`text-[13px] font-semibold whitespace-nowrap shrink-0 ${statusStyles.heroLabel}`}>
            ยอดสุทธิ
          </span>
          <span
            className={`text-[24px] font-extrabold tabular-nums tracking-tight whitespace-nowrap ${statusStyles.heroAmount}`}
          >
            ฿{formatMoney(totals.netTotal)}
          </span>
        </div>

        {/* Minimal Footer */}
        <div className="mt-3.5 text-[10.5px] text-slate-400 leading-relaxed">
          * {warrantyNote}
        </div>
      </div>
    </div>
  );
}
