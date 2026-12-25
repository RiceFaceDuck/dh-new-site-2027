import { extractYouTubeVideoId } from './seoGuidesCatalog';

export { extractYouTubeVideoId };

export const FORBIDDEN_COMMUNITY_TERMS = ['แท้', '100%', 'ใช้ได้แน่นอน'];

export const findForbiddenCommunityTerms = (text = '') => {
  const input = String(text || '');
  if (!input) return [];
  return FORBIDDEN_COMMUNITY_TERMS.filter((term) => input.includes(term));
};

export const COMMUNITY_CATEGORIES = [
  {
    id: 'case_repair',
    label: 'เคสซ่อมจริง',
    englishLabel: 'Case / Repair Log',
    shortDesc: 'บันทึกเคสซ่อมจริง รุ่นเครื่อง อาการเสีย และจุดจบงาน',
    fields: [
      { key: 'deviceModel', label: 'รุ่นเครื่อง / บอร์ด', placeholder: 'เช่น ASUS TUF Gaming FX506LH / บอร์ด DABKXDMB8E0', required: true },
      { key: 'symptom', label: 'อาการเสียที่พบ', placeholder: 'เช่น เปิดติดภาพกระพริบตอนขยับฝาพับ จอขึ้นเส้น', required: true },
      { key: 'rootCauseFix', label: 'จุดเสีย / วิธีแก้ไข', placeholder: 'เช่น สายแพร eDP 40-Pin ถลอกตรงจุดพับ เปลี่ยนสายแพรใหม่จบงาน', required: true },
      { key: 'relatedPartTags', label: 'แท็กอะไหล่ที่เกี่ยวข้อง (คั่นด้วยลูกน้ำ)', placeholder: 'เช่น สายแพรจอ 40 Pin, หน้าจอ 15.6 144Hz', required: false, isTags: true }
    ]
  },
  {
    id: 'tech_guide',
    label: 'เทคนิคช่าง',
    englishLabel: 'Tech Guide',
    shortDesc: 'ขั้นตอนการทำงานหน้างานและข้อควรระวังสำหรับช่าง',
    fields: [
      { key: 'steps', label: 'ขั้นตอนสำคัญ', placeholder: 'เช่น 1) ถอดขั้วไฟหลักก่อน 2) วัดไฟ 3.3V/19V ที่ขั้ว eDP ก่อนเสียบจอใหม่', required: true, multiline: true },
      { key: 'cautions', label: 'ข้อควรระวัง', placeholder: 'เช่น ห้ามเสียบสายแพรจอขณะยังต่อไฟเลี้ยงหลัก อาจทำให้ชุด Backlight ช็อต', required: true, multiline: true }
    ]
  },
  {
    id: 'it_update',
    label: 'อัปเดตวงการไอที',
    englishLabel: 'IT Update',
    shortDesc: 'ข่าวสารฮาร์ดแวร์ มาตรฐานใหม่ และประเด็นสำคัญสำหรับงานซ่อม',
    fields: [
      { key: 'keyTakeaway', label: 'ประเด็นสำคัญ', placeholder: 'เช่น สรุปมาตรฐาน USB-C PD 3.1 140W บนโน้ตบุ๊ครุ่นใหม่', required: true, multiline: true },
      { key: 'sourceRef', label: 'แหล่งอ้างอิง / รุ่นที่เกี่ยวข้อง', placeholder: 'เช่น USB-IF Specification / เอกสารสเปกผู้ผลิต', required: false }
    ]
  },
  {
    id: 'new_item_review',
    label: 'รีวิวอะไหล่ / เครื่องมือ',
    englishLabel: 'New Item / Review',
    shortDesc: 'รีวิวเครื่องมือช่างหรืออะไหล่จากประสบการณ์ใช้งานจริง',
    fields: [
      { key: 'specs', label: 'สเปกสำคัญ', placeholder: 'เช่น หัวแร้งดิจิทัล 75W ทำความร้อนไว คุมอุณหภูมิ 200-450°C', required: true },
      { key: 'prosCons', label: 'จุดเด่น / ข้อจำกัด', placeholder: 'เช่น ร้อนไว จับถนัดมือ / สายไฟค่อนข้างแข็งช่วงแรก', required: true, multiline: true }
    ]
  },
  {
    id: 'part_check_qa',
    label: 'เทียบพาร์ท / ปรึกษาอาการ',
    englishLabel: 'Part Check / Q&A',
    shortDesc: 'สอบถามเทียบสเปกอะไหล่หรือขอความเห็นเคสซ่อมจากเพื่อนช่าง',
    fields: [
      { key: 'deviceModel', label: 'รุ่นเครื่อง / รหัสพาร์ตเดิม', placeholder: 'เช่น Acer Nitro 5 AN515-55 / พัดลมฝั่ง GPU', required: true },
      { key: 'questionPoint', label: 'จุดที่สงสัย / ข้อมูลพาร์ตเดิม', placeholder: 'เช่น ต้องการเช็กจำนวน Pin สายไฟ (4 Pin) และความสูงกรอบพัดลมที่ใช้แทนกันได้', required: true, multiline: true }
    ]
  }
];

export const REPORT_REASONS = [
  { id: 'spam', label: 'สแปม หรือโฆษณาแฝง' },
  { id: 'off_topic', label: 'ไม่เกี่ยวกับงานซ่อมหรือวงการไอที' },
  { id: 'inaccurate', label: 'ข้อมูลเทคนิคคลาดเคลื่อน' },
  { id: 'inappropriate', label: 'เนื้อหาหรือถ้อยคำไม่เหมาะสม' }
];

export const getCategoryMeta = (categoryId) =>
  COMMUNITY_CATEGORIES.find((c) => c.id === categoryId) || COMMUNITY_CATEGORIES[0];

export const formatRelativeThaiDate = (isoString) => {
  if (!isoString) return 'เมื่อสักครู่';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'เมื่อสักครู่';
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชั่วโมงที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return date.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};
