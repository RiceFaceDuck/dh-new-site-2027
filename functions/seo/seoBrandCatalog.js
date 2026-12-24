const MIN_SITEMAP_BRAND_ITEMS = 3;

const BRAND_CATALOG = [
  {
    slug: "asus",
    displayName: "ASUS",
    thaiName: "เอซุส",
    popularSeries: ["Vivobook", "ROG", "TUF Gaming", "Zenbook", "ExpertBook"],
    aliases: ["asus", "เอซุส", "อัสซุส", "rog", "tuf", "vivobook", "zenbook", "expertbook"],
    matchRegex: /\b(?:asus|rog|tuf|vivobook|zenbook|expertbook|proart)\b/i
  },
  {
    slug: "acer",
    displayName: "Acer",
    thaiName: "เอเซอร์",
    popularSeries: ["Aspire", "Nitro 5", "Swift", "Predator", "TravelMate"],
    aliases: ["acer", "เอเซอร์", "aspire", "nitro", "predator", "travelmate"],
    matchRegex: /\b(?:acer|aspire|nitro|predator|travelmate|extensa)\b/i
  },
  {
    slug: "lenovo",
    displayName: "Lenovo",
    thaiName: "เลอโนโว",
    popularSeries: ["IdeaPad", "ThinkPad", "Legion", "LOQ", "Yoga", "ThinkBook"],
    aliases: ["lenovo", "เลอโนโว", "เลโนโว", "ideapad", "thinkpad", "legion", "loq", "thinkbook", "yoga"],
    matchRegex: /\b(?:lenovo|ideapad|thinkpad|legion|loq|thinkbook|yoga)\b/i
  },
  {
    slug: "hp",
    displayName: "HP",
    thaiName: "เอชพี",
    popularSeries: ["Pavilion", "Victus", "ProBook", "EliteBook", "Envy", "OMEN"],
    aliases: ["hp", "เอชพี", "pavilion", "victus", "probook", "elitebook", "envy", "omen", "compaq"],
    matchRegex: /\b(?:hp|pavilion|victus|probook|elitebook|envy|omen|spectre|compaq)\b/i
  },
  {
    slug: "dell",
    displayName: "Dell",
    thaiName: "เดลล์",
    popularSeries: ["Inspiron", "Latitude", "Vostro", "G15", "XPS", "Alienware"],
    aliases: ["dell", "เดลล์", "inspiron", "latitude", "vostro", "xps", "alienware"],
    matchRegex: /\b(?:dell|inspiron|latitude|vostro|xps|alienware|precision)\b/i
  },
  {
    slug: "msi",
    displayName: "MSI",
    thaiName: "เอ็มเอสไอ",
    popularSeries: ["Katana", "Thin / GF", "Cyborg", "Modern", "Bravo", "Prestige"],
    aliases: ["msi", "เอ็มเอสไอ", "katana", "cyborg", "gf63", "gf66", "prestige", "stealth"],
    matchRegex: /\b(?:msi|katana|cyborg|gf63|gf66|ge66|prestige|stealth|raider)\b/i
  },
  {
    slug: "apple",
    displayName: "Apple",
    thaiName: "แอปเปิล",
    popularSeries: ["MacBook Air", "MacBook Pro"],
    aliases: ["apple", "แอปเปิล", "macbook", "mac", "imac"],
    matchRegex: /\b(?:apple|macbook|imac)\b/i
  },
  {
    slug: "huawei",
    displayName: "Huawei",
    thaiName: "หัวเว่ย",
    popularSeries: ["MateBook D", "MateBook 14", "MateBook X Pro"],
    aliases: ["huawei", "หัวเว่ย", "matebook"],
    matchRegex: /\b(?:huawei|matebook)\b/i
  },
  {
    slug: "gigabyte",
    displayName: "Gigabyte",
    thaiName: "กิกะไบต์",
    popularSeries: ["G5 / G6", "AORUS", "AERO"],
    aliases: ["gigabyte", "กิกะไบต์", "aorus", "aero"],
    matchRegex: /\b(?:gigabyte|aorus|aero)\b/i
  },
  {
    slug: "samsung",
    displayName: "Samsung",
    thaiName: "ซัมซุง",
    popularSeries: ["Galaxy Book"],
    aliases: ["samsung", "ซัมซุง", "galaxy book"],
    matchRegex: /\b(?:samsung|galaxy\s*book)\b/i
  },
  {
    slug: "toshiba",
    displayName: "Toshiba",
    thaiName: "โตชิบา",
    popularSeries: ["Satellite", "Portege", "Tecra", "Dynabook"],
    aliases: ["toshiba", "โตชิบา", "dynabook", "satellite", "portege", "tecra"],
    matchRegex: /\b(?:toshiba|dynabook|satellite|portege|tecra)\b/i
  },
  {
    slug: "sony",
    displayName: "Sony",
    thaiName: "โซนี่",
    popularSeries: ["VAIO"],
    aliases: ["sony", "โซนี่", "vaio"],
    matchRegex: /\b(?:sony|vaio)\b/i
  }
];

const BRAND_BY_SLUG = new Map(BRAND_CATALOG.map((b) => [b.slug, b]));

const normalizeBrandParam = (raw = "") => {
  let decoded = String(raw || "").trim();
  if (!decoded) return null;
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // keep raw if malformed URI
  }
  const cleaned = decoded
    .replace(/^(?:ยี่ห้อ\s*:?\s*|brand\s*:?\s*)/i, "")
    .trim()
    .toLowerCase();
  if (!cleaned) return null;
  if (BRAND_BY_SLUG.has(cleaned)) return BRAND_BY_SLUG.get(cleaned);
  for (const entry of BRAND_CATALOG) {
    if (entry.aliases.includes(cleaned)) return entry;
  }
  return null;
};

const matchesProductBrand = (product, brandSlug) => {
  if (!product || typeof product !== "object" || !brandSlug) return false;
  const target = BRAND_BY_SLUG.get(brandSlug);
  if (!target) return false;

  const rawBrand = String(product.brand || "").trim();
  if (rawBrand) {
    const resolvedFromBrandField = normalizeBrandParam(rawBrand);
    if (resolvedFromBrandField) {
      return resolvedFromBrandField.slug === target.slug;
    }
  }

  const haystack = `${product.name || product.productName || ""} ${product.model || ""}`;
  return target.matchRegex.test(haystack);
};

const buildBrandCategorySeoContent = (canonicalCategory, thaiCategoryLabel, brandEntry, itemCount = 0) => {
  const brandName = brandEntry?.displayName || "";
  const series = Array.isArray(brandEntry?.popularSeries) ? brandEntry.popularSeries : [];
  const top3Series = series.slice(0, 3).join(" / ");
  const seriesList = series.join(", ");

  const title = top3Series
    ? `${thaiCategoryLabel} ${brandName} (${top3Series}) | DH-Servicehub`
    : `${thaiCategoryLabel} ${brandName} | DH-Servicehub`;

  const description = `รวม ${thaiCategoryLabel} สำหรับโน๊ตบุ๊ค ${brandName} รุ่นยอดนิยม ${seriesList} (${itemCount} รายการ) คัดสเปกที่ตรงหรือใกล้เคียงที่ใช้แทนกันได้ จัดส่งทั่วไทย`.slice(0, 160);

  const h1 = `${thaiCategoryLabel} ${brandName}`;

  const directAnswer = `การเลือก${thaiCategoryLabel}สำหรับโน๊ตบุ๊ค ${brandName} (เช่น ${seriesList}) ควรเทียบจากรหัส Part Number หรือสเปกเครื่องจริงก่อนสั่งซื้อ เพราะโน๊ตบุ๊คบางเครื่องอาจเป็นเครื่องต่างประเทศหรือเคยดัดแปลงมาก่อน หากไม่ทราบรหัสสามารถใช้โปรแกรมสแกนเช็กสเปกฟรีหรือทัก LINE @dhnotebook ส่งรูปรุ่นเครื่องให้ทีมช่างช่วยเทียบอะไหล่ที่ตรงสเปกหรือใกล้เคียงที่ใช้งานทดแทนกันได้ก่อนสั่งซื้อ`;

  const faqs = [
    {
      question: `เช็กรุ่น${thaiCategoryLabel} ${brandName} ก่อนสั่งซื้ออย่างไรให้เหมาะกับเครื่อง?`,
      answer: `ดูชื่อรุ่นใต้เครื่อง ${brandName} (เช่น ${top3Series || brandName}) หรือใช้โปรแกรมสแกนเช็กสเปกฟรีเพื่ออ่านรหัสพาร์ต แล้วส่งให้ทีมงานช่วยเทียบสเปกที่ใช้งานทดแทนกันได้ทาง LINE @dhnotebook`
    },
    {
      question: `สั่งซื้อ${thaiCategoryLabel} ${brandName} จาก DH-Servicehub จัดส่งและรับประกันอย่างไร?`,
      answer: "มีบริการจัดส่งทั่วประเทศไทย พร้อมเงื่อนไขการรับประกันและบริการหลังการขายที่ชัดเจน ดูรายละเอียดได้ที่หน้า /info/after-sales"
    },
    {
      question: `ถ้าต้องการให้ช่างช่วยเปลี่ยน${thaiCategoryLabel} ${brandName} ใกล้บ้านทำอย่างไร?`,
      answer: "สามารถค้นหาร้านซ่อมคอมพิวเตอร์และโน๊ตบุ๊คพาร์ทเนอร์ใกล้บ้านด้วยพิกัด GPS ได้ที่หน้า /providers เพื่อติดต่อช่างโดยตรง"
    }
  ];

  return { title, description, h1, directAnswer, faqs };
};

module.exports = {
  MIN_SITEMAP_BRAND_ITEMS,
  BRAND_CATALOG,
  normalizeBrandParam,
  matchesProductBrand,
  buildBrandCategorySeoContent
};
