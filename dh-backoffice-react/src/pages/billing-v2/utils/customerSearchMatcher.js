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
  'co.'
]);

const PREFIX_STRIP_RE = /^(?:คุณ|นาย|นางสาว|นาง|ร้าน|บริษัท|บจก\.?|หจก\.?|แขวง|เขต|ต\.|อ\.|จ\.|ถ\.|ซ\.|ม\.)/;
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

/**
 * Pre-build multi-field customer search index once per directory load.
 * @param {Array<object>} customers
 * @returns {Array<{customer: object, searchBlob: string, phoneDigitsList: string[]}>}
 */
export function buildCustomerSearchIndex(customers) {
  return (customers || []).map((c) => {
    const searchBlob = [
      getCustomerDisplayName(c, ''),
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

    const phoneCandidates = [
      c.phone,
      c.phoneNumber,
      ...(Array.isArray(c.phones) ? c.phones : [])
    ];
    const seenPhones = new Set();
    const phoneDigitsList = [];
    for (let i = 0; i < phoneCandidates.length; i += 1) {
      const normalized = normalizeThaiPhone(phoneCandidates[i]);
      if (normalized && !seenPhones.has(normalized)) {
        seenPhones.add(normalized);
        phoneDigitsList.push(normalized);
      }
    }

    return {
      customer: c,
      searchBlob,
      phoneDigitsList
    };
  });
}

/**
 * Extract meaningful non-address/non-noise tokens from a multi-word pasted query.
 * @param {string[]} tokens
 * @returns {string[]}
 */
function extractMeaningfulTokens(tokens) {
  const meaningful = [];
  const seen = new Set();
  for (let i = 0; i < tokens.length; i += 1) {
    let tok = tokens[i].replace(PUNCT_EDGE_RE, '');
    if (!tok || NOISE_TOKENS.has(tok)) continue;
    tok = tok.replace(PREFIX_STRIP_RE, '').replace(PUNCT_EDGE_RE, '');
    if (!tok || tok.length < 2 || NOISE_TOKENS.has(tok)) continue;
    // Skip pure 5-digit Thai postal codes
    if (/^\d{5}$/.test(tok)) continue;
    if (!seen.has(tok)) {
      seen.add(tok);
      meaningful.push(tok);
    }
  }
  return meaningful;
}

/**
 * Filter and rank indexed customers against short queries or pasted address+phone blocks.
 * @param {Array<{customer: object, searchBlob: string, phoneDigitsList: string[]}>} indexedCustomers
 * @param {string} rawQuery
 * @param {number} [limit=15]
 * @returns {Array<object>}
 */
export function filterCustomersSmart(indexedCustomers, rawQuery, limit = 15) {
  const list = indexedCustomers || [];
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) {
    return list.slice(0, 12).map((x) => x.customer);
  }

  const extractedPhones = extractThaiPhonesFromText(trimmed);
  const q = trimmed.toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  const qDigits = q.replace(/\D/g, '');
  const meaningfulTokens = tokens.length >= 3 ? extractMeaningfulTokens(tokens) : [];

  const scored = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    let score = 0;

    // Tier 1: Exact extracted Thai phone match
    if (
      extractedPhones.length > 0 &&
      extractedPhones.some((p) => item.phoneDigitsList.includes(p))
    ) {
      score = 1000;
    }

    // Tier 2: Standard strict match
    if (score === 0) {
      const matchesAllTokens = tokens.every((tok) => {
        if (item.searchBlob.includes(tok)) return true;
        const tokDigits = tok.replace(/\D/g, '');
        return (
          tokDigits.length >= 3 &&
          item.phoneDigitsList.some((cp) => cp.includes(tokDigits))
        );
      });
      const matchesShortPhone =
        tokens.length <= 2 &&
        qDigits.length >= 3 &&
        qDigits.length <= 10 &&
        item.phoneDigitsList.some((cp) => cp.includes(qDigits));

      if (matchesAllTokens || matchesShortPhone) {
        score = 500;
      }
    }

    // Tier 3: Pasted multi-word fallback
    if (score === 0 && tokens.length >= 3 && meaningfulTokens.length > 0) {
      let hits = 0;
      let maxTokenLen = 0;
      let hasNonNumericHit = false;

      for (let j = 0; j < meaningfulTokens.length; j += 1) {
        const mt = meaningfulTokens[j];
        if (item.searchBlob.includes(mt)) {
          hits += 1;
          if (mt.length > maxTokenLen) maxTokenLen = mt.length;
          if (!/^\d+$/.test(mt)) hasNonNumericHit = true;
        }
      }

      if (hits >= 2 || (hits === 1 && maxTokenLen >= 4 && hasNonNumericHit)) {
        score = 100 + hits * 20;
      }
    }

    if (score > 0) {
      scored.push({ customer: item.customer, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.customer);
}

/**
 * Build highlight terms (text tokens + digit strings) from a raw query for UI match highlighting.
 * @param {string} rawQuery
 * @returns {{ textTerms: string[], digitTerms: string[] }}
 */
export function getCustomerHighlightTerms(rawQuery) {
  const trimmed = (rawQuery || '').trim().toLowerCase();
  if (!trimmed) return { textTerms: [], digitTerms: [] };
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const textTerms = tokens.length >= 3
    ? extractMeaningfulTokens(tokens)
    : tokens.map((t) => t.replace(PUNCT_EDGE_RE, '')).filter((t) => t.length >= 1);
  const digitSet = new Set(extractThaiPhonesFromText(trimmed));
  tokens.forEach((t) => {
    const d = t.replace(/\D/g, '');
    if (d.length >= 3) digitSet.add(d);
  });
  return {
    textTerms: textTerms.filter((t) => !/^\d+$/.test(t)).sort((a, b) => b.length - a.length),
    digitTerms: [...digitSet]
  };
}