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
assert.ok(llmsTxt.includes('https://dh-servicehub.com/categories'), 'llms.txt must link /categories');

const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
assert.ok(indexHtml.includes('https://dh-servicehub.com/'), 'dist/index.html must contain canonical URL');
assert.ok(indexHtml.includes('data-seo-static="true"'), 'dist/index.html must contain static JSON-LD marker');

// 2. Check firebase.json rewrites order
const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf8'));
const frontendSite = firebaseJson.hosting.find((h) => h.site === 'dh-notebook-frontend');
assert.ok(frontendSite, 'dh-notebook-frontend site config must exist');

const rewrites = frontendSite.rewrites;
const sitemapIdx = rewrites.findIndex((r) => r.source === '/sitemap.xml' && r.function?.functionId === 'serveSitemap');
const providersIdx = rewrites.findIndex((r) => r.source === '/providers' && r.function?.functionId === 'seoRender');
const storeIdx = rewrites.findIndex((r) => r.source === '/store/**' && r.function?.functionId === 'seoRender');
const productIdx = rewrites.findIndex((r) => r.source === '/product/**' && r.function?.functionId === 'seoRender');
const catchAllIdx = rewrites.findIndex((r) => r.source === '**' && r.destination === '/index.html');

assert.ok(sitemapIdx >= 0 && providersIdx >= 0 && storeIdx >= 0 && productIdx >= 0 && catchAllIdx >= 0, 'All required rewrites must exist');
assert.ok(sitemapIdx < catchAllIdx && providersIdx < catchAllIdx && storeIdx < catchAllIdx && productIdx < catchAllIdx, 'SEO rewrites must precede ** catch-all');

// 3. Check seoHandlers pure builders
const seoHandlers = require(path.join(rootDir, 'functions', 'seo', 'seoHandlers.js'));
const { buildSitemapXml, buildPageSeoPayload, injectSeoIntoShell } = seoHandlers._internal;

const xml = buildSitemapXml({
  partners: [
    { id: 'shop-1', storeName: 'ร้านซ่อมคอม A&B', isActive: true, points: 10 },
    { id: 'shop-zero', storeName: 'Zero Credit', isActive: true, points: 0 }
  ],
  categories: [{ type: 'Display' }],
  products: [{ sku: 'SCR-001', isActive: true }]
});

assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'Sitemap must have XML header');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/providers</loc>'), 'Sitemap must include /providers');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/store/shop-1</loc>'), 'Sitemap must include active partner');
assert.ok(!xml.includes('shop-zero'), 'Sitemap must exclude zero-credit partner');
assert.ok(xml.includes('<loc>https://dh-servicehub.com/category/display</loc>'), 'Sitemap must include category');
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

console.log('✅ verify_seo_geo.mjs: ALL CHECKS PASSED');
