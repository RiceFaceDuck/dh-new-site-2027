import { describe, it, expect } from 'vitest';
import { calculateBillingV2Totals } from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2Calculations';

describe('Billing v2 Calculation Engine (Satang Precision & DH Accounting Rules)', () => {
  const samplePromos = [
    { id: 'p1', title: 'ซื้อครบ 2,000 ลด 100', type: 'FIXED_AMOUNT', value: 100, minSpend: 2000, customerType: 'ALL' }
  ];
  const sampleFreebies = [
    { id: 'f1', title: 'ฟรีซิลิโคน', itemName: 'FREE-PASTE', productName: 'ซิลิโคน CPU', qty: 1, minSpend: 1500, customerType: 'ALL' }
  ];

  it('defaults Auto-Promo and Auto-Freebie to OFF (R20)', () => {
    const res = calculateBillingV2Totals({
      draft: {
        items: [{ sku: 'LCD-156', name: 'จอ 15.6', qty: 2, price: 1500, discount: 0, isFreebie: false }],
        autoPromoEnabled: false,
        autoFreebieEnabled: false,
        vatType: 'exempt',
        shippingFee: 50
      },
      activePromotions: samplePromos,
      activeFreebies: sampleFreebies
    });

    expect(res.itemSubTotal).toBe(3000);
    expect(res.promoDiscount).toBe(0);
    expect(res.appliedPromo).toBeNull();
    expect(res.activeAutoFreebies).toHaveLength(0);
    expect(res.netTotal).toBe(3050);
  });

  it('applies Auto-Promo and Auto-Freebie when explicitly enabled', () => {
    const res = calculateBillingV2Totals({
      draft: {
        items: [{ sku: 'LCD-156', name: 'จอ 15.6', qty: 2, price: 1500, discount: 0, isFreebie: false }],
        autoPromoEnabled: true,
        autoFreebieEnabled: true,
        vatType: 'exempt',
        shippingFee: 50
      },
      activePromotions: samplePromos,
      activeFreebies: sampleFreebies
    });

    expect(res.promoDiscount).toBe(100);
    expect(res.appliedPromo?.id).toBe('p1');
    expect(res.activeAutoFreebies).toHaveLength(1);
    expect(res.netTotal).toBe(2950);
  });

  it('applies otherFeeAmount strictly AFTER VAT and shipping (DH Accounting Rule)', () => {
    const res = calculateBillingV2Totals({
      draft: {
        items: [{ sku: 'KB-01', name: 'คีย์บอร์ด', qty: 1, price: 1000, discount: 0, isFreebie: false }],
        vatType: 'excluded',
        vatOnShipping: true,
        shippingFee: 100,
        otherFeeAmount: -200,
        autoPromoEnabled: false,
        autoFreebieEnabled: false
      }
    });

    // VAT base = 1000 + 100 = 1100 -> VAT 7% = 77.00 -> Total before other = 1177.00 -> after other (-200) = 977.00
    expect(res.vatAmount).toBe(77);
    expect(res.netTotal).toBe(977);
  });

  it('clamps Wallet deduction to grandTotal and calculates remainingToPay accurately', () => {
    const res = calculateBillingV2Totals({
      draft: {
        items: [{ sku: 'FAN-01', name: 'พัดลม CPU', qty: 1, price: 500, discount: 0, isFreebie: false }],
        vatType: 'included',
        vatOnShipping: false,
        shippingFee: 50,
        useWallet: true,
        customer: { uid: 'u1', walletBalance: 300 },
        autoPromoEnabled: false,
        autoFreebieEnabled: false
      }
    });

    // Included VAT on 500 = 500 * 7 / 107 = 32.71
    expect(res.vatAmount).toBe(32.71);
    expect(res.netTotal).toBe(550);
    expect(res.walletUsed).toBe(300);
    expect(res.remainingToPay).toBe(250);
  });
});
