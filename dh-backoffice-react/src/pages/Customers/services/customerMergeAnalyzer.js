import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

/**
 * Pure Analysis & Conflict Engine for Customer Smart Merge
 * Zero Firestore calls — runs purely in-memory.
 */

const normalizeDigits = (val) => {
  if (!val) return '';
  let digits = String(val).replace(/\D/g, '');
  if (digits.startsWith('66') && digits.length === 11) {
    digits = '0' + digits.substring(2);
  }
  return digits;
};

const normalizeText = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/^(ร้าน|บจก\.?|หจก\.?|คุณ|mr\.?|mrs\.?|ms\.?|dr\.?|khun)\s*/gi, '')
    .replace(/[^a-z0-9\u0E00-\u0E7F]/gi, '')
    .trim();

export const resolveCustomerName = (c) => {
  if (!c) return '';
  return (
    c.storeName ||
    c.displayName ||
    c.accountName ||
    (typeof getCustomerDisplayName === 'function' ? getCustomerDisplayName(c, '') : '') ||
    c.name ||
    ''
  ).trim();
};

export const resolveAccountCode = (c) =>
  c?.accountId ||
  c?.customerCode ||
  (c?.id || c?.uid || '').substring(0, 8).toUpperCase();

export const formatAddressSummary = (addr) => {
  if (!addr) return '';
  if (typeof addr === 'string') return addr.trim();
  if (typeof addr === 'object') {
    if (addr.fullAddress && typeof addr.fullAddress === 'string') {
      return addr.fullAddress.trim();
    }
    return [
      addr.addressLine || addr.address,
      addr.subDistrict || addr.subdistrict,
      addr.district || addr.amphur,
      addr.province || addr.changwat,
      addr.zipCode || addr.postalCode || addr.postcode
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
  }
  return '';
};

/**
 * ตรวจว่าบัญชีนี้เป็น "บัญชีเว็บจริงที่ล็อกอินได้" หรือไม่
 * ไม่ใช่บัญชีหลังบ้านที่แค่ถูกก๊อป email มาแปะไว้
 */
export const isRealWebAccount = (customer) => {
  if (!customer) return false;
  if (customer.lastLogin) return true;
  if (customer.photoURL) return true;
  if (customer.email && customer.isManualCustomer !== true && customer.source !== 'manual_entry') {
    return true;
  }
  return false;
};

export const hasEmailOnly = (customer) =>
  Boolean(customer?.email) && !isRealWebAccount(customer);

/**
 * ค้นหารายชื่อที่มีความคล้ายคลึงกับบัญชีต้นทางจริงๆ (เบอร์, อีเมล, หรือชื่อร้าน)
 * ห้ามคืนรายชื่อสุ่มที่ไม่เกี่ยวข้อง
 */
export const findSimilarMergeCandidates = (source, allCustomers = [], limit = 5) => {
  if (!source || !Array.isArray(allCustomers) || allCustomers.length === 0) return [];
  const sourceId = source.id || source.uid;
  const srcPhone = normalizeDigits(source.phone || source.phoneNumber);
  const srcEmail = String(source.email || '').trim().toLowerCase();
  const srcName = normalizeText(resolveCustomerName(source));

  const scored = [];
  for (const cand of allCustomers) {
    if (!cand) continue;
    const cid = cand.id || cand.uid;
    if (!cid || cid === sourceId) continue;
    if (cand.status === 'merged' || cand.status === 'deleted' || cand.isActive === false) continue;

    let score = 0;
    const reasons = [];

    const candPhone = normalizeDigits(cand.phone || cand.phoneNumber);
    if (srcPhone.length >= 9 && candPhone.length >= 9 && srcPhone === candPhone) {
      score += 80;
      reasons.push('เบอร์โทรตรงกัน');
    }

    const candEmail = String(cand.email || '').trim().toLowerCase();
    if (srcEmail && candEmail && srcEmail === candEmail) {
      score += 70;
      reasons.push('อีเมลตรงกัน');
    }

    const candName = normalizeText(resolveCustomerName(cand));
    if (srcName.length >= 3 && candName.length >= 3) {
      if (srcName === candName) {
        score += 65;
        reasons.push('ชื่อร้านตรงกัน');
      } else if (srcName.includes(candName) || candName.includes(srcName)) {
        score += 45;
        reasons.push('ชื่อร้านคล้ายกัน');
      }
    }

    if (score >= 40) {
      scored.push({ customer: cand, score, reasons });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => ({ ...item.customer, _matchReasons: item.reasons, _matchScore: item.score }));
};

/**
 * วิเคราะห์ทิศทางการควบรวมบัญชีและออกคำแนะนำอัตโนมัติ (3 เคส)
 */
export const analyzeMergeDirection = (source, target, sourcePartnerStats = null, targetPartnerStats = null) => {
  if (!source || !target) return null;

  const srcUid = source.id || source.uid;
  const tgtUid = target.id || target.uid;
  const srcCode = resolveAccountCode(source);
  const tgtCode = resolveAccountCode(target);

  const srcWeb = isRealWebAccount(source);
  const tgtWeb = isRealWebAccount(target);
  const srcAds = Number(sourcePartnerStats?.totalAds || source?.partnerAdsCount || 0);
  const tgtAds = Number(targetPartnerStats?.totalAds || target?.partnerAdsCount || 0);

  // เคส 1: เว็บชนเว็บ (ทั้ง 2 บัญชีล็อกอินหน้าเว็บได้จริง)
  if (srcWeb && tgtWeb) {
    return {
      caseType: 'web_and_web',
      severity: 'danger',
      shouldSwap: false,
      recommendedSourceUid: srcUid,
      recommendedTargetUid: tgtUid,
      emails: [source.email || '(ไม่มีเมล)', target.email || '(ไม่มีเมล)'],
      headline: 'พบทั้ง 2 บัญชีผูกการล็อกอินหน้าเว็บไว้',
      detail: `บัญชี ${srcCode} (${source.email || 'เว็บ'}) และ ${tgtCode} (${target.email || 'เว็บ'}) ล็อกอินหน้าเว็บได้ทั้งคู่ กรุณาสอบถามลูกค้าว่าจะใช้อีเมลไหนล็อกอินต่อไป แล้วเลือกบัญชีนั้นเป็น "ปลายทาง (เก็บไว้)"`
    };
  }

  // เคส 2: สลับฝั่งผิด (เอาบัญชีเว็บ/มีโฆษณา เป็นต้นทางที่จะถูกปิด -> ควรสลับเป็นปลายทาง)
  if ((srcWeb && !tgtWeb) || (!srcWeb && !tgtWeb && srcAds > tgtAds)) {
    const reason = srcWeb
      ? `บัญชี ${srcCode} เชื่อมล็อกอินหน้าเว็บจริง (${source.email || 'Web'})`
      : `บัญชี ${srcCode} มีข้อมูลโฆษณา/หน้าร้าน Partner (${srcAds} รายการ)`;
    return {
      caseType: 'web_to_manual_warning',
      severity: 'warning',
      shouldSwap: true,
      recommendedSourceUid: tgtUid,
      recommendedTargetUid: srcUid,
      emails: [source.email, target.email].filter(Boolean),
      headline: `แนะนำให้ใช้ ${tgtCode} เป็นต้นทาง ➔ รวมเข้า ${srcCode} (ปลายทาง)`,
      detail: `${reason} — หากปิดบัญชี ${srcCode} ลูกค้าจะเข้าเว็บไม่เจอข้อมูลใหม่ แนะนำให้กดสลับฝั่งก่อนยืนยันครับ`
    };
  }

  // เคส 3: ทิศทางถูกต้อง (หลังบ้าน -> เว็บ หรือ หลังบ้าน -> หลังบ้านที่สมบูรณ์กว่า)
  if (!srcWeb && tgtWeb) {
    return {
      caseType: 'manual_to_web',
      severity: 'info',
      shouldSwap: false,
      recommendedSourceUid: srcUid,
      recommendedTargetUid: tgtUid,
      emails: [target.email].filter(Boolean),
      headline: `ทิศทางถูกต้อง: รวม ${srcCode} (หลังบ้าน) ➔ ${tgtCode} (บัญชีเว็บ)`,
      detail: `ลูกค้าจะยังล็อกอินเว็บด้วยอีเมล ${target.email || 'เดิม'} ได้ตามปกติ และได้รับแต้ม/บิล/ประวัติทั้งหมดไปรวมไว้ที่เดียว`
    };
  }

  return {
    caseType: 'manual_and_manual',
    severity: 'info',
    shouldSwap: false,
    recommendedSourceUid: srcUid,
    recommendedTargetUid: tgtUid,
    emails: [],
    headline: `พร้อมรวบบัญชีหลังบ้าน ${srcCode} ➔ ${tgtCode}`,
    detail: 'ทั้ง 2 บัญชีเป็นบัญชีหลังบ้าน ระบบจะย้ายบิล แต้ม และข้อมูลทั้งหมดไปที่บัญชีปลายทาง'
  };
};

const ROLE_PRIORITY = {
  VIP: 5,
  'VIP': 5,
  Wholesale: 4,
  'ขายส่ง': 4,
  Mechanic: 3,
  'ร้านช่าง': 3,
  'ช่าง': 3,
  Customer: 1,
  'ทั่วไป': 1
};

/**
 * แยกฟิลด์ที่ "ชนกันจริง" (ต้อง VS ให้เลือกซ้าย/ขวา) ออกจากฟิลด์ที่ "เติมให้อัตโนมัติ"
 */
export const buildMergeFieldComparison = (source, target) => {
  if (!source || !target) return { conflicts: [], autoFilled: [], defaultSelections: {} };

  const rawFields = [
    {
      key: 'storeName',
      label: 'ชื่อร้าน / ชื่อบัญชี',
      sourceVal: resolveCustomerName(source),
      targetVal: resolveCustomerName(target),
      defaultSide: 'target'
    },
    {
      key: 'phone',
      label: 'เบอร์โทรศัพท์',
      sourceVal: (source.phone && source.phone !== '-' ? source.phone : source.phoneNumber && source.phoneNumber !== '-' ? source.phoneNumber : '').trim(),
      targetVal: (target.phone && target.phone !== '-' ? target.phone : target.phoneNumber && target.phoneNumber !== '-' ? target.phoneNumber : '').trim(),
      compareNormalized: (v) => normalizeDigits(v),
      defaultSide: 'target'
    },
    {
      key: 'address',
      label: 'ที่อยู่จัดส่ง',
      sourceVal: formatAddressSummary(source.address || source.legacyAddress || source.shippingAddress),
      targetVal: formatAddressSummary(target.address || target.legacyAddress || target.shippingAddress),
      defaultSide: 'target'
    },
    {
      key: 'rank',
      label: 'ระดับสิทธิ์ (Role)',
      sourceVal: (source.rank || source.role || '').trim(),
      targetVal: (target.rank || target.role || '').trim(),
      defaultSide: (() => {
        const sRank = ROLE_PRIORITY[source.rank || source.role] || 1;
        const tRank = ROLE_PRIORITY[target.rank || target.role] || 1;
        return sRank > tRank ? 'source' : 'target';
      })()
    },
    {
      key: 'taxId',
      label: 'เลขผู้เสียภาษี (Tax ID)',
      sourceVal: (source.taxId || source.taxInvoice?.taxId || '').trim(),
      targetVal: (target.taxId || target.taxInvoice?.taxId || '').trim(),
      defaultSide: 'target'
    },
    {
      key: 'logisticProvider',
      label: 'ขนส่งประจำ',
      sourceVal: (source.logisticProvider || source.preferredCourier || '').trim(),
      targetVal: (target.logisticProvider || target.preferredCourier || '').trim(),
      defaultSide: 'target'
    },
    {
      key: 'email',
      label: 'อีเมลติดต่อ',
      sourceVal: (source.email || '').trim(),
      targetVal: (target.email || '').trim(),
      defaultSide: isRealWebAccount(target) ? 'target' : isRealWebAccount(source) ? 'source' : 'target'
    }
  ];

  const conflicts = [];
  const autoFilled = [];
  const defaultSelections = {};

  for (const f of rawFields) {
    const hasSrc = Boolean(f.sourceVal);
    const hasTgt = Boolean(f.targetVal);

    if (!hasSrc && !hasTgt) continue;

    if (hasSrc && hasTgt) {
      const cmpSrc = f.compareNormalized ? f.compareNormalized(f.sourceVal) : f.sourceVal.toLowerCase();
      const cmpTgt = f.compareNormalized ? f.compareNormalized(f.targetVal) : f.targetVal.toLowerCase();

      if (cmpSrc !== cmpTgt) {
        conflicts.push({
          key: f.key,
          label: f.label,
          sourceVal: f.sourceVal,
          targetVal: f.targetVal,
          recommendedSide: f.defaultSide
        });
        defaultSelections[f.key] = f.defaultSide;
      } else {
        autoFilled.push({ key: f.key, label: f.label, value: f.targetVal, from: 'both_match' });
      }
    } else if (hasSrc && !hasTgt) {
      autoFilled.push({ key: f.key, label: f.label, value: f.sourceVal, from: 'source' });
      defaultSelections[f.key] = 'source';
    } else {
      autoFilled.push({ key: f.key, label: f.label, value: f.targetVal, from: 'target' });
      defaultSelections[f.key] = 'target';
    }
  }

  return { conflicts, autoFilled, defaultSelections };
};

/**
 * สร้างตารางเปรียบเทียบแบบ 2 คอลัมน์เต็ม (ซ้าย vs ขวา) ให้พนักงานกดเลือกได้ทุกช่อง
 * รวม Account ID, บัญชีล็อกอิน/อีเมล, ชื่อร้าน, เบอร์, ที่อยู่, Role, Tax ID, ขนส่ง
 */
export const buildFullSideBySideRows = (left, right) => {
  if (!left || !right) return { rows: [], defaultChoices: {}, isWebConflict: false };

  const leftWeb = isRealWebAccount(left);
  const rightWeb = isRealWebAccount(right);
  const isWebConflict = leftWeb && rightWeb;

  const leftCode = resolveAccountCode(left);
  const rightCode = resolveAccountCode(right);

  const recommendedWebSide = leftWeb && !rightWeb ? 'left' : rightWeb && !leftWeb ? 'right' : 'left';
  const recommendedRoleSide = (() => {
    const lRank = ROLE_PRIORITY[left.rank || left.role] || 1;
    const rRank = ROLE_PRIORITY[right.rank || right.role] || 1;
    return rRank > lRank ? 'right' : 'left';
  })();

  const leftPhone = (left.phone && left.phone !== '-' ? left.phone : left.phoneNumber && left.phoneNumber !== '-' ? left.phoneNumber : '').trim();
  const rightPhone = (right.phone && right.phone !== '-' ? right.phone : right.phoneNumber && right.phoneNumber !== '-' ? right.phoneNumber : '').trim();

  const leftAddr = formatAddressSummary(left.address || left.legacyAddress || left.shippingAddress);
  const rightAddr = formatAddressSummary(right.address || right.legacyAddress || right.shippingAddress);

  const leftTax = (left.taxId || left.taxInvoice?.taxId || '').trim();
  const rightTax = (right.taxId || right.taxInvoice?.taxId || '').trim();

  const leftCourier = (left.logisticProvider || left.preferredCourier || '').trim();
  const rightCourier = (right.logisticProvider || right.preferredCourier || '').trim();

  const allDefs = [
    {
      key: 'accountId',
      label: 'รหัสลูกค้า (ID)',
      leftVal: leftCode,
      rightVal: rightCode,
      leftMeta: leftWeb ? 'รหัสฝั่งเว็บ' : 'รหัสฝั่งหลังบ้าน',
      rightMeta: rightWeb ? 'รหัสฝั่งเว็บ' : 'รหัสฝั่งหลังบ้าน',
      isConflict: leftCode !== rightCode,
      recommendedSide: recommendedWebSide,
      alwaysShow: true
    },
    {
      key: 'webLogin',
      label: 'บัญชีล็อกอิน / อีเมล',
      leftVal: (left.email || '').trim() || (leftWeb ? 'บัญชีเว็บ (ไม่ระบุเมล)' : ''),
      rightVal: (right.email || '').trim() || (rightWeb ? 'บัญชีเว็บ (ไม่ระบุเมล)' : ''),
      leftMeta: leftWeb ? '🌐 ล็อกอินเว็บจริง (เลือกเป็นหลักได้)' : 'บัญชีหลังบ้าน (ยังไม่เคยล็อกอินเว็บ)',
      rightMeta: rightWeb ? '🌐 ล็อกอินเว็บจริง (เลือกเป็นหลักได้)' : 'บัญชีหลังบ้าน (ยังไม่เคยล็อกอินเว็บ)',
      isConflict: isWebConflict || Boolean(left.email && right.email && left.email !== right.email),
      recommendedSide: recommendedWebSide,
      alwaysShow: true
    },
    {
      key: 'storeName',
      label: 'ชื่อร้าน / ชื่อบัญชี',
      leftVal: resolveCustomerName(left),
      rightVal: resolveCustomerName(right),
      isConflict: resolveCustomerName(left).toLowerCase() !== resolveCustomerName(right).toLowerCase(),
      recommendedSide: resolveCustomerName(left) ? (resolveCustomerName(right) ? recommendedWebSide : 'left') : 'right',
      alwaysShow: true
    },
    {
      key: 'phone',
      label: 'เบอร์โทรศัพท์',
      leftVal: leftPhone,
      rightVal: rightPhone,
      isConflict: Boolean(leftPhone && rightPhone && normalizeDigits(leftPhone) !== normalizeDigits(rightPhone)),
      recommendedSide: leftPhone && !rightPhone ? 'left' : rightPhone && !leftPhone ? 'right' : recommendedWebSide,
      alwaysShow: true
    },
    {
      key: 'address',
      label: 'ที่อยู่จัดส่ง',
      leftVal: leftAddr,
      rightVal: rightAddr,
      isConflict: Boolean(leftAddr && rightAddr && leftAddr.toLowerCase() !== rightAddr.toLowerCase()),
      recommendedSide: leftAddr && !rightAddr ? 'left' : rightAddr && !leftAddr ? 'right' : recommendedWebSide,
      alwaysShow: true
    },
    {
      key: 'rank',
      label: 'ระดับสิทธิ์ (Role)',
      leftVal: (left.rank || left.role || 'Customer').trim(),
      rightVal: (right.rank || right.role || 'Customer').trim(),
      isConflict: (left.rank || left.role || 'Customer').trim() !== (right.rank || right.role || 'Customer').trim(),
      recommendedSide: recommendedRoleSide,
      alwaysShow: true
    },
    {
      key: 'taxId',
      label: 'เลขผู้เสียภาษี',
      leftVal: leftTax,
      rightVal: rightTax,
      isConflict: Boolean(leftTax && rightTax && leftTax !== rightTax),
      recommendedSide: leftTax && !rightTax ? 'left' : 'right',
      alwaysShow: false
    },
    {
      key: 'logisticProvider',
      label: 'ขนส่งประจำ',
      leftVal: leftCourier,
      rightVal: rightCourier,
      isConflict: Boolean(leftCourier && rightCourier && leftCourier.toLowerCase() !== rightCourier.toLowerCase()),
      recommendedSide: leftCourier && !rightCourier ? 'left' : 'right',
      alwaysShow: false
    }
  ];

  const rows = allDefs.filter((r) => r.alwaysShow || r.leftVal || r.rightVal);
  const defaultChoices = {};
  for (const r of rows) {
    if (r.leftVal && !r.rightVal) defaultChoices[r.key] = 'left';
    else if (!r.leftVal && r.rightVal) defaultChoices[r.key] = 'right';
    else defaultChoices[r.key] = r.recommendedSide || 'left';
  }

  return { rows, defaultChoices, isWebConflict };
};
