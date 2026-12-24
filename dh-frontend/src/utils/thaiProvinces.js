export const THAI_PROVINCES = [
  'กรุงเทพมหานคร',
  'กระบี่',
  'กาญจนบุรี',
  'กาฬสินธุ์',
  'กำแพงเพชร',
  'ขอนแก่น',
  'จันทบุรี',
  'ฉะเชิงเทรา',
  'ชลบุรี',
  'ชัยนาท',
  'ชัยภูมิ',
  'ชุมพร',
  'เชียงราย',
  'เชียงใหม่',
  'ตรัง',
  'ตราด',
  'ตาก',
  'นครนายก',
  'นครปฐม',
  'นครพนม',
  'นครราชสีมา',
  'นครศรีธรรมราช',
  'นครสวรรค์',
  'นนทบุรี',
  'นราธิวาส',
  'น่าน',
  'บึงกาฬ',
  'บุรีรัมย์',
  'ปทุมธานี',
  'ประจวบคีรีขันธ์',
  'ปราจีนบุรี',
  'ปัตตานี',
  'พระนครศรีอยุธยา',
  'พะเยา',
  'พังงา',
  'พัทลุง',
  'พิจิตร',
  'พิษณุโลก',
  'เพชรบุรี',
  'เพชรบูรณ์',
  'แพร่',
  'ภูเก็ต',
  'มหาสารคาม',
  'มุกดาหาร',
  'แม่ฮ่องสอน',
  'ยโสธร',
  'ยะลา',
  'ร้อยเอ็ด',
  'ระนอง',
  'ระยอง',
  'ราชบุรี',
  'ลพบุรี',
  'ลำปาง',
  'ลำพูน',
  'เลย',
  'ศรีสะเกษ',
  'สกลนคร',
  'สงขลา',
  'สตูล',
  'สมุทรปราการ',
  'สมุทรสงคราม',
  'สมุทรสาคร',
  'สระแก้ว',
  'สระบุรี',
  'สิงห์บุรี',
  'สุโขทัย',
  'สุพรรณบุรี',
  'สุราษฎร์ธานี',
  'สุรินทร์',
  'หนองคาย',
  'หนองบัวลำภู',
  'อ่างทอง',
  'อำนาจเจริญ',
  'อุดรธานี',
  'อุตรดิตถ์',
  'อุทัยธานี',
  'อุบลราชธานี'
];

export const PROVINCE_ALIASES = {
  กรุงเทพ: 'กรุงเทพมหานคร',
  'กรุงเทพฯ': 'กรุงเทพมหานคร',
  กทม: 'กรุงเทพมหานคร',
  'กทม.': 'กรุงเทพมหานคร',
  bangkok: 'กรุงเทพมหานคร',
  พัทยา: 'ชลบุรี',
  หาดใหญ่: 'สงขลา',
  หัวหิน: 'ประจวบคีรีขันธ์',
  แม่สอด: 'ตาก',
  โคราช: 'นครราชสีมา',
  อยุธยา: 'พระนครศรีอยุธยา'
};

const PROVINCE_SET = new Set(THAI_PROVINCES);
const SORTED_PROVINCES = [...THAI_PROVINCES].sort((a, b) => b.length - a.length);

export const normalizeProvinceParam = (raw = '') => {
  let decoded = String(raw || '').trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // keep raw if malformed URI
  }
  const stripped = decoded.replace(/^(?:จังหวัด|จ\.)\s*/i, '').trim();
  if (!stripped) return null;
  const lower = stripped.toLowerCase();
  if (PROVINCE_ALIASES[stripped]) return PROVINCE_ALIASES[stripped];
  if (PROVINCE_ALIASES[lower]) return PROVINCE_ALIASES[lower];
  if (PROVINCE_SET.has(stripped)) return stripped;
  return null;
};

export const extractProvinceFromAddress = (address = '') => {
  const text = String(address || '').trim();
  if (!text) return null;

  for (const prov of SORTED_PROVINCES) {
    if (text.includes(prov)) return prov;
  }

  const lower = text.toLowerCase();
  for (const [alias, canonical] of Object.entries(PROVINCE_ALIASES)) {
    if (text.includes(alias) || lower.includes(alias.toLowerCase())) {
      return canonical;
    }
  }

  if (/เขต\s*[ก-๙]+/.test(text)) {
    return 'กรุงเทพมหานคร';
  }

  return null;
};

export const extractProvinceFromPartner = (partner) => {
  if (!partner || typeof partner !== 'object') return null;
  const fromField = normalizeProvinceParam(partner.province || '');
  if (fromField) return fromField;
  return (
    extractProvinceFromAddress(partner.address || '') ||
    extractProvinceFromAddress(partner.landmarks || '') ||
    null
  );
};

export const extractDistrictFromAddress = (address = '') => {
  const text = String(address || '').trim();
  if (!text) return null;
  const match = text.match(/(?:อำเภอ|อ\.|เขต)\s*([ก-๙]+)/);
  if (match && match[1]) {
    return match[1].trim();
  }
  return null;
};

export const normalizeDistrictParam = (raw = '') => {
  let decoded = String(raw || '').trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // keep raw if malformed URI
  }
  const stripped = decoded.replace(/^(?:อำเภอ|อ\.|เขต)\s*/i, '').trim();
  return stripped || null;
};

export const extractDistrictFromPartner = (partner) => {
  if (!partner || typeof partner !== 'object') return null;
  const fromField = normalizeDistrictParam(partner.district || '');
  if (fromField) return fromField;
  return (
    extractDistrictFromAddress(partner.address || '') ||
    extractDistrictFromAddress(partner.landmarks || '') ||
    null
  );
};
