/**
 * Customer Matching & Profile Gap Analysis Service (Pure Domain Layer)
 * 
 * Provides deterministic confidence scoring, Thai name normalization,
 * Storefront Golden Record prioritization, and safe gap-filling computation.
 * 
 * Core Invariant: Zero direct mutation, pure JS functions, 0 Firestore reads.
 */

/**
 * Normalizes phone numbers to standard 10-digit Thai format.
 * Strips whitespace, dashes, parentheticals, and converts +66 / 66 prefixes.
 * 
 * @param {string|number} phone 
 * @returns {string} Normalized 10-digit number or empty string
 */
export function normalizePhone(phone) {
  if (!phone) return '';
  let p = String(phone).replace(/\D/g, '');
  if (p.startsWith('66') && p.length >= 10) {
    p = '0' + p.slice(2);
  }
  return p;
}

/**
 * Extracts a leading legacy customer code (2-6 digits followed by store/customer name).
 * e.g. "9868 ร้าน it support" -> "9868". Trailing numbers are ignored.
 *
 * @param {string} text
 * @returns {string}
 */
export function extractLeadingLegacyCode(text) {
  if (!text) return '';
  const m = String(text).trim().match(/^(\d{2,6})\s+(?=[^\d\s])/);
  return m ? m[1] : '';
}

/**
 * Strips leading legacy code and Thai commercial/honorific prefixes (even when stacked, e.g. "9868 ร้าน ..."),
 * returning both a flat normalized string and clean word tokens for smart shop comparison.
 *
 * @param {string} text
 * @returns {{ coreFlat: string, tokens: string[], legacyCode: string }}
 */
export function analyzeShopName(text) {
  if (!text) return { coreFlat: '', tokens: [], legacyCode: '' };
  let s = String(text).trim().toLowerCase();
  const legacyCode = extractLeadingLegacyCode(s);

  if (legacyCode) {
    s = s.replace(/^\d{2,6}\s+/, '');
  }

  const prefixRegex = /^(?:ร้านค้า|ร้าน|ช่าง|คุณ|บจก\.|หจก\.|บริษัท|ห้างหุ้นส่วนจำกัด|นาย|นางสาว|นาง|บ\.|หจก)\s*/i;
  let prev;
  do {
    prev = s;
    s = s.replace(prefixRegex, '').trim();
  } while (s !== prev);

  const tokens = s
    .replace(/[^\u0E00-\u0E7Fa-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const coreFlat = tokens.join('');
  return { coreFlat, tokens, legacyCode };
}

/**
 * Normalizes Thai store and customer names for fuzzy/clean comparison.
 * Strips leading legacy customer code, formal prefixes ("ร้าน", "คุณ", "ช่าง", "บจก.", "หจก.", "บริษัท", "นาย", "นาง", "นางสาว"),
 * punctuation, and excessive spaces.
 * 
 * @param {string} text 
 * @returns {string} Clean lowercase text
 */
export function normalizeThaiText(text) {
  if (!text) return '';
  return analyzeShopName(text).coreFlat;
}

/**
 * Calculates deterministic match confidence score (0 to 100) between parsed
 * quick-paste input and an existing customer directory candidate.
 * 
 * @param {Object} parsed - Parsed data from Quick Paste { phone, customerName, storeName, email, lineId, zipCode, province }
 * @param {Object} candidate - Existing customer object from in-memory cache
 * @returns {{ score: number, breakdown: Object, matchReasons: string[] }}
 */
export function calculateCustomerMatchScore(parsed = {}, candidate = {}) {
  let score = 0;
  const breakdown = {};
  const matchReasons = [];

  // 1. Phone Comparison (Weight: 45 pts) - Multi-Phone Parity
  const extractPhones = (obj) => {
    if (!obj) return [];
    const set = new Set();
    if (obj.phone) set.add(normalizePhone(obj.phone));
    if (obj.phoneNumber) set.add(normalizePhone(obj.phoneNumber));
    if (Array.isArray(obj.phones)) {
      obj.phones.forEach(p => {
        const norm = normalizePhone(p);
        if (norm) set.add(norm);
      });
    }
    if (Array.isArray(obj.phoneNumbers)) {
      obj.phoneNumbers.forEach(p => {
        const norm = normalizePhone(p);
        if (norm) set.add(norm);
      });
    }
    return Array.from(set).filter(p => p.length >= 9);
  };

  const parsedPhones = extractPhones(parsed);
  const candPhones = extractPhones(candidate);
  const hasPhoneMatch = parsedPhones.some(p => candPhones.includes(p));

  if (hasPhoneMatch) {
    score += 45;
    breakdown.phone = 45;
    matchReasons.push('เบอร์โทรศัพท์ตรงกัน 100%');
  }

  // 2. Email Comparison (Weight: 40 pts)
  const parsedEmail = (parsed.email || '').trim().toLowerCase();
  const candEmail = (candidate.email || '').trim().toLowerCase();
  if (parsedEmail && candEmail && parsedEmail === candEmail) {
    score += 40;
    breakdown.email = 40;
    matchReasons.push('อีเมลตรงกัน');
  }

  // 3. Name, Store Name & Leading Legacy Code Comparison (Weight: up to 40 pts)
  // Generic repair-shop industry words that should NEVER trigger a false duplicate match on their own
  const GENERIC_SHOP_WORDS = new Set([
    'คอม', 'คอมพิวเตอร์', 'ไอที', 'การช่าง', 'เซอร์วิส', 'เทรดดิ้ง', 'ช็อป', 'ซ่อม',
    'โน้ตบุ๊ค', 'โน๊ตบุ๊ค', 'อิเล็กทรอนิกส์', 'เทคโนโลยี', 'โซลูชั่น', 'ร้าน', 'ช่าง',
    'it', 'fix', 'com', 'computer', 'service', 'services', 'repair', 'notebook',
    'laptop', 'tech', 'technology', 'shop', 'store', 'mobile', 'phone', 'center',
    'solution', 'solutions', 'group', 'part', 'parts', 'support'
  ]);
  // Guard: Placeholder / default fallback names must NEVER trigger cross-customer matches
  const PLACEHOLDER_NAMES = new Set([
    'ลูกค้าใหม่', 'ไม่ระบุชื่อ', 'ลูกค้าไม่ระบุชื่อ', 'ลูกค้าทั่วไป', 'unknown', 'newcustomer', 'customer', 'guest'
  ]);
  const isRealName = (n) => Boolean(n && n.length >= 2 && !PLACEHOLDER_NAMES.has(n));

  const parsedRawNames = [
    parsed.storeName,
    parsed.customerName,
    parsed.name,
    parsed.accountName
  ].filter(Boolean);

  const candRawNames = [
    candidate.storeName,
    candidate.adStoreTitle,
    candidate.displayName,
    candidate.accountName,
    candidate.contactName,
    candidate.firstName
  ].filter(Boolean);

  const parsedAnalyses = parsedRawNames
    .map((r) => analyzeShopName(r))
    .filter((a) => isRealName(a.coreFlat) || Boolean(a.legacyCode));

  const candAnalyses = candRawNames
    .map((r) => analyzeShopName(r))
    .filter((a) => isRealName(a.coreFlat) || Boolean(a.legacyCode));

  const candStoreCoreSet = new Set(
    [candidate.storeName, candidate.adStoreTitle, candidate.accountName, candidate.displayName]
      .map((r) => analyzeShopName(r).coreFlat)
      .filter((s) => isRealName(s) && s.length >= 3 && !GENERIC_SHOP_WORDS.has(s))
  );

  // 3A. Leading Legacy Code exact match (e.g. "9868" in "9868 ร้าน it support")
  const parsedCodes = new Set(parsedAnalyses.map((a) => a.legacyCode).filter(Boolean));
  const candCodes = new Set(candAnalyses.map((a) => a.legacyCode).filter(Boolean));
  let matchedLegacyCode = '';
  for (const code of parsedCodes) {
    if (candCodes.has(code)) {
      matchedLegacyCode = code;
      break;
    }
  }

  let nameScore = 0;
  let nameMatchedStr = '';

  if (matchedLegacyCode) {
    nameScore = Math.max(nameScore, 35);
    nameMatchedStr = `รหัสลูกค้าเก่าตรงกัน (${matchedLegacyCode})`;
  }

  // 3B. Core Name & Industry-Aware Token Comparison
  const getSpecificTokens = (tokens) =>
    tokens.filter((t) => t.length >= 2 && !GENERIC_SHOP_WORDS.has(t));

  for (const p of parsedAnalyses) {
    if (!isRealName(p.coreFlat)) continue;
    for (const c of candAnalyses) {
      if (!isRealName(c.coreFlat)) continue;

      if (p.coreFlat === c.coreFlat) {
        // Exact core name match (e.g. "it support" === "9868 ร้าน it support")
        if (candStoreCoreSet.has(c.coreFlat) || p.tokens.length >= 2) {
          nameScore = Math.max(nameScore, 40);
          nameMatchedStr = `ชื่อร้านตรงกับในระบบ 100% (${candidate.adStoreTitle || candidate.storeName || candidate.accountName || ''})`;
        } else {
          nameScore = Math.max(nameScore, 35);
          nameMatchedStr = 'ชื่อผู้ติดต่อตรงกัน 100%';
        }
        break;
      }

      // Token-level smart comparison: never match solely on a single generic word like "it" or "fix"
      const pSpec = getSpecificTokens(p.tokens);
      const cSpec = getSpecificTokens(c.tokens);
      const sharedSpec = pSpec.filter((t) => cSpec.includes(t));

      if (sharedSpec.length > 0) {
        const minSpecLen = Math.min(pSpec.length, cSpec.length);
        if (sharedSpec.length === minSpecLen) {
          nameScore = Math.max(nameScore, 35);
          nameMatchedStr = `พบชื่อร้านใกล้เคียงมาก (${candidate.adStoreTitle || candidate.storeName || candidate.accountName || ''})`;
        } else {
          nameScore = Math.max(nameScore, 20);
          if (!nameMatchedStr) nameMatchedStr = 'ชื่อร้านหรือชื่อผู้ติดต่อใกล้เคียง';
        }
      } else if (pSpec.length === 0 && cSpec.length === 0) {
        // Both names consist solely of generic words (e.g. "it support" vs "it support center")
        // Require >= 2 shared tokens AND full containment of the shorter token list
        const sharedAll = p.tokens.filter((t) => c.tokens.includes(t));
        const minLen = Math.min(p.tokens.length, c.tokens.length);
        if (minLen >= 2 && sharedAll.length === minLen) {
          nameScore = Math.max(nameScore, 35);
          nameMatchedStr = `พบชื่อร้านตรงกับในระบบ (${candidate.adStoreTitle || candidate.storeName || candidate.accountName || ''})`;
        }
      } else if (
        candStoreCoreSet.has(c.coreFlat) &&
        p.coreFlat.includes(c.coreFlat) &&
        cSpec.length > 0
      ) {
        nameScore = Math.max(nameScore, 35);
        nameMatchedStr = `พบชื่อร้านตรงกับในระบบ (${candidate.adStoreTitle || candidate.storeName || ''})`;
      }
    }
    if (nameScore >= 40) break;
  }

  // Fallback: Check raw address/text for exact storeName or adStoreTitle occurrence (only if non-generic)
  if (nameScore < 35 && candStoreCoreSet.size > 0) {
    const rawNormalized = normalizeThaiText(parsed.rawText || parsed.rawAddress || '');
    if (rawNormalized) {
      for (const token of candStoreCoreSet) {
        if (token.length >= 4 && rawNormalized.includes(token)) {
          nameScore = Math.max(nameScore, 35);
          nameMatchedStr = `พบชื่อร้านตรงกับในระบบ (${candidate.adStoreTitle || candidate.storeName || ''})`;
          break;
        }
      }
    }
  }

  if (nameScore > 0) {
    score += nameScore;
    breakdown.name = nameScore;
    matchReasons.push(nameMatchedStr);
  }

  // 4. Postal / ZipCode & Province (Weight: 10 pts)
  const parsedZip = String(parsed.zipCode || parsed.postalCode || '').trim();
  const candZip = String(candidate.zipCode || candidate.postalCode || (candidate.address && candidate.address.zipCode) || '').trim();
  if (parsedZip && candZip && parsedZip === candZip) {
    score += 10;
    breakdown.address = 10;
    matchReasons.push('รหัสไปรษณีย์ตรงกัน');
  }

  // 5. Line ID (Weight: 15 pts)
  const parsedLine = (parsed.lineId || '').trim().toLowerCase().replace(/^@/, '');
  const candLine = (candidate.lineId || '').trim().toLowerCase().replace(/^@/, '');
  if (parsedLine && candLine && parsedLine === candLine) {
    score += 15;
    breakdown.lineId = 15;
    matchReasons.push('LINE ID ตรงกัน');
  }

  // 6. Storefront Golden Record Bonus (+15 pts)
  // Storefront accounts have auth emails, partner tiers, loyalty points, or web registration flags
  const isStorefront = !candidate.isManualCustomer && (
    Boolean(candidate.email) ||
    candidate.isWebRegistered ||
    candidate.source === 'storefront' ||
    (candidate.tier && String(candidate.tier).toUpperCase() !== 'MEMBER') ||
    ((candidate.creditPoints || candidate.totalAccumulatedPoints || 0) > 0) ||
    (candidate.role && candidate.role.toLowerCase().includes('partner'))
  );

  if (isStorefront && score >= 20) {
    score += 15;
    breakdown.storefrontBonus = 15;
    matchReasons.push('สมาชิกหน้าเว็บ (โบนัสความน่าเชื่อถือ)');
  }

  const finalScore = Math.min(100, score);
  return {
    score: finalScore,
    breakdown,
    matchReasons,
    isDefiniteMatch: finalScore >= 90,
    isProbableMatch: finalScore >= 60 && finalScore < 90
  };
}

/**
 * Performs Gap Analysis comparing candidate's profile against new incoming parsed data.
 * Identifies existing complete fields vs critical missing fields.
 * 
 * @param {Object} candidate - Existing customer
 * @param {Object} parsed - Parsed data from Quick Paste
 * @returns {Object} Gap analysis summary
 */
export function analyzeProfileGaps(candidate = {}, parsed = {}) {
  const existingItems = [];
  const missingItems = [];
  const fillableItems = [];

  // Check Name / Store Name
  const candidateName = candidate.storeName || candidate.displayName || candidate.accountName;
  if (candidateName) {
    existingItems.push({ label: 'ชื่อร้าน/ชื่อผู้ติดต่อ', value: candidateName });
  }

  // Check Email
  if (candidate.email) {
    existingItems.push({ label: 'อีเมล', value: candidate.email });
  }

  // Check Role & Tier
  if (candidate.tier || candidate.role) {
    existingItems.push({ label: 'ระดับสิทธิ์ / Tier', value: `${candidate.role || 'ทั่วไป'} (${candidate.tier || 'MEMBER'})` });
  }

  // Check Points
  const points = candidate.creditPoints ?? candidate.totalAccumulatedPoints ?? 0;
  if (points > 0) {
    existingItems.push({ label: 'แต้มสะสม', value: `${points.toLocaleString()} แต้ม` });
  }

  // Helper to test if a candidate field value is truly empty (null, undefined, empty string, or non-data dash "-")
  const isFieldEmpty = (val) => {
    if (val === undefined || val === null) return true;
    const str = String(val).trim();
    return str === '' || str === '-' || str === '--' || str === 'null' || str === 'undefined';
  };

  // Check Phone Gap
  const candPhone = candidate.phone || candidate.phoneNumber;
  const hasCandPhone = !isFieldEmpty(candPhone) && normalizePhone(candPhone).length >= 9;
  const parsedPhone = parsed.phone || parsed.phoneNumber;
  if (hasCandPhone) {
    existingItems.push({ label: 'เบอร์โทรศัพท์', value: candidate.phone || candidate.phoneNumber });
  } else {
    missingItems.push({ field: 'phone', label: 'เบอร์โทรศัพท์ติดต่อ' });
    if (parsedPhone && normalizePhone(parsedPhone).length >= 9) {
      fillableItems.push({ field: 'phone', label: 'เบอร์โทรศัพท์', value: parsed.formattedPhone || parsedPhone });
    }
  }

  // Check Address Gap
  const candAddress = candidate.address || {};
  const hasCandAddress = !isFieldEmpty(candidate.addressLine) || 
    !isFieldEmpty(candAddress.addressLine) || 
    !isFieldEmpty(candidate.province) || 
    !isFieldEmpty(candAddress.province);
  const hasParsedAddress = Boolean(
    parsed.addressLine || parsed.address || parsed.province || parsed.zipCode || parsed.postalCode
  );

  if (hasCandAddress) {
    const province = candidate.province || (candidate.address && candidate.address.province) || '';
    existingItems.push({ label: 'ที่อยู่จัดส่ง', value: province ? `จ.${province}` : 'มีข้อมูลที่อยู่แล้ว' });
  } else {
    missingItems.push({ field: 'address', label: 'ที่อยู่สำหรับจัดส่งสินค้า' });
    if (hasParsedAddress) {
      const addressPreview = [
        parsed.addressLine || parsed.address,
        parsed.subDistrict ? `ต.${parsed.subDistrict}` : '',
        parsed.district ? `อ.${parsed.district}` : '',
        parsed.province ? `จ.${parsed.province}` : '',
        parsed.zipCode || parsed.postalCode || ''
      ].filter(Boolean).join(' ');
      fillableItems.push({ field: 'address', label: 'ที่อยู่จัดส่งใหม่', value: addressPreview });
    }
  }

  // Check Logistics Preference Gap
  const candCourier = candidate.preferredCourier || candidate.logisticProvider;
  const parsedCourier = parsed.preferredCourier || parsed.logisticProvider || parsed.courier;
  if (!candCourier && parsedCourier) {
    missingItems.push({ field: 'logistic', label: 'ขนส่งที่สะดวก' });
    fillableItems.push({ field: 'logistic', label: 'ขนส่งที่ระบุในแชท', value: parsedCourier });
  }

  // Check LINE ID Gap
  if (!candidate.lineId && parsed.lineId) {
    missingItems.push({ field: 'lineId', label: 'LINE ID' });
    fillableItems.push({ field: 'lineId', label: 'LINE ID', value: parsed.lineId });
  }

  const isStorefront = !candidate.isManualCustomer && (
    Boolean(candidate.email) ||
    candidate.isWebRegistered ||
    candidate.source === 'storefront' ||
    (candidate.tier && String(candidate.tier).toUpperCase() !== 'MEMBER') ||
    ((candidate.creditPoints || candidate.totalAccumulatedPoints || 0) > 0) ||
    (candidate.role && candidate.role.toLowerCase().includes('partner'))
  );

  return {
    candidateId: candidate.id || candidate.uid || candidate.accountId,
    accountId: candidate.accountId || candidate.customerCode || candidate.id,
    storeName: candidateName || 'ลูกค้าไม่ระบุชื่อ',
    isStorefront,
    existingItems,
    missingItems,
    fillableItems,
    hasGaps: missingItems.length > 0 && fillableItems.length > 0
  };
}

/**
 * Computes a sanitized update payload to safely fill gaps in a candidate customer.
 * 
 * STRICT INVARIANT: Safe Gap-Filling ONLY.
 * Never overwrites non-empty existing fields.
 * Maintains Dual-Key Parity for Firestore and local caching standards.
 * 
 * @param {Object} candidate - Existing customer object
 * @param {Object} parsed - Parsed data from Quick Paste
 * @returns {{ hasUpdates: boolean, payload: Object }}
 */
export function computeSafeGapFilling(candidate = {}, parsed = {}) {
  const payload = {};
  let hasUpdates = false;

  // Helper to test if candidate value is empty (null, undefined, empty string, or placeholder dash "-")
  const isEmpty = (val) => {
    if (val === undefined || val === null) return true;
    const str = String(val).trim();
    return str === '' || str === '-' || str === '--' || str === 'null' || str === 'undefined';
  };

  // 1. Phone Dual-Key Parity & Multiple Phones
  const currentPhone = candidate.phone || candidate.phoneNumber;
  const newPhone = parsed.phone || parsed.phoneNumber;
  if (isEmpty(currentPhone) && !isEmpty(newPhone)) {
    const cleanPhone = normalizePhone(newPhone);
    payload.phone = cleanPhone;
    payload.phoneNumber = cleanPhone;
    hasUpdates = true;
  }

  // Preserve & expand multiple phones array without overwriting existing
  const currentPhones = Array.isArray(candidate.phones) 
    ? [...candidate.phones] 
    : (currentPhone && !isEmpty(currentPhone) ? [normalizePhone(currentPhone)] : []);
  const incomingPhones = Array.isArray(parsed.phones) 
    ? parsed.phones 
    : (newPhone && !isEmpty(newPhone) ? [newPhone] : []);

  const mergedPhones = [...currentPhones];
  for (const p of incomingPhones) {
    const norm = normalizePhone(p);
    if (norm && norm.length >= 9 && !mergedPhones.map(normalizePhone).includes(norm)) {
      mergedPhones.push(norm);
    }
  }
  if (mergedPhones.length > currentPhones.length) {
    payload.phones = mergedPhones;
    hasUpdates = true;
  }

  // 2. Contact Name Dual-Key Parity (never auto-fill with fallback placeholder 'ลูกค้าใหม่')
  const currentContact = candidate.contactName || candidate.firstName;
  const newContact = parsed.contactName || parsed.firstName || parsed.customerName;
  if (isEmpty(currentContact) && !isEmpty(newContact) && String(newContact).trim() !== 'ลูกค้าใหม่') {
    payload.contactName = String(newContact).trim();
    payload.firstName = String(newContact).trim();
    hasUpdates = true;
  }

  // 3. Logistics Provider Dual-Key Parity
  const currentCourier = candidate.preferredCourier || candidate.logisticProvider;
  const newCourier = parsed.preferredCourier || parsed.logisticProvider || parsed.courier;
  if (isEmpty(currentCourier) && !isEmpty(newCourier)) {
    payload.preferredCourier = String(newCourier).trim();
    payload.logisticProvider = String(newCourier).trim();
    hasUpdates = true;
  }

  // 4. Shipping Notes Dual-Key Parity
  const currentNotes = candidate.shippingNotes || candidate.logisticNote;
  const newNotes = parsed.shippingNotes || parsed.logisticNote;
  if (isEmpty(currentNotes) && !isEmpty(newNotes)) {
    payload.shippingNotes = String(newNotes).trim();
    payload.logisticNote = String(newNotes).trim();
    hasUpdates = true;
  }

  // 5. Line ID & Facebook
  if (isEmpty(candidate.lineId) && !isEmpty(parsed.lineId)) {
    payload.lineId = String(parsed.lineId).trim();
    hasUpdates = true;
  }
  const currentFb = candidate.facebook || candidate.facebookUrl;
  const newFb = parsed.facebook || parsed.facebookUrl;
  if (isEmpty(currentFb) && !isEmpty(newFb)) {
    const cleanFb = String(newFb).trim();
    payload.facebook = cleanFb;
    payload.facebookUrl = cleanFb;
    hasUpdates = true;
  }

  // 6. Address & ZipCode Dual-Key Parity
  const candAddress = candidate.address || {};
  const candAddressLine = candidate.addressLine || candAddress.addressLine;
  const candZip = candidate.zipCode || candidate.postalCode || candAddress.zipCode || candAddress.postalCode;

  const newAddressLine = parsed.addressLine || parsed.address;
  const newZip = parsed.zipCode || parsed.postalCode;

  if (isEmpty(candAddressLine) && !isEmpty(newAddressLine)) {
    payload.addressLine = String(newAddressLine).trim();
    hasUpdates = true;
  }

  if (isEmpty(candidate.subDistrict || candAddress.subDistrict) && !isEmpty(parsed.subDistrict)) {
    payload.subDistrict = String(parsed.subDistrict).trim();
    hasUpdates = true;
  }

  if (isEmpty(candidate.district || candAddress.district) && !isEmpty(parsed.district)) {
    payload.district = String(parsed.district).trim();
    hasUpdates = true;
  }

  if (isEmpty(candidate.province || candAddress.province) && !isEmpty(parsed.province)) {
    payload.province = String(parsed.province).trim();
    hasUpdates = true;
  }

  if (isEmpty(candZip) && !isEmpty(newZip)) {
    const cleanZip = String(newZip).trim();
    payload.zipCode = cleanZip;
    payload.postalCode = cleanZip;
    hasUpdates = true;
  }

  // If address parts were added, also synthesize structured address object
  if (payload.addressLine || payload.subDistrict || payload.district || payload.province || payload.zipCode) {
    payload.address = {
      ...(candidate.address || {}),
      addressLine: payload.addressLine || candidate.addressLine || candAddress.addressLine || '',
      subDistrict: payload.subDistrict || candidate.subDistrict || candAddress.subDistrict || '',
      district: payload.district || candidate.district || candAddress.district || '',
      province: payload.province || candidate.province || candAddress.province || '',
      zipCode: payload.zipCode || candZip || '',
      postalCode: payload.postalCode || candZip || ''
    };
  }

  if (hasUpdates) {
    payload.updatedAt = Date.now();
  }

  return { hasUpdates, payload };
}

/**
 * Evaluates candidate list against parsed quick paste input in memory.
 * Sorts by match score descending, prioritizing storefront/partner accounts on ties.
 * 
 * @param {Object} parsed - Parsed customer data from quick paste
 * @param {Array<Object>} candidates - List of customer objects from in-memory cache
 * @param {number} minScoreThreshold - Minimum confidence score to recommend (default: 60)
 * @param {number} maxResults - Maximum number of matches to return (default: 3)
 * @returns {Array<Object>} List of matched candidates with score and gap analysis
 */
export function findBestCustomerMatches(parsed = {}, candidates = [], minScoreThreshold = 60, maxResults = 3) {
  if (!parsed || !Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const results = [];

  for (const candidate of candidates) {
    if (!candidate || (!candidate.id && !candidate.uid && !candidate.accountId)) continue;

    const match = calculateCustomerMatchScore(parsed, candidate);
    if (match.score >= minScoreThreshold) {
      const gapAnalysis = analyzeProfileGaps(candidate, parsed);
      results.push({
        candidate,
        score: match.score,
        breakdown: match.breakdown,
        matchReasons: match.matchReasons,
        isDefiniteMatch: match.isDefiniteMatch,
        gapAnalysis
      });
    }
  }

  // Sort descending by score, prioritizing storefront/partner Golden Records and points
  results.sort((a, b) => {
    // 1. Give priority to Storefront / Web Partner accounts when name matches (score >= 35)
    // to encourage linking with official web accounts instead of creating/using disconnected manual entries
    if (a.gapAnalysis.isStorefront !== b.gapAnalysis.isStorefront) {
      if (a.gapAnalysis.isStorefront && a.score >= 35) return -1;
      if (b.gapAnalysis.isStorefront && b.score >= 35) return 1;
    }
    if (b.score !== a.score) return b.score - a.score;
    const ptsA = a.candidate.creditPoints || a.candidate.totalAccumulatedPoints || 0;
    const ptsB = b.candidate.creditPoints || b.candidate.totalAccumulatedPoints || 0;
    return ptsB - ptsA;
  });

  return results.slice(0, maxResults);
}
