import { describe, it, expect } from 'vitest';
import {
  DEFAULT_ADVANCED_FILTERS,
  applyBillingV2AdvancedFilters,
  parseSmartQuery
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2SmartSearch';

describe('Billing v2 Smart Search & Advanced Filters', () => {
  it('recognizes GRAB, SPX, TTB, GSB, PromptPay, and Zeer keywords', () => {
    expect(parseSmartQuery('GRAB').parsedFilters.courier).toBe('GRAB');
    expect(parseSmartQuery('spx').parsedFilters.courier).toBe('SPX');
    expect(parseSmartQuery('zeer').parsedFilters.courier).toBe('รับสาขาเซียร์');
    expect(parseSmartQuery('TTB').parsedFilters.bank).toBe('ttb');
    expect(parseSmartQuery('gsb').parsedFilters.bank).toBe('gsb');
    expect(parseSmartQuery('พร้อมเพย์').parsedFilters.bank).toBe('promptpay');
  });

  it('parses amounts with commas/decimals and distinguishes > vs >=', () => {
    const gt = parseSmartQuery('>1,000');
    expect(gt.parsedFilters.minAmount).toBe('1000');
    expect(gt.parsedFilters.minExclusive).toBe(true);

    const gte = parseSmartQuery('>=1,000');
    expect(gte.parsedFilters.minAmount).toBe('1000');
    expect(gte.parsedFilters.minExclusive).toBe(false);

    const gteDecimal = parseSmartQuery('>=1,000.50');
    expect(gteDecimal.parsedFilters.minAmount).toBe('1000.50');

    const orders = [
      { id: '1', netTotal: 1000, orderStatus: 'Paid' },
      { id: '2', netTotal: 1001, orderStatus: 'Paid' }
    ];
    expect(applyBillingV2AdvancedFilters(orders, DEFAULT_ADVANCED_FILTERS, gt).rows.map((o) => o.id)).toEqual(['2']);
    expect(applyBillingV2AdvancedFilters(orders, DEFAULT_ADVANCED_FILTERS, gte).rows.map((o) => o.id)).toEqual(['1', '2']);
    expect(applyBillingV2AdvancedFilters(orders, DEFAULT_ADVANCED_FILTERS, gteDecimal).rows.map((o) => o.id)).toEqual(['2']);
  });

  it('keeps freeTokens usable and filters GRAB courier rows accurately', () => {
    const parsed = parseSmartQuery('ASUS');
    expect(parsed.freeTokens).toEqual(['asus']);

    const orders = [
      { id: '1', courier: 'GRAB', orderStatus: 'Paid', netTotal: 500 },
      { id: '2', courier: 'KEX', orderStatus: 'Paid', netTotal: 500 }
    ];
    const res = applyBillingV2AdvancedFilters(orders, DEFAULT_ADVANCED_FILTERS, parseSmartQuery('GRAB'));
    expect(res.rows.map((o) => o.id)).toEqual(['1']);
  });
});
