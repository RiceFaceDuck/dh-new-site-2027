import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

export const TEMP_STORAGE_PREFIX = 'dh_bv2_temp_drafts_v1_';
export const MAX_TEMP_DRAFTS = 5;
export const TEMP_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const getDefaultStorage = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export function getTempStorageKey(uid) {
  return `${TEMP_STORAGE_PREFIX}${uid}`;
}

export function buildTempId(editingOrder, fallbackSessionId) {
  const editKey = editingOrder?.id || editingOrder?.orderId;
  if (editKey) {
    return `edit_${String(editKey)}`;
  }
  return fallbackSessionId || `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isDraftWorthTempSaving(draft) {
  if (!draft || typeof draft !== 'object') return false;

  const hasItem = Array.isArray(draft.items)
    ? draft.items.some((item) => Boolean(String(item?.sku || '').trim() || String(item?.name || '').trim()))
    : false;
  if (hasItem) return true;

  const hasCustomer = Boolean(
    draft.customer &&
      (draft.customer.uid ||
        draft.customer.id ||
        draft.customer.shopName ||
        draft.customer.displayName ||
        draft.customer.name)
  );
  if (hasCustomer) return true;

  if (String(draft.walkInName || '').trim() || String(draft.walkInPhone || '').trim()) {
    return true;
  }

  if (
    (Array.isArray(draft.slips) && draft.slips.length > 0) ||
    Boolean(draft.slipUrl || draft.slipImage)
  ) {
    return true;
  }

  const hasOtherFee = Array.isArray(draft.otherFeeItems)
    ? draft.otherFeeItems.some(
        (f) => Number(f?.amount || 0) > 0 || Boolean(String(f?.name || '').trim())
      )
    : false;
  if (hasOtherFee || Number(draft.otherFeeAmount || 0) > 0 || String(draft.otherFeeName || '').trim()) {
    return true;
  }

  if (
    String(draft.billNote || '').trim() ||
    String(draft.notes || '').trim() ||
    String(draft.transactionRef || '').trim() ||
    String(draft.trackingNumber || '').trim()
  ) {
    return true;
  }

  return false;
}

export function extractTempSummary(draft, calc, editingOrder) {
  let customerName = 'ยังไม่ระบุลูกค้า';
  if (draft?.customer) {
    try {
      const display = getCustomerDisplayName(draft.customer);
      if (display && display !== 'ลูกค้าทั่วไป') {
        customerName = display;
      } else {
        customerName =
          draft.customer.shopName ||
          draft.customer.displayName ||
          draft.customer.name ||
          'ลูกค้าทั่วไป';
      }
    } catch {
      customerName =
        draft.customer.shopName ||
        draft.customer.displayName ||
        draft.customer.name ||
        'ยังไม่ระบุลูกค้า';
    }
  } else if (String(draft?.walkInName || '').trim()) {
    customerName = String(draft.walkInName).trim();
  }

  const itemCount = Array.isArray(draft?.items)
    ? draft.items.filter((i) => Boolean(String(i?.sku || '').trim() || String(i?.name || '').trim()))
        .length
    : 0;

  const netTotal = Number(calc?.netTotal ?? calc?.grandTotal ?? calc?.total ?? 0);
  const mode = draft?.isEditing || editingOrder ? 'edit' : 'new';
  const orderId = String(draft?.orderId || editingOrder?.orderId || editingOrder?.id || '').trim();
  const docId = draft?.docId || editingOrder?.id || null;

  return {
    customerName,
    itemCount,
    netTotal: Number.isFinite(netTotal) ? netTotal : 0,
    mode,
    orderId,
    docId
  };
}

function normalizeAndPruneList(rawList, now) {
  if (!Array.isArray(rawList)) return { list: [], pruned: false };
  let pruned = false;
  const valid = [];

  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object' || !item.tempId || !item.draft) {
      pruned = true;
      continue;
    }
    const savedAt = Number(item.savedAt || 0);
    if (!savedAt || now - savedAt > TEMP_TTL_MS) {
      pruned = true;
      continue;
    }
    valid.push(item);
  }

  valid.sort((a, b) => Number(b.savedAt || 0) - Number(a.savedAt || 0));
  if (valid.length > MAX_TEMP_DRAFTS) {
    pruned = true;
    return { list: valid.slice(0, MAX_TEMP_DRAFTS), pruned };
  }
  return { list: valid, pruned };
}

function writeTempList(uid, list, storage) {
  if (!uid || !storage) return;
  const key = getTempStorageKey(uid);
  try {
    if (!Array.isArray(list) || list.length === 0) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(list));
    }
  } catch {
    // Ignore storage quota or serialization errors gracefully
  }
}

export function loadTempDrafts(uid, now = Date.now(), storage = getDefaultStorage()) {
  if (!uid || !storage) return [];
  try {
    const raw = storage.getItem(getTempStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const { list, pruned } = normalizeAndPruneList(parsed, now);
    if (pruned) {
      writeTempList(uid, list, storage);
    }
    return list;
  } catch {
    return [];
  }
}

export function upsertTempDraft(uid, entry, now = Date.now(), storage = getDefaultStorage()) {
  if (!uid || !storage || !entry?.tempId || !entry?.draft) {
    return loadTempDrafts(uid, now, storage);
  }
  const current = loadTempDrafts(uid, now, storage);
  const nextEntry = {
    ...entry,
    savedAt: now
  };
  const filtered = current.filter((item) => item.tempId !== entry.tempId);
  const nextList = [nextEntry, ...filtered]
    .sort((a, b) => Number(b.savedAt || 0) - Number(a.savedAt || 0))
    .slice(0, MAX_TEMP_DRAFTS);

  writeTempList(uid, nextList, storage);
  return nextList;
}

export function removeTempDraft(uid, tempId, storage = getDefaultStorage()) {
  if (!uid || !storage) return [];
  const current = loadTempDrafts(uid, Date.now(), storage);
  if (!tempId) return current;
  const nextList = current.filter((item) => item.tempId !== tempId);
  writeTempList(uid, nextList, storage);
  return nextList;
}

export function clearAllTempDrafts(uid, storage = getDefaultStorage()) {
  if (!uid || !storage) return [];
  try {
    storage.removeItem(getTempStorageKey(uid));
  } catch {
    // Ignore storage errors
  }
  return [];
}
