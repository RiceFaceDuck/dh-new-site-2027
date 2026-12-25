import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils.js';

const THAI_PHONE_CANDIDATE_RE = /(?:\+66|0)[\s.-]*\d(?:[\s.-]*\d){7,8}/g;

const NOISE_TOKENS = new Set([
  'เบอร์โทร',
  'เบอร์',
  'โทร',
  'tel',
  'phone',
  'เขต',
  'แขวง',
  'ตำบล',
  'อำเภอ',
  'จังหวัด',
  'ถนน',
  'ซอย',
  'หมู่',
  'ห้อง',
  'ชั้น',
  'อาคาร',
  'ตึก',
  'จ.',
  'อ.',
  'ต.',
  'ถ.',
  'ซ.',
  'ม.',
  // Generic business/legal words — appear in many customer names, never identify a customer
  'บริษัท',
  'จำกัด',
  'มหาชน',
  'ห้างหุ้นส่วน',
  'ห้างหุ้นส่วนจำกัด',
  'หจก',
  'บจก',
  'ร้าน',
  'สำนักงานใหญ่',
  'สำนักงาน',
  'สาขา',
  'เลขที่',
  'เลขประจำตัวผู้เสียภาษี',
  'ที่อยู่',
  'ตำบล',
  'อำเภอ',
  'รหัสไปรษณีย์',
  'co.,ltd.',
  'co.,ltd',
  'ltd.',
  'ltd',
  'co.',
  'จัดส่ง',
  'ผู้รับ',
  'ส่ง',
  'ชื่อ',
  'นามสกุล'
]);

const ADDRESS_TOKEN_RE = /^(?:ต\.|อ\.|จ\.|ถ\.|ซ\.|ม\.|แขวง|เขต|ตำบล|อำเภอ|จังหวัด|ถนน|ซอย|หมู่ที่|หมู่|เลขที่|โทร|tel)/;
// Form labels / document words (เลขผู้เสียภาษี, เลขประจำตัว, กรุงเทพมหานคร...) describe paperwork, not a shop
const LABEL_WORD_RE = /^(?:เลข|ผู้เสียภาษี|ภาษี|ประจำตัว|ไปรษณีย์|รหัส|กรุงเทพ|กทม|โทรศัพท์|มือถือ|อีเมล|email|e-mail|line|ไลน์|แฟกซ์|fax|tax)|ภาษี|ไปรษณีย์/;
const PREFIX_STRIP_RE = /^(?:คุณ|นาย|นางสาว|นาง|ร้าน|บริษัท|บจก\.?|หจก\.?|แขวง|เขต|ต\.|อ\.|จ\.|ถ\.|ซ\.|ม\.)/;
const SHORT_QUERY_PREFIX_TOKENS = new Set(['ร้าน', 'คุณ', 'บจก', 'บจก.', 'หจก', 'หจก.', 'บริษัท']);
const PUNCT_EDGE_RE = /^[,.;:()[\]"'/-]+|[,.;:()[\]"'/-]+$/g;

/**
 * Normalize a single phone string into a 9-10 digit Thai number starting with 0, or '' if invalid.
 * @param {string} raw
 * @returns {string}
 */
function normalizeThaiPhone(raw) {
  if (!raw) return '';
  let digits = String(raw).trim().replace(/^\+66/, '0').replace(/\D/g, '');
  if (digits.startsWith('66') && (digits.length === 10 || digits.length === 11)) {
    digits = '0' + digits.slice(2);
  }
  if ((digits.length === 9 || digits.length === 10) && digits.startsWith('0')) {
    return digits;
  }
  return '';
}

/**
 * Extract unique normalized Thai phone numbers (9-10 digits) from arbitrary pasted text.
 * @param {string} rawText
 * @returns {string[]}
 */
export function extractThaiPhonesFromText(rawText) {
  if (!rawText) return [];
  const matches = String(rawText).match(THAI_PHONE_CANDIDATE_RE);
  if (!matches) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < matches.length; i += 1) {
    const normalized = normalizeThaiPhone(matches[i]);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      out.push(normalized);
    }
  }
  return out;
}


/** Max customers a word may appear in to count as a "key word" (identifies a shop). */
const KEY_TERM_MAX_DF = 3;
/** Min length of a key word (short words like "คอม" are too broad). */
const KEY_TERM_MIN_LEN = 4;
/** Legacy customer ID = leading pure-number token, 3+ digits (no upper limit). */
const LEGACY_ID_RE = /^\d{3,}$/;

/**
 * Collapse a name into a comparison key: lowercase, no spaces/punctuation, no legal words.
 * @param {string} raw
 * @returns {string}
 */
function toNameKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/ห้างหุ้นส่วนจำกัด|ห้างหุ้นส่วน|บริษัท|จำกัด|มหาชน|สำนักงานใหญ่|หจก\.?|บจก\.?|co\.?,?\s*ltd\.?/g, '')
    .replace(/^(?:คุณ|ร้าน)/, '')
    .replace(/[\s,.;:()[\]"'/-]+/g, '');
}

/**
 * Pre-build multi-field customer search index once per directory load.
 * @param {Array<object>} customers
 * @returns {Array<{customer: object, searchBlob: string, nameKey: string, legacyIds: string[], phoneDigitsList: string[]}>}
 */
export function buildCustomerSearchIndex(customers) {
  return (customers || []).map((c) => {
    const displayName = getCustomerDisplayName(c, '') || c.storeName || '';
    const searchBlob = [
      displayName,
      c.storeName,
      c.accountName,
      c.displayName,
      c.contactName,
      c.firstName,
      c.accountId,
      c.customerCode
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const phoneCandidates = [c.phone, c.phoneNumber, ...(Array.isArray(c.phones) ? c.phones : [])];
    const seenPhones = new Set();
    const phoneDigitsList = [];
    for (let i = 0; i < phoneCandidates.length; i += 1) {
      const normalized = normalizeThaiPhone(phoneCandidates[i]);
      if (normalized && !seenPhones.has(normalized)) {
        seenPhones.add(normalized);
        phoneDigitsList.push(normalized);
      }
    }

    // Legacy IDs: leading number of name ("4162 ร้าน..." / "2380ยักษ์ใหญ่...") + stored code fields
    const legacyIds = new Set();
    [displayName, c.storeName, c.accountName].forEach((n) => {
      const m = String(n || '').trim().match(/^(\d{3,})(?!\d)/);
      if (m) legacyIds.add(m[1]);
    });
    [c.customerCode, c.accountId, c.originalAccountId].forEach((code) => {
      const v = String(code || '').trim().toLowerCase();
      if (v) legacyIds.add(v);
    });

    return {
      customer: c,
      searchBlob,
      storeNameLower: displayName.trim().toLowerCase(),
      nameKey: toNameKey(displayName),
      legacyIds: [...legacyIds],
      phoneDigitsList,
      lastOrderDate: Number(c.lastOrderDate || c.stats?.lastOrderDate || 0),
      creditPoints: Number(c.creditPoints || c.totalAccumulatedPoints || 0),
      walletBalance: Number(c.walletBalance ?? c.dhWallet ?? 0)
    };
  });
}

/**
 * Strip generic honorific/business prefix tokens for short typed queries ONLY when non-prefix tokens remain.
 * @param {string[]} tokens
 * @returns {string[]}
 */
function resolveShortQueryTokens(tokens) {
  const cleaned = (tokens || [])
    .filter((tok) => !SHORT_QUERY_PREFIX_TOKENS.has(tok))
    .map((tok) => tok.replace(PREFIX_STRIP_RE, ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : (tokens || []);
}

/**
 * Detect legacy customer ID from the first token of a pasted block.
 * @param {string[]} rawTokens
 * @returns {string}
 */
function detectLegacyId(rawTokens) {
  const first = (rawTokens[0] || '').replace(PUNCT_EDGE_RE, '');
  if (!LEGACY_ID_RE.test(first)) return '';
  if (normalizeThaiPhone(first)) return ''; // phone, not an ID
  return first;
}

/**
 * Turn raw pasted tokens into classified terms. Nothing is dropped except empties —
 * broad / address / numeric words become "weak" (rank only, cannot pass alone).
 * @param {string[]} rawTokens
 * @param {string} legacyId
 * @returns {Array<{term: string, lowQuality: boolean}>}
 */
function classifyTerms(rawTokens, legacyId) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < rawTokens.length; i += 1) {
    const raw = rawTokens[i].replace(PUNCT_EDGE_RE, '');
    if (!raw || (legacyId && i === 0)) continue;
    const isAddress = ADDRESS_TOKEN_RE.test(raw) || NOISE_TOKENS.has(raw) || LABEL_WORD_RE.test(raw);
    const term = raw.replace(PREFIX_STRIP_RE, '').replace(PUNCT_EDGE_RE, '');
    if (!term || term.length < 2 || seen.has(term)) continue;
    if (normalizeThaiPhone(term)) continue; // phones handled separately
    seen.add(term);
    const isNumeric = /^[\d/.-]+$/.test(term);
    out.push({ term, lowQuality: isAddress || isNumeric || NOISE_TOKENS.has(term) || term.length < KEY_TERM_MIN_LEN });
  }
  return out;
}

/**
 * Analyse a raw query once: phones, legacy ID, key words and weak words (with document frequency).
 * @param {Array<{searchBlob: string}>} list
 * @param {string} rawQuery
 */
function analyseQuery(list, rawQuery) {
  const trimmed = (rawQuery || '').trim();
  const q = trimmed.toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  const isPasted = tokens.length >= 3;
  const phones = extractThaiPhonesFromText(trimmed);
  const legacyId = isPasted ? detectLegacyId(tokens) : '';
  const keyTerms = [];
  const weakTerms = [];
  if (isPasted) {
    classifyTerms(tokens, legacyId).forEach(({ term, lowQuality }) => {
      let df = 0;
      for (let k = 0; k < list.length && df <= KEY_TERM_MAX_DF; k += 1) {
        if (list[k].searchBlob.includes(term)) df += 1;
      }
      if (df === 0) return;
      if (!lowQuality && df <= KEY_TERM_MAX_DF) keyTerms.push(term);
      else weakTerms.push(term);
    });
  }
  return { q, tokens, isPasted, phones, legacyId, keyTerms, weakTerms, pastedKey: isPasted ? toNameKey(q) : '' };
}

/**
 * Filter and rank indexed customers against short queries or pasted address+phone blocks.
 * Order: phone > legacy ID > full name inside paste > key word (weak words only re-rank).
 * @param {Array<object>} indexedCustomers
 * @param {string} rawQuery
 * @param {number} [limit=15]
 * @returns {Array<object>}
 */
export function filterCustomersSmart(indexedCustomers, rawQuery, limit = 15) {
  const list = indexedCustomers || [];
  if (!(rawQuery || '').trim()) {
    return list.slice(0, 12).map((x) => x.customer);
  }

  const a = analyseQuery(list, rawQuery);
  const qDigits = a.q.replace(/\D/g, '');
  const shortTokens = !a.isPasted ? resolveShortQueryTokens(a.tokens) : a.tokens;
  const shortNameKey = !a.isPasted ? toNameKey(a.q) : '';

  const scored = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const phoneHit = a.phones.length > 0 && a.phones.some((p) => item.phoneDigitsList.includes(p));
    const idHit = Boolean(a.legacyId) && item.legacyIds.includes(a.legacyId);
    const nameHit = Boolean(a.pastedKey) && item.nameKey.length >= 5 && a.pastedKey.includes(item.nameKey);
    const keyHits = a.keyTerms.filter((t) => item.searchBlob.includes(t)).length;
    const weakHits = a.weakTerms.filter((t) => item.searchBlob.includes(t)).length;

    let score = 0;
    if (phoneHit) score += 1000;
    if (idHit) score += 900;
    if (nameHit) score += 800;
    if (keyHits > 0) score += 300 + keyHits * 50;

    let shortIdHit = false;
    // Short typed query (1-2 words): ranked exact > prefix > token-all > short-phone > compact nameKey
    if (!a.isPasted) {
      if (item.legacyIds.includes(a.q)) {
        score = Math.max(score, 950);
        shortIdHit = true;
      }
      if (item.storeNameLower === a.q || (shortNameKey.length >= 3 && item.nameKey === shortNameKey)) {
        score = Math.max(score, 850);
      } else if (
        item.storeNameLower.startsWith(a.q) ||
        (shortNameKey.length >= 3 && item.nameKey.startsWith(shortNameKey))
      ) {
        score = Math.max(score, 700);
      } else {
        const matchesAllTokens = shortTokens.every((tok) => {
          if (item.searchBlob.includes(tok)) return true;
          const tokDigits = tok.replace(/\D/g, '');
          return tokDigits.length >= 3 && item.phoneDigitsList.some((cp) => cp.includes(tokDigits));
        });
        if (matchesAllTokens) {
          score = Math.max(score, 550);
        } else if (
          qDigits.length >= 3 &&
          qDigits.length <= 10 &&
          item.phoneDigitsList.some((cp) => cp.includes(qDigits))
        ) {
          score = Math.max(score, 520);
        } else if (shortNameKey.length >= 3 && item.nameKey.includes(shortNameKey)) {
          score = Math.max(score, 450);
        }
      }
    }

    if (score > 0) {
      scored.push({
        customer: item.customer,
        score: score + weakHits * 5,
        phoneHit,
        idHit: idHit || shortIdHit,
        lastOrderDate: item.lastOrderDate || 0,
        creditPoints: item.creditPoints || 0,
        walletBalance: item.walletBalance || 0
      });
    }
  }

  // Exact phone / legacy ID is decisive — hide weaker guesses
  const decisive = scored.filter((x) => x.phoneHit || x.idHit);
  const result = decisive.length > 0 ? decisive : scored;
  result.sort((x, y) => {
    if (y.score !== x.score) return y.score - x.score;
    if (y.lastOrderDate !== x.lastOrderDate) return y.lastOrderDate - x.lastOrderDate;
    if (y.creditPoints !== x.creditPoints) return y.creditPoints - x.creditPoints;
    return y.walletBalance - x.walletBalance;
  });
  return result.slice(0, limit).map((x) => x.customer);
}

/**
 * Build highlight terms for the dropdown UI.
 * strong = key words + legacy ID (dark yellow), weak = broad words (light yellow), digit = phones.
 * @param {string} rawQuery
 * @param {Array<object>} [indexedCustomers]
 * @returns {{ strongTerms: string[], weakTerms: string[], digitTerms: string[], legacyId: string }}
 */
export function getCustomerHighlightTerms(rawQuery, indexedCustomers = []) {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) return { strongTerms: [], weakTerms: [], digitTerms: [], legacyId: '' };
  const a = analyseQuery(indexedCustomers || [], trimmed);
  const byLen = (x, y) => y.length - x.length;
  if (!a.isPasted) {
    const effective = resolveShortQueryTokens(a.tokens);
    const digitTerms = a.tokens.map((t) => t.replace(/\D/g, '')).filter((d) => d.length >= 3);
    return {
      strongTerms: effective.filter((t) => !/^\d+$/.test(t)).sort(byLen),
      weakTerms: [],
      digitTerms,
      legacyId: ''
    };
  }
  return {
    strongTerms: a.keyTerms.slice().sort(byLen),
    weakTerms: a.weakTerms.filter((t) => !/^[\d/.-]+$/.test(t)).sort(byLen),
    digitTerms: a.phones,
    legacyId: a.legacyId
  };
}
