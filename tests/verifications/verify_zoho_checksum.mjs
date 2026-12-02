import assert from 'node:assert/strict';
import { calculateDetailedVat } from '../../dh-shared/src/taxEngine.js';
import { calculateCanonicalTotals } from '../../dh-shared/src/priceEngine.js';

const round2 = (v) => Math.round(Number(v || 0) * 100) / 100;

/**
 * Simulates Billing v2 calculation pipeline (matching billingV2Calculations.js)
 * and cross-checks against dh-shared calculateCanonicalTotals (used by Table/Modal/A5 Receipt).
 */
function runCase({
  name,
  vatType,
  itemTaxRates = [0, 0],
  overallDiscount = 3,
  overallDiscountType = 'PERCENT',
  shippingFee = 100,
  vatOnShipping = true,
  otherFeeAmount = 0,
  expectedVat,
  expectedNet,
  expectedPreVatSub = null,
  expectedPreVatDisc = null
}) {
  const items = [
    { sku: 'ADAC020', name: 'ACER 180W', qty: 1, price: 800, discount: 0, taxRate: itemTaxRates[0] },
    { sku: 'LED25001', name: 'LCD 25.0 240Hz', qty: 1, price: 4050, discount: 0, taxRate: itemTaxRates[1] }
  ];

  const isExempt = vatType === 'exempt';
  let itemSubTotal = 0;
  let taxableItemSubTotal = 0;
  for (const it of items) {
    const lineAmt = round2((it.price - it.discount) * it.qty);
    itemSubTotal = round2(itemSubTotal + lineAmt);
    const hasTax = it.taxRate !== undefined && it.taxRate !== null ? it.taxRate > 0 : !isExempt;
    if (hasTax) taxableItemSubTotal = round2(taxableItemSubTotal + lineAmt);
  }

  const manualDiscount =
    overallDiscountType === 'PERCENT'
      ? round2(itemSubTotal * (Math.min(100, overallDiscount) / 100))
      : round2(Math.min(itemSubTotal, overallDiscount));

  const afterDiscount = Math.max(0, round2(itemSubTotal - manualDiscount));
  const taxableProductNet =
    itemSubTotal > 0 ? round2(afterDiscount * (taxableItemSubTotal / itemSubTotal)) : 0;

  const vatBreakdown = calculateDetailedVat({
    productNet: afterDiscount,
    taxableProductNet,
    shippingFee,
    vatType,
    vatOnShipping,
    vatRate: 7
  });

  const netTotal = Math.max(0, round2(vatBreakdown.netTotal + otherFeeAmount));
  const taxableRatio = itemSubTotal > 0 ? taxableItemSubTotal / itemSubTotal : 0;
  const preVatSubTotal =
    vatType === 'included' && taxableItemSubTotal > 0
      ? round2(itemSubTotal - (taxableItemSubTotal * 7) / 107)
      : itemSubTotal;
  const preVatManualDiscount =
    vatType === 'included' && taxableRatio > 0
      ? round2(manualDiscount - (manualDiscount * taxableRatio * 7) / 107)
      : manualDiscount;

  // Cross-check with dh-shared calculateCanonicalTotals (stored order simulation)
  const canonical = calculateCanonicalTotals({
    items,
    overallDiscount: manualDiscount,
    overallDiscountValue: overallDiscount,
    overallDiscountType,
    shippingFee,
    vatType,
    vatOnShipping,
    otherFeeAmount,
    netTotal: 0 // force canonical recalculation
  });

  assert.equal(vatBreakdown.vatAmount, expectedVat, `[${name}] Form VAT mismatch`);
  assert.equal(netTotal, expectedNet, `[${name}] Form Net mismatch`);
  assert.equal(canonical.vatAmount, expectedVat, `[${name}] Canonical VAT mismatch`);
  assert.equal(canonical.netTotal, expectedNet, `[${name}] Canonical Net mismatch`);

  if (expectedPreVatSub !== null) {
    assert.equal(preVatSubTotal, expectedPreVatSub, `[${name}] Pre-VAT Subtotal mismatch`);
  }
  if (expectedPreVatDisc !== null) {
    assert.equal(preVatManualDiscount, expectedPreVatDisc, `[${name}] Pre-VAT Discount mismatch`);
  }

  console.log(
    `✅ PASS | ${name} | VAT=${vatBreakdown.vatAmount.toFixed(2)} | Net=${netTotal.toFixed(2)} | Canonical=${canonical.netTotal.toFixed(2)}`
  );
}

// === 8 Exact Zoho Screenshot Cases ===
runCase({
  name: 'Zoho Img 1 (excluded, items 0%, ship 7%, +350)',
  vatType: 'excluded',
  itemTaxRates: [0, 0],
  otherFeeAmount: 350,
  expectedVat: 7.0,
  expectedNet: 5161.5
});

runCase({
  name: 'Zoho Img 2 (included, items 0%, ship 7%, +350)',
  vatType: 'included',
  itemTaxRates: [0, 0],
  otherFeeAmount: 350,
  expectedVat: 6.54,
  expectedNet: 5154.5,
  expectedPreVatSub: 4850.0,
  expectedPreVatDisc: 145.5
});

runCase({
  name: 'Zoho Img 3 (included, items 0%, ship 7%, -350)',
  vatType: 'included',
  itemTaxRates: [0, 0],
  otherFeeAmount: -350,
  expectedVat: 6.54,
  expectedNet: 4454.5,
  expectedPreVatSub: 4850.0,
  expectedPreVatDisc: 145.5
});

runCase({
  name: 'Zoho Img 4 (excluded, items 0%, ship 7%, -350)',
  vatType: 'excluded',
  itemTaxRates: [0, 0],
  otherFeeAmount: -350,
  expectedVat: 7.0,
  expectedNet: 4461.5
});

runCase({
  name: 'Zoho Img 5 (excluded, items 7%, ship 7%, -350)',
  vatType: 'excluded',
  itemTaxRates: [7, 7],
  otherFeeAmount: -350,
  expectedVat: 336.32,
  expectedNet: 4790.82
});

runCase({
  name: 'Zoho Img 6 (included, items 7%, ship 7%, -350)',
  vatType: 'included',
  itemTaxRates: [7, 7],
  otherFeeAmount: -350,
  expectedVat: 314.31,
  expectedNet: 4454.5,
  expectedPreVatSub: 4532.71,
  expectedPreVatDisc: 135.98
});

runCase({
  name: 'Zoho Img 7 (excluded, items 7%, ship 7%, +150)',
  vatType: 'excluded',
  itemTaxRates: [7, 7],
  otherFeeAmount: 150,
  expectedVat: 336.32,
  expectedNet: 5290.82
});

runCase({
  name: 'Zoho Img 8 (included, items 7%, ship 7%, +150)',
  vatType: 'included',
  itemTaxRates: [7, 7],
  otherFeeAmount: 150,
  expectedVat: 314.31,
  expectedNet: 4954.5,
  expectedPreVatSub: 4532.71,
  expectedPreVatDisc: 135.98
});

// === Additional DH-Specific Edge Cases ===
runCase({
  name: 'DH Mode 3: exempt (no VAT anywhere, -350)',
  vatType: 'exempt',
  itemTaxRates: [0, 0],
  vatOnShipping: false,
  otherFeeAmount: -350,
  expectedVat: 0,
  expectedNet: 4454.5
});

runCase({
  name: 'Mixed Per-Item Tax: 800 (0%) + 4050 (7%), excluded, ship 7%, -350',
  vatType: 'excluded',
  itemTaxRates: [0, 7],
  otherFeeAmount: -350,
  // afterDiscount = 4704.50, taxableRatio = 4050/4850 => taxableProductNet = 3928.50, +100 ship = 4028.50 => VAT 7% = 282.00
  expectedVat: 282.0,
  expectedNet: 4736.5
});

console.log('\n🎉 ALL 10 ZOHO & DH CHECKSUM CASES PASSED WITH 0.00 DRIFT!');
