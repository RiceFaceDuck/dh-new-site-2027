import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  aggregateTelemetryEvents,
  calculateAdDeductions,
  commitTelemetryTransaction
} = require('../../functions/marketing/recordAdTelemetry.js');

// Lightweight in-memory Firestore mock for commitTelemetryTransaction
function createMockDb(initialState = {}) {
  const store = structuredClone(initialState);

  const getPath = (col, id) => `${col}/${id}`;
  const getDocData = (col, id) => {
    const raw = store[getPath(col, id)];
    return raw ? structuredClone(raw) : null;
  };
  const setDocData = (col, id, data, merge = false) => {
    const key = getPath(col, id);
    if (merge && store[key]) {
      store[key] = applyDotUpdates({ ...store[key] }, data);
    } else {
      store[key] = applyDotUpdates({}, data);
    }
  };
  const applyDotUpdates = (target, updates) => {
    for (const [k, v] of Object.entries(updates)) {
      if (v && typeof v === 'object' && v.constructor?.name === 'NumericTransform') {
        const current = getNested(target, k) ?? 0;
        setNested(target, k, current + v.operand);
      } else if (v && typeof v === 'object' && v.constructor?.name === 'ServerTimestampTransform') {
        setNested(target, k, 'SERVER_TIMESTAMP');
      } else if (k.includes('.')) {
        setNested(target, k, v);
      } else {
        target[k] = v;
      }
    }
    return target;
  };
  const getNested = (obj, path) => path.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
  const setNested = (obj, path, val) => {
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = val;
  };

  let autoIdSeq = 0;
  const makeRef = (col, id) => ({
    collectionName: col,
    id: id || `auto_${++autoIdSeq}`
  });

  return {
    _store: store,
    collection: (col) => ({
      doc: (id) => makeRef(col, id)
    }),
    runTransaction: async (fn) => {
      const tx = {
        get: async (ref) => {
          const data = getDocData(ref.collectionName, ref.id);
          return {
            exists: Boolean(data),
            id: ref.id,
            ref,
            data: () => (data ? structuredClone(data) : undefined)
          };
        },
        update: (ref, updates) => {
          const cur = getDocData(ref.collectionName, ref.id) || {};
          store[getPath(ref.collectionName, ref.id)] = applyDotUpdates(cur, updates);
        },
        set: (ref, data, opts = {}) => {
          setDocData(ref.collectionName, ref.id, data, Boolean(opts.merge));
        },
        delete: (ref) => {
          delete store[getPath(ref.collectionName, ref.id)];
        }
      };
      return fn(tx);
    }
  };
}

console.log('🧪 Running verify_ad_telemetry_and_credit_math...');

// Test 1: Prepaid ad spentBudget must NOT double-count view cost
{
  const db = createMockDb({
    'partner_ads/AD-CARD-u1': {
      type: 'BUSINESS_CARD',
      ownerId: 'u1',
      status: 'active',
      isActive: true,
      remainingViews: 50,
      autoRollover: true,
      spentBudget: 15,
      stats: { views: 50, clicks: 0 }
    },
    'users/u1': {
      creditPoints: 100,
      storeName: 'ร้านทดสอบ A'
    },
    'settings/credit_config': {
      ledger: { totalAllocated: 100, systemPoolMax: 10000000, status: 'SECURE' }
    }
  });

  const { adAggregates } = aggregateTelemetryEvents([
    { type: 'view', adId: 'AD-CARD-u1', collection: 'partner_ads', ownerId: 'u1' },
    { type: 'view', adId: 'AD-CARD-u1', collection: 'partner_ads', ownerId: 'u1' },
    { type: 'click', adId: 'AD-CARD-u1', collection: 'partner_ads', ownerId: 'u1' }
  ]);

  const config = { adClickCost: 15, adImpressionCost: 15, adImpressionCount: 100 };
  const result = await commitTelemetryTransaction(db, adAggregates, config, {});
  assert.equal(result.totalDeducted, 15, 'Should deduct 15 Pts for 1 click only (not views)');
  assert.equal(db._store['partner_ads/AD-CARD-u1'].remainingViews, 48, 'Remaining views should drop from 50 to 48');
  assert.equal(db._store['partner_ads/AD-CARD-u1'].spentBudget, 30, 'spentBudget should be 15 + 15 = 30 (no view double-count)');
  assert.equal(db._store['users/u1'].creditPoints, 85, 'User creditPoints should be 85');

  const txEntry = Object.entries(db._store).find(([k]) => k.startsWith('credit_transactions/'));
  assert.ok(txEntry, 'credit_transactions record must exist');
  assert.equal(txEntry[1].balanceAfter, 85, 'balanceAfter must be 85');
  assert.equal(txEntry[1].partnerName, 'ร้านทดสอบ A', 'partnerName must be populated');
  console.log('  ✅ Test 1 passed: Prepaid spentBudget no double-count + balanceAfter & partnerName recorded');
}

// Test 2: OUT_OF_CREDIT BUSINESS_CARD removes owner from ActivePartners AND catalogs/active_partners_bundle
{
  const db = createMockDb({
    'partner_ads/AD-CARD-u2': {
      type: 'BUSINESS_CARD',
      ownerId: 'u2',
      status: 'active',
      isActive: true,
      remainingViews: 1,
      autoRollover: true,
      spentBudget: 15,
      stats: { views: 99, clicks: 0 }
    },
    'users/u2': {
      creditPoints: 5,
      storeName: 'ร้านแต้มหมด B'
    },
    'ActivePartners/u2': {
      partnerId: 'u2',
      storeName: 'ร้านแต้มหมด B',
      isActive: true
    },
    'catalogs/active_partners_bundle': {
      items: [
        { id: 'u2', partnerId: 'u2', storeName: 'ร้านแต้มหมด B' },
        { id: 'u3', partnerId: 'u3', storeName: 'ร้านอื่น C' }
      ],
      bundledCount: 2,
      totalActivePartners: 2
    },
    'settings/credit_config': {
      ledger: { totalAllocated: 5, systemPoolMax: 10000000, status: 'SECURE' }
    }
  });

  const { adAggregates } = aggregateTelemetryEvents([
    { type: 'view', adId: 'AD-CARD-u2', collection: 'partner_ads', ownerId: 'u2' }
  ]);
  const config = { adClickCost: 15, adImpressionCost: 15, adImpressionCount: 100 };
  await commitTelemetryTransaction(db, adAggregates, config, {});

  assert.equal(db._store['partner_ads/AD-CARD-u2'].status, 'OUT_OF_CREDIT');
  assert.equal(db._store['partner_ads/AD-CARD-u2'].isActive, false);
  assert.equal(db._store['ActivePartners/u2'], undefined, 'ActivePartners/u2 must be deleted');
  const bundleItems = db._store['catalogs/active_partners_bundle'].items;
  assert.equal(bundleItems.length, 1, 'Bundle must remove u2 immediately');
  assert.equal(bundleItems[0].id, 'u3');
  console.log('  ✅ Test 2 passed: OUT_OF_CREDIT BUSINESS_CARD removes from ActivePartners & bundle');
}

// Test 3: Legacy ad with deltaViews = 0 and deltaClicks = 1 does NOT trigger view-pack auto-enroll
{
  const db = createMockDb({
    'partner_ads/AD-LEGACY-u3': {
      type: 'BUSINESS_CARD',
      ownerId: 'u3',
      status: 'active',
      isActive: true,
      spentBudget: 0,
      stats: { views: 10, clicks: 0 }
    },
    'users/u3': {
      creditPoints: 50,
      storeName: 'ร้านเก่า C'
    },
    'settings/credit_config': {
      ledger: { totalAllocated: 50, systemPoolMax: 10000000, status: 'SECURE' }
    }
  });

  const { adAggregates } = aggregateTelemetryEvents([
    { type: 'click', adId: 'AD-LEGACY-u3', collection: 'partner_ads', ownerId: 'u3' }
  ]);
  const config = { adClickCost: 15, adImpressionCost: 15, adImpressionCount: 100 };
  const result = await commitTelemetryTransaction(db, adAggregates, config, {});

  assert.equal(result.totalDeducted, 15, 'Only 15 Pts for click; no auto-rollover charge');
  assert.equal(db._store['partner_ads/AD-LEGACY-u3'].remainingViews, undefined, 'Should not auto-enroll on click-only');
  assert.equal(db._store['users/u3'].creditPoints, 35);
  console.log('  ✅ Test 3 passed: Click-only on legacy ad does not auto-enroll view pack');
}

// Test 4: calculateAdDeductions default fallback parity
{
  const deductions = calculateAdDeductions({
    'AD-1': { ownerId: 'u4', deltaViews: 100, deltaClicks: 1, data: {} }
  }, {});
  assert.equal(deductions.u4.totalDeduct, 30, 'Default fallback should be 15 click + 15 per 100 views = 30');
  console.log('  ✅ Test 4 passed: calculateAdDeductions default fallback parity (15/15/100)');
}

console.log('🎉 All 4 telemetry & credit math assertions passed!');
