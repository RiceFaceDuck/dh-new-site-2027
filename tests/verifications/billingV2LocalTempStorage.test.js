import { describe, it, expect } from 'vitest';
import {
  MAX_TEMP_DRAFTS,
  TEMP_TTL_MS,
  buildTempId,
  clearAllTempDrafts,
  extractTempSummary,
  isDraftWorthTempSaving,
  loadTempDrafts,
  removeTempDraft,
  upsertTempDraft
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/billingV2LocalTempStorage';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

describe('billingV2LocalTempStorage', () => {
  it('returns false for blank draft and true when meaningful data exists', () => {
    expect(isDraftWorthTempSaving(null)).toBe(false);
    expect(
      isDraftWorthTempSaving({
        customer: null,
        walkInName: '',
        walkInPhone: '',
        items: [{ sku: '', name: '' }],
        slips: [],
        otherFeeItems: [{ name: '', amount: 0 }],
        billNote: ''
      })
    ).toBe(false);

    expect(isDraftWorthTempSaving({ items: [{ sku: 'ADLC007', name: 'LCD' }] })).toBe(true);
    expect(isDraftWorthTempSaving({ customer: { uid: 'c1', name: 'power max' } })).toBe(true);
    expect(isDraftWorthTempSaving({ walkInName: 'คุณเอ' })).toBe(true);
    expect(isDraftWorthTempSaving({ slips: [{ url: 'https://example.com/slip.jpg' }] })).toBe(true);
    expect(isDraftWorthTempSaving({ billNote: 'ห่อกันกระแทก' })).toBe(true);
  });

  it('builds deterministic tempId for edit orders and unique id for new bills', () => {
    expect(buildTempId({ id: 'DH-26-0957', orderId: 'DH-26-0957' })).toBe('edit_DH-26-0957');
    expect(buildTempId(null, 'new_123')).toBe('new_123');
  });

  it('isolates drafts per staff uid, updates in-place, and caps at MAX_TEMP_DRAFTS (5)', () => {
    const storage = createMemoryStorage();
    const baseTime = 1_700_000_000_000;

    for (let i = 1; i <= 7; i += 1) {
      upsertTempDraft(
        'staff-a',
        {
          tempId: `new_${i}`,
          customerName: `ลูกค้า ${i}`,
          itemCount: i,
          netTotal: i * 100,
          mode: 'new',
          draft: { items: [{ sku: `SKU-${i}`, name: `Item ${i}` }] }
        },
        baseTime + i * 1000,
        storage
      );
    }

    // Update existing new_3 in-place with newer timestamp
    upsertTempDraft(
      'staff-a',
      {
        tempId: 'new_3',
        customerName: 'ลูกค้า 3 แก้ไข',
        itemCount: 9,
        netTotal: 900,
        mode: 'new',
        draft: { items: [{ sku: 'SKU-3', name: 'Item 3 Updated' }] }
      },
      baseTime + 9000,
      storage
    );

    const listA = loadTempDrafts('staff-a', baseTime + 10_000, storage);
    expect(listA).toHaveLength(MAX_TEMP_DRAFTS);
    expect(listA[0].tempId).toBe('new_3');
    expect(listA[0].customerName).toBe('ลูกค้า 3 แก้ไข');
    expect(listA.map((x) => x.tempId)).toEqual(['new_3', 'new_7', 'new_6', 'new_5', 'new_4']);

    // Different staff uid is isolated
    expect(loadTempDrafts('staff-b', baseTime + 10_000, storage)).toHaveLength(0);
  });

  it('auto-prunes expired temp drafts older than 7 days', () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    upsertTempDraft(
      'staff-a',
      { tempId: 'old_1', customerName: 'เก่า', draft: { items: [{ sku: 'A' }] } },
      t0,
      storage
    );
    upsertTempDraft(
      'staff-a',
      { tempId: 'fresh_1', customerName: 'ใหม่', draft: { items: [{ sku: 'B' }] } },
      t0 + TEMP_TTL_MS - 1000,
      storage
    );

    const loaded = loadTempDrafts('staff-a', t0 + TEMP_TTL_MS + 1000, storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].tempId).toBe('fresh_1');
  });

  it('removes single temp and clears all temps cleanly', () => {
    const storage = createMemoryStorage();
    const now = Date.now();

    upsertTempDraft('staff-a', { tempId: 't1', draft: { items: [{ sku: 'A' }] } }, now, storage);
    upsertTempDraft('staff-a', { tempId: 't2', draft: { items: [{ sku: 'B' }] } }, now + 10, storage);

    const afterRemove = removeTempDraft('staff-a', 't1', storage);
    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0].tempId).toBe('t2');

    const afterClear = clearAllTempDrafts('staff-a', storage);
    expect(afterClear).toEqual([]);
    expect(loadTempDrafts('staff-a', now + 20, storage)).toEqual([]);
  });

  it('extracts summary fields accurately', () => {
    const summary = extractTempSummary(
      {
        isEditing: true,
        orderId: 'DH-26-0957',
        docId: 'DH-26-0957',
        customer: { shopName: 'power max', uid: 'c1' },
        items: [{ sku: 'A', name: 'Item A' }, { sku: '', name: '' }]
      },
      { netTotal: 4200 },
      { id: 'DH-26-0957', orderId: 'DH-26-0957' }
    );
    expect(summary).toEqual({
      customerName: 'power max',
      itemCount: 1,
      netTotal: 4200,
      mode: 'edit',
      orderId: 'DH-26-0957',
      docId: 'DH-26-0957'
    });
  });
});
