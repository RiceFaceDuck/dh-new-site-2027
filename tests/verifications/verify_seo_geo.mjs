import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = path.resolve('Management System');
const distDir = path.join(rootDir, 'dh-frontend', 'dist');

// 1. Check built static crawler files
const robotsPath = path.join(distDir, 'robots.txt');
const llmsPath = path.join(distDir, 'llms.txt');
const indexHtmlPath = path.join(distDir, 'index.html');

assert.ok(fs.existsSync(robotsPath), 'dist/robots.txt must exist');
assert.ok(fs.existsSync(llmsPath), 'dist/llms.txt must exist');
assert.ok(fs.existsSync(indexHtmlPath), 'dist/index.html must exist');

const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
assert.ok(robotsTxt.includes('Sitemap: https://dh-servicehub.com/sitemap.xml'), 'robots.txt must declare sitemap');
assert.ok(robotsTxt.includes('OAI-SearchBot'), 'robots.txt must allow OAI-SearchBot');
assert.ok(robotsTxt.includes('Disallow: /checkout'), 'robots.txt must disallow /checkout');

const llmsTxt = fs.readFileSync(llmsPath, 'utf8');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/providers'), 'llms.txt must link /providers');
assert.ok(llmsTxt.includes('/providers/province/'), 'llms.txt must include /providers/province/');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/category/panel'), 'llms.txt must link /category/panel');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/category/panel/asus'), 'llms.txt must link /category/panel/asus');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/guides'), 'llms.txt must link /guides');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/community'), 'llms.txt must link /community');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/promotions'), 'llms.txt must link /promotions');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/rss.xml'), 'llms.txt must link /rss.xml');
assert.ok(llmsTxt.includes('https://dh-servicehub.com/info/help-center'), 'llms.txt must link /info/help-center');
assert.ok(!llmsTxt.includes('แท้') && !llmsTxt.includes('100%') && !llmsTxt.includes('ใช้ได้แน่นอน'), 'llms.txt must not contain forbidden copy terms');
assert.ok(!/(battery|แบตเตอรี่)/i.test(llmsTxt), 'llms.txt must not contain battery terms');

const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
assert.ok(indexHtml.includes('https://dh-servicehub.com/'), 'dist/index.html must contain canonical URL');
assert.ok(indexHtml.includes('data-seo-static="true"'), 'dist/index.html must contain static JSON-LD marker');
assert.ok(indexHtml.includes('https://www.dhnotebook.com/'), 'dist/index.html must link sameAs dhnotebook.com');
assert.ok(indexHtml.includes('"@type": "FAQPage"'), 'dist/index.html must include FAQPage schema');
assert.ok(!indexHtml.includes('/search?q='), 'dist/index.html must not contain disallowed /search?q= SearchAction');
assert.ok(indexHtml.includes('https://www.googletagmanager.com/gtag/js?id=G-F48YMT88SY'), 'dist/index.html must include gtag.js G-F48YMT88SY');
assert.ok(indexHtml.includes('send_page_view: false'), 'dist/index.html gtag config must set send_page_view: false');
assert.ok(indexHtml.includes('type="application/rss+xml"') && indexHtml.includes('https://dh-servicehub.com/rss.xml'), 'dist/index.html must declare RSS autodiscovery link');

// 2. Check firebase.json rewrites order
const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf8'));
const frontendSite = firebaseJson.hosting.find((h) => h.site === 'dh-notebook-frontend');
assert.ok(frontendSite, 'dh-notebook-frontend site config must exist');

const rewrites = frontendSite.rewrites;
const sitemapIdx = rewrites.findIndex((r) => r.source === '/sitemap.xml' && r.function?.functionId === 'serveSitemap');
const merchantFeedIdx = rewrites.findIndex((r) => r.source === '/merchant-feed.xml' && r.function?.functionId === 'serveMerchantFeed');
const rssFeedIdx = rewrites.findIndex((r) => r.source === '/rss.xml' && r.function?.functionId === 'serveRssFeed');
const homeIdx = rewrites.findIndex((r) => r.source === '/' && r.function?.functionId === 'seoRender');
const providersIdx = rewrites.findIndex((r) => r.source === '/providers' && r.function?.functionId === 'seoRender');
const providersProvIdx = rewrites.findIndex((r) => r.source === '/providers/province/**' && r.function?.functionId === 'seoRender');
const storeIdx = rewrites.findIndex((r) => r.source === '/store/**' && r.function?.functionId === 'seoRender');
const productIdx = rewrites.findIndex((r) => r.source === '/product/**' && r.function?.functionId === 'seoRender');
const infoIdx = rewrites.findIndex((r) => r.source === '/info/**' && r.function?.functionId === 'seoRender');
const guidesIdx = rewrites.findIndex((r) => r.source === '/guides' && r.function?.functionId === 'seoRender');
const guidesSlugIdx = rewrites.findIndex((r) => r.source === '/guides/**' && r.function?.functionId === 'seoRender');
const communityIdx = rewrites.findIndex((r) => r.source === '/community' && r.function?.functionId === 'seoRender');
const communityPostIdx = rewrites.findIndex((r) => r.source === '/community/**' && r.function?.functionId === 'seoRender');
const catchAllIdx = rewrites.findIndex((r) => r.source === '**' && r.destination === '/index.html');

assert.ok(sitemapIdx >= 0 && merchantFeedIdx >= 0 && rssFeedIdx >= 0 && homeIdx >= 0 && providersIdx >= 0 && providersProvIdx >= 0 && storeIdx >= 0 && productIdx >= 0 && infoIdx >= 0 && guidesIdx >= 0 && guidesSlugIdx >= 0 && communityIdx >= 0 && communityPostIdx >= 0 && catchAllIdx >= 0, 'All required rewrites must exist');
assert.ok(sitemapIdx < catchAllIdx && merchantFeedIdx < catchAllIdx && rssFeedIdx < catchAllIdx && homeIdx < catchAllIdx && providersIdx < catchAllIdx && providersProvIdx < catchAllIdx && storeIdx < catchAllIdx && productIdx < catchAllIdx && infoIdx < catchAllIdx && guidesIdx < catchAllIdx && guidesSlugIdx < catchAllIdx && communityIdx < catchAllIdx && communityPostIdx < catchAllIdx, 'SEO rewrites must precede ** catch-all');

// 3. Check seoHandlers pure builders
const seoHandlers = require(path.join(rootDir, 'functions', 'seo', 'seoHandlers.js'));
const { buildSitemapXml, buildMerchantFeedXml, buildRssFeedXml, normalizePublishedGuides, extractYouTubeVideoId, buildPageSeoPayload, injectSeoIntoShell, extractProvinceFromPartner, extractDistrictFromPartner, formatLastModDate } = seoHandlers._internal;

const xml = buildSitemapXml({
  partners: [
    { id: 'shop-1', storeName: 'ร้านซ่อมคอม A&B', isActive: true, points: 10 },
    { id: 'shop-zero', storeName: 'Zero Credit', isActive: true, points: 0 },
    { id: 'shop-inactive', storeName: 'Closed Shop', isActive: false, points: 10 }
  ],
  categories: [
    { type: 'panel' },
    { type: 'screen' },
    { type: 'ลำโพง' },
    { type: 'built in audio' }
  ],
  products: [{ sku: 'SCR-001', isActive: true }]
});

assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'Sitemap must have XML header');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/providers</loc>'), 'Sitemap must include /providers');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/store/shop-1</loc>'), 'Sitemap must include active partner');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/store/shop-zero</loc>'), 'Hybrid SEO-Safe: Sitemap must retain active zero-credit partner');
assert.ok(!xml.includes('shop-inactive'), 'Sitemap must exclude inactive partner');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/category/panel</loc>'), 'Sitemap must include canonical panel category');
assert.ok(!xml.includes('/category/screen'), 'Sitemap must deduplicate screen alias');
assert.ok(!xml.includes('/category/%E0%B8%A5%E0%B8%B3%E0%B9%82%E0%B8%9E%E0%B8%87'), 'Sitemap must deduplicate Thai speaker alias');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/info/help-center</loc>'), 'Sitemap must include /info/help-center');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/info/about-dh</loc>'), 'Sitemap must include /info/about-dh');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/product/SCR-001</loc>'), 'Sitemap must include product');

// 4. Check HTML injection + XSS escaping + 404 noindex
const storePayload = buildPageSeoPayload('/store/shop-1', {
  partner: {
    id: 'shop-1',
    storeName: 'ร้านซ่อมคอม </script><script>alert(1)</script>',
    services: 'ซ่อมบอร์ด เปลี่ยนจอ',
    address: 'กรุงเทพฯ',
    phone: '0812345678',
    latitude: 13.7563,
    longitude: 100.5018,
    isActive: true
  }
});

assert.equal(storePayload.status, 200);
assert.equal(storePayload.noindex, false);
const renderedStoreHtml = injectSeoIntoShell(indexHtml, storePayload);
assert.ok(renderedStoreHtml.includes('<link rel="canonical" href="https://dh-servicehub.com/store/shop-1" />'), 'Rendered store HTML must have canonical');
assert.ok(renderedStoreHtml.includes('"@type":"ComputerRepair"'), 'Rendered store HTML must have ComputerRepair JSON-LD');
assert.ok(!renderedStoreHtml.includes('</script><script>alert(1)'), 'XSS script breakout must be escaped');
assert.ok(!renderedStoreHtml.includes('data-seo-static="true"'), 'Static JSON-LD must be stripped on subpage');

const missingStorePayload = buildPageSeoPayload('/store/not-found', { partner: null });
assert.equal(missingStorePayload.status, 404);
assert.equal(missingStorePayload.noindex, true);
assert.equal(missingStorePayload.canonical, null);
const rendered404 = injectSeoIntoShell(indexHtml, missingStorePayload);
assert.ok(rendered404.includes('<meta name="robots" content="noindex, nofollow" />'), 'Missing store must include noindex, nofollow');
assert.ok(!rendered404.includes('rel="canonical"'), '404 HTML must not emit canonical tag');
assert.ok(!rendered404.includes('property="og:url"'), '404 HTML must not emit og:url tag');

// 5. Phase 1 checks: category alias + Thai label, full product semantic HTML, >50 providers, /info/:slug
const catScreenPayload = buildPageSeoPayload('/category/screen', { items: [{ sku: 'PN1', name: 'จอ 15.6' }] });
assert.equal(catScreenPayload.canonical, 'https://dh-servicehub.com/category/panel', 'Category alias screen must canonicalize to panel');
assert.ok(catScreenPayload.title.includes('หน้าจอโน๊ตบุ๊ค'), 'Category title must include Thai label');

const longFullDesc = '<p>' + 'รายละเอียดรุ่นที่รองรับ Acer Aspire Switch 10 SW5-011 SW5-012 '.repeat(8) + '</p>';
const prodPayload = buildPageSeoPayload('/product/ADAC001', {
  product: {
    sku: 'ADAC001',
    name: 'ACER 12V 1.5A [ 3.0*1.0 ] 18W',
    category: 'adapter',
    brand: 'acer',
    model: 'SW5-011, SW5-012',
    retailPrice: 490,
    stockQuantity: 5,
    fullDescription: longFullDesc,
    specs: { Voltage: '12V', Current: '1.5A' }
  }
});
assert.ok(prodPayload.title.includes('สายชาร์จ'), 'Product title must prepend Thai category when missing');
assert.ok(prodPayload.semanticHtml.length > 400 && prodPayload.semanticHtml.includes('SW5-012'), 'Product semantic HTML must not truncate long description');
assert.ok(prodPayload.semanticHtml.includes('<strong>Voltage:</strong> 12V'), 'Product semantic HTML must include specs');
const prodSchema = prodPayload.jsonLdList.find((j) => j['@type'] === 'Product');
assert.ok(prodSchema && prodSchema.mpn === 'SW5-011, SW5-012', 'Product JSON-LD must include mpn');
assert.ok(prodSchema.offers.shippingDetails && prodSchema.offers.hasMerchantReturnPolicy, 'Product Offer must include shippingDetails and returnPolicy');

const sixtyPartners = Array.from({ length: 60 }, (_, i) => ({ id: `p-${i}`, storeName: `ร้านที่ ${i}` }));
const providersPayload = buildPageSeoPayload('/providers', { partners: sixtyPartners });
assert.ok(providersPayload.semanticHtml.includes('/store/p-59'), 'Providers semantic HTML must render more than 50 partners');

const infoValid = buildPageSeoPayload('/info/help-center', {});
assert.equal(infoValid.status, 200);
assert.ok(infoValid.semanticHtml.includes('ศูนย์ช่วยเหลือ'), '/info/help-center must render semantic HTML');

const infoInvalid = buildPageSeoPayload('/info/not-a-real-slug', {});
assert.equal(infoInvalid.status, 404);
assert.equal(infoInvalid.noindex, true);

// 6. Phase 2 checks: Thai province extraction, /providers/province/:province SEO, sitemap provinces
assert.equal(extractProvinceFromPartner({ address: '93/1 บ้านนาเหมือง ตำบล พังโคน อำเภอ พังโคน สกลนคร 47160' }), 'สกลนคร');
assert.equal(extractProvinceFromPartner({ address: '513/181 ซอยจรัญสนิทวงศ์ 37 แขวงบางขุนศรี เขตบางกอกน้อย กรุงเทพฯ 10700' }), 'กรุงเทพมหานคร');
assert.equal(extractProvinceFromPartner({ address: 'ตึกคอมพัทยาใต้ ชั้น 2 ห้อง 2R05' }), 'ชลบุรี');
assert.equal(extractProvinceFromPartner({ address: '97/259 ซอยโพธิ์แก้ว ถนนนวมินทร์ เขตบึงกุ่ม' }), 'กรุงเทพมหานคร');
assert.equal(extractProvinceFromPartner({ address: '16/8 หมู่10 ต.สำโรงเหนือ อ.เมือง จ.สมุทรปราการ 10270' }), 'สมุทรปราการ');

const provSitemap = buildSitemapXml({
  partners: [
    { id: 'bkk-1', storeName: 'ร้าน BKK', address: 'เขตบึงกุ่ม กรุงเทพฯ', isActive: true, points: 10 },
    { id: 'zero-1', storeName: 'ร้าน Zero', address: 'จ.เชียงใหม่', isActive: true, points: 0 },
    { id: 'inact-1', storeName: 'ร้านปิด', address: 'จ.ภูเก็ต', isActive: false, points: 10 }
  ]
});
assert.ok(provSitemap.includes(`/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}`), 'Sitemap must include active partner province');
assert.ok(provSitemap.includes(`/providers/province/${encodeURIComponent('เชียงใหม่')}`), 'Hybrid SEO-Safe: Sitemap must include active zero-credit partner province');
assert.ok(!provSitemap.includes(encodeURIComponent('ภูเก็ต')), 'Sitemap must exclude inactive partner province');

const provPayload = buildPageSeoPayload('/providers/province/กรุงเทพฯ', {
  partners: [
    { id: 'bkk-1', storeName: 'ร้าน BKK', address: '97/259 เขตบึงกุ่ม กรุงเทพฯ 10240', phone: '0811112222' },
    { id: 'cbi-1', storeName: 'ร้านชลบุรี', address: 'ตึกคอมพัทยาใต้ ชลบุรี' }
  ]
});
assert.equal(provPayload.status, 200);
assert.equal(provPayload.canonical, `https://dh-servicehub.com/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}`);
assert.ok(provPayload.semanticHtml.includes('/store/bkk-1') && !provPayload.semanticHtml.includes('/store/cbi-1'), 'Province page must filter only matched province partners');
const provList = provPayload.jsonLdList.find((j) => j['@type'] === 'ItemList');
assert.equal(provList.itemListElement[0].item.address.addressRegion, 'กรุงเทพมหานคร', 'ComputerRepair JSON-LD must include addressRegion');

const provInvalid = buildPageSeoPayload('/providers/province/ไม่มีจังหวัดนี้', { partners: [] });
assert.equal(provInvalid.status, 404);
assert.equal(provInvalid.noindex, true);

// 7. Phase 3 checks: /hardware-scanner FAQPage + internal links
const scannerPayload = buildPageSeoPayload('/hardware-scanner', {});
assert.equal(scannerPayload.status, 200);
assert.ok(scannerPayload.jsonLdList.some((j) => j['@type'] === 'SoftwareApplication'), 'Scanner must include SoftwareApplication JSON-LD');
assert.ok(scannerPayload.jsonLdList.some((j) => j['@type'] === 'FAQPage'), 'Scanner must include FAQPage JSON-LD');
assert.ok(scannerPayload.semanticHtml.includes('/category/panel') && scannerPayload.semanticHtml.includes('/providers'), 'Scanner HTML must include internal links to /category/panel and /providers');

// 8. Google Merchant Center Feed (/merchant-feed.xml) checks
const longTitleWithForbidden = 'LED 15.6 SLIM 30PIN แท้ 100% ใช้ได้แน่นอน ' + 'Model-XYZ '.repeat(25);
const feedXml = buildMerchantFeedXml({
  products: [
    {
      sku: 'ADAC001',
      name: 'ACER 12V 1.5A [ 3.0*1.0 ] 18W',
      category: 'Adapter',
      brand: 'acer',
      retailPrice: 490,
      stockQuantity: 7,
      imageUrl: 'https://firebasestorage.googleapis.com/v0/b/dh-notebook-69f3b.firebasestorage.app/o/products%2FADAC001%2F1.webp?alt=media&token=abc-123',
      isActive: true
    },
    {
      sku: 'LED999',
      name: longTitleWithForbidden + '\x00\x07',
      category: 'panel',
      brand: 'n/a',
      retailPrice: 1850,
      stockQuantity: 0,
      imageUrl: 'https://example.com/led999.webp',
      isActive: true
    },
    {
      sku: 'KBD500',
      name: 'คีย์บอร์ด Lenovo ThinkPad',
      category: 'keyboard',
      brand: 'Lenovo',
      model: 'T14 Gen 1',
      retailPrice: 900,
      stockQuantity: 4,
      imageUrl: 'https://example.com/kbd500.webp',
      isActive: true
    },
    {
      sku: 'BAT001',
      name: 'Laptop Battery Dell 11.1V',
      category: 'battery',
      retailPrice: 990,
      stockQuantity: 5,
      imageUrl: 'https://example.com/bat.webp',
      isActive: true
    },
    {
      sku: 'NOIMG01',
      name: 'คีย์บอร์ดไม่มีรูป',
      category: 'keyboard',
      retailPrice: 450,
      stockQuantity: 3,
      imageUrl: '',
      isActive: true
    },
    {
      sku: 'ZERO01',
      name: 'สินค้าราคา 0',
      category: 'keyboard',
      retailPrice: 0,
      stockQuantity: 3,
      imageUrl: 'https://example.com/z.webp',
      isActive: true
    },
    {
      sku: 'INACT01',
      name: 'สินค้าปิดขาย',
      category: 'keyboard',
      retailPrice: 450,
      stockQuantity: 3,
      imageUrl: 'https://example.com/inact.webp',
      isActive: false
    }
  ]
});

assert.ok(feedXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'Merchant feed must start with UTF-8 XML header');
assert.ok(feedXml.includes('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">'), 'Merchant feed must declare RSS 2.0 + g namespace');
assert.ok(feedXml.includes('<g:id>ADAC001</g:id>'), 'Merchant feed must include valid adapter');
assert.ok(feedXml.includes('alt=media&amp;token=abc-123'), 'Merchant feed must escape & in Firebase Storage image_link');
assert.ok(feedXml.includes('<g:availability>in_stock</g:availability>'), 'In-stock item must use in_stock');
assert.ok(feedXml.includes('<g:availability>out_of_stock</g:availability>'), 'Zero-stock item must use out_of_stock');
assert.ok(feedXml.includes('<g:price>490.00 THB</g:price>'), 'Price must use 2-decimal THB format');
assert.ok(feedXml.includes('<g:brand>OEM</g:brand>'), 'n/a brand must fallback to OEM');
assert.ok(!feedXml.includes('BAT001') && !feedXml.includes('Battery'), 'No-Battery rule must exclude battery items');
assert.ok(!feedXml.includes('NOIMG01') && !feedXml.includes('ZERO01') && !feedXml.includes('INACT01'), 'Invalid/inactive items must be excluded');
assert.ok(!/(แท้|100%|ใช้ได้แน่นอน)/.test(feedXml), 'Forbidden words must be stripped from merchant feed');
assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(feedXml), 'XML control characters must be stripped');
const titleMatches = [...feedXml.matchAll(/<g:title>([\s\S]*?)<\/g:title>/g)];
assert.equal(titleMatches.length, 3, 'Exactly 3 valid items must be emitted');
assert.ok(titleMatches.every((m) => m[1].length <= 150), 'All g:title tags must be <= 150 characters');
assert.ok(feedXml.includes('<g:mpn>ADAC001</g:mpn>'), 'Merchant feed must emit g:mpn');
assert.ok(feedXml.includes('<g:mpn>T14 Gen 1</g:mpn>'), 'Merchant feed must prefer model/partNumber for g:mpn');
assert.ok(feedXml.includes('<g:custom_label_0>สายชาร์จและอะแดปเตอร์โน๊ตบุ๊ค</g:custom_label_0>'), 'Merchant feed must emit g:custom_label_0');
assert.ok(feedXml.includes('<g:custom_label_1>under_500</g:custom_label_1>'), 'Merchant feed must emit under_500 tier');
assert.ok(feedXml.includes('<g:custom_label_1>500_to_1500</g:custom_label_1>'), 'Merchant feed must emit 500_to_1500 tier');
assert.ok(feedXml.includes('<g:custom_label_1>over_1500</g:custom_label_1>'), 'Merchant feed must emit over_1500 tier');

// 9. Phase 1 (2027 Organic Discovery): lastmod + Home (/) seoRender checks
assert.equal(formatLastModDate({ toDate: () => new Date('2026-12-24T08:00:00Z') }), '2026-12-24', 'formatLastModDate must handle Firestore Timestamp');
assert.equal(formatLastModDate('2026-12-23T12:00:00Z'), '2026-12-23', 'formatLastModDate must handle ISO string');
assert.equal(formatLastModDate('not-a-date'), null, 'formatLastModDate must return null for invalid date');
assert.equal(formatLastModDate(null), null, 'formatLastModDate must return null for null');

const xmlWithLastMod = buildSitemapXml({
  partners: [{ id: 'shop-1', storeName: 'ร้าน A', isActive: true, points: 10 }],
  categories: [{ type: 'panel' }],
  products: [{ sku: 'ADAC001', isActive: true }],
  lastmods: {
    partners: { toDate: () => new Date('2026-12-24T00:00:00Z') },
    categories: '2026-12-23T12:00:00Z',
    products: '2026-12-24T01:00:00Z'
  }
});
assert.ok(xmlWithLastMod.includes('<lastmod>2026-12-24</lastmod>'), 'Sitemap must include <lastmod>2026-12-24</lastmod>');
assert.ok(xmlWithLastMod.includes('<lastmod>2026-12-23</lastmod>'), 'Sitemap must include <lastmod>2026-12-23</lastmod>');
assert.ok(!/<loc>https:\/\/dh-servicehub\.com\/product\/SCR-001<\/loc>\s*<lastmod>/.test(xml), 'Sitemap product without lastmods must omit <lastmod>');

const homePayload = buildPageSeoPayload('/', {
  categories: [{ type: 'panel' }, { type: 'battery' }, { type: 'keyboard' }],
  partners: [{ id: 'bkk-1', storeName: 'ร้าน BKK', address: 'เขตบึงกุ่ม กรุงเทพฯ', isActive: true, points: 10 }]
});
assert.equal(homePayload.status, 200);
assert.equal(homePayload.noindex, false);
assert.equal(homePayload.canonical, 'https://dh-servicehub.com/');
assert.ok(homePayload.jsonLdList.some((j) => j['@type'] === 'Organization'), 'Home must include Organization JSON-LD');
assert.ok(homePayload.jsonLdList.some((j) => j['@type'] === 'WebSite'), 'Home must include WebSite JSON-LD');
assert.ok(homePayload.jsonLdList.some((j) => j['@type'] === 'FAQPage'), 'Home must include FAQPage JSON-LD');
assert.ok(homePayload.semanticHtml.includes('/providers'), 'Home semanticHtml must link /providers');
assert.ok(homePayload.semanticHtml.includes('/category/panel'), 'Home semanticHtml must link /category/panel');
assert.ok(homePayload.semanticHtml.includes(`/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}`), 'Home semanticHtml must link province page');
assert.ok(homePayload.semanticHtml.includes('/hardware-scanner'), 'Home semanticHtml must link /hardware-scanner');
assert.ok(!/(battery|แบตเตอรี่)/i.test(homePayload.semanticHtml), 'Home semanticHtml must exclude battery');

const renderedHomeHtml = injectSeoIntoShell(indexHtml, homePayload);
assert.ok(!renderedHomeHtml.includes('data-seo-static="true"'), 'Rendered home HTML must strip static JSON-LD marker');
assert.ok(renderedHomeHtml.includes('<div id="root"><main'), 'Rendered home HTML must inject semanticHtml inside #root');

// 10. Phase 2: Brand x Category (/category/:type/:brand) checks
const brandCatItems = [
  { sku: 'PN-ASUS-1', name: 'จอโน๊ตบุ๊ค ASUS ROG Strix G15 144Hz', category: 'panel', brand: 'ASUS', isActive: true },
  { sku: 'PN-ASUS-2', name: 'จอ ASUS Vivobook 15 Full HD', category: 'panel', brand: 'asus', isActive: true },
  { sku: 'PN-ASUS-3', name: 'จอโน๊ตบุ๊ค TUF Gaming F15', category: 'panel', brand: 'OEM', isActive: true },
  { sku: 'PN-LEN-1', name: 'จอ Lenovo ThinkPad T14', category: 'panel', brand: 'Lenovo', isActive: true },
  { sku: 'BAT-ASUS-1', name: 'แบตเตอรี่ ASUS', category: 'battery', brand: 'ASUS', isActive: true },
  { sku: 'BAT-ASUS-2', name: 'แบตเตอรี่ ASUS 2', category: 'battery', brand: 'ASUS', isActive: true },
  { sku: 'BAT-ASUS-3', name: 'แบตเตอรี่ ASUS 3', category: 'battery', brand: 'ASUS', isActive: true }
];

const asusPanelPayload = buildPageSeoPayload('/category/panel/asus', { categoryItems: brandCatItems });
assert.equal(asusPanelPayload.status, 200);
assert.equal(asusPanelPayload.noindex, false);
assert.equal(asusPanelPayload.canonical, 'https://dh-servicehub.com/category/panel/asus');
assert.ok(asusPanelPayload.title.includes('ASUS'), 'Brand category title must include ASUS');
assert.ok(asusPanelPayload.jsonLdList.some((j) => j['@type'] === 'CollectionPage'), 'Must include CollectionPage JSON-LD');
assert.ok(asusPanelPayload.jsonLdList.some((j) => j['@type'] === 'ItemList'), 'Must include ItemList JSON-LD');
assert.ok(asusPanelPayload.jsonLdList.some((j) => j['@type'] === 'FAQPage'), 'Must include FAQPage JSON-LD');
assert.ok(asusPanelPayload.jsonLdList.some((j) => j['@type'] === 'BreadcrumbList'), 'Must include BreadcrumbList JSON-LD');
assert.ok(asusPanelPayload.semanticHtml.includes('/product/PN-ASUS-1') && asusPanelPayload.semanticHtml.includes('/product/PN-ASUS-3'), 'Must include matched ASUS panels');
assert.ok(!asusPanelPayload.semanticHtml.includes('/product/PN-LEN-1'), 'Must not include Lenovo panel on ASUS page');
assert.ok(asusPanelPayload.semanticHtml.includes('/category/panel/lenovo'), 'Must include sibling brand link for Lenovo');
assert.ok(!/(แท้|100%|ใช้ได้แน่นอน|battery|แบตเตอรี่)/i.test(asusPanelPayload.semanticHtml), 'Brand category HTML must exclude forbidden and battery terms');

const unknownBrandPayload = buildPageSeoPayload('/category/panel/unknown-brand', { categoryItems: brandCatItems });
assert.equal(unknownBrandPayload.status, 404);
assert.equal(unknownBrandPayload.noindex, true);

const batteryBrandPayload = buildPageSeoPayload('/category/battery/asus', { categoryItems: brandCatItems });
assert.equal(batteryBrandPayload.status, 404);
assert.equal(batteryBrandPayload.noindex, true);

const brandSitemap = buildSitemapXml({
  categories: [{ type: 'panel' }, { type: 'battery' }],
  products: brandCatItems
});
assert.ok(brandSitemap.includes('<loc>https://dh-servicehub.com/category/panel/asus</loc>'), 'Sitemap must include /category/panel/asus with >= 3 items');
assert.ok(!brandSitemap.includes('/category/panel/lenovo'), 'Sitemap must exclude /category/panel/lenovo with < 3 items');
assert.ok(!brandSitemap.includes('/category/battery/asus'), 'Sitemap must exclude battery brand pages');

// 11. Phase 3B: /guides & /guides/:slug live SEO checks (0 Firestore Reads)
assert.ok(xml.includes('<loc>https://dh-servicehub.com/guides</loc>'), 'Sitemap must include /guides');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/guides/how-to-check-laptop-screen-model</loc>'), 'Sitemap must include guide detail pages');

const guidesIndexPayload = buildPageSeoPayload('/guides', {});
assert.equal(guidesIndexPayload.status, 200);
assert.equal(guidesIndexPayload.noindex, false);
assert.ok(guidesIndexPayload.jsonLdList.some((j) => j['@type'] === 'CollectionPage'), 'Guides index must include CollectionPage JSON-LD');
assert.ok(guidesIndexPayload.jsonLdList.some((j) => j['@type'] === 'ItemList' && j.numberOfItems === 6), 'Guides index must include 6 guides in ItemList');
assert.ok(guidesIndexPayload.jsonLdList.some((j) => j['@type'] === 'BreadcrumbList'), 'Guides index must include BreadcrumbList');
assert.ok(guidesIndexPayload.semanticHtml.includes('/guides/how-to-check-laptop-screen-model'), 'Guides index must link to guide detail');

const guideDetailPayload = buildPageSeoPayload('/guides/how-to-check-laptop-screen-model', {});
assert.equal(guideDetailPayload.status, 200);
assert.equal(guideDetailPayload.noindex, false);
assert.equal(guideDetailPayload.canonical, 'https://dh-servicehub.com/guides/how-to-check-laptop-screen-model');
assert.ok(guideDetailPayload.jsonLdList.some((j) => j['@type'] === 'Article'), 'Guide detail must include Article JSON-LD');
assert.ok(guideDetailPayload.jsonLdList.some((j) => j['@type'] === 'HowTo'), 'Guide detail must include HowTo JSON-LD');
assert.ok(guideDetailPayload.jsonLdList.some((j) => j['@type'] === 'FAQPage'), 'Guide detail must include FAQPage JSON-LD');
assert.ok(guideDetailPayload.jsonLdList.some((j) => j['@type'] === 'BreadcrumbList'), 'Guide detail must include BreadcrumbList JSON-LD');
assert.ok(!/(แท้|100%|ใช้ได้แน่นอน|ตรงรุ่น|battery|แบตเตอรี่)/i.test(guideDetailPayload.semanticHtml), 'Guide detail HTML must exclude forbidden, fixed-claim, and battery terms');

const missingGuidePayload = buildPageSeoPayload('/guides/does-not-exist', {});
assert.equal(missingGuidePayload.status, 404);
assert.equal(missingGuidePayload.noindex, true);

// 12. Phase 4: High-Density District Local SEO + Hybrid SEO-Safe Priority
assert.equal(extractDistrictFromPartner({ address: '97/259 ซอยโพธิ์แก้ว เขตบึงกุ่ม กรุงเทพฯ' }), 'บึงกุ่ม');
assert.equal(extractDistrictFromPartner({ address: '93/1 ต.พังโคน อ.พังโคน สกลนคร' }), 'พังโคน');

const districtPartners = [
  { id: 'bk-zero', storeName: 'ร้าน BKK Zero', address: '123 เขตบึงกุ่ม กรุงเทพฯ', isActive: true, points: 0 },
  { id: 'bk-paid', storeName: 'ร้าน BKK Paid', address: '456 เขตบึงกุ่ม กรุงเทพฯ', isActive: true, points: 25 },
  { id: 'bk-single', storeName: 'ร้านเดี่ยว', address: '789 เขตจตุจักร กรุงเทพฯ', isActive: true, points: 10 }
];
const districtSitemap = buildSitemapXml({ partners: districtPartners });
assert.ok(
  districtSitemap.includes(`/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}/${encodeURIComponent('บึงกุ่ม')}`),
  'Sitemap must include high-density district (>= 2 shops)'
);
assert.ok(
  !districtSitemap.includes(encodeURIComponent('จตุจักร')),
  'Sitemap must exclude single-shop district (< 2 shops)'
);
assert.ok(
  /<loc>https:\/\/dh-servicehub\.com\/store\/bk-paid<\/loc>[\s\S]*?<priority>0\.8<\/priority>/.test(districtSitemap),
  'Credited partner must have priority 0.8'
);
assert.ok(
  /<loc>https:\/\/dh-servicehub\.com\/store\/bk-zero<\/loc>[\s\S]*?<priority>0\.6<\/priority>/.test(districtSitemap),
  'Hybrid SEO-Safe: zero-credit active partner must have priority 0.6'
);

const districtPayload = buildPageSeoPayload('/providers/province/กรุงเทพฯ/เขตบึงกุ่ม', { partners: districtPartners });
assert.equal(districtPayload.status, 200);
assert.equal(
  districtPayload.canonical,
  `https://dh-servicehub.com/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}/${encodeURIComponent('บึงกุ่ม')}`
);
assert.ok(
  districtPayload.semanticHtml.indexOf('/store/bk-paid') < districtPayload.semanticHtml.indexOf('/store/bk-zero'),
  'Credited partner must appear before zero-credit partner'
);
assert.ok(!districtPayload.semanticHtml.includes('/store/bk-single'), 'District page must filter only matched district');

const missingDistrictPayload = buildPageSeoPayload('/providers/province/กรุงเทพฯ/เขตไม่มีร้าน', { partners: districtPartners });
assert.equal(missingDistrictPayload.status, 404);
assert.equal(missingDistrictPayload.noindex, true);

// 13. Phase 1 (SEO Foundation Hardening): True 404s, No Soft-404 Canonical, NotFound.jsx, 301 Redirects
const assertHard404 = (payload, label) => {
  assert.equal(payload.status, 404, `${label}: status must be 404`);
  assert.equal(payload.noindex, true, `${label}: noindex must be true`);
  assert.equal(payload.canonical, null, `${label}: canonical must be null`);
  const html = injectSeoIntoShell(indexHtml, payload);
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'), `${label}: rendered HTML must include noindex, nofollow`);
  assert.ok(!html.includes('rel="canonical"'), `${label}: rendered HTML must NOT include rel="canonical"`);
  assert.ok(!html.includes('property="og:url"'), `${label}: rendered HTML must NOT include og:url`);
};

assertHard404(missingStorePayload, 'missing store');
assertHard404(infoInvalid, 'invalid /info slug');
assertHard404(provInvalid, 'invalid province');
assertHard404(unknownBrandPayload, 'invalid brand');
assertHard404(batteryBrandPayload, 'battery brand');
assertHard404(missingGuidePayload, 'missing guide');
assertHard404(missingDistrictPayload, 'missing district');
assertHard404(buildPageSeoPayload('/product/NOT-EXISTS', { product: null }), 'missing product');
assertHard404(buildPageSeoPayload('/category/not-a-real-cat', { items: [] }), 'invalid category');
assertHard404(buildPageSeoPayload('/category/battery', { items: [{ sku: 'B1' }] }), 'battery category');
assertHard404(buildPageSeoPayload('/unknown-nonexistent-page', {}), 'unknown path');

const scannerTrailingPayload = buildPageSeoPayload('/hardware-scanner/', {});
assert.equal(scannerTrailingPayload.status, 200, 'Trailing slash /hardware-scanner/ must normalize and return 200');
assert.equal(scannerTrailingPayload.canonical, 'https://dh-servicehub.com/hardware-scanner');

const notFoundSource = fs.readFileSync(path.join(rootDir, 'dh-frontend', 'src', 'pages', 'NotFound.jsx'), 'utf8');
assert.ok(notFoundSource.includes('noindex, nofollow'), 'NotFound.jsx must set noindex, nofollow');
assert.ok(notFoundSource.includes('link[rel="canonical"]'), 'NotFound.jsx must strip inherited canonical tag');

const redirects = frontendSite.redirects;
assert.ok(Array.isArray(redirects) && redirects.length >= 9, 'dh-notebook-frontend must define 301 redirects');
assert.ok(redirects.every((r) => r.type === 301 && r.source && r.destination), 'All redirects must be type 301');
const redirectSources = new Set(redirects.map((r) => r.source));
assert.ok(!redirectSources.has('/index.html'), 'Redirects must NEVER include /index.html (prevents seoRender loop)');
assert.ok(redirects.every((r) => !redirectSources.has(r.destination)), 'Redirects must not chain or loop');

const expectedRedirects = [
  ['/home', '/'],
  ['/products', '/categories'],
  ['/shop', '/categories'],
  ['/category', '/categories'],
  ['/category/all', '/categories'],
  ['/article', '/guides'],
  ['/articles', '/guides'],
  ['/blog', '/guides'],
  ['/info', '/info/help-center']
];
for (const [src, dest] of expectedRedirects) {
  assert.ok(
    redirects.some((r) => r.source === src && r.destination === dest && r.type === 301),
    `Missing 301 redirect ${src} -> ${dest}`
  );
}

// 14. Phase 3: Official Guides CMS & /rss.xml Feed
const rssDefaultXml = buildRssFeedXml({});
assert.ok(rssDefaultXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'RSS feed must start with UTF-8 XML header');
assert.ok(rssDefaultXml.includes('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">'), 'RSS feed must declare RSS 2.0 + atom namespace');
assert.ok(rssDefaultXml.includes('href="https://dh-servicehub.com/rss.xml" rel="self"'), 'RSS feed must include atom:link self');
assert.ok(rssDefaultXml.includes('<guid isPermaLink="true">https://dh-servicehub.com/guides/how-to-check-laptop-screen-model</guid>'), 'RSS feed must include guide guid');
assert.ok(rssDefaultXml.includes('<pubDate>'), 'RSS feed must include RFC-2822 pubDate');

const cmsGuidesSample = [
  {
    slug: 'published-cms-guide',
    status: 'published',
    categoryId: 'panel',
    categoryLabel: 'หน้าจอ & สายแพร',
    title: 'บทความทดสอบ CMS\x00\x07',
    shortTitle: 'บทความทดสอบ',
    description: 'คำอธิบายทดสอบ',
    directAnswer: 'คำตอบสรุป 30 วินาที',
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
    updatedAt: '2026-12-25'
  },
  {
    slug: 'draft-cms-guide',
    status: 'draft',
    categoryId: 'panel',
    categoryLabel: 'หน้าจอ & สายแพร',
    title: 'บทความร่าง ห้ามแสดง',
    directAnswer: 'draft only',
    updatedAt: '2026-12-25'
  }
];

const rssCmsXml = buildRssFeedXml({ guides: cmsGuidesSample });
assert.ok(rssCmsXml.includes('/guides/published-cms-guide'), 'RSS must include published CMS guide');
assert.ok(!rssCmsXml.includes('draft-cms-guide'), 'RSS must exclude draft CMS guide');
assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(rssCmsXml), 'RSS must strip XML control characters');

const cmsSitemapXml = buildSitemapXml({ guides: cmsGuidesSample });
assert.ok(cmsSitemapXml.includes('/guides/published-cms-guide'), 'Sitemap must include published CMS guide');
assert.ok(!cmsSitemapXml.includes('draft-cms-guide'), 'Sitemap must exclude draft CMS guide');

const cmsPublishedPayload = buildPageSeoPayload('/guides/published-cms-guide', { guides: cmsGuidesSample });
assert.equal(cmsPublishedPayload.status, 200);
assert.ok(cmsPublishedPayload.semanticHtml.includes('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'Guide SSR must include YouTube watch link when youtubeUrl is set');

const cmsDraftPayload = buildPageSeoPayload('/guides/draft-cms-guide', { guides: cmsGuidesSample });
assertHard404(cmsDraftPayload, 'draft CMS guide');

assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=10'), 'dQw4w9WgXcQ');
assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(extractYouTubeVideoId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(extractYouTubeVideoId('https://evil.example.com/watch?v=dQw4w9WgXcQ'), null);
assert.equal(normalizePublishedGuides([]).length, 6, 'Empty bundle must fallback to 6 static guides');

// 15. Phase 4: Partner Tech Community & Promotions SEO/SSR/Sitemap/RSS
const sampleCommunityPosts = [
  {
    id: 'comm-pub-1',
    status: 'published',
    categoryId: 'case_repair',
    title: 'เคสซ่อม ASUS TUF สายแพรจอ 40-Pin',
    summary: 'ขยับฝาพับแล้วภาพกระพริบ เปลี่ยนสายแพรใหม่จบงาน',
    authorName: 'ช่างเอก คอมเซอร์วิส',
    authorPartnerId: 'partner-01',
    images: ['https://example.com/screen.webp'],
    createdAt: '2026-12-25T09:00:00+07:00'
  },
  {
    id: 'comm-qa-1',
    status: 'published',
    categoryId: 'part_check_qa',
    title: 'เทียบพัดลม Acer Nitro 5 ฝั่ง GPU',
    summary: 'เช็กรูยึดน็อตและสาย 4 Pin',
    authorName: 'ช่างนัท',
    commentsCount: 3,
    createdAt: '2026-12-25T08:00:00+07:00'
  },
  {
    id: 'comm-hidden-1',
    status: 'hidden',
    categoryId: 'it_update',
    title: 'โพสต์ที่ถูกซ่อน',
    summary: 'hidden post',
    authorName: 'Admin',
    createdAt: '2026-12-25T07:00:00+07:00'
  }
];

const commListPayload = buildPageSeoPayload('/community', { communityPosts: sampleCommunityPosts });
assert.equal(commListPayload.status, 200);
assert.ok(commListPayload.semanticHtml.includes('/community/comm-pub-1'), 'Community index SSR must include published post');
assert.ok(!commListPayload.semanticHtml.includes('comm-hidden-1'), 'Community index SSR must exclude hidden post');

const commDetailPayload = buildPageSeoPayload('/community/comm-pub-1', { communityPost: sampleCommunityPosts[0] });
assert.equal(commDetailPayload.status, 200);
assert.equal(commDetailPayload.ogImage, 'https://example.com/screen.webp');
assert.ok(commDetailPayload.jsonLdList.some((j) => j['@type'] === 'DiscussionForumPosting'), 'Case repair post must emit DiscussionForumPosting JSON-LD');

const commQaPayload = buildPageSeoPayload('/community/comm-qa-1', { communityPost: sampleCommunityPosts[1] });
assert.equal(commQaPayload.status, 200);
assert.ok(commQaPayload.jsonLdList.some((j) => j['@type'] === 'QAPage'), 'Q&A post must emit QAPage JSON-LD');

assertHard404(buildPageSeoPayload('/community/not-found', { communityPost: null }), 'missing community post');
assertHard404(buildPageSeoPayload('/community/comm-hidden-1', { communityPost: sampleCommunityPosts[2] }), 'hidden community post');

const commSitemapXml = buildSitemapXml({ communityPosts: sampleCommunityPosts });
assert.ok(commSitemapXml.includes('https://dh-servicehub.com/community</loc>'), 'Sitemap must include /community');
assert.ok(commSitemapXml.includes('https://dh-servicehub.com/promotions</loc>'), 'Sitemap must include /promotions');
assert.ok(commSitemapXml.includes('/community/comm-pub-1'), 'Sitemap must include published community post');
assert.ok(!commSitemapXml.includes('comm-hidden-1'), 'Sitemap must exclude hidden community post');

const commRssXml = buildRssFeedXml({ communityPosts: sampleCommunityPosts });
assert.ok(commRssXml.includes('/community/comm-pub-1'), 'RSS must include published community post');
assert.ok(!commRssXml.includes('comm-hidden-1'), 'RSS must exclude hidden community post');

console.log('✅ verify_seo_geo.mjs: ALL CHECKS PASSED');
