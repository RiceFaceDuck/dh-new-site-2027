/**
 * 🔍 SEO & AI Search (GEO) Server Handlers (Cloud Functions v2 — asia-southeast1)
 * - serveSitemap: Dynamic XML sitemap built from pre-aggregated catalog bundles (3 reads on cache miss).
 * - seoRender: Unified HTML shell injector for public routes (/providers, /store/:id, /product/:id, /categories, /category/:type, /hardware-scanner).
 *   Serves identical semantic HTML + JSON-LD to both bots and human browsers (zero cloaking, CDN-cacheable).
 */

const { onRequest } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const {
  MIN_SITEMAP_BRAND_ITEMS,
  BRAND_CATALOG,
  normalizeBrandParam,
  matchesProductBrand,
  buildBrandCategorySeoContent
} = require("./seoBrandCatalog");
const { SEO_GUIDES, getGuideBySlug } = require("./seoGuidesCatalog");

const SITE_URL = "https://dh-servicehub.com";
const DEFAULT_OG_IMAGE = `${SITE_URL}/logo.png`;
const MAX_SITEMAP_URLS = 45000;
const SITEMAP_TTL_MS = 30 * 60 * 1000;
const MERCHANT_FEED_TTL_MS = 30 * 60 * 1000;
const RSS_FEED_TTL_MS = 30 * 60 * 1000;
const MERCHANT_TITLE_MAX_LEN = 150;
const MERCHANT_DESC_MAX_LEN = 4500;
const MERCHANT_BRAND_MAX_LEN = 70;
const SHELL_TTL_MS = 60 * 1000;
const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000;
const ROUTE_CACHE_MAX_SIZE = 500;

const GOOGLE_PRODUCT_CATEGORIES = {
  panel: "284",
  keyboard: "283",
  adapter: "277",
  switching: "277",
  cooling: "300",
  cable: "259",
  hinge: "281",
  "built in audio": "281",
  "อุปกรณ์เสริม": "281",
  other: "281"
};

const MERCHANT_CATEGORY_PREFIXES = {
  panel: "หน้าจอโน๊ตบุ๊ค",
  keyboard: "คีย์บอร์ดโน๊ตบุ๊ค",
  adapter: "สายชาร์จโน๊ตบุ๊ค",
  switching: "อะแดปเตอร์",
  cooling: "พัดลมโน๊ตบุ๊ค",
  cable: "สายแพรโน๊ตบุ๊ค",
  hinge: "บานพับโน๊ตบุ๊ค",
  "built in audio": "ลำโพงโน๊ตบุ๊ค"
};

const BATTERY_EXCLUSION_RE = /(?:battery|แบตเตอรี่|แบต\b|batt\b|^bat)/i;
const FORBIDDEN_COPY_RE = /(?:แท้|ใช้ได้แน่นอน|100%)/gi;
const XML_CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

const ALLOWED_SHELL_HOSTS = new Set([
  "dh-servicehub.com",
  "www.dh-servicehub.com",
  "dh-notebook-frontend.web.app",
  "dh-notebook-frontend.firebaseapp.com"
]);

const CATEGORY_ALIASES = {
  fan: "cooling",
  "พัดลม": "cooling",
  speaker: "built in audio",
  speakers: "built in audio",
  "ลำโพง": "built in audio",
  audio: "built in audio",
  screen: "panel",
  "หน้าจอ": "panel"
};

const CATEGORY_THAI_LABELS = {
  panel: "หน้าจอโน๊ตบุ๊ค (LCD/LED)",
  keyboard: "คีย์บอร์ดโน๊ตบุ๊ค",
  adapter: "สายชาร์จและอะแดปเตอร์โน๊ตบุ๊ค",
  cooling: "พัดลมระบายความร้อนโน๊ตบุ๊ค",
  cable: "สายแพรจอและสายเคเบิลโน๊ตบุ๊ค",
  hinge: "บานพับหน้าจอโน๊ตบุ๊ค",
  "built in audio": "ลำโพงโน๊ตบุ๊ค",
  switching: "อะแดปเตอร์และพาวเวอร์ซัพพลาย",
  "อุปกรณ์เสริม": "อุปกรณ์เสริมโน๊ตบุ๊คและเครื่องมือช่าง",
  other: "อะไหล่โน๊ตบุ๊คอื่นๆ"
};

const INFO_HELP_SLUGS = [
  "register-service",
  "advertising",
  "after-sales",
  "service-terms",
  "help-center",
  "about-dh"
];

const INFO_HELP_FALLBACKS = {
  "register-service": {
    title: "สมัครเป็นร้านซ่อมคอมพาร์ทเนอร์ | DH-Servicehub",
    summary: "แนวทางการสมัครเป็นร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คพาร์ทเนอร์บน DH-Servicehub เพื่อเพิ่มโอกาสรับลูกค้าในพื้นที่ของคุณ"
  },
  advertising: {
    title: "โปรโมทร้านซ่อมและบริการบนแพลตฟอร์ม | DH-Servicehub",
    summary: "ข้อมูลการลงประชาสัมพันธ์ร้านซ่อมคอมพิวเตอร์ โน๊ตบุ๊ค และสินค้าอะไหล่บน DH-Servicehub"
  },
  "after-sales": {
    title: "นโยบายการรับประกันและบริการหลังการขาย | DH-Servicehub",
    summary: "รายละเอียดเงื่อนไขการรับประกันอะไหล่โน๊ตบุ๊ค การเคลม เปลี่ยน และคืนสินค้าของ DH Notebook"
  },
  "service-terms": {
    title: "ข้อกำหนดและเงื่อนไขการใช้บริการ | DH-Servicehub",
    summary: "ข้อกำหนดการใช้งานแพลตฟอร์มค้นหาร้านซ่อมคอมและสั่งซื้ออะไหล่โน๊ตบุ๊ค DH-Servicehub"
  },
  "help-center": {
    title: "ศูนย์ช่วยเหลือและคำถามที่พบบ่อย | DH-Servicehub",
    summary: "คู่มือการสั่งซื้ออะไหล่โน๊ตบุ๊ค การเช็ครุ่นเครื่อง และการติดต่อร้านซ่อมคอมใกล้บ้าน"
  },
  "about-dh": {
    title: "เกี่ยวกับ DH Notebook & DH-Servicehub | DH-Servicehub",
    summary: "รู้จัก DH Notebook ศูนย์รวมอะไหล่โน๊ตบุ๊คครบวงจรและเครือข่ายร้านซ่อมคอมพิวเตอร์ทั่วประเทศไทย"
  }
};

const resolveCategoryAlias = (rawType = "") => {
  const normalized = String(rawType || "").trim().toLowerCase();
  return CATEGORY_ALIASES[normalized] || normalized;
};

const getCategoryThaiLabel = (rawType = "") => {
  const canonical = resolveCategoryAlias(rawType);
  return CATEGORY_THAI_LABELS[canonical] || String(rawType || "").trim() || "อะไหล่โน๊ตบุ๊ค";
};

const stripHtmlTags = (str = "") =>
  String(str || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const THAI_PROVINCES = [
  "กรุงเทพมหานคร", "กระบี่", "กาญจนบุรี", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น",
  "จันทบุรี", "ฉะเชิงเทรา", "ชลบุรี", "ชัยนาท", "ชัยภูมิ", "ชุมพร",
  "เชียงราย", "เชียงใหม่", "ตรัง", "ตราด", "ตาก", "นครนายก",
  "นครปฐม", "นครพนม", "นครราชสีมา", "นครศรีธรรมราช", "นครสวรรค์", "นนทบุรี",
  "นราธิวาส", "น่าน", "บึงกาฬ", "บุรีรัมย์", "ปทุมธานี", "ประจวบคีรีขันธ์",
  "ปราจีนบุรี", "ปัตตานี", "พระนครศรีอยุธยา", "พะเยา", "พังงา", "พัทลุง",
  "พิจิตร", "พิษณุโลก", "เพชรบุรี", "เพชรบูรณ์", "แพร่", "ภูเก็ต",
  "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน", "ยโสธร", "ยะลา", "ร้อยเอ็ด",
  "ระนอง", "ระยอง", "ราชบุรี", "ลพบุรี", "ลำปาง", "ลำพูน",
  "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล", "สมุทรปราการ",
  "สมุทรสงคราม", "สมุทรสาคร", "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุโขทัย",
  "สุพรรณบุรี", "สุราษฎร์ธานี", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อ่างทอง",
  "อำนาจเจริญ", "อุดรธานี", "อุตรดิตถ์", "อุทัยธานี", "อุบลราชธานี"
];

const PROVINCE_ALIASES = {
  "กรุงเทพ": "กรุงเทพมหานคร",
  "กรุงเทพฯ": "กรุงเทพมหานคร",
  "กทม": "กรุงเทพมหานคร",
  "กทม.": "กรุงเทพมหานคร",
  bangkok: "กรุงเทพมหานคร",
  "พัทยา": "ชลบุรี",
  "หาดใหญ่": "สงขลา",
  "หัวหิน": "ประจวบคีรีขันธ์",
  "แม่สอด": "ตาก",
  "โคราช": "นครราชสีมา",
  "อยุธยา": "พระนครศรีอยุธยา"
};

const PROVINCE_SET = new Set(THAI_PROVINCES);
const SORTED_PROVINCES = [...THAI_PROVINCES].sort((a, b) => b.length - a.length);

const normalizeProvinceParam = (raw = "") => {
  let decoded = String(raw || "").trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // keep raw if malformed URI
  }
  const stripped = decoded.replace(/^(?:จังหวัด|จ\.)\s*/i, "").trim();
  if (!stripped) return null;
  const lower = stripped.toLowerCase();
  if (PROVINCE_ALIASES[stripped]) return PROVINCE_ALIASES[stripped];
  if (PROVINCE_ALIASES[lower]) return PROVINCE_ALIASES[lower];
  if (PROVINCE_SET.has(stripped)) return stripped;
  return null;
};

const extractProvinceFromAddress = (address = "") => {
  const text = String(address || "").trim();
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
    return "กรุงเทพมหานคร";
  }
  return null;
};

const extractProvinceFromPartner = (partner) => {
  if (!partner || typeof partner !== "object") return null;
  const fromField = normalizeProvinceParam(partner.province || "");
  if (fromField) return fromField;
  return (
    extractProvinceFromAddress(partner.address || "") ||
    extractProvinceFromAddress(partner.landmarks || "") ||
    null
  );
};

const MIN_SITEMAP_DISTRICT_SHOPS = 2;

const extractDistrictFromAddress = (address = "") => {
  const text = String(address || "").trim();
  if (!text) return null;
  const match = text.match(/(?:อำเภอ|อ\.|เขต)\s*([ก-๙]+)/);
  return match && match[1] ? match[1].trim() : null;
};

const normalizeDistrictParam = (raw = "") => {
  let decoded = String(raw || "").trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // keep raw if malformed URI
  }
  const stripped = decoded.replace(/^(?:อำเภอ|อ\.|เขต)\s*/i, "").trim();
  return stripped || null;
};

const extractDistrictFromPartner = (partner) => {
  if (!partner || typeof partner !== "object") return null;
  const fromField = normalizeDistrictParam(partner.district || "");
  if (fromField) return fromField;
  return (
    extractDistrictFromAddress(partner.address || "") ||
    extractDistrictFromAddress(partner.landmarks || "") ||
    null
  );
};

const sortPartnersByCreditDesc = (partners = []) =>
  [...(Array.isArray(partners) ? partners : [])].sort((a, b) => {
    const aHas = Number(a?.points || 0) > 0;
    const bHas = Number(b?.points || 0) > 0;
    if (aHas !== bHas) return aHas ? -1 : 1;
    return Number(b?.points || 0) - Number(a?.points || 0);
  });

const buildPostalAddress = (partner) => {
  if (!partner || !partner.address) return undefined;
  const district = extractDistrictFromAddress(partner.address);
  const province = extractProvinceFromPartner(partner);
  return {
    "@type": "PostalAddress",
    streetAddress: partner.address,
    ...(district ? { addressLocality: district } : {}),
    ...(province ? { addressRegion: province } : {}),
    addressCountry: "TH"
  };
};

let sitemapCache = { xml: null, expiresAt: 0 };
let merchantFeedCache = { xml: null, expiresAt: 0 };
let rssFeedCache = { xml: null, expiresAt: 0 };
let shellCache = { html: null, expiresAt: 0 };
const routeDataCache = new Map();

const extractYouTubeVideoId = (rawUrl = "") => {
  const input = String(rawUrl || "").trim();
  if (!input) return null;
  try {
    const parsed = new URL(input);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    let candidate = "";
    if (host === "youtu.be") {
      candidate = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        candidate = parsed.searchParams.get("v") || "";
      } else if (parsed.pathname.startsWith("/embed/")) {
        candidate = parsed.pathname.slice("/embed/".length).split("/")[0] || "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        candidate = parsed.pathname.slice("/shorts/".length).split("/")[0] || "";
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
};

const normalizePublishedGuides = (items) => {
  if (!Array.isArray(items) || items.length === 0) return SEO_GUIDES;
  const published = items
    .filter((g) => g && g.slug && g.title && g.status !== "draft")
    .map((g) => ({
      ...g,
      slug: String(g.slug).trim().toLowerCase(),
      shortTitle: g.shortTitle || g.title,
      diagnosticTable: Array.isArray(g.diagnosticTable) ? g.diagnosticTable : [],
      steps: Array.isArray(g.steps) ? g.steps : [],
      faqs: Array.isArray(g.faqs) ? g.faqs : [],
      relatedCategoryPath: g.relatedCategoryPath || "/categories",
      relatedCategoryLabel: g.relatedCategoryLabel || "เลือกดูอะไหล่ทั้งหมด"
    }));
  return published.length > 0 ? published : SEO_GUIDES;
};

const COMMUNITY_CATEGORY_LABELS = {
  case_repair: "เคสซ่อมจริง",
  tech_guide: "เทคนิคช่าง",
  it_update: "อัปเดตวงการไอที",
  new_item_review: "รีวิวอะไหล่ / เครื่องมือ",
  part_check_qa: "เทียบพาร์ท / ปรึกษาอาการ"
};

const toIsoStringSafe = (ts) => {
  if (!ts) return "";
  if (typeof ts === "object" && typeof ts.toDate === "function") {
    return ts.toDate().toISOString();
  }
  if (ts instanceof Date) return ts.toISOString();
  if (typeof ts === "string") return ts;
  if (typeof ts === "number") return new Date(ts).toISOString();
  return "";
};

const normalizePublishedCommunityPosts = (items) => {
  if (!Array.isArray(items) || items.length === 0) return [];
  return items
    .filter((p) => p && p.id && p.title && p.status === "published")
    .map((p) => ({
      ...p,
      id: String(p.id).trim(),
      categoryId: p.categoryId || "case_repair",
      categoryLabel: COMMUNITY_CATEGORY_LABELS[p.categoryId] || "ชุมชนช่าง",
      title: stripXmlControlChars(String(p.title || "")).trim(),
      summary: stripXmlControlChars(String(p.summary || "")).trim(),
      images: Array.isArray(p.images) ? p.images : [],
      youtubeUrl: String(p.youtubeUrl || "").trim(),
      authorName: String(p.authorName || "ช่างพาร์ทเนอร์").trim(),
      authorPartnerId: String(p.authorPartnerId || "").trim(),
      structuredData: p.structuredData && typeof p.structuredData === "object" ? p.structuredData : {},
      createdAtIso: toIsoStringSafe(p.createdAt) || "",
      updatedAtIso: toIsoStringSafe(p.updatedAt) || toIsoStringSafe(p.createdAt) || ""
    }));
};

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escapeXml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const safeJsonLd = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");

const buildCanonical = (pathname = "/", siteUrl = SITE_URL) => {
  const clean = String(pathname || "/").split("?")[0].split("#")[0].trim();
  const normalized = clean.startsWith("/") ? clean : `/${clean}`;
  if (normalized === "/") return `${siteUrl}/`;
  return `${siteUrl}${normalized.replace(/\/+$/, "")}`;
};

const getBreadcrumbJsonLd = (items = [], siteUrl = SITE_URL) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    name: item.name,
    item: buildCanonical(item.path, siteUrl)
  }))
});

const formatLastModDate = (ts) => {
  if (ts === null || ts === undefined || ts === "") return null;
  let d = null;
  if (typeof ts === "object" && typeof ts.toDate === "function") {
    d = ts.toDate();
  } else if (ts instanceof Date) {
    d = ts;
  } else if (typeof ts === "number" || typeof ts === "string") {
    d = new Date(ts);
  }
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
  const year = d.getUTCFullYear();
  if (year < 2020 || year > 2100) return null;
  return d.toISOString().slice(0, 10);
};

const pickLatestDate = (...dates) => {
  const valid = dates.filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (valid.length === 0) return null;
  return valid.sort().at(-1);
};

/**
 * Pure builder for sitemap.xml from pre-aggregated bundle arrays.
 */
const buildSitemapXml = ({ partners = [], categories = [], products = [], guides = SEO_GUIDES, communityPosts = [], siteUrl = SITE_URL, lastmods = {} } = {}) => {
  const seen = new Set();
  const entries = [];

  const partnersLastMod = formatLastModDate(lastmods.partners);
  const categoriesLastMod = formatLastModDate(lastmods.categories);
  const productsLastMod = formatLastModDate(lastmods.products);
  const guidesLastMod = formatLastModDate(lastmods.guides);
  const communityLastMod = formatLastModDate(lastmods.community);
  const siteLastMod = formatLastModDate(lastmods.site) || pickLatestDate(partnersLastMod, categoriesLastMod, productsLastMod, guidesLastMod, communityLastMod);

  const addUrl = (path, priority = "0.7", changefreq = "weekly", lastmod = null) => {
    if (entries.length >= MAX_SITEMAP_URLS) return;
    const loc = buildCanonical(path, siteUrl);
    if (seen.has(loc)) return;
    seen.add(loc);
    const lastmodTag = lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : "";
    entries.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodTag}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
    );
  };

  addUrl("/", "1.0", "daily", siteLastMod);
  addUrl("/providers", "0.9", "daily", partnersLastMod || siteLastMod);
  addUrl("/categories", "0.9", "weekly", categoriesLastMod || siteLastMod);
  addUrl("/guides", "0.85", "weekly", guidesLastMod || siteLastMod);
  addUrl("/community", "0.85", "daily", communityLastMod || siteLastMod);
  addUrl("/promotions", "0.6", "weekly", siteLastMod);
  addUrl("/hardware-scanner", "0.8", "monthly", siteLastMod);

  const activeGuides = normalizePublishedGuides(guides);
  activeGuides.forEach((g) => {
    addUrl(`/guides/${encodeURIComponent(g.slug)}`, "0.8", "monthly", g.updatedAt || guidesLastMod || siteLastMod);
  });

  normalizePublishedCommunityPosts(communityPosts).forEach((p) => {
    const postMod = formatLastModDate(p.updatedAtIso || p.createdAtIso) || communityLastMod || siteLastMod;
    addUrl(`/community/${encodeURIComponent(p.id)}`, "0.72", "weekly", postMod);
  });

  const activeProvinces = new Set();
  const districtCounts = new Map();
  sortPartnersByCreditDesc(partners).forEach((p) => {
    const pid = p && (p.id || p.partnerId);
    const hasName = Boolean(p && (p.storeName || p.partnerName));
    if (pid && hasName && p.isActive !== false) {
      const storePriority = Number(p.points || 0) > 0 ? "0.8" : "0.6";
      addUrl(`/store/${encodeURIComponent(String(pid))}`, storePriority, "weekly", partnersLastMod || siteLastMod);
      const prov = extractProvinceFromPartner(p);
      if (prov) {
        activeProvinces.add(prov);
        const dist = extractDistrictFromPartner(p);
        if (dist) {
          const distKey = `${prov}|||${dist}`;
          districtCounts.set(distKey, (districtCounts.get(distKey) || 0) + 1);
        }
      }
    }
  });

  Array.from(activeProvinces).forEach((prov) => {
    addUrl(`/providers/province/${encodeURIComponent(prov)}`, "0.85", "weekly", partnersLastMod || siteLastMod);
  });

  districtCounts.forEach((count, distKey) => {
    if (count >= MIN_SITEMAP_DISTRICT_SHOPS) {
      const [prov, dist] = distKey.split("|||");
      addUrl(
        `/providers/province/${encodeURIComponent(prov)}/${encodeURIComponent(dist)}`,
        "0.8",
        "weekly",
        partnersLastMod || siteLastMod
      );
    }
  });

  (Array.isArray(categories) ? categories : []).forEach((c) => {
    const rawType = c && (c.type || c.name);
    if (rawType) {
      const canonicalType = resolveCategoryAlias(rawType);
      if (canonicalType) {
        addUrl(`/category/${encodeURIComponent(canonicalType)}`, "0.8", "weekly", categoriesLastMod || siteLastMod);
      }
    }
  });

  INFO_HELP_SLUGS.forEach((slug) => {
    addUrl(`/info/${encodeURIComponent(slug)}`, "0.7", "monthly", siteLastMod);
  });

  const brandCatCounts = new Map();
  (Array.isArray(products) ? products : []).forEach((prod) => {
    const pid = prod && (prod.sku || prod.id);
    if (pid && prod.isActive !== false) {
      addUrl(`/product/${encodeURIComponent(String(pid))}`, "0.7", "weekly", productsLastMod || siteLastMod);
      if (!isBatteryProduct(prod)) {
        const canonicalCat = resolveCategoryAlias(prod.category || "");
        if (canonicalCat && !BATTERY_EXCLUSION_RE.test(canonicalCat)) {
          for (const brandEntry of BRAND_CATALOG) {
            if (matchesProductBrand(prod, brandEntry.slug)) {
              const pairKey = `${canonicalCat}|||${brandEntry.slug}`;
              brandCatCounts.set(pairKey, (brandCatCounts.get(pairKey) || 0) + 1);
              break;
            }
          }
        }
      }
    }
  });

  brandCatCounts.forEach((count, pairKey) => {
    if (count >= MIN_SITEMAP_BRAND_ITEMS) {
      const [catSlug, brandSlug] = pairKey.split("|||");
      addUrl(
        `/category/${encodeURIComponent(catSlug)}/${encodeURIComponent(brandSlug)}`,
        "0.78",
        "weekly",
        productsLastMod || siteLastMod
      );
    }
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
};

const stripXmlControlChars = (value = "") =>
  String(value || "").replace(XML_CONTROL_CHAR_RE, "");

const sanitizeMerchantText = (value = "") =>
  stripHtmlTags(stripXmlControlChars(value))
    .replace(FORBIDDEN_COPY_RE, " ")
    .replace(/\s+/g, " ")
    .trim();

const truncateAtWordBoundary = (text = "", maxLen = MERCHANT_TITLE_MAX_LEN) => {
  const clean = String(text || "").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[\s,|/-]+$/g, "").trim();
};

const sanitizeMerchantBrand = (rawBrand = "") => {
  let clean = stripXmlControlChars(rawBrand)
    .replace(/^\(+/, "")
    .replace(/^(?:ยี่ห้อ\s*:\s*)/i, "")
    .replace(/\s*ผู้ผลิต\s*:.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || /^(?:n\/a|na|none|null|generic|-)$/i.test(clean)) {
    return "OEM";
  }
  return truncateAtWordBoundary(clean, MERCHANT_BRAND_MAX_LEN) || "OEM";
};

const isBatteryProduct = (prod) => {
  if (!prod || typeof prod !== "object") return false;
  return BATTERY_EXCLUSION_RE.test(`${prod.sku || ""} ${prod.name || ""} ${prod.category || ""}`);
};

/**
 * Pure builder for Google Merchant Center RSS 2.0 XML product feed (/merchant-feed.xml).
 */
const buildMerchantFeedXml = ({ products = [], siteUrl = SITE_URL } = {}) => {
  const seen = new Set();
  const itemsXml = [];

  (Array.isArray(products) ? products : []).forEach((prod) => {
    if (!prod || prod.isActive === false || isBatteryProduct(prod)) return;
    const sku = stripXmlControlChars(prod.sku || prod.id || "").trim().toUpperCase();
    if (!sku || seen.has(sku)) return;

    const cleanName = sanitizeMerchantText(prod.name || prod.productName || "");
    const price = Number(prod.retailPrice ?? prod.price ?? 0);
    const imageUrl = stripXmlControlChars(
      prod.imageUrl || (Array.isArray(prod.images) && prod.images[0]) || ""
    ).trim();
    if (!cleanName || !(Number.isFinite(price) && price > 0) || !/^https?:\/\//i.test(imageUrl)) {
      return;
    }

    seen.add(sku);
    const canonicalCat = resolveCategoryAlias(prod.category || "other");
    const thaiCatLabel = sanitizeMerchantText(getCategoryThaiLabel(canonicalCat));
    const googleCatId = GOOGLE_PRODUCT_CATEGORIES[canonicalCat] || "281";
    const prefix = MERCHANT_CATEGORY_PREFIXES[canonicalCat] || "";
    const coreKeyword = prefix ? prefix.replace("โน๊ตบุ๊ค", "") : "";
    const rawTitle =
      prefix && coreKeyword && !cleanName.includes(coreKeyword)
        ? `${prefix} ${cleanName}`
        : cleanName;

    const title = truncateAtWordBoundary(rawTitle, MERCHANT_TITLE_MAX_LEN);
    const description = truncateAtWordBoundary(
      `${cleanName} | หมวดหมู่: ${thaiCatLabel} | รหัสสินค้า: ${sku} | อะไหล่โน๊ตบุ๊คจาก DH-Servicehub จัดส่งทั่วประเทศไทย`,
      MERCHANT_DESC_MAX_LEN
    );
    const link = buildCanonical(`/product/${encodeURIComponent(sku)}`, siteUrl);
    const availability = Number(prod.stockQuantity ?? prod.qty ?? 0) > 0 ? "in_stock" : "out_of_stock";
    const priceStr = `${price.toFixed(2)} THB`;
    const brand = sanitizeMerchantBrand(prod.brand);
    const mpn = truncateAtWordBoundary(stripXmlControlChars(prod.partNumber || prod.model || sku).trim(), 70) || sku;
    const priceTier = price < 500 ? "under_500" : price <= 1500 ? "500_to_1500" : "over_1500";
    const catLabel = truncateAtWordBoundary(thaiCatLabel, 100);

    itemsXml.push(
      [
        "    <item>",
        `      <g:id>${escapeXml(sku)}</g:id>`,
        `      <g:title>${escapeXml(title)}</g:title>`,
        `      <g:description>${escapeXml(description)}</g:description>`,
        `      <g:link>${escapeXml(link)}</g:link>`,
        `      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`,
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${escapeXml(priceStr)}</g:price>`,
        "      <g:condition>new</g:condition>",
        `      <g:brand>${escapeXml(brand)}</g:brand>`,
        "      <g:identifier_exists>no</g:identifier_exists>",
        `      <g:mpn>${escapeXml(mpn)}</g:mpn>`,
        `      <g:custom_label_0>${escapeXml(catLabel)}</g:custom_label_0>`,
        `      <g:custom_label_1>${priceTier}</g:custom_label_1>`,
        `      <g:google_product_category>${escapeXml(googleCatId)}</g:google_product_category>`,
        `      <g:product_type>${escapeXml(`อะไหล่โน๊ตบุ๊ค > ${thaiCatLabel}`)}</g:product_type>`,
        "    </item>"
      ].join("\n")
    );
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>DH-Servicehub (DH Notebook) Product Feed</title>",
    `    <link>${escapeXml(siteUrl)}</link>`,
    "    <description>อะไหล่โน๊ตบุ๊คคุณภาพจาก DH-Servicehub จัดส่งทั่วประเทศไทย</description>",
    itemsXml.join("\n"),
    "  </channel>",
    "</rss>",
    ""
  ].join("\n");
};

const toRfc2822Date = (rawDate) => {
  const d = rawDate ? new Date(rawDate) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toUTCString();
  return d.toUTCString();
};

/**
 * Pure builder for Official Guides RSS 2.0 feed (/rss.xml).
 */
const buildRssFeedXml = ({ guides = SEO_GUIDES, communityPosts = [], siteUrl = SITE_URL } = {}) => {
  const activeGuides = normalizePublishedGuides(guides).map((g) => ({
    link: buildCanonical(`/guides/${encodeURIComponent(g.slug)}`, siteUrl),
    title: stripXmlControlChars(g.title || ""),
    desc: stripXmlControlChars([g.description, g.directAnswer].filter(Boolean).join(" — ")).trim(),
    category: stripXmlControlChars(g.categoryLabel || "คู่มือโน๊ตบุ๊ค"),
    sortDate: String(g.updatedAt || ""),
    pubDate: toRfc2822Date(g.updatedAt)
  }));

  const activePosts = normalizePublishedCommunityPosts(communityPosts)
    .slice(0, 20)
    .map((p) => ({
      link: buildCanonical(`/community/${encodeURIComponent(p.id)}`, siteUrl),
      title: p.title,
      desc: p.summary.slice(0, 300),
      category: `ชุมชนช่าง · ${p.categoryLabel}`,
      sortDate: String(p.createdAtIso || ""),
      pubDate: toRfc2822Date(p.createdAtIso)
    }));

  const mergedEntries = [...activeGuides, ...activePosts].sort((a, b) =>
    b.sortDate.localeCompare(a.sortDate)
  );
  const guidesUrl = buildCanonical("/guides", siteUrl);
  const rssSelfUrl = buildCanonical("/rss.xml", siteUrl);
  const latestDate = mergedEntries[0]?.sortDate || new Date().toISOString().slice(0, 10);

  const itemsXml = mergedEntries.map((entry) => [
    "    <item>",
    `      <title>${escapeXml(entry.title)}</title>`,
    `      <link>${escapeXml(entry.link)}</link>`,
    `      <guid isPermaLink="true">${escapeXml(entry.link)}</guid>`,
    `      <pubDate>${escapeXml(entry.pubDate)}</pubDate>`,
    `      <category>${escapeXml(entry.category)}</category>`,
    `      <description>${escapeXml(entry.desc)}</description>`,
    "    </item>"
  ].join("\n"));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>DH-Servicehub Official Guides | คู่มือเช็กอาการเสียและอะไหล่โน๊ตบุ๊ค</title>",
    `    <link>${escapeXml(guidesUrl)}</link>`,
    `    <atom:link href="${escapeXml(rssSelfUrl)}" rel="self" type="application/rss+xml" />`,
    "    <description>รวมคู่มือเช็กอาการเสียโน๊ตบุ๊ค วิธีดูรหัสหน้าจอ สายชาร์จ คีย์บอร์ด พัดลม และบานพับ โดยทีมงาน DH Notebook</description>",
    "    <language>th</language>",
    `    <lastBuildDate>${escapeXml(toRfc2822Date(latestDate))}</lastBuildDate>`,
    itemsXml.join("\n"),
    "  </channel>",
    "</rss>",
    ""
  ].join("\n");
};

/**
 * Pure builder producing head metadata, JSON-LD, and semantic #root HTML for a given pathname.
 */
const buildPageSeoPayload = (pathname = "/", data = {}, siteUrl = SITE_URL) => {
  const rawClean = String(pathname || "/").split("?")[0].split("#")[0];
  const cleanPath = rawClean.length > 1 ? rawClean.replace(/\/+$/, "") : (rawClean || "/");

  if (cleanPath === "/" || cleanPath === "") {
    const title = "DH-Servicehub (DH Notebook) | รวมร้านซ่อมคอม โน๊ตบุ๊คใกล้ฉัน และอะไหล่โน๊ตบุ๊คครบวงจร";
    const description =
      "DH-Servicehub (DH Notebook) ศูนย์รวมร้านซ่อมคอมพิวเตอร์-โน๊ตบุ๊คใกล้คุณทั่วไทย ค้นหาร้านซ่อมบอร์ด เปลี่ยนจอ MacBook และคลังอะไหล่โน๊ตบุ๊คคุณภาพ หน้าจอ คีย์บอร์ด สายชาร์จ พัดลม จัดส่งทั่วประเทศ";
    const canonical = buildCanonical("/", siteUrl);

    const homeFaqs = [
      {
        question: "หาร้านซ่อมคอมหรือร้านซ่อมโน๊ตบุ๊คใกล้ฉันบน DH-Servicehub ได้อย่างไร?",
        answer: "เข้าหน้าค้นหาช่าง (/providers) แล้วกดปุ่ม \"เรียงตามร้านใกล้ฉัน\" เพื่อใช้พิกัด GPS เรียงร้านซ่อมคอมและโน๊ตบุ๊คพาร์ทเนอร์ที่ใกล้ที่สุด พร้อมกรองตามอาการเสียได้ทันที"
      },
      {
        question: "ไม่รู้รุ่นอะไหล่โน๊ตบุ๊คที่ต้องใช้ จะเช็คยังไง?",
        answer: "สามารถใช้โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊คฟรีที่หน้า /hardware-scanner เพื่อตรวจสอบรุ่นเครื่องและสเปค หรือทัก LINE OA @dhnotebook เพื่อส่งรูปให้ทีมช่างช่วยเทียบอะไหล่ที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้"
      },
      {
        question: "DH Notebook มีอะไหล่โน๊ตบุ๊คประเภทไหนบ้าง?",
        answer: "มีอะไหล่โน๊ตบุ๊คครบวงจร เช่น หน้าจอโน๊ตบุ๊ค คีย์บอร์ด สายชาร์จ อะแดปเตอร์ พัดลมระบายความร้อน บานพับ สายแพรจอ และลำโพง พร้อมจัดส่งทั่วประเทศไทย"
      },
      {
        question: "ร้านซ่อมคอมพาร์ทเนอร์ใน DH-Servicehub ติดต่อโดยตรงได้ไหม?",
        answer: "ติดต่อได้โดยตรงทุกร้าน ในหน้าโปรไฟล์ร้านค้า (/store/:id) มีเบอร์โทรศัพท์ ปุ่มเปิด Google Maps, LINE และ Messenger ของร้านนั้นๆ ครบถ้วน"
      }
    ];

    const fallbackCategories = ["panel", "keyboard", "adapter", "cooling", "cable", "hinge", "built in audio"];
    const catSet = new Set();
    (Array.isArray(data.categories) ? data.categories : []).forEach((c) => {
      const raw = c && (c.type || c.name);
      if (!raw || BATTERY_EXCLUSION_RE.test(String(raw))) return;
      const canonicalCat = resolveCategoryAlias(raw);
      if (canonicalCat && !BATTERY_EXCLUSION_RE.test(canonicalCat)) catSet.add(canonicalCat);
    });
    if (catSet.size === 0) {
      fallbackCategories.forEach((c) => catSet.add(c));
    }
    const categoryLinksHtml = Array.from(catSet)
      .map((cat) => `<li><a href="/category/${encodeURIComponent(cat)}">${escapeHtml(getCategoryThaiLabel(cat))}</a></li>`)
      .join("");

    const provinceCounts = new Map();
    (Array.isArray(data.partners) ? data.partners : []).forEach((p) => {
      if (!p || p.isActive === false || Number(p.points || 0) <= 0) return;
      const prov = extractProvinceFromPartner(p);
      if (prov) provinceCounts.set(prov, (provinceCounts.get(prov) || 0) + 1);
    });
    const provinceLinksHtml = provinceCounts.size > 0
      ? `<section><h2>ร้านซ่อมคอมและโน๊ตบุ๊คตามจังหวัด</h2><ul>${Array.from(provinceCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 20)
          .map(([prov, count]) => `<li><a href="/providers/province/${encodeURIComponent(prov)}">ร้านซ่อมคอม จ.${escapeHtml(prov)} (${count})</a></li>`)
          .join("")}</ul></section>`
      : "";

    const semanticHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif">`,
      `<h1>DH-Servicehub (DH Notebook) — ศูนย์รวมร้านซ่อมคอม โน๊ตบุ๊คใกล้ฉัน และอะไหล่โน๊ตบุ๊คครบวงจร</h1>`,
      `<p>${escapeHtml(description)}</p>`,
      `<section><h2>บริการหลัก 2 ด้านของ DH-Servicehub</h2><ul>`,
      `<li><a href="/providers">ค้นหาร้านซ่อมคอมและโน๊ตบุ๊คใกล้ฉันทั่วไทย (/providers)</a> — เรียงตามพิกัด GPS และกรองตามอาการเสีย</li>`,
      `<li><a href="/categories">สั่งซื้ออะไหล่โน๊ตบุ๊คที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้ (/categories)</a> — หน้าจอ คีย์บอร์ด สายชาร์จ พัดลม บานพับ สายแพร ลำโพง</li>`,
      `<li><a href="/hardware-scanner">โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊คฟรี (/hardware-scanner)</a> — ช่วยเช็กรหัสหน้าจอและรุ่นเครื่องก่อนสั่งซื้อ</li>`,
      `</ul></section>`,
      `<section><h2>หมวดหมู่อะไหล่โน๊ตบุ๊คยอดนิยม</h2><ul>${categoryLinksHtml}</ul></section>`,
      provinceLinksHtml,
      `<p><a href="/guides">คู่มือเช็กอาการเสียและวิธีเทียบอะไหล่</a> · <a href="/info/help-center">ศูนย์ช่วยเหลือ</a> · <a href="/info/after-sales">นโยบายรับประกัน</a> · <a href="/info/about-dh">เกี่ยวกับ DH Notebook</a></p>`,
      `</main>`
    ].filter(Boolean).join("");

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "DH Notebook (DH-Servicehub)",
          alternateName: ["DH Notebook", "DH-Servicehub"],
          url: canonical,
          logo: DEFAULT_OG_IMAGE,
          description: "ศูนย์รวมร้านซ่อมคอมพิวเตอร์-โน๊ตบุ๊คทั่วไทย และคลังอะไหล่โน๊ตบุ๊คคุณภาพครบวงจร",
          areaServed: { "@type": "Country", name: "Thailand" },
          sameAs: [
            "https://www.dhnotebook.com/",
            "https://www.facebook.com/dhnotebookonlineshop",
            "https://line.me/R/ti/p/@dhnotebook",
            "https://m.me/dhnotebook"
          ]
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "DH-Servicehub (DH Notebook)",
          url: canonical
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: homeFaqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer }
          }))
        }
      ],
      semanticHtml
    };
  }

  if (cleanPath === "/providers") {
    const partners = Array.isArray(data.partners) ? data.partners : [];
    const title = "รวมร้านซ่อมคอม ร้านซ่อมโน๊ตบุ๊คใกล้ฉัน ทั่วไทย | DH-Servicehub";
    const description =
      "ค้นหาร้านซ่อมคอมพิวเตอร์ ร้านซ่อมโน๊ตบุ๊คใกล้บ้านด้วย GPS กรองตามอาการ ซ่อมบอร์ด เปลี่ยนจอ MacBook ปริ้นเตอร์ อัปเกรด SSD/RAM ติดต่อช่างได้โดยตรง";
    const canonical = buildCanonical("/providers", siteUrl);

    const itemList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "รายชื่อร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊คพาร์ทเนอร์ DH-Servicehub",
      numberOfItems: Math.min(partners.length, 100),
      itemListElement: partners.slice(0, 100).map((p, idx) => {
        const storeUrl = buildCanonical(`/store/${encodeURIComponent(String(p.id || p.partnerId || ""))}`, siteUrl);
        return {
          "@type": "ListItem",
          position: idx + 1,
          url: storeUrl,
          item: {
            "@type": "ComputerRepair",
            name: p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์",
            url: storeUrl,
            ...(p.services ? { description: p.services } : {}),
            ...(p.phone ? { telephone: p.phone } : {}),
            ...(buildPostalAddress(p) ? { address: buildPostalAddress(p) } : {})
          }
        };
      })
    };

    const provinceCounts = new Map();
    partners.forEach((p) => {
      const prov = extractProvinceFromPartner(p);
      if (prov) provinceCounts.set(prov, (provinceCounts.get(prov) || 0) + 1);
    });
    const provinceNavHtml = provinceCounts.size > 0
      ? `<nav aria-label="จังหวัดที่มีร้านซ่อมคอม"><h2>เลือกดูร้านซ่อมตามจังหวัด</h2><ul>${Array.from(provinceCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([prov, count]) => `<li><a href="/providers/province/${encodeURIComponent(prov)}">ร้านซ่อมคอม จ.${escapeHtml(prov)} (${count})</a></li>`)
          .join("")}</ul></nav>`
      : "";

    const listItemsHtml = partners
      .slice(0, 500)
      .map((p) => {
        const id = encodeURIComponent(String(p.id || p.partnerId || ""));
        const name = escapeHtml(p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์");
        const services = escapeHtml(p.services || "บริการซ่อมคอมพิวเตอร์และโน๊ตบุ๊ค");
        const address = p.address ? `<p>${escapeHtml(p.address)}</p>` : "";
        const phone = p.phone ? `<p>โทร: ${escapeHtml(p.phone)}</p>` : "";
        return `<li><article><h2><a href="/store/${id}">${name}</a></h2><p>${services}</p>${address}${phone}</article></li>`;
      })
      .join("");

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>รวมร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊คใกล้ฉัน ทั่วไทย</h1><p>${escapeHtml(description)}</p>${provinceNavHtml}<ul>${listItemsHtml}</ul><p><a href="/categories">ดูหมวดหมู่อะไหล่โน๊ตบุ๊คทั้งหมด</a></p></main>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        getBreadcrumbJsonLd([{ name: "หน้าหลัก", path: "/" }, { name: "ค้นหาช่างและร้านซ่อมคอม", path: "/providers" }], siteUrl),
        itemList
      ],
      semanticHtml
    };
  }

  if (cleanPath.startsWith("/providers/province/")) {
    const segments = cleanPath
      .slice("/providers/province/".length)
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);
    const rawProv = segments[0] || "";
    const canonicalProvince = normalizeProvinceParam(rawProv);
    const partners = sortPartnersByCreditDesc(
      (Array.isArray(data.partners) ? data.partners : []).filter((p) => p && p.isActive !== false)
    );
    const provinceMatched = canonicalProvince
      ? partners.filter((p) => extractProvinceFromPartner(p) === canonicalProvince)
      : [];

    if (segments.length >= 2) {
      const canonicalDistrict = normalizeDistrictParam(segments[1] || "");
      const districtMatched = canonicalDistrict
        ? provinceMatched.filter((p) => extractDistrictFromPartner(p) === canonicalDistrict)
        : [];

      if (!canonicalProvince || !canonicalDistrict || districtMatched.length === 0) {
        return {
          status: 404,
          noindex: true,
          title: "ไม่พบร้านซ่อมคอมในเขต/อำเภอนี้ | DH-Servicehub",
          description: "ไม่พบข้อมูลร้านซ่อมคอมพิวเตอร์ในเขต/อำเภอที่ระบุ ลองดูร้านซ่อมคอมทั้งหมดในจังหวัด",
          canonical: null,
          ogType: "website",
          ogImage: DEFAULT_OG_IMAGE,
          jsonLdList: [],
          semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบร้านซ่อมคอมในเขต/อำเภอนี้</h1><p><a href="/providers">ดูร้านซ่อมคอมทั้งหมดทั่วไทย</a></p></main>`
        };
      }

      const title = `ร้านซ่อมคอม โน๊ตบุ๊ค ${canonicalDistrict} จ.${canonicalProvince} (${districtMatched.length} ร้าน) | DH-Servicehub`;
      const description = `รวม ${districtMatched.length} ร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คย่าน${canonicalDistrict} จังหวัด${canonicalProvince} ซ่อมบอร์ด เปลี่ยนจอ MacBook อัปเกรด SSD/RAM พร้อมเบอร์โทรและพิกัด Google Maps`;
      const canonical = buildCanonical(
        `/providers/province/${encodeURIComponent(canonicalProvince)}/${encodeURIComponent(canonicalDistrict)}`,
        siteUrl
      );

      const itemList = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `ร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊ค ${canonicalDistrict} จ.${canonicalProvince}`,
        numberOfItems: Math.min(districtMatched.length, 100),
        itemListElement: districtMatched.slice(0, 100).map((p, idx) => {
          const storeUrl = buildCanonical(`/store/${encodeURIComponent(String(p.id || p.partnerId || ""))}`, siteUrl);
          return {
            "@type": "ListItem",
            position: idx + 1,
            url: storeUrl,
            item: {
              "@type": "ComputerRepair",
              name: p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์",
              url: storeUrl,
              ...(p.services ? { description: p.services } : {}),
              ...(p.phone ? { telephone: p.phone } : {}),
              ...(buildPostalAddress(p) ? { address: buildPostalAddress(p) } : {})
            }
          };
        })
      };

      const listItemsHtml = districtMatched
        .map((p) => {
          const id = encodeURIComponent(String(p.id || p.partnerId || ""));
          const name = escapeHtml(p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์");
          const services = escapeHtml(p.services || "บริการซ่อมคอมพิวเตอร์และโน๊ตบุ๊ค");
          const address = p.address ? `<p>${escapeHtml(p.address)}</p>` : "";
          const phone = p.phone ? `<p>โทร: ${escapeHtml(p.phone)}</p>` : "";
          return `<li><article><h2><a href="/store/${id}">${name}</a></h2><p>${services}</p>${address}${phone}</article></li>`;
        })
        .join("");

      const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>ร้านซ่อมคอมและโน๊ตบุ๊ค ${escapeHtml(canonicalDistrict)} จ.${escapeHtml(canonicalProvince)} (${districtMatched.length} ร้าน)</h1><p>${escapeHtml(description)}</p><ul>${listItemsHtml}</ul><p><a href="/providers/province/${encodeURIComponent(canonicalProvince)}">ดูทุกร้านใน จ.${escapeHtml(canonicalProvince)}</a> · <a href="/providers">ดูร้านซ่อมคอมทั้งหมดทั่วไทย</a></p></main>`;

      return {
        status: 200,
        noindex: false,
        title,
        description,
        canonical,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [
          getBreadcrumbJsonLd([
            { name: "หน้าหลัก", path: "/" },
            { name: "ค้นหาช่างและร้านซ่อมคอม", path: "/providers" },
            { name: `จ.${canonicalProvince}`, path: `/providers/province/${encodeURIComponent(canonicalProvince)}` },
            { name: canonicalDistrict, path: `/providers/province/${encodeURIComponent(canonicalProvince)}/${encodeURIComponent(canonicalDistrict)}` }
          ], siteUrl),
          itemList
        ],
        semanticHtml
      };
    }

    const matched = provinceMatched;
    if (!canonicalProvince || matched.length === 0) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบร้านซ่อมคอมในจังหวัดนี้ | DH-Servicehub",
        description: "ไม่พบข้อมูลร้านซ่อมคอมพิวเตอร์ในจังหวัดที่ระบุ ลองดูร้านซ่อมคอมทั้งหมดทั่วไทย",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบร้านซ่อมคอมในจังหวัดนี้</h1><p><a href="/providers">ดูร้านซ่อมคอมทั้งหมดทั่วไทย</a></p></main>`
      };
    }

    const districtCountsMap = new Map();
    matched.forEach((p) => {
      const dist = extractDistrictFromPartner(p);
      if (dist) districtCountsMap.set(dist, (districtCountsMap.get(dist) || 0) + 1);
    });
    const highDensityDistricts = Array.from(districtCountsMap.entries())
      .filter(([, count]) => count >= MIN_SITEMAP_DISTRICT_SHOPS)
      .sort((a, b) => b[1] - a[1]);
    const districtNavHtml = highDensityDistricts.length > 0
      ? `<nav aria-label="เลือกดูร้านซ่อมตามเขต/อำเภอ"><h2>เลือกดูร้านซ่อมตามเขต/อำเภอ</h2><ul>${highDensityDistricts
          .map(([dist, count]) => `<li><a href="/providers/province/${encodeURIComponent(canonicalProvince)}/${encodeURIComponent(dist)}">ร้านซ่อมคอม ${escapeHtml(dist)} (${count})</a></li>`)
          .join("")}</ul></nav>`
      : "";

    const title = `รวมร้านซ่อมคอม ร้านซ่อมโน๊ตบุ๊ค จ.${canonicalProvince} (${matched.length} ร้าน) | DH-Servicehub`;
    const description = `รวม ${matched.length} ร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คในจังหวัด${canonicalProvince} ซ่อมบอร์ด เปลี่ยนจอ MacBook อัปเกรด SSD/RAM พร้อมเบอร์โทรและพิกัด Google Maps`;
    const canonical = buildCanonical(`/providers/province/${encodeURIComponent(canonicalProvince)}`, siteUrl);

    const itemList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `ร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊ค จ.${canonicalProvince}`,
      numberOfItems: Math.min(matched.length, 100),
      itemListElement: matched.slice(0, 100).map((p, idx) => {
        const storeUrl = buildCanonical(`/store/${encodeURIComponent(String(p.id || p.partnerId || ""))}`, siteUrl);
        return {
          "@type": "ListItem",
          position: idx + 1,
          url: storeUrl,
          item: {
            "@type": "ComputerRepair",
            name: p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์",
            url: storeUrl,
            ...(p.services ? { description: p.services } : {}),
            ...(p.phone ? { telephone: p.phone } : {}),
            ...(buildPostalAddress(p) ? { address: buildPostalAddress(p) } : {})
          }
        };
      })
    };

    const listItemsHtml = matched
      .map((p) => {
        const id = encodeURIComponent(String(p.id || p.partnerId || ""));
        const name = escapeHtml(p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์");
        const services = escapeHtml(p.services || "บริการซ่อมคอมพิวเตอร์และโน๊ตบุ๊ค");
        const address = p.address ? `<p>${escapeHtml(p.address)}</p>` : "";
        const phone = p.phone ? `<p>โทร: ${escapeHtml(p.phone)}</p>` : "";
        return `<li><article><h2><a href="/store/${id}">${name}</a></h2><p>${services}</p>${address}${phone}</article></li>`;
      })
      .join("");

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>ร้านซ่อมคอมและโน๊ตบุ๊ค จ.${escapeHtml(canonicalProvince)} (${matched.length} ร้าน)</h1><p>${escapeHtml(description)}</p>${districtNavHtml}<ul>${listItemsHtml}</ul><p><a href="/providers">ดูร้านซ่อมคอมทั้งหมดทั่วไทย</a> · <a href="/categories">หมวดหมู่อะไหล่โน๊ตบุ๊ค</a></p></main>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "ค้นหาช่างและร้านซ่อมคอม", path: "/providers" },
          { name: `จ.${canonicalProvince}`, path: `/providers/province/${encodeURIComponent(canonicalProvince)}` }
        ], siteUrl),
        itemList
      ],
      semanticHtml
    };
  }

  if (cleanPath.startsWith("/store/")) {
    const storeId = decodeURIComponent(cleanPath.slice("/store/".length)).trim();
    const partner = data.partner || null;

    if (!partner || partner.isActive === false) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบข้อมูลร้านซ่อมคอม | DH-Servicehub",
        description: "ไม่พบข้อมูลร้านค้าหรือร้านอาจปิดให้บริการชั่วคราว",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบข้อมูลร้านซ่อมคอม</h1><p><a href="/providers">ดูร้านซ่อมคอมทั้งหมด</a></p></main>`
      };
    }

    const storeName = partner.storeName || partner.displayName || "ร้านซ่อมคอมพาร์ทเนอร์";
    const services = partner.richDescription || partner.services || partner.description || "บริการซ่อมคอมพิวเตอร์ โน๊ตบุ๊ค และเปลี่ยนอะไหล่";
    const title = `${storeName} - ร้านซ่อมคอม โน๊ตบุ๊ค | DH-Servicehub`;
    const description = [storeName, services, partner.address || partner.landmarks || ""].filter(Boolean).join(" · ").slice(0, 160);
    const canonical = buildCanonical(`/store/${encodeURIComponent(storeId)}`, siteUrl);
    const ogImage = typeof partner.storeImage === "string" && partner.storeImage.startsWith("http") ? partner.storeImage : DEFAULT_OG_IMAGE;

    const lat = Number(partner.latitude);
    const lng = Number(partner.longitude);
    const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;

    const storeProvince = extractProvinceFromPartner(partner);
    const storePostalAddress = buildPostalAddress(partner);

    const storeJsonLd = {
      "@context": "https://schema.org",
      "@type": "ComputerRepair",
      name: storeName,
      url: canonical,
      image: ogImage,
      description: services,
      ...(partner.phone ? { telephone: partner.phone } : {}),
      ...(storePostalAddress ? { address: storePostalAddress } : {}),
      ...(hasGeo ? { geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng } } : {}),
      ...(partner.googleMapLink ? { hasMap: partner.googleMapLink } : {}),
      ...(partner.openHours ? { openingHours: partner.openHours } : {})
    };

    const provinceLinkHtml = storeProvince
      ? `<a href="/providers/province/${encodeURIComponent(storeProvince)}">ร้านซ่อมคอม จ.${escapeHtml(storeProvince)}</a> · `
      : "";
    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(storeName)}</h1><p>${escapeHtml(services)}</p>${partner.address ? `<p>ที่อยู่: ${escapeHtml(partner.address)}</p>` : ""}${partner.phone ? `<p>โทร: ${escapeHtml(partner.phone)}</p>` : ""}${partner.openHours ? `<p>เวลาทำการ: ${escapeHtml(partner.openHours)}</p>` : ""}<p>${provinceLinkHtml}<a href="/providers">กลับหน้ารวมร้านซ่อมคอมใกล้ฉัน</a></p></main>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "business.business",
      ogImage,
      jsonLdList: [
        storeJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "ค้นหาช่างและร้านซ่อมคอม", path: "/providers" },
          ...(storeProvince ? [{ name: `จ.${storeProvince}`, path: `/providers/province/${encodeURIComponent(storeProvince)}` }] : []),
          { name: storeName, path: `/store/${encodeURIComponent(storeId)}` }
        ], siteUrl)
      ],
      semanticHtml
    };
  }

  if (cleanPath.startsWith("/product/")) {
    const productId = decodeURIComponent(cleanPath.slice("/product/".length)).trim();
    const product = data.product || null;

    if (!product || product.isActive === false) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบสินค้า | DH-Servicehub",
        description: "ไม่พบสินค้าที่คุณต้องการ",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบสินค้า</h1><p><a href="/categories">ดูหมวดหมู่อะไหล่ทั้งหมด</a></p></main>`
      };
    }

    const name = product.name || product.productName || productId;
    const price = Number(product.retailPrice ?? product.RetailPrice ?? product.price ?? 0);
    const stock = Number(product.stockQuantity ?? product.qty ?? 0);
    const imageUrl = (Array.isArray(product.images) && product.images[0]) || product.imageUrl || DEFAULT_OG_IMAGE;
    const rawShort = String(product.shortDescription || "").trim();
    const rawFull = stripHtmlTags(product.fullDescription || product.description || "").slice(0, 2500);
    const desc = (rawShort || rawFull || `${name} อะไหล่โน๊ตบุ๊คคุณภาพจาก DH Notebook จัดส่งทั่วประเทศไทย`).slice(0, 160);
    const canonical = buildCanonical(`/product/${encodeURIComponent(productId)}`, siteUrl);

    const canonicalCat = product.category ? resolveCategoryAlias(product.category) : "";
    const thaiCatLabel = canonicalCat ? getCategoryThaiLabel(canonicalCat) : "";
    const hasThaiCatInName = thaiCatLabel && name.includes(thaiCatLabel.split(" ")[0]);
    const pageTitle = thaiCatLabel && !hasThaiCatInName
      ? `${name} — ${thaiCatLabel} | DH Notebook`
      : `${name} | DH Notebook`;

    const mpnValue = product.model || product.partNumber || product.sku || productId;
    const reviewCount = Number(product.reviewCount || 0);
    const averageRating = Number(product.averageRating || 0);

    const smallPartCategories = new Set(["cooling", "built in audio", "cable", "hinge"]);
    const baseShippingFee = smallPartCategories.has(canonicalCat) ? 40 : 60;

    const productJsonLd = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name,
      image: [imageUrl],
      description: desc,
      sku: product.sku || productId,
      mpn: mpnValue,
      brand: { "@type": "Brand", name: product.brand || "OEM" },
      offers: {
        "@type": "Offer",
        url: canonical,
        priceCurrency: "THB",
        price,
        priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
        itemCondition: "https://schema.org/NewCondition",
        availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        seller: { "@type": "Organization", name: "DH Notebook" },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: {
            "@type": "MonetaryAmount",
            value: baseShippingFee,
            currency: "THB"
          },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "TH" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" }
          }
        },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "TH",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 7,
          returnMethod: "https://schema.org/ReturnByMail",
          returnFees: "https://schema.org/ReturnFeesCustomerResponsibility"
        }
      },
      ...(reviewCount > 0 && averageRating > 0
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: averageRating,
              reviewCount
            }
          }
        : {})
    };

    const specsEntries = product.specs && typeof product.specs === "object" && !Array.isArray(product.specs)
      ? Object.entries(product.specs).filter(([k, v]) => k && v !== undefined && v !== null && String(v).trim() !== "")
      : [];
    const specsHtml = specsEntries.length > 0
      ? `<ul>${specsEntries.map(([k, v]) => `<li><strong>${escapeHtml(k)}:</strong> ${escapeHtml(String(v))}</li>`).join("")}</ul>`
      : "";

    const semanticHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif">`,
      `<h1>${escapeHtml(name)}</h1>`,
      rawShort ? `<p>${escapeHtml(rawShort)}</p>` : "",
      rawFull && rawFull !== rawShort ? `<p>${escapeHtml(rawFull)}</p>` : "",
      !rawShort && !rawFull ? `<p>${escapeHtml(desc)}</p>` : "",
      product.model ? `<p>รุ่นเครื่องที่รองรับ: ${escapeHtml(product.model)}</p>` : "",
      product.brand ? `<p>ยี่ห้อ: ${escapeHtml(product.brand)}</p>` : "",
      `<p>รหัสสินค้า (SKU): ${escapeHtml(product.sku || productId)}</p>`,
      specsHtml,
      price > 0 ? `<p>ราคา: ${price} บาท</p>` : "",
      `<p>สถานะ: ${stock > 0 ? "มีสินค้าพร้อมส่ง" : "สอบถามสต๊อกกับแอดมิน"}</p>`,
      `<p>${canonicalCat ? `<a href="/category/${encodeURIComponent(canonicalCat)}">${escapeHtml(thaiCatLabel)}</a> · ` : ""}<a href="/categories">หมวดหมู่อะไหล่ทั้งหมด</a> · <a href="/providers">หาร้านซ่อมคอมใกล้ฉัน</a></p>`,
      `</main>`
    ].filter(Boolean).join("");

    return {
      status: 200,
      noindex: false,
      title: pageTitle,
      description: desc,
      canonical,
      ogType: "product",
      ogImage: imageUrl,
      jsonLdList: [
        productJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าแรก", path: "/" },
          ...(canonicalCat ? [{ name: thaiCatLabel || product.category, path: `/category/${encodeURIComponent(canonicalCat)}` }] : []),
          { name, path: `/product/${encodeURIComponent(productId)}` }
        ], siteUrl)
      ],
      semanticHtml
    };
  }

  if (cleanPath === "/categories") {
    const categories = Array.isArray(data.categories) ? data.categories : [];
    const title = "หมวดหมู่อะไหล่โน๊ตบุ๊คทั้งหมด จอ คีย์บอร์ด สายชาร์จ พัดลม | DH-Servicehub";
    const description = "เลือกดูหมวดหมู่อะไหล่โน๊ตบุ๊คครบวงจร หน้าจอโน๊ตบุ๊ค คีย์บอร์ด สายชาร์จ พัดลม บานพับ สายแพร ลำโพง จัดส่งทั่วประเทศไทย";
    const canonical = buildCanonical("/categories", siteUrl);
    const linksHtml = categories
      .map((c) => `<li><a href="/category/${encodeURIComponent(String(c.type || c.name || "").toLowerCase())}">${escapeHtml(c.name || c.type || "")}</a></li>`)
      .join("");

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: canonical },
        getBreadcrumbJsonLd([{ name: "หน้าหลัก", path: "/" }, { name: "หมวดหมู่อะไหล่โน๊ตบุ๊ค", path: "/categories" }], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>หมวดหมู่อะไหล่โน๊ตบุ๊คทั้งหมด</h1><p>${escapeHtml(description)}</p><ul>${linksHtml}</ul></main>`
    };
  }

  if (cleanPath.startsWith("/category/")) {
    const segments = cleanPath
      .slice("/category/".length)
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);
    const rawType = decodeURIComponent(segments[0] || "").trim();
    const canonicalType = resolveCategoryAlias(rawType);
    const thaiLabel = getCategoryThaiLabel(canonicalType);

    if (segments.length >= 2) {
      const rawBrand = decodeURIComponent(segments[1] || "").trim();
      const brandEntry = normalizeBrandParam(rawBrand);
      const sourceItems = Array.isArray(data.categoryItems)
        ? data.categoryItems
        : (Array.isArray(data.items) ? data.items : []);
      const validCatItems = sourceItems.filter(
        (p) => p && p.isActive !== false && !isBatteryProduct(p)
      );
      const matchedItems = brandEntry
        ? validCatItems.filter((p) => matchesProductBrand(p, brandEntry.slug))
        : [];

      if (!canonicalType || BATTERY_EXCLUSION_RE.test(canonicalType) || !brandEntry || matchedItems.length === 0) {
        return {
          status: 404,
          noindex: true,
          title: "ไม่พบหมวดหมู่อะไหล่ที่ระบุ | DH-Servicehub",
          description: "ไม่พบอะไหล่โน๊ตบุ๊คตามหมวดหมู่และยี่ห้อที่ระบุ",
          canonical: null,
          ogType: "website",
          ogImage: DEFAULT_OG_IMAGE,
          jsonLdList: [],
          semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบอะไหล่ในหมวดหมู่และยี่ห้อนี้</h1><p><a href="/categories">ดูหมวดหมู่อะไหล่ทั้งหมด</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
        };
      }

      const seoContent = buildBrandCategorySeoContent(canonicalType, thaiLabel, brandEntry, matchedItems.length);
      const canonical = buildCanonical(
        `/category/${encodeURIComponent(canonicalType)}/${encodeURIComponent(brandEntry.slug)}`,
        siteUrl
      );

      const siblingBrands = BRAND_CATALOG.map((b) => ({
        ...b,
        count: validCatItems.filter((p) => matchesProductBrand(p, b.slug)).length
      })).filter((b) => b.count > 0 && b.slug !== brandEntry.slug);

      const siblingNavHtml = siblingBrands.length > 0
        ? `<nav aria-label="ยี่ห้ออื่นในหมวด ${escapeHtml(thaiLabel)}"><h2>เลือกดูยี่ห้ออื่น</h2><ul>${siblingBrands
            .map((b) => `<li><a href="/category/${encodeURIComponent(canonicalType)}/${encodeURIComponent(b.slug)}">${escapeHtml(thaiLabel)} ${escapeHtml(b.displayName)} (${b.count})</a></li>`)
            .join("")}</ul></nav>`
        : "";

      const seriesHtml = `<p>รุ่นยอดนิยมที่รองรับ: ${escapeHtml(brandEntry.popularSeries.join(", "))}</p>`;
      const listHtml = matchedItems
        .slice(0, 200)
        .map((p) => `<li><a href="/product/${encodeURIComponent(String(p.sku || p.id || ""))}">${escapeHtml(p.name || p.sku || "")}</a></li>`)
        .join("");
      const faqHtml = `<section><h2>คำถามที่พบบ่อยเกี่ยวกับ ${escapeHtml(seoContent.h1)}</h2>${seoContent.faqs
        .map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`)
        .join("")}</section>`;

      const itemListJsonLd = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: seoContent.h1,
        numberOfItems: Math.min(matchedItems.length, 50),
        itemListElement: matchedItems.slice(0, 50).map((p, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: buildCanonical(`/product/${encodeURIComponent(String(p.sku || p.id || ""))}`, siteUrl),
          name: p.name || p.sku || ""
        }))
      };

      const faqJsonLd = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: seoContent.faqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer }
        }))
      };

      const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(seoContent.h1)} (${matchedItems.length} รายการ)</h1><p>${escapeHtml(seoContent.directAnswer)}</p>${seriesHtml}<ul>${listHtml}</ul>${siblingNavHtml}${faqHtml}<p><a href="/category/${encodeURIComponent(canonicalType)}">ดู${escapeHtml(thaiLabel)}ทุกยี่ห้อ</a> · <a href="/hardware-scanner">สแกนเช็กรุ่นฟรี</a> · <a href="/providers">หาร้านซ่อมคอมใกล้ฉัน</a></p></main>`;

      return {
        status: 200,
        noindex: false,
        title: seoContent.title,
        description: seoContent.description,
        canonical,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [
          { "@context": "https://schema.org", "@type": "CollectionPage", name: seoContent.title, description: seoContent.description, url: canonical },
          itemListJsonLd,
          faqJsonLd,
          getBreadcrumbJsonLd([
            { name: "หน้าหลัก", path: "/" },
            { name: "หมวดหมู่อะไหล่", path: "/categories" },
            { name: thaiLabel, path: `/category/${encodeURIComponent(canonicalType)}` },
            { name: brandEntry.displayName, path: `/category/${encodeURIComponent(canonicalType)}/${encodeURIComponent(brandEntry.slug)}` }
          ], siteUrl)
        ],
        semanticHtml
      };
    }

    const items = Array.isArray(data.items) ? data.items : [];
    if (
      !canonicalType ||
      BATTERY_EXCLUSION_RE.test(canonicalType) ||
      (!Object.prototype.hasOwnProperty.call(CATEGORY_THAI_LABELS, canonicalType) && items.length === 0)
    ) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบหมวดหมู่อะไหล่ที่ระบุ | DH-Servicehub",
        description: "ไม่พบหมวดหมู่อะไหล่โน๊ตบุ๊คที่คุณต้องการ",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบหมวดหมู่อะไหล่ที่ระบุ</h1><p><a href="/categories">ดูหมวดหมู่อะไหล่ทั้งหมด</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
      };
    }
    const title = `${thaiLabel} | อะไหล่โน๊ตบุ๊ค DH-Servicehub`;
    const description = `เลือกซื้อ ${thaiLabel} คุณภาพสูงจาก DH Notebook (DH-Servicehub) จัดส่งรวดเร็วทั่วประเทศ`;
    const canonical = buildCanonical(`/category/${encodeURIComponent(canonicalType)}`, siteUrl);
    const brandLinks = BRAND_CATALOG.map((b) => ({
      ...b,
      count: items.filter((p) => matchesProductBrand(p, b.slug)).length
    })).filter((b) => b.count > 0);
    const brandNavHtml = brandLinks.length > 0
      ? `<nav aria-label="เลือกตามยี่ห้อโน๊ตบุ๊ค"><h2>เลือกตามยี่ห้อ</h2><ul>${brandLinks
          .map((b) => `<li><a href="/category/${encodeURIComponent(canonicalType)}/${encodeURIComponent(b.slug)}">${escapeHtml(thaiLabel)} ${escapeHtml(b.displayName)} (${b.count})</a></li>`)
          .join("")}</ul></nav>`
      : "";
    const listHtml = items
      .slice(0, 300)
      .map((p) => `<li><a href="/product/${encodeURIComponent(String(p.sku || p.id || ""))}">${escapeHtml(p.name || p.sku || "")}</a></li>`)
      .join("");

    const categoryFaqs = [
      {
        question: `เลือกซื้อ${thaiLabel}ให้ตรงรุ่นเครื่องได้อย่างไร?`,
        answer: `แนะนำตรวจสอบรหัสรุ่นเครื่องหรือรหัสพาร์ตเดิมก่อนสั่งซื้อ สามารถใช้โปรแกรมเช็กสเปกฟรีที่หน้า /hardware-scanner หรือส่งรูปอะไหล่เดิมให้ทีมงานช่วยเทียบผ่าน LINE @dhnotebook เพื่อเลือกชิ้นที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้`
      },
      {
        question: `จัดส่ง${thaiLabel}ใช้เวลากี่วันและค่าส่งเริ่มต้นเท่าไหร่?`,
        answer: `จัดส่งทั่วประเทศไทยผ่านขนส่งเอกชน ใช้เวลาประมาณ 1-3 วันทำการ ค่าจัดส่งเริ่มต้น 40-60 บาทตามประเภทและจำนวนชิ้น`
      },
      {
        question: `หากสั่งซื้อ${thaiLabel}แล้วมีปัญหา สามารถเปลี่ยนหรือคืนสินค้าได้ไหม?`,
        answer: `สามารถติดต่อขอเปลี่ยนหรือคืนสินค้าได้ภายใน 7 วันตามเงื่อนไขการรับประกันและบริการหลังการขายของ DH Notebook`
      }
    ];

    const categoryItemListJsonLd = items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: title,
          numberOfItems: Math.min(items.length, 24),
          itemListElement: items.slice(0, 24).map((p, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: buildCanonical(`/product/${encodeURIComponent(String(p.sku || p.id || ""))}`, siteUrl),
            name: p.name || p.sku || ""
          }))
        }
      : null;

    const categoryFaqJsonLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: categoryFaqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer }
      }))
    };

    const categoryFaqHtml = `<section><h2>คำถามที่พบบ่อยเกี่ยวกับ${escapeHtml(thaiLabel)}</h2>${categoryFaqs
      .map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`)
      .join("")}</section>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: canonical },
        ...(categoryItemListJsonLd ? [categoryItemListJsonLd] : []),
        categoryFaqJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "หมวดหมู่อะไหล่", path: "/categories" },
          { name: thaiLabel, path: `/category/${encodeURIComponent(canonicalType)}` }
        ], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(thaiLabel)}</h1><p>${escapeHtml(description)}</p>${brandNavHtml}<ul>${listHtml}</ul>${categoryFaqHtml}</main>`
    };
  }

  if (cleanPath.startsWith("/info/")) {
    const slug = decodeURIComponent(cleanPath.slice("/info/".length)).trim().toLowerCase();
    if (!INFO_HELP_SLUGS.includes(slug)) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบหน้าข้อมูล | DH-Servicehub",
        description: "ไม่พบหน้าข้อมูลหรือศูนย์ช่วยเหลือที่คุณต้องการ",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบหน้าข้อมูล</h1><p><a href="/">กลับหน้าหลัก</a> · <a href="/providers">หาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
      };
    }

    const fallback = INFO_HELP_FALLBACKS[slug] || { title: "ศูนย์ข้อมูล | DH-Servicehub", summary: "ข้อมูลและคู่มือการใช้งาน DH-Servicehub" };
    const pageData = data.infoPage || {};
    const heading = pageData.title || fallback.title.replace(" | DH-Servicehub", "");
    const title = pageData.title ? `${pageData.title} | DH-Servicehub` : fallback.title;
    const description = (pageData.summary || pageData.subtitle || fallback.summary).slice(0, 160);
    const canonical = buildCanonical(`/info/${encodeURIComponent(slug)}`, siteUrl);

    const sectionsHtml = (Array.isArray(pageData.sections) ? pageData.sections : [])
      .map((s) => {
        const bullets = Array.isArray(s.bullets) && s.bullets.length > 0
          ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
          : "";
        return `<section><h2>${escapeHtml(s.heading || "")}</h2>${s.body ? `<p>${escapeHtml(s.body)}</p>` : ""}${bullets}</section>`;
      })
      .join("");

    const faqs = Array.isArray(pageData.faqs) ? pageData.faqs.filter((f) => f && f.question && f.answer) : [];
    const faqsHtml = faqs.length > 0
      ? `<section><h2>คำถามที่พบบ่อย</h2>${faqs.map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`).join("")}</section>`
      : "";

    const jsonLdList = [
      { "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: canonical },
      getBreadcrumbJsonLd([
        { name: "หน้าหลัก", path: "/" },
        { name: heading, path: `/info/${encodeURIComponent(slug)}` }
      ], siteUrl),
      ...(faqs.length > 0
        ? [{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer }
            }))
          }]
        : [])
    ];

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(pageData.summary || fallback.summary)}</p>${sectionsHtml}${faqsHtml}<p><a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a> · <a href="/categories">หมวดหมู่อะไหล่โน๊ตบุ๊ค</a></p></main>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList,
      semanticHtml
    };
  }

  if (cleanPath === "/guides") {
    const activeGuides = normalizePublishedGuides(data.guides);
    const title = "คู่มือเช็กอาการเสีย & วิธีเทียบอะไหล่โน๊ตบุ๊ค | DH-Servicehub";
    const description =
      "รวมคู่มือเช็กอาการเสียโน๊ตบุ๊ค วิธีดูรหัสหน้าจอ 30/40 Pin สายชาร์จ คีย์บอร์ด พัดลม และบานพับ เพื่อเทียบอะไหล่ที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้";
    const canonical = buildCanonical("/guides", siteUrl);
    const listHtml = activeGuides.map(
      (g) =>
        `<li><article><h2><a href="/guides/${encodeURIComponent(g.slug)}">${escapeHtml(g.title)}</a></h2><p>${escapeHtml(g.directAnswer || g.description || "")}</p></article></li>`
    ).join("");
    const itemListJsonLd = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: title,
      numberOfItems: activeGuides.length,
      itemListElement: activeGuides.map((g, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: buildCanonical(`/guides/${encodeURIComponent(g.slug)}`, siteUrl),
        name: g.title
      }))
    };

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: canonical },
        itemListJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "คู่มือเช็กอาการ & อะไหล่", path: "/guides" }
        ], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>คู่มือเช็กอาการเสีย &amp; วิธีเทียบอะไหล่โน๊ตบุ๊ค</h1><p>${escapeHtml(description)}</p><ul>${listHtml}</ul><p><a href="/hardware-scanner">สแกนเช็กรุ่นฟรี</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
    };
  }

  if (cleanPath.startsWith("/guides/")) {
    const slug = decodeURIComponent(cleanPath.slice("/guides/".length)).trim().toLowerCase();
    const activeGuides = normalizePublishedGuides(data.guides);
    const guide = activeGuides.find((g) => String(g.slug || "").toLowerCase() === slug) || null;
    if (!guide) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบคู่มือที่ระบุ | DH-Servicehub",
        description: "ไม่พบคู่มือเช็กอาการเสียหรือวิธีเทียบอะไหล่ที่คุณต้องการ",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบคู่มือที่ระบุ</h1><p><a href="/guides">ดูคู่มือเช็กอาการเสียทั้งหมด</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
      };
    }

    const title = `${guide.title} | DH-Servicehub`;
    const canonical = buildCanonical(`/guides/${encodeURIComponent(guide.slug)}`, siteUrl);
    const ogImage = guide.coverImage || DEFAULT_OG_IMAGE;
    const youtubeId = extractYouTubeVideoId(guide.youtubeUrl);
    const diagnosticTable = Array.isArray(guide.diagnosticTable) ? guide.diagnosticTable : [];
    const steps = Array.isArray(guide.steps) ? guide.steps : [];
    const faqs = Array.isArray(guide.faqs) ? guide.faqs : [];

    const tableRowsHtml = diagnosticTable
      .map(
        (r) =>
          `<tr><td>${escapeHtml(r.symptom || "")}</td><td>${escapeHtml(r.likelyCause || "")}</td><td>${escapeHtml(r.recommendedAction || "")}</td></tr>`
      )
      .join("");
    const stepsHtml = steps
      .map((s) => `<li><h3>${escapeHtml(s.title || "")}</h3><p>${escapeHtml(s.detail || "")}</p></li>`)
      .join("");
    const faqsHtml = faqs
      .map((f) => `<article><h3>${escapeHtml(f.question || "")}</h3><p>${escapeHtml(f.answer || "")}</p></article>`)
      .join("");

    const jsonLdList = [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: guide.title,
        description: guide.description,
        image: ogImage,
        dateModified: guide.updatedAt,
        author: { "@type": "Organization", name: "DH Notebook (DH-Servicehub)" },
        publisher: { "@type": "Organization", name: "DH Notebook (DH-Servicehub)", logo: DEFAULT_OG_IMAGE },
        mainEntityOfPage: canonical
      },
      ...(steps.length > 0
        ? [{
            "@context": "https://schema.org",
            "@type": "HowTo",
            name: guide.title,
            description: guide.description,
            step: steps.map((s, idx) => ({
              "@type": "HowToStep",
              position: idx + 1,
              name: s.title,
              text: s.detail
            }))
          }]
        : []),
      ...(faqs.length > 0
        ? [{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer }
            }))
          }]
        : []),
      getBreadcrumbJsonLd([
        { name: "หน้าหลัก", path: "/" },
        { name: "คู่มือเช็กอาการ & อะไหล่", path: "/guides" },
        { name: guide.shortTitle || guide.title, path: `/guides/${encodeURIComponent(guide.slug)}` }
      ], siteUrl)
    ];

    const semanticHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif">`,
      `<h1>${escapeHtml(guide.title)}</h1>`,
      `<section><h2>คำตอบสรุปใน 30 วินาที</h2><p>${escapeHtml(guide.directAnswer || "")}</p></section>`,
      youtubeId ? `<p><a href="https://www.youtube.com/watch?v=${escapeHtml(youtubeId)}">ดูวิดีโอสาธิตบน YouTube</a></p>` : "",
      diagnosticTable.length > 0
        ? `<section><h2>ตารางเทียบอาการเบื้องต้น</h2><table><thead><tr><th>อาการที่พบ</th><th>สาเหตุที่เป็นไปได้</th><th>แนวทางแก้ไข</th></tr></thead><tbody>${tableRowsHtml}</tbody></table></section>`
        : "",
      steps.length > 0
        ? `<section><h2>ขั้นตอนตรวจสอบและเทียบอะไหล่</h2><ol>${stepsHtml}</ol></section>`
        : "",
      faqs.length > 0
        ? `<section><h2>คำถามที่พบบ่อย</h2>${faqsHtml}</section>`
        : "",
      `<p><a href="${escapeHtml(guide.relatedCategoryPath || "/categories")}">${escapeHtml(guide.relatedCategoryLabel || "ดูหมวดหมู่อะไหล่ทั้งหมด")}</a> · <a href="/hardware-scanner">สแกนเช็กรุ่นฟรี</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a> · <a href="/guides">กลับหน้ารวมคู่มือ</a></p>`,
      `</main>`
    ].filter(Boolean).join("");

    return {
      status: 200,
      noindex: false,
      title,
      description: guide.description,
      canonical,
      ogType: "article",
      ogImage,
      jsonLdList,
      semanticHtml
    };
  }

  if (cleanPath === "/community") {
    const posts = normalizePublishedCommunityPosts(data.communityPosts || []);
    const title = "ชุมชนช่างโน๊ตบุ๊ค (Partner Tech Community) | DH-Servicehub";
    const description =
      "พื้นที่แลกเปลี่ยนเคสซ่อมโน๊ตบุ๊คจริง เทคนิคช่าง รีวิวเครื่องมือ และเทียบสเปกพาร์ตอะไหล่โดยร้านซ่อมพาร์ทเนอร์ทั่วประเทศไทย";
    const canonical = buildCanonical("/community", siteUrl);
    const listHtml = posts
      .slice(0, 30)
      .map(
        (p) =>
          `<li><article><h2><a href="/community/${encodeURIComponent(p.id)}">${escapeHtml(p.title)}</a></h2><p>${escapeHtml(p.summary.slice(0, 220))}</p></article></li>`
      )
      .join("");
    const itemListJsonLd = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: title,
      numberOfItems: posts.length,
      itemListElement: posts.slice(0, 30).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: buildCanonical(`/community/${encodeURIComponent(p.id)}`, siteUrl),
        name: p.title
      }))
    };

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        { "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: canonical },
        itemListJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "ชุมชนช่างโน๊ตบุ๊ค", path: "/community" }
        ], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>ชุมชนช่างและพาร์ทเนอร์ (Partner Tech Community)</h1><p>${escapeHtml(description)}</p><ul>${listHtml}</ul><p><a href="/guides">คู่มือเช็กอาการ &amp; อะไหล่</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
    };
  }

  if (cleanPath.startsWith("/community/")) {
    const postId = decodeURIComponent(cleanPath.slice("/community/".length)).trim();
    const rawPost = data.communityPost && data.communityPost.status === "published" ? data.communityPost : null;
    if (!postId || !rawPost) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบโพสต์ที่ต้องการ | DH-Servicehub",
        description: "โพสต์อาจถูกลบหรือซ่อนโดยผู้ดูแลระบบ",
        canonical: null,
        ogType: "website",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLdList: [],
        semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบโพสต์ที่ต้องการ</h1><p><a href="/community">กลับหน้าชุมชนช่าง</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
      };
    }

    const post = normalizePublishedCommunityPosts([{ id: postId, ...rawPost }])[0];
    const title = `${post.title} | ชุมชนช่าง DH-Servicehub`;
    const description = (post.summary || post.title).slice(0, 160);
    const canonical = buildCanonical(`/community/${encodeURIComponent(post.id)}`, siteUrl);
    const ogImage = (post.images && post.images[0]) || DEFAULT_OG_IMAGE;
    const youtubeId = extractYouTubeVideoId(post.youtubeUrl);

    const schemaType =
      post.categoryId === "part_check_qa"
        ? "QAPage"
        : post.categoryId === "case_repair"
          ? "DiscussionForumPosting"
          : "Article";

    const mainSchema =
      schemaType === "QAPage"
        ? {
            "@context": "https://schema.org",
            "@type": "QAPage",
            mainEntity: {
              "@type": "Question",
              name: post.title,
              text: post.summary,
              ...(post.createdAtIso ? { dateCreated: post.createdAtIso } : {}),
              answerCount: Number(post.commentsCount || 0),
              author: { "@type": "Person", name: post.authorName }
            }
          }
        : {
            "@context": "https://schema.org",
            "@type": schemaType,
            headline: post.title,
            articleBody: post.summary,
            image: ogImage,
            ...(post.createdAtIso ? { datePublished: post.createdAtIso } : {}),
            ...(post.updatedAtIso ? { dateModified: post.updatedAtIso } : {}),
            author: { "@type": "Person", name: post.authorName },
            publisher: {
              "@type": "Organization",
              name: "DH Notebook (DH-Servicehub)",
              logo: DEFAULT_OG_IMAGE
            },
            mainEntityOfPage: canonical
          };

    const specsHtml = Object.entries(post.structuredData || {})
      .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v || "").trim())))
      .map(([k, v]) => `<li><strong>${escapeHtml(k)}:</strong> ${escapeHtml(Array.isArray(v) ? v.join(", ") : String(v))}</li>`)
      .join("");

    const authorHtml = post.authorPartnerId
      ? `<p>โดย <a href="/store/${encodeURIComponent(post.authorPartnerId)}">${escapeHtml(post.authorName)}</a></p>`
      : `<p>โดย ${escapeHtml(post.authorName)}</p>`;

    const semanticHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif">`,
      `<h1>${escapeHtml(post.title)}</h1>`,
      authorHtml,
      `<p>${escapeHtml(post.summary)}</p>`,
      specsHtml ? `<ul>${specsHtml}</ul>` : "",
      youtubeId ? `<p><a href="https://www.youtube.com/watch?v=${escapeHtml(youtubeId)}">ดูวิดีโอประกอบบน YouTube</a></p>` : "",
      `<p><a href="/community">กลับหน้าชุมชนช่าง</a> · <a href="/categories">ดูหมวดหมู่อะไหล่</a></p>`,
      `</main>`
    ].filter(Boolean).join("");

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "article",
      ogImage,
      jsonLdList: [
        mainSchema,
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "ชุมชนช่างโน๊ตบุ๊ค", path: "/community" },
          { name: post.title, path: `/community/${encodeURIComponent(post.id)}` }
        ], siteUrl)
      ],
      semanticHtml
    };
  }

  if (cleanPath === "/hardware-scanner") {
    const canonical = buildCanonical("/hardware-scanner", siteUrl);
    const title = "โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค ช่วยเทียบอะไหล่ฟรี | DH-Servicehub";
    const description = "ดาวน์โหลด DH Hardware Scanner ฟรี เพื่อตรวจสอบรุ่นหน้าจอ เมนบอร์ด แรม และฮาร์ดดิสก์ สำหรับเทียบหาอะไหล่โน๊ตบุ๊คที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้";

    const scannerFaqs = [
      {
        question: "วิธีเช็กรุ่นหน้าจอโน๊ตบุ๊ค (Part Number / Pin / Hz) ก่อนสั่งซื้อทำอย่างไร?",
        answer: "ใช้โปรแกรม DH Hardware Scanner บนหน้า /hardware-scanner เพื่ออ่านรหัส Panel หน้าจอได้โดยไม่ต้องแกะเครื่อง แล้วนำรหัสไปค้นหาหรือทัก LINE @dhnotebook ให้ทีมช่างเทียบสเปก 30 Pin / 40 Pin และความถี่ Hz ที่ใช้แทนกันได้"
      },
      {
        question: "วิธีดูสเปกสายชาร์จโน๊ตบุ๊ค (โวลต์ V / แอมป์ A / ขนาดหัวแจ็ค) ให้เหมาะกับเครื่อง?",
        answer: "ดูค่า Output (เช่น 19V 3.42A) บนฉลากอะแดปเตอร์ตัวเดิมหรือใต้เครื่องโน๊ตบุ๊ค พร้อมเทียบขนาดหัวแจ็ค แล้วเลือกดูในหมวดสายชาร์จ (/category/adapter) หรือส่งรูปให้แอดมินช่วยเช็กให้ได้"
      },
      {
        question: "ไม่ทราบรหัสคีย์บอร์ดหรือพัดลมระบายความร้อนโน๊ตบุ๊ค ต้องเช็กอย่างไร?",
        answer: "สามารถใช้ชื่อรุ่นโน๊ตบุ๊คที่สติกเกอร์ใต้เครื่องค้นหาในหมวดคีย์บอร์ด (/category/keyboard) หรือพัดลม (/category/cooling) หรือถ่ายรูปแป้นพิมพ์และใต้เครื่องส่งให้ทีมงานช่วยเทียบ"
      },
      {
        question: "ซื้ออะไหล่แล้วต้องการให้ช่างช่วยเปลี่ยน หาร้านซ่อมโน๊ตบุ๊คใกล้บ้านได้อย่างไร?",
        answer: "เข้าไปที่หน้าค้นหาร้านซ่อมคอมใกล้ฉัน (/providers) แล้วกดเรียงตามร้านใกล้ฉันด้วย GPS หรือเลือกตามจังหวัดเพื่อติดต่อร้านซ่อมพาร์ทเนอร์ใกล้บ้านได้โดยตรง"
      }
    ];

    const faqHtml = `<section><h2>คำถามที่พบบ่อยเกี่ยวกับการเช็กรุ่นอะไหล่โน๊ตบุ๊ค</h2>${scannerFaqs.map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`).join("")}</section>`;

    return {
      status: 200,
      noindex: false,
      title,
      description,
      canonical,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLdList: [
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "DH Hardware Scanner",
          operatingSystem: "Windows",
          applicationCategory: "UtilitiesApplication",
          url: canonical,
          description,
          offers: { "@type": "Offer", price: "0", priceCurrency: "THB" }
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: scannerFaqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer }
          }))
        },
        getBreadcrumbJsonLd([{ name: "หน้าหลัก", path: "/" }, { name: "โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค", path: "/hardware-scanner" }], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊คฟรี (DH Hardware Scanner)</h1><p>${escapeHtml(description)}</p><section><h2>วิธีใช้งาน 3 ขั้นตอน</h2><ol><li>ดาวน์โหลดโปรแกรม DH Hardware Scanner สำหรับ Windows</li><li>เปิดโปรแกรมเพื่ออ่านรหัสหน้าจอ เมนบอร์ด แรม และฮาร์ดดิสก์</li><li>นำรหัสที่ได้ไปค้นหาอะไหล่หรือส่งให้ทีมงานช่วยเทียบผ่าน LINE @dhnotebook</li></ol></section>${faqHtml}<p><a href="/category/panel">หน้าจอโน๊ตบุ๊ค</a> · <a href="/category/keyboard">คีย์บอร์ดโน๊ตบุ๊ค</a> · <a href="/category/adapter">สายชาร์จโน๊ตบุ๊ค</a> · <a href="/category/cooling">พัดลมโน๊ตบุ๊ค</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a> · <a href="/info/help-center">ศูนย์ช่วยเหลือ</a></p></main>`
    };
  }

  return {
    status: 404,
    noindex: true,
    title: "ไม่พบหน้าที่ต้องการ (404) | DH-Servicehub",
    description: "ไม่พบหน้าที่คุณกำลังค้นหา ลิงก์อาจถูกย้ายหรือไม่มีอยู่ในระบบ",
    canonical: null,
    ogType: "website",
    ogImage: DEFAULT_OG_IMAGE,
    jsonLdList: [],
    semanticHtml: `<main style="max-width:720px;margin:24px auto;padding:16px;font-family:sans-serif"><h1>ไม่พบหน้าที่คุณกำลังค้นหา</h1><p><a href="/">กลับหน้าแรก</a> · <a href="/categories">ดูหมวดหมู่อะไหล่</a> · <a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a></p></main>`
  };
};

/**
 * Inject dynamic SEO tags, JSON-LD, and semantic #root content into the SPA index.html shell.
 */
const injectSeoIntoShell = (shellHtml, payload) => {
  const is404 = payload.status === 404;
  const isNoindex = Boolean(payload.noindex || is404);
  const hasCanonical = !is404 && Boolean(payload.canonical);

  const headTags = [
    `<title>${escapeHtml(payload.title)}</title>`,
    `<meta name="description" content="${escapeHtml(payload.description)}" />`,
    isNoindex ? `<meta name="robots" content="noindex, nofollow" />` : "",
    hasCanonical ? `<link rel="canonical" href="${escapeHtml(payload.canonical)}" />` : "",
    `<meta property="og:site_name" content="DH-Servicehub (DH Notebook)" />`,
    `<meta property="og:locale" content="th_TH" />`,
    `<meta property="og:type" content="${escapeHtml(payload.ogType || "website")}" />`,
    hasCanonical ? `<meta property="og:url" content="${escapeHtml(payload.canonical)}" />` : "",
    `<meta property="og:title" content="${escapeHtml(payload.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(payload.description)}" />`,
    `<meta property="og:image" content="${escapeHtml(payload.ogImage || DEFAULT_OG_IMAGE)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(payload.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(payload.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(payload.ogImage || DEFAULT_OG_IMAGE)}" />`,
    ...(payload.jsonLdList || []).map(
      (obj) => `<script type="application/ld+json">${safeJsonLd(obj)}</script>`
    )
  ]
    .filter(Boolean)
    .join("\n    ");

  if (!shellHtml || !shellHtml.includes("</head>")) {
    return `<!doctype html><html lang="th"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />${headTags}</head><body><div id="root">${payload.semanticHtml || ""}</div></body></html>`;
  }

  let out = shellHtml
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta[^>]+name=["']description["'][^>]*>/gi, "")
    .replace(/<meta[^>]+name=["']robots["'][^>]*>/gi, "")
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/<meta[^>]+property=["']og:[^"']*["'][^>]*>/gi, "")
    .replace(/<meta[^>]+name=["']twitter:[^"']*["'][^>]*>/gi, "")
    .replace(/<script[^>]+data-seo-static=["']true["'][^>]*>[\s\S]*?<\/script>/gi, "");

  out = out.replace("</head>", `    ${headTags}\n  </head>`);
  out = out.replace(/<div id=["']root["']><\/div>/i, `<div id="root">${payload.semanticHtml || ""}</div>`);
  return out;
};

const fetchSpaShellHtml = async (reqHost) => {
  const now = Date.now();
  if (shellCache.html && now < shellCache.expiresAt) {
    return shellCache.html;
  }

  const hostLower = String(reqHost || "").split(":")[0].toLowerCase();
  const safeHost = ALLOWED_SHELL_HOSTS.has(hostLower) ? hostLower : "dh-servicehub.com";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const resp = await fetch(`https://${safeHost}/index.html`, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "text/html", "Cache-Control": "no-cache" }
    });
    if (resp.ok) {
      const html = await resp.text();
      if (html && html.includes("</head>")) {
        shellCache = { html, expiresAt: now + SHELL_TTL_MS };
        return html;
      }
    }
  } catch (err) {
    console.warn("⚠️ [seoRender] Shell fetch fallback triggered:", err?.message);
  } finally {
    clearTimeout(timer);
  }
  return "";
};

const getCachedRouteData = (key) => {
  const entry = routeDataCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    routeDataCache.delete(key);
    return null;
  }
  return entry.data;
};

const setCachedRouteData = (key, data) => {
  if (routeDataCache.size >= ROUTE_CACHE_MAX_SIZE) {
    const firstKey = routeDataCache.keys().next().value;
    if (firstKey !== undefined) routeDataCache.delete(firstKey);
  }
  routeDataCache.set(key, { data, expiresAt: Date.now() + ROUTE_CACHE_TTL_MS });
};

const loadPublishedGuides = async (db) => {
  const cached = getCachedRouteData("__catalog_official_guides__");
  if (cached) return cached;
  try {
    const snap = await db.collection("catalogs").doc("official_guides_bundle").get();
    const rawItems = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
    const result = {
      guides: normalizePublishedGuides(rawItems),
      generatedAt: snap.exists ? snap.data()?.generatedAt || null : null
    };
    setCachedRouteData("__catalog_official_guides__", result);
    return result;
  } catch (err) {
    console.warn("⚠️ [loadPublishedGuides] Fallback to static SEO_GUIDES:", err?.message);
    return { guides: SEO_GUIDES, generatedAt: null };
  }
};

const loadPublishedCommunityPosts = async (db, maxLimit = 50) => {
  const cacheKey = `__catalog_community_posts_${maxLimit}__`;
  const cached = getCachedRouteData(cacheKey);
  if (cached) return cached;
  try {
    const snap = await db
      .collection("community_posts")
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(maxLimit)
      .get();
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const normalized = normalizePublishedCommunityPosts(items);
    setCachedRouteData(cacheKey, normalized);
    return normalized;
  } catch (err) {
    console.warn("⚠️ [loadPublishedCommunityPosts] Fallback to []:", err?.message);
    return [];
  }
};

/**
 * 1. Dynamic Sitemap Endpoint (/sitemap.xml)
 * Reads ONLY 4 pre-built bundle documents on cache miss.
 */
exports.serveSitemap = onRequest(
  { region: "asia-southeast1", memory: "256MiB", timeoutSeconds: 30 },
  async (req, res) => {
    try {
      const now = Date.now();
      if (sitemapCache.xml && now < sitemapCache.expiresAt) {
        res.set("Content-Type", "application/xml; charset=utf-8");
        res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
        return res.status(200).send(sitemapCache.xml);
      }

      const db = getFirestore();
      const [partnersSnap, categoriesSnap, productsSnap, guidesSnap, communityPosts] = await Promise.all([
        db.collection("catalogs").doc("active_partners_bundle").get(),
        db.collection("catalogs").doc("categories_index").get(),
        db.collection("catalogs").doc("storefront_search_catalog").get(),
        db.collection("catalogs").doc("official_guides_bundle").get(),
        loadPublishedCommunityPosts(db, 50)
      ]);

      const xml = buildSitemapXml({
        partners: partnersSnap.exists ? partnersSnap.data()?.items : [],
        categories: categoriesSnap.exists ? categoriesSnap.data()?.items : [],
        products: productsSnap.exists ? productsSnap.data()?.items : [],
        guides: guidesSnap.exists ? guidesSnap.data()?.items : SEO_GUIDES,
        communityPosts,
        siteUrl: SITE_URL,
        lastmods: {
          partners: partnersSnap.exists ? partnersSnap.data()?.generatedAt : null,
          categories: categoriesSnap.exists ? categoriesSnap.data()?.generatedAt : null,
          products: productsSnap.exists ? productsSnap.data()?.generatedAt : null,
          guides: guidesSnap.exists ? guidesSnap.data()?.generatedAt : null,
          community: communityPosts[0]?.updatedAtIso || communityPosts[0]?.createdAtIso || null
        }
      });

      sitemapCache = { xml, expiresAt: now + SITEMAP_TTL_MS };
      res.set("Content-Type", "application/xml; charset=utf-8");
      res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
      return res.status(200).send(xml);
    } catch (err) {
      console.error("🔥 [serveSitemap] Error:", err);
      return res.status(500).send("Sitemap generation error");
    }
  }
);

/**
 * 1.5. Google Merchant Center Product Feed Endpoint (/merchant-feed.xml)
 * Reads ONLY 1 pre-built bundle document (catalogs/storefront_search_catalog) on cache miss.
 */
exports.serveMerchantFeed = onRequest(
  { region: "asia-southeast1", memory: "256MiB", timeoutSeconds: 30 },
  async (req, res) => {
    try {
      const now = Date.now();
      if (merchantFeedCache.xml && now < merchantFeedCache.expiresAt) {
        res.set("Content-Type", "application/xml; charset=utf-8");
        res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
        return res.status(200).send(merchantFeedCache.xml);
      }

      const db = getFirestore();
      const productsSnap = await db.collection("catalogs").doc("storefront_search_catalog").get();
      const xml = buildMerchantFeedXml({
        products: productsSnap.exists ? productsSnap.data()?.items : [],
        siteUrl: SITE_URL
      });

      merchantFeedCache = { xml, expiresAt: now + MERCHANT_FEED_TTL_MS };
      res.set("Content-Type", "application/xml; charset=utf-8");
      res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
      return res.status(200).send(xml);
    } catch (err) {
      console.error("🔥 [serveMerchantFeed] Error:", err);
      return res.status(500).send("Merchant feed generation error");
    }
  }
);

/**
 * 1.7. Official Guides RSS 2.0 Feed Endpoint (/rss.xml)
 * Reads ONLY 1 pre-built bundle document (catalogs/official_guides_bundle) on cache miss.
 */
exports.serveRssFeed = onRequest(
  { region: "asia-southeast1", memory: "256MiB", timeoutSeconds: 30 },
  async (req, res) => {
    try {
      const now = Date.now();
      if (rssFeedCache.xml && now < rssFeedCache.expiresAt) {
        res.set("Content-Type", "application/rss+xml; charset=utf-8");
        res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
        return res.status(200).send(rssFeedCache.xml);
      }

      const db = getFirestore();
      const [guidesSnap, communityPosts] = await Promise.all([
        db.collection("catalogs").doc("official_guides_bundle").get(),
        loadPublishedCommunityPosts(db, 20)
      ]);
      const xml = buildRssFeedXml({
        guides: guidesSnap.exists ? guidesSnap.data()?.items : SEO_GUIDES,
        communityPosts,
        siteUrl: SITE_URL
      });

      rssFeedCache = { xml, expiresAt: now + RSS_FEED_TTL_MS };
      res.set("Content-Type", "application/rss+xml; charset=utf-8");
      res.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
      return res.status(200).send(xml);
    } catch (err) {
      console.error("🔥 [serveRssFeed] Error:", err);
      return res.status(500).send("RSS feed generation error");
    }
  }
);

/**
 * 2. Unified SEO/AI HTML Renderer for Public Routes
 * Reads at most 1 Firestore doc on cache miss; CDN caches response for 1 hour.
 */
exports.seoRender = onRequest(
  { region: "asia-southeast1", memory: "256MiB", timeoutSeconds: 30 },
  async (req, res) => {
    try {
      const rawPath = req.path || "/";
      const rawClean = String(rawPath).split("?")[0].split("#")[0];
      const cleanPath = rawClean.length > 1 ? rawClean.replace(/\/+$/, "") : (rawClean || "/");
      const db = getFirestore();

      let data = getCachedRouteData(cleanPath);
      if (!data) {
        data = {};
        let matchedKnownRoute = false;
        if (cleanPath === "/" || cleanPath === "") {
          matchedKnownRoute = true;
          const [catSnap, partnersSnap] = await Promise.all([
            db.collection("catalogs").doc("categories_index").get(),
            db.collection("catalogs").doc("active_partners_bundle").get()
          ]);
          data.categories = catSnap.exists && Array.isArray(catSnap.data()?.items) ? catSnap.data().items : [];
          data.partners = partnersSnap.exists && Array.isArray(partnersSnap.data()?.items) ? partnersSnap.data().items : [];
        } else if (cleanPath === "/providers" || cleanPath.startsWith("/providers/province/")) {
          matchedKnownRoute = true;
          const snap = await db.collection("catalogs").doc("active_partners_bundle").get();
          data.partners = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
        } else if (cleanPath.startsWith("/store/")) {
          matchedKnownRoute = true;
          const storeId = decodeURIComponent(cleanPath.slice("/store/".length)).trim();
          if (storeId) {
            const snap = await db.collection("ActivePartners").doc(storeId).get();
            data.partner = snap.exists ? { id: snap.id, ...snap.data() } : null;
          }
        } else if (cleanPath.startsWith("/product/")) {
          matchedKnownRoute = true;
          const productId = decodeURIComponent(cleanPath.slice("/product/".length)).trim();
          if (productId) {
            let snap = await db.collection("products").doc(productId).get();
            if (!snap.exists && productId.toUpperCase() !== productId) {
              snap = await db.collection("products").doc(productId.toUpperCase()).get();
            }
            data.product = snap.exists ? { id: snap.id, ...snap.data() } : null;
          }
        } else if (cleanPath === "/categories") {
          matchedKnownRoute = true;
          const snap = await db.collection("catalogs").doc("categories_index").get();
          data.categories = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
        } else if (cleanPath.startsWith("/category/")) {
          matchedKnownRoute = true;
          const segments = cleanPath
            .slice("/category/".length)
            .split("/")
            .map((s) => s.trim())
            .filter(Boolean);
          const rawType = decodeURIComponent(segments[0] || "").trim();
          const canonicalType = resolveCategoryAlias(rawType);
          if (canonicalType) {
            if (segments.length >= 2) {
              let allCatalogItems = getCachedRouteData("__catalog_storefront_search__");
              if (!allCatalogItems) {
                const catalogSnap = await db.collection("catalogs").doc("storefront_search_catalog").get();
                allCatalogItems = catalogSnap.exists && Array.isArray(catalogSnap.data()?.items)
                  ? catalogSnap.data().items
                  : [];
                setCachedRouteData("__catalog_storefront_search__", allCatalogItems);
              }
              data.categoryItems = allCatalogItems.filter(
                (item) => resolveCategoryAlias(item?.category || "") === canonicalType
              );
            } else {
              const snap = await db.collection("catalogs").doc(`cat_${canonicalType}`).get();
              data.items = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
            }
          }
        } else if (cleanPath === "/guides" || cleanPath.startsWith("/guides/")) {
          matchedKnownRoute = true;
          const { guides } = await loadPublishedGuides(db);
          data.guides = guides;
        } else if (cleanPath === "/community") {
          matchedKnownRoute = true;
          data.communityPosts = await loadPublishedCommunityPosts(db, 15);
        } else if (cleanPath.startsWith("/community/")) {
          matchedKnownRoute = true;
          const postId = decodeURIComponent(cleanPath.slice("/community/".length)).trim();
          if (postId) {
            const snap = await db.collection("community_posts").doc(postId).get();
            data.communityPost = snap.exists ? { id: snap.id, ...snap.data() } : null;
          }
        } else if (cleanPath.startsWith("/info/")) {
          matchedKnownRoute = true;
          const slug = decodeURIComponent(cleanPath.slice("/info/".length)).trim().toLowerCase();
          if (INFO_HELP_SLUGS.includes(slug)) {
            const snap = await db.collection("settings").doc("info_help_pages").get();
            data.infoPage = snap.exists ? (snap.data()?.pages?.[slug] || null) : null;
          }
        }
        if (matchedKnownRoute) {
          setCachedRouteData(cleanPath, data);
        }
      }

      const payload = buildPageSeoPayload(cleanPath, data, SITE_URL);
      const shellHtml = await fetchSpaShellHtml(req.headers["x-forwarded-host"] || req.headers.host);
      const finalHtml = injectSeoIntoShell(shellHtml, payload);

      res.set("Content-Type", "text/html; charset=utf-8");
      const hasQueryParams = req.query && Object.keys(req.query).length > 0;
      if (payload.status === 200 && !hasQueryParams) {
        res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=60");
      } else {
        res.set("Cache-Control", "no-store");
      }
      return res.status(payload.status).send(finalHtml);
    } catch (err) {
      console.error("🔥 [seoRender] Error:", err);
      return res.status(500).send("Render error");
    }
  }
);

exports._internal = {
  escapeHtml,
  escapeXml,
  safeJsonLd,
  buildCanonical,
  formatLastModDate,
  resolveCategoryAlias,
  getCategoryThaiLabel,
  normalizeProvinceParam,
  extractProvinceFromPartner,
  normalizeDistrictParam,
  extractDistrictFromPartner,
  buildSitemapXml,
  buildMerchantFeedXml,
  buildRssFeedXml,
  normalizePublishedGuides,
  normalizePublishedCommunityPosts,
  extractYouTubeVideoId,
  sanitizeMerchantText,
  isBatteryProduct,
  buildPageSeoPayload,
  injectSeoIntoShell
};
