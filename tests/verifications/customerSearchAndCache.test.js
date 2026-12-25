import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildCustomerSearchIndex,
  filterCustomersSmart,
  getCustomerHighlightTerms
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/customerSearchMatcher.js';
import {
  CUSTOMER_LAST_SYNC_KEY,
  CUSTOMER_CACHE_KEY,
  buildCompactDirectoryEntry,
  writeCachedCustomers
} from '../../dh-backoffice-react/src/pages/Customers/services/customerCacheService.js';

describe('customerSearchMatcher', () => {
  const sampleCustomers = [
    {
      uid: 'dup_zstore',
      id: 'dup_zstore',
      storeName: 'Z-store',
      phone: 'สงวนสิทธิ์',
      role: 'ร้านช่าง',
      accountId: '1K1BJPCP',
      lastOrderDate: 0,
      creditPoints: 0
    },
    {
      uid: 'real_zstore',
      id: 'real_zstore',
      storeName: 'Z-store',
      phone: 'สงวนสิทธิ์',
      role: 'ร้านช่าง',
      accountId: 'NKXIPUX0',
      lastOrderDate: 1798180902759,
      creditPoints: 23
    },
    {
      uid: 'cust_somchai',
      id: 'cust_somchai',
      storeName: 'ร้านสมชายคอมพิวเตอร์',
      phone: '081-234-5678',
      role: 'ร้านช่าง',
      accountId: 'SMC00001',
      lastOrderDate: 1798000000000,
      creditPoints: 10
    }
  ];

  const indexed = buildCustomerSearchIndex(sampleCustomers);

  it('matches Z-store across case, hyphenless, prefixed, and accountId queries', () => {
    for (const q of ['Z-store', 'z-store', 'zstore', 'ร้าน Z-store', 'NKXIPUX0']) {
      const res = filterCustomersSmart(indexed, q, 10);
      expect(res.length, `query=${q}`).toBeGreaterThan(0);
      expect(res[0].uid, `query=${q} should rank active Z-store first`).toBe('real_zstore');
    }
  });

  it('matches pasted Thai phone + address block', () => {
    const pasted = 'สมชายคอมพิวเตอร์ โทร 0812345678 ต.ลาดยาว เขตจตุจักร กทม. 10900';
    const res = filterCustomersSmart(indexed, pasted, 10);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].uid).toBe('cust_somchai');
  });

  it('strips prefix tokens from highlight terms for short queries', () => {
    const hl = getCustomerHighlightTerms('ร้าน Z-store', indexed);
    expect(hl.strongTerms).toEqual(['z-store']);
  });
});

describe('customerCacheService Time-Leap Guard & Compact Schema', () => {
  beforeEach(() => {
    const store = new Map();
    const mockStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    };
    const lStore = new Map();
    const mockLocal = {
      getItem: (k) => (lStore.has(k) ? lStore.get(k) : null),
      setItem: (k, v) => lStore.set(k, String(v)),
      removeItem: (k) => lStore.delete(k)
    };
    globalThis.window = { sessionStorage: mockStorage };
    globalThis.localStorage = mockLocal;
  });

  it('does NOT advance CUSTOMER_LAST_SYNC_KEY when advanceSyncTime is false', () => {
    const initialSync = '1700000000000';
    window.sessionStorage.setItem(CUSTOMER_LAST_SYNC_KEY, initialSync);
    localStorage.setItem(CUSTOMER_LAST_SYNC_KEY, initialSync);

    writeCachedCustomers([{ uid: 'u1', storeName: 'Test' }], null, { advanceSyncTime: false });

    expect(window.sessionStorage.getItem(CUSTOMER_LAST_SYNC_KEY)).toBe(initialSync);
    expect(localStorage.getItem(CUSTOMER_LAST_SYNC_KEY)).toBe(initialSync);
    expect(window.sessionStorage.getItem(CUSTOMER_CACHE_KEY)).toContain('Test');
  });

  it('writes explicit syncTimeMs when provided', () => {
    writeCachedCustomers([{ uid: 'u1' }], 123, { advanceSyncTime: true, syncTimeMs: 1700000001234 });
    expect(window.sessionStorage.getItem(CUSTOMER_LAST_SYNC_KEY)).toBe('1700000001234');
    expect(localStorage.getItem(CUSTOMER_LAST_SYNC_KEY)).toBe('1700000001234');
  });

  it('buildCompactDirectoryEntry produces zero undefined values and omits duplicate address fields', () => {
    const entry = buildCompactDirectoryEntry({
      uid: 'u123',
      id: 'u123',
      name: 'Z-store',
      creditPoints: 15,
      address: {
        addressLine: '123 ถ.พหลโยธิน',
        postalCode: '10900',
        fullAddress: '123 ถ.พหลโยธิน 10900'
      },
      shippingAddress: { addressLine: '123 ถ.พหลโยธิน' },
      legacyAddress: '123 ถ.พหลโยธิน'
    });

    expect(Object.values(entry).some((v) => v === undefined)).toBe(false);
    expect(entry.isManualCustomer).toBe(false);
    expect(entry.shippingAddress).toBeUndefined();
    expect(entry.legacyAddress).toBeUndefined();
    expect(entry.address).toEqual({ addressLine: '123 ถ.พหลโยธิน', zipCode: '10900' });
  });
});
