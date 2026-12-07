import { describe, it, expect } from 'vitest';

import {
  normalizeCategory,
  calculateRetailPrice,
  defaultPricingConfig
} from '../../dh-shared/src/utils/pricingEngine.js';
import { verifyOrderIntegrity } from '../../dh-shared/src/fraudDetectionEngine.js';
import { detectRowChanges } from '../../dh-backoffice-react/src/components/inventory/import/excelDiffService.js';
import {
  createBlankDraft,
  hydrateDraftFromOrder
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2DraftMapper.js';

describe('Retail Pricing Safety & Integrity Suite', () => {
  it('unifies Cooling, Cooling Fan, FAN, and พัดลม in normalizeCategory', () => {
    expect(normalizeCategory('Cooling')).toBe('Cooling');
    expect(normalizeCategory('Cooling Fan')).toBe('Cooling');
    expect(normalizeCategory('FAN')).toBe('Cooling');
    expect(normalizeCategory('พัดลม')).toBe('Cooling');
    expect(normalizeCategory('panel')).toBe('Panel');
  });

  it('matches Cooling Fan rule for Cooling products and sanitizes commas', () => {
    const res = calculateRetailPrice('1,500', 'Cooling', defaultPricingConfig);
    expect(res.cost).toBe(1500);
    expect(res.appliedRule).toBeTruthy();
    expect(res.appliedRule.id).toBe('8');
    expect(res.calculatedPrice).toBeGreaterThan(res.cost);
  });

  it('enforces loss prevention floor when rule produces price <= cost', () => {
    const customCfg = {
      rounding: { type: 'none' },
      rules: [{ id: 'r1', category: 'Adapter', operator: 'all', threshold: 0, action: '*', value: 0.5, isActive: true }]
    };
    const res = calculateRetailPrice(500, 'Adapter', customCfg);
    expect(res.calculatedPrice).toBe(600);
    expect(res.appliedRoundingType).toMatch(/ป้องกันขาดทุน/);
  });

  it('prevents phantom diff on legacy undefined isAutoCalc in excelDiffService', () => {
    const legacyExisting = { sku: 'KB01', name: 'Keyboard', Price: 200, retailPrice: 290 };
    const unchangedImport = { sku: 'KB01', isAutoCalc: true };
    expect(detectRowChanges(unchangedImport, legacyExisting)).toEqual([]);

    const lockedImport = { sku: 'KB01', retailPrice: 350, isAutoCalc: false };
    const diffs = detectRowChanges(lockedImport, legacyExisting);
    expect(diffs).toHaveLength(2);
    expect(diffs[0].field).toBe('RetailPrice');
    expect(diffs[1].field).toBe('AutoCalc');
  });

  it('enforces retailPrice strictly on storefront orders in fraudDetectionEngine', () => {
    const dbProducts = [{ id: 'LED15615', sku: 'LED15615', Price: 1825, retailPrice: 0 }];
    const storefrontOrder = {
      isWebOrder: true,
      channel: 'storefront',
      netTotal: 1825,
      items: [{ id: 'LED15615', sku: 'LED15615', price: 1825, retailPrice: 1825, qty: 1 }]
    };
    const res = verifyOrderIntegrity(storefrontOrder, dbProducts);
    expect(res.riskLevel).toBe('HIGH');

    const wholesaleOrder = {
      isWebOrder: false,
      channel: 'pos',
      priceMode: 'wholesale',
      netTotal: 1825,
      items: [{ id: 'LED15615', sku: 'LED15615', price: 1825, qty: 1 }]
    };
    const resWholesale = verifyOrderIntegrity(wholesaleOrder, dbProducts);
    expect(resWholesale.isFraud).toBe(false);
    expect(resWholesale.riskLevel).toBe('NONE');
  });

  it('defaults blank Billing v2 draft to wholesale and preserves existing order item prices on edit', () => {
    const blank = createBlankDraft('นุ่น', 'uid-1');
    expect(blank.priceMode).toBe('wholesale');

    const existingOrder = {
      id: 'DH-26-0318',
      orderId: 'DH-26-0318',
      priceMode: 'retail',
      items: [{ sku: 'KBAC059', name: 'KB ACER', qty: 1, price: 390, baseWholesale: 295, baseRetail: 390 }]
    };
    const hydrated = hydrateDraftFromOrder(existingOrder, [], 'นุ่น', 'uid-1');
    expect(hydrated.priceMode).toBe('retail');
    expect(hydrated.items[0].price).toBe(390);
  });
});
