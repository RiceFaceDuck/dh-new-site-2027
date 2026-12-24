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
assert.ok(llmsTxt.includes('https://dh-servicehub.com/info/help-center'), 'llms.txt must link /info/help-center');
assert.ok(!llmsTxt.includes('แท้') && !llmsTxt.includes('100%') && !llmsTxt.includes('ใช้ได้แน่นอน'), 'llms.txt must not contain forbidden copy terms');

const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
assert.ok(indexHtml.includes('https://dh-servicehub.com/'), 'dist/index.html must contain canonical URL');
assert.ok(indexHtml.includes('data-seo-static="true"'), 'dist/index.html must contain static JSON-LD marker');
assert.ok(indexHtml.includes('https://www.dhnotebook.com/'), 'dist/index.html must link sameAs dhnotebook.com');
assert.ok(indexHtml.includes('"@type": "FAQPage"'), 'dist/index.html must include FAQPage schema');
assert.ok(!indexHtml.includes('/search?q='), 'dist/index.html must not contain disallowed /search?q= SearchAction');

// 2. Check firebase.json rewrites order
const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf8'));
const frontendSite = firebaseJson.hosting.find((h) => h.site === 'dh-notebook-frontend');
assert.ok(frontendSite, 'dh-notebook-frontend site config must exist');

const rewrites = frontendSite.rewrites;
const sitemapIdx = rewrites.findIndex((r) => r.source === '/sitemap.xml' && r.function?.functionId === 'serveSitemap');
const merchantFeedIdx = rewrites.findIndex((r) => r.source === '/merchant-feed.xml' && r.function?.functionId === 'serveMerchantFeed');
const providersIdx = rewrites.findIndex((r) => r.source === '/providers' && r.function?.functionId === 'seoRender');
const providersProvIdx = rewrites.findIndex((r) => r.source === '/providers/province/**' && r.function?.functionId === 'seoRender');
const storeIdx = rewrites.findIndex((r) => r.source === '/store/**' && r.function?.functionId === 'seoRender');
const productIdx = rewrites.findIndex((r) => r.source === '/product/**' && r.function?.functionId === 'seoRender');
const infoIdx = rewrites.findIndex((r) => r.source === '/info/**' && r.function?.functionId === 'seoRender');
const catchAllIdx = rewrites.findIndex((r) => r.source === '**' && r.destination === '/index.html');

assert.ok(sitemapIdx >= 0 && merchantFeedIdx >= 0 && providersIdx >= 0 && providersProvIdx >= 0 && storeIdx >= 0 && productIdx >= 0 && infoIdx >= 0 && catchAllIdx >= 0, 'All required rewrites must exist');
assert.ok(sitemapIdx < catchAllIdx && merchantFeedIdx < catchAllIdx && providersIdx < catchAllIdx && providersProvIdx < catchAllIdx && storeIdx < catchAllIdx && productIdx < catchAllIdx && infoIdx < catchAllIdx, 'SEO rewrites must precede ** catch-all');

// 3. Check seoHandlers pure builders
const seoHandlers = require(path.join(rootDir, 'functions', 'seo', 'seoHandlers.js'));
const { buildSitemapXml, buildMerchantFeedXml, buildPageSeoPayload, injectSeoIntoShell, extractProvinceFromPartner } = seoHandlers._internal;

const xml = buildSitemapXml({
  partners: [
    { id: 'shop-1', storeName: 'ร้านซ่อมคอม A&B', isActive: true, points: 10 },
    { id: 'shop-zero', storeName: 'Zero Credit', isActive: true, points: 0 }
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
assert.ok(!xml.includes('shop-zero'), 'Sitemap must exclude zero-credit partner');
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
const rendered404 = injectSeoIntoShell(indexHtml, missingStorePayload);
assert.ok(rendered404.includes('<meta name="robots" content="noindex" />'), 'Missing store must include noindex');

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
    { id: 'zero-1', storeName: 'ร้าน Zero', address: 'จ.เชียงใหม่', isActive: true, points: 0 }
  ]
});
assert.ok(provSitemap.includes(`/providers/province/${encodeURIComponent('กรุงเทพมหานคร')}`), 'Sitemap must include active partner province');
assert.ok(!provSitemap.includes(encodeURIComponent('เชียงใหม่')), 'Sitemap must exclude zero-credit partner province');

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
assert.equal(titleMatches.length, 2, 'Exactly 2 valid items must be emitted');
assert.ok(titleMatches.every((m) => m[1].length <= 150), 'All g:title tags must be <= 150 characters');

console.log('✅ verify_seo_geo.mjs: ALL CHECKS PASSED');
