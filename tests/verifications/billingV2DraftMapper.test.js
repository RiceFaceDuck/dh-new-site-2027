import { describe, it, expect } from 'vitest';
import {
  buildBillingV2OrderPayload,
  createBlankDraft,
  hydrateDraftFromOrder,
  resolveOrderSaveStatus
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2DraftMapper';
import { calculateBillingV2Totals } from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2Calculations';
import {
  buildProductSearchIndex,
  getRankedProductMatches
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/productSearchRanker';
import {
  buildCompactOrderRecord,
  extractOrderReceiptDateIso,
  formatReceiptDateSearchTokens
} from '../../dh-backoffice-react/src/firebase/orderSearchIndexService';

describe('Billing v2 Draft Mapper & Payload Round-Trip Safety Net', () => {
  it('creates a blank draft with R20 defaults OFF and empty shippingFee', () => {
    const draft = createBlankDraft('บอย', 'uid-boy');
    expect(draft.isEditing).toBe(false);
    expect(draft.staffNickname).toBe('บอย');
    expect(draft.openedBy).toBe('uid-boy');
    expect(draft.autoPromoEnabled).toBe(false);
    expect(draft.autoFreebieEnabled).toBe(false);
    expect(draft.shippingFee).toBe('');
    expect(draft.vatType).toBe('exempt');
    expect(draft.items).toHaveLength(1);
  });

  it('resolves save statuses accurately across Draft, Cash, Transfer, Unpaid, and Credit', () => {
    expect(resolveOrderSaveStatus('Draft', 'Transfer', 'KBANK')).toBe('Draft');
    expect(resolveOrderSaveStatus('Paid', 'Cash', 'CASH')).toBe('Paid');
    expect(resolveOrderSaveStatus('Paid', 'Transfer', 'CREDIT_UNPAID')).toBe('OnAccount');
    expect(resolveOrderSaveStatus('Paid', 'Transfer', 'UNPAID')).toBe('Pending');
    expect(resolveOrderSaveStatus('Paid', 'Transfer', 'KBANK')).toBe('Paid');
  });

  it('preserves critical accounting & operational fields across hydrate -> build round-trip', () => {
    const customers = [
      {
        uid: 'cust-01',
        accountName: 'ร้านช่างเอ โน้ตบุ๊ค',
        phone: '0812345678',
        role: 'WHOLESALE',
        walletBalance: 500,
        taxId: '0105559999999'
      }
    ];

    const storedOrder = {
      id: 'DH-26-0099',
      orderId: 'DH-26-0099',
      receiptDate: '2026-12-01',
      userId: 'cust-01',
      customer: { uid: 'cust-01', accountName: 'ร้านช่างเอ โน้ตบุ๊ค', phone: '0812345678' },
      isWebOrder: true,
      channel: 'storefront',
      source: 'storefront',
      isStockDeducted: true,
      isWalletDeducted: false,
      staffNickname: 'แนน',
      openedBy: 'uid-nan',
      fulfillmentType: 'Delivery',
      courier: 'FLASH',
      shippingFee: 60,
      vatType: 'excluded',
      vatOnShipping: true,
      overallDiscount: 200,
      overallDiscountValue: 10,
      overallDiscountType: 'PERCENT',
      otherFeeItems: [{ id: 'f1', name: 'หักใบลดหนี้เก่า', amount: -150 }],
      otherFeeName: 'หักใบลดหนี้เก่า',
      otherFeeAmount: -150,
      paymentMethod: 'Transfer',
      bankAccount: 'KBANK',
      transactionRef: 'REF-9988',
      trackingNumber: 'TH1234567890',
      paymentSlipUrl: 'https://example.com/slip.webp',
      slipVerificationStatus: 'verified',
      billNote: 'ส่งด่วนลูกค้าหน้าร้าน\n[บันทึกโดยระบบอัตโนมัติ]',
      terms: 'รับประกัน 6 เดือน เงื่อนไขพิเศษ',
      receiptFormat: 'full',
      items: [
        {
          sku: 'LCD-156-FHD',
          name: 'จอ 15.6 FHD 30pin',
          qty: 2,
          price: 1000,
          discount: 0,
          taxRate: 7,
          note: 'เทสก่อนส่ง',
          noteColor: 'blue',
          isFreebie: false
        }
      ]
    };

    const hydrated = hydrateDraftFromOrder(storedOrder, customers, 'บอย', 'uid-boy');

    expect(hydrated.isEditing).toBe(true);
    expect(hydrated.date).toBe('2026-12-01');
    expect(hydrated.staffNickname).toBe('แนน'); // Locked to original staff, not fallback
    expect(hydrated.isWebOrder).toBe(true);
    expect(hydrated.overallDiscountType).toBe('PERCENT');
    expect(hydrated.overallDiscount).toBe(10); // Preserves % value (10), not Baht (200)
    expect(hydrated.trackingNumber).toBe('TH1234567890');
    expect(hydrated.terms).toBe('รับประกัน 6 เดือน เงื่อนไขพิเศษ');
    expect(hydrated.billNote).toBe('ส่งด่วนลูกค้าหน้าร้าน'); // Auto tag stripped cleanly for editing
    expect(hydrated.slipUrl).toBe('https://example.com/slip.webp');

    const calc = calculateBillingV2Totals({ draft: hydrated });
    const payload = buildBillingV2OrderPayload({
      draft: hydrated,
      calc,
      resolvedStatus: 'Paid',
      staffUid: 'uid-boy',
      lockedNickname: hydrated.staffNickname,
      validItems: hydrated.items
    });

    expect(payload.orderId).toBe('DH-26-0099');
    expect(payload.receiptDate).toBe('2026-12-01');
    expect(payload.isWebOrder).toBe(true);
    expect(payload.channel).toBe('storefront');
    expect(payload.staffNickname).toBe('แนน');
    expect(payload.trackingNumber).toBe('TH1234567890');
    expect(payload.terms).toBe('รับประกัน 6 เดือน เงื่อนไขพิเศษ');
    expect(payload.overallDiscountType).toBe('PERCENT');
    expect(payload.overallDiscountValue).toBe(10);
    expect(payload.overallDiscount).toBe(200); // 10% of 2,000
    expect(payload.otherFeeAmount).toBe(-150);
    expect(payload.slipUrl).toBe('https://example.com/slip.webp');
    expect(payload.paymentSlipUrl).toBe('https://example.com/slip.webp');
    expect(payload.itemSkus).toEqual(['LCD-156-FHD']);
    expect(payload.totals.netTotal).toBe(payload.netTotal);
  });

  it('strips POS/System placeholder staff names when hydrating web orders', () => {
    const webOrder = {
      id: 'DH-TEMP-1234',
      isWebOrder: true,
      staffNickname: 'POS',
      items: [{ sku: 'KB-01', name: 'คีย์บอร์ด', qty: 1, price: 450 }]
    };
    const hydrated = hydrateDraftFromOrder(webOrder, [], 'บอย', 'uid-boy');
    expect(hydrated.staffNickname).toBe('บอย');
  });
});

describe('Billing v2 Product Search Ranker (0-Read In-Memory)', () => {
  const sampleProducts = [
    { sku: 'KB-ASUS-02', name: 'คีย์บอร์ด Asus VivoBook', stock: 0 },
    { sku: 'KB-ASUS-01', name: 'คีย์บอร์ด Asus X515', stock: 5 },
    { sku: 'LCD-156', name: 'จอ 15.6 FHD IPS', stock: 12 },
    { sku: 'KB-ACER-01', name: 'คีย์บอร์ด Acer Nitro', stock: 3 }
  ];

  it('ranks exact SKU matches first and prioritizes in-stock items', () => {
    const indexed = buildProductSearchIndex(sampleProducts);
    const exact = getRankedProductMatches(indexed, 'KB-ASUS-02');
    expect(exact[0].sku).toBe('KB-ASUS-02');

    const broad = getRankedProductMatches(indexed, 'asus');
    expect(broad.map((p) => p.sku)).toEqual(['KB-ASUS-01', 'KB-ASUS-02']);
  });

  it('returns in-stock products first when query is empty', () => {
    const indexed = buildProductSearchIndex(sampleProducts);
    const top = getRankedProductMatches(indexed, '');
    expect(top[top.length - 1].sku).toBe('KB-ASUS-02'); // out-of-stock pushed last
  });
});

describe('Order Search Index receiptDate Preservation & Date Tokens', () => {
  it('extracts canonical receiptDate and builds CE/BE search tokens', () => {
    expect(extractOrderReceiptDateIso({ receiptDate: '2026-12-23', date: '2026-12-22' })).toBe('2026-12-23');
    expect(extractOrderReceiptDateIso({ date: '2026-12-22' })).toBe('2026-12-22');
    expect(extractOrderReceiptDateIso({ receiptDate: 'invalid' })).toBeNull();

    const tokens = formatReceiptDateSearchTokens('2026-12-23');
    expect(tokens).toContain('2026-12-23');
    expect(tokens).toContain('23/12/2026');
    expect(tokens).toContain('23/12/2569');
  });

  it('preserves edited receiptDate inside compact order search index record', () => {
    const compact = buildCompactOrderRecord({
      id: 'DH-26-1283',
      orderId: 'DH-26-1283',
      receiptDate: '2026-12-23',
      createdAt: new Date('2026-12-22T10:00:00Z').getTime(),
      customer: { uid: 'u1', accountName: 'พี่ปุ๋ย', phone: '0811112222' },
      items: [{ sku: 'ADAS035', name: 'ASUS 20V 7.5A', qty: 5, price: 630 }]
    });
    expect(compact.receiptDate).toBe('2026-12-23');
  });
});
