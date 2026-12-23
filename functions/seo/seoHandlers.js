/**
 * 🔍 SEO & AI Search (GEO) Server Handlers (Cloud Functions v2 — asia-southeast1)
 * - serveSitemap: Dynamic XML sitemap built from pre-aggregated catalog bundles (3 reads on cache miss).
 * - seoRender: Unified HTML shell injector for public routes (/providers, /store/:id, /product/:id, /categories, /category/:type, /hardware-scanner).
 *   Serves identical semantic HTML + JSON-LD to both bots and human browsers (zero cloaking, CDN-cacheable).
 */

const { onRequest } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");

const SITE_URL = "https://dh-servicehub.com";
const DEFAULT_OG_IMAGE = `${SITE_URL}/logo.png`;
const MAX_SITEMAP_URLS = 45000;
const SITEMAP_TTL_MS = 30 * 60 * 1000;
const SHELL_TTL_MS = 10 * 60 * 1000;
const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000;
const ROUTE_CACHE_MAX_SIZE = 500;

const ALLOWED_SHELL_HOSTS = new Set([
  "dh-servicehub.com",
  "www.dh-servicehub.com",
  "dh-notebook-frontend.web.app",
  "dh-notebook-frontend.firebaseapp.com"
]);

let sitemapCache = { xml: null, expiresAt: 0 };
let shellCache = { html: null, expiresAt: 0 };
const routeDataCache = new Map();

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

/**
 * Pure builder for sitemap.xml from pre-aggregated bundle arrays.
 */
const buildSitemapXml = ({ partners = [], categories = [], products = [], siteUrl = SITE_URL } = {}) => {
  const seen = new Set();
  const entries = [];

  const addUrl = (path, priority = "0.7", changefreq = "weekly") => {
    if (entries.length >= MAX_SITEMAP_URLS) return;
    const loc = buildCanonical(path, siteUrl);
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
    );
  };

  addUrl("/", "1.0", "daily");
  addUrl("/providers", "0.9", "daily");
  addUrl("/categories", "0.9", "weekly");
  addUrl("/hardware-scanner", "0.8", "monthly");

  (Array.isArray(partners) ? partners : []).forEach((p) => {
    const pid = p && (p.id || p.partnerId);
    const hasName = Boolean(p && (p.storeName || p.partnerName));
    if (pid && hasName && p.isActive !== false && Number(p.points || 0) > 0) {
      addUrl(`/store/${encodeURIComponent(String(pid))}`, "0.8", "weekly");
    }
  });

  (Array.isArray(categories) ? categories : []).forEach((c) => {
    const type = c && (c.type || c.name);
    if (type) {
      addUrl(`/category/${encodeURIComponent(String(type).toLowerCase())}`, "0.8", "weekly");
    }
  });

  (Array.isArray(products) ? products : []).forEach((prod) => {
    const pid = prod && (prod.sku || prod.id);
    if (pid && prod.isActive !== false) {
      addUrl(`/product/${encodeURIComponent(String(pid))}`, "0.7", "weekly");
    }
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
};

/**
 * Pure builder producing head metadata, JSON-LD, and semantic #root HTML for a given pathname.
 */
const buildPageSeoPayload = (pathname = "/", data = {}, siteUrl = SITE_URL) => {
  const cleanPath = String(pathname || "/").split("?")[0].split("#")[0];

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
      numberOfItems: Math.min(partners.length, 30),
      itemListElement: partners.slice(0, 30).map((p, idx) => {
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
            ...(p.address ? { address: { "@type": "PostalAddress", streetAddress: p.address, addressCountry: "TH" } } : {})
          }
        };
      })
    };

    const listItemsHtml = partners
      .slice(0, 50)
      .map((p) => {
        const id = encodeURIComponent(String(p.id || p.partnerId || ""));
        const name = escapeHtml(p.storeName || p.partnerName || "ร้านซ่อมคอมพาร์ทเนอร์");
        const services = escapeHtml(p.services || "บริการซ่อมคอมพิวเตอร์และโน๊ตบุ๊ค");
        const address = p.address ? `<p>${escapeHtml(p.address)}</p>` : "";
        const phone = p.phone ? `<p>โทร: ${escapeHtml(p.phone)}</p>` : "";
        return `<li><article><h2><a href="/store/${id}">${name}</a></h2><p>${services}</p>${address}${phone}</article></li>`;
      })
      .join("");

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>รวมร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊คใกล้ฉัน ทั่วไทย</h1><p>${escapeHtml(description)}</p><ul>${listItemsHtml}</ul><p><a href="/categories">ดูหมวดหมู่อะไหล่โน๊ตบุ๊คทั้งหมด</a></p></main>`;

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

  if (cleanPath.startsWith("/store/")) {
    const storeId = decodeURIComponent(cleanPath.slice("/store/".length)).trim();
    const partner = data.partner || null;

    if (!partner || partner.isActive === false) {
      return {
        status: 404,
        noindex: true,
        title: "ไม่พบข้อมูลร้านซ่อมคอม | DH-Servicehub",
        description: "ไม่พบข้อมูลร้านค้าหรือร้านอาจปิดให้บริการชั่วคราว",
        canonical: buildCanonical(cleanPath, siteUrl),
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

    const storeJsonLd = {
      "@context": "https://schema.org",
      "@type": "ComputerRepair",
      name: storeName,
      url: canonical,
      image: ogImage,
      description: services,
      ...(partner.phone ? { telephone: partner.phone } : {}),
      ...(partner.address ? { address: { "@type": "PostalAddress", streetAddress: partner.address, addressCountry: "TH" } } : {}),
      ...(hasGeo ? { geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng } } : {}),
      ...(partner.googleMapLink ? { hasMap: partner.googleMapLink } : {}),
      ...(partner.openHours ? { openingHours: partner.openHours } : {})
    };

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(storeName)}</h1><p>${escapeHtml(services)}</p>${partner.address ? `<p>ที่อยู่: ${escapeHtml(partner.address)}</p>` : ""}${partner.phone ? `<p>โทร: ${escapeHtml(partner.phone)}</p>` : ""}${partner.openHours ? `<p>เวลาทำการ: ${escapeHtml(partner.openHours)}</p>` : ""}<p><a href="/providers">กลับหน้ารวมร้านซ่อมคอมใกล้ฉัน</a></p></main>`;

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
        canonical: buildCanonical(cleanPath, siteUrl),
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
    const desc = (product.shortDescription || `${name} อะไหล่โน๊ตบุ๊คคุณภาพจาก DH Notebook จัดส่งทั่วประเทศไทย`).slice(0, 160);
    const canonical = buildCanonical(`/product/${encodeURIComponent(productId)}`, siteUrl);

    const productJsonLd = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name,
      image: [imageUrl],
      description: desc,
      sku: product.sku || productId,
      brand: { "@type": "Brand", name: product.brand || "OEM" },
      offers: {
        "@type": "Offer",
        url: canonical,
        priceCurrency: "THB",
        price,
        availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        seller: { "@type": "Organization", name: "DH Notebook" }
      }
    };

    const semanticHtml = `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(name)}</h1><p>${escapeHtml(desc)}</p>${price > 0 ? `<p>ราคา: ${price} บาท</p>` : ""}<p>สถานะ: ${stock > 0 ? "มีสินค้าพร้อมส่ง" : "สอบถามสต๊อกกับแอดมิน"}</p><p><a href="/categories">หมวดหมู่อะไหล่ทั้งหมด</a> · <a href="/providers">หาร้านซ่อมคอมใกล้ฉัน</a></p></main>`;

    return {
      status: 200,
      noindex: false,
      title: `${name} | DH Notebook`,
      description: desc,
      canonical,
      ogType: "product",
      ogImage: imageUrl,
      jsonLdList: [
        productJsonLd,
        getBreadcrumbJsonLd([
          { name: "หน้าแรก", path: "/" },
          ...(product.category ? [{ name: product.category, path: `/category/${encodeURIComponent(String(product.category).toLowerCase())}` }] : []),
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
    const type = decodeURIComponent(cleanPath.slice("/category/".length)).trim();
    const items = Array.isArray(data.items) ? data.items : [];
    const title = `${type} | หมวดหมู่อะไหล่โน๊ตบุ๊ค DH-Servicehub`;
    const description = `เลือกซื้อ ${type} คุณภาพสูงจาก DH Notebook (DH-Servicehub) จัดส่งรวดเร็วทั่วประเทศ`;
    const canonical = buildCanonical(`/category/${encodeURIComponent(type)}`, siteUrl);
    const listHtml = items
      .slice(0, 50)
      .map((p) => `<li><a href="/product/${encodeURIComponent(String(p.sku || p.id || ""))}">${escapeHtml(p.name || p.sku || "")}</a></li>`)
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
        getBreadcrumbJsonLd([
          { name: "หน้าหลัก", path: "/" },
          { name: "หมวดหมู่อะไหล่", path: "/categories" },
          { name: type, path: `/category/${encodeURIComponent(type)}` }
        ], siteUrl)
      ],
      semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>${escapeHtml(type)}</h1><p>${escapeHtml(description)}</p><ul>${listHtml}</ul></main>`
    };
  }

  // /hardware-scanner or fallback
  const canonical = buildCanonical("/hardware-scanner", siteUrl);
  const title = "โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค หาอะไหล่ตรงรุ่นฟรี | DH-Servicehub";
  const description = "ดาวน์โหลด DH Hardware Scanner ฟรี เพื่อตรวจสอบรุ่นหน้าจอ แบตเตอรี่ เมนบอร์ด แรม และฮาร์ดดิสก์ สำหรับเทียบหาอะไหล่โน๊ตบุ๊คตรงรุ่นได้แม่นยำ";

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
        description
      },
      getBreadcrumbJsonLd([{ name: "หน้าหลัก", path: "/" }, { name: "โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค", path: "/hardware-scanner" }], siteUrl)
    ],
    semanticHtml: `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif"><h1>โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊คฟรี (DH Hardware Scanner)</h1><p>${escapeHtml(description)}</p><p><a href="/providers">ค้นหาร้านซ่อมคอมใกล้ฉัน</a> · <a href="/categories">หมวดหมู่อะไหล่</a></p></main>`
  };
};

/**
 * Inject dynamic SEO tags, JSON-LD, and semantic #root content into the SPA index.html shell.
 */
const injectSeoIntoShell = (shellHtml, payload) => {
  const headTags = [
    `<title>${escapeHtml(payload.title)}</title>`,
    `<meta name="description" content="${escapeHtml(payload.description)}" />`,
    payload.noindex ? `<meta name="robots" content="noindex" />` : "",
    `<link rel="canonical" href="${escapeHtml(payload.canonical)}" />`,
    `<meta property="og:site_name" content="DH-Servicehub (DH Notebook)" />`,
    `<meta property="og:locale" content="th_TH" />`,
    `<meta property="og:type" content="${escapeHtml(payload.ogType || "website")}" />`,
    `<meta property="og:url" content="${escapeHtml(payload.canonical)}" />`,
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
      headers: { Accept: "text/html" }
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

/**
 * 1. Dynamic Sitemap Endpoint (/sitemap.xml)
 * Reads ONLY 3 pre-built bundle documents on cache miss.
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
      const [partnersSnap, categoriesSnap, productsSnap] = await Promise.all([
        db.collection("catalogs").doc("active_partners_bundle").get(),
        db.collection("catalogs").doc("categories_index").get(),
        db.collection("catalogs").doc("storefront_search_catalog").get()
      ]);

      const xml = buildSitemapXml({
        partners: partnersSnap.exists ? partnersSnap.data()?.items : [],
        categories: categoriesSnap.exists ? categoriesSnap.data()?.items : [],
        products: productsSnap.exists ? productsSnap.data()?.items : [],
        siteUrl: SITE_URL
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
 * 2. Unified SEO/AI HTML Renderer for Public Routes
 * Reads at most 1 Firestore doc on cache miss; CDN caches response for 1 hour.
 */
exports.seoRender = onRequest(
  { region: "asia-southeast1", memory: "256MiB", timeoutSeconds: 30 },
  async (req, res) => {
    try {
      const rawPath = req.path || "/";
      const cleanPath = String(rawPath).split("?")[0].split("#")[0];
      const db = getFirestore();

      let data = getCachedRouteData(cleanPath);
      if (!data) {
        data = {};
        if (cleanPath === "/providers") {
          const snap = await db.collection("catalogs").doc("active_partners_bundle").get();
          data.partners = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
        } else if (cleanPath.startsWith("/store/")) {
          const storeId = decodeURIComponent(cleanPath.slice("/store/".length)).trim();
          if (storeId) {
            const snap = await db.collection("ActivePartners").doc(storeId).get();
            data.partner = snap.exists ? { id: snap.id, ...snap.data() } : null;
          }
        } else if (cleanPath.startsWith("/product/")) {
          const productId = decodeURIComponent(cleanPath.slice("/product/".length)).trim();
          if (productId) {
            let snap = await db.collection("products").doc(productId).get();
            if (!snap.exists && productId.toUpperCase() !== productId) {
              snap = await db.collection("products").doc(productId.toUpperCase()).get();
            }
            data.product = snap.exists ? { id: snap.id, ...snap.data() } : null;
          }
        } else if (cleanPath === "/categories") {
          const snap = await db.collection("catalogs").doc("categories_index").get();
          data.categories = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
        } else if (cleanPath.startsWith("/category/")) {
          const type = decodeURIComponent(cleanPath.slice("/category/".length)).trim().toLowerCase();
          if (type) {
            const snap = await db.collection("catalogs").doc(`cat_${type}`).get();
            data.items = snap.exists && Array.isArray(snap.data()?.items) ? snap.data().items : [];
          }
        }
        setCachedRouteData(cleanPath, data);
      }

      const payload = buildPageSeoPayload(cleanPath, data, SITE_URL);
      const shellHtml = await fetchSpaShellHtml(req.headers["x-forwarded-host"] || req.headers.host);
      const finalHtml = injectSeoIntoShell(shellHtml, payload);

      res.set("Content-Type", "text/html; charset=utf-8");
      if (payload.status === 200) {
        res.set("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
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
  buildSitemapXml,
  buildPageSeoPayload,
  injectSeoIntoShell
};
