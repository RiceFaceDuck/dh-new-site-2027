import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import viteCompression from 'vite-plugin-compression'

import { visualizer } from 'rollup-plugin-visualizer';

// 🧪 Dev-only middleware so short Google Maps links work on localhost without deploying Cloud Functions
const devMapLinkResolverPlugin = () => ({
  name: 'dev-map-link-resolver',
  configureServer(server) {
    server.middlewares.use('/__dev_api/resolve-map-link', (req, res, next) => {
      if (req.method !== 'POST') return next();
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', async () => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        try {
          const parsed = JSON.parse(body || '{}');
          const rawInput = String(parsed.input || '').trim();
          const urlMatch = rawInput.match(/https?:\/\/[^\s"'<>]+/i);
          const extractedUrl = urlMatch ? urlMatch[0].trim() : '';

          if (!extractedUrl) {
            res.statusCode = 400;
            res.end(JSON.stringify({ success: false, message: 'ไม่พบลิงก์ในข้อความ' }));
            return;
          }

          const u = new URL(extractedUrl);
          const host = u.hostname.toLowerCase();
          const path = u.pathname.toLowerCase();
          const allowed =
            host === 'maps.app.goo.gl' ||
            host === 'maps.google.com' ||
            host === 'maps.google.co.th' ||
            (host === 'goo.gl' && path.startsWith('/maps')) ||
            ((host === 'google.com' || host === 'www.google.com' || host === 'google.co.th' || host === 'www.google.co.th') && path.startsWith('/maps'));

          if (!allowed) {
            res.statusCode = 400;
            res.end(JSON.stringify({ success: false, message: 'ลิงก์นี้ไม่ใช่ลิงก์จาก Google Maps' }));
            return;
          }

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);
          try {
            const resp = await fetch(extractedUrl, {
              method: 'GET',
              redirect: 'follow',
              signal: controller.signal,
              headers: {
                'Accept-Language': 'th,en;q=0.9',
                'User-Agent': 'facebookexternalhit/1.1'
              }
            });
            const finalUrl = resp.url || extractedUrl;
            const html = await resp.text();

            const extractCoords = (str = '') => {
              let m = str.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
              if (m) return { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) };
              m = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
              if (m) return { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) };
              m = str.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i);
              if (m) return { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) };
              m = str.match(/center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i);
              if (m) return { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) };
              return null;
            };

            const coords = extractCoords(finalUrl) || extractCoords(html);
            if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
              res.statusCode = 404;
              res.end(JSON.stringify({ success: false, message: 'ไม่พบพิกัดในลิงก์ Google Maps นี้' }));
              return;
            }

            const decodeHtml = (s = '') =>
              String(s)
                .replace(/&amp;/g, '&')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .trim();

            const meta = (prop) => {
              const r1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, 'i');
              const r2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
              const m = html.match(r1) || html.match(r2);
              return m ? decodeHtml(m[1]) : '';
            };

            const rawTitle = meta('og:title')
              .replace(/\s*[-·]\s*Google\s*Maps\s*$/i, '')
              .replace(/^Google\s*Maps$/i, '')
              .trim();
            const rawDesc = meta('og:description');
            const previewImage = meta('og:image');

            let placeName = rawTitle;
            let placeAddress = rawDesc;
            if (rawTitle.includes(' · ')) {
              const parts = rawTitle.split(' · ');
              placeName = (parts[0] || '').trim();
              placeAddress = parts.slice(1).join(' · ').trim() || rawDesc;
            }
            if (!placeName) {
              const pm = finalUrl.match(/\/maps\/place\/([^/@?]+)/i);
              if (pm) {
                try { placeName = decodeURIComponent(pm[1].replace(/\+/g, ' ')); } catch {}
              }
            }

            const isInThailand =
              coords.latitude >= 5.5 && coords.latitude <= 20.6 &&
              coords.longitude >= 97.3 && coords.longitude <= 105.7;

            res.statusCode = 200;
            res.end(JSON.stringify({
              success: true,
              shareUrl: extractedUrl,
              resolvedUrl: finalUrl,
              latitude: coords.latitude,
              longitude: coords.longitude,
              placeName,
              placeAddress,
              previewImage,
              isInThailand
            }));
          } finally {
            clearTimeout(timer);
          }
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, message: err?.message || 'Dev resolver error' }));
        }
      });
    });
  }
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    port: 8988,
    strictPort: true
  },
  resolve: {
    dedupe: ['firebase', 'firebase/app', 'firebase/firestore', 'firebase/auth', 'firebase/storage', 'firebase/app-check', 'firebase/analytics']
  },
  plugins: [
    devMapLinkResolverPlugin(),
    tailwindcss(),
    react(),
    viteCompression(),
    mode === 'analyze' && visualizer({ open: true, filename: 'stats.html', gzipSize: true, brotliSize: true })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            if (id.includes('firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('@tanstack')) {
              return 'vendor-tanstack';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-lucide';
            }
            return 'vendor';
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000
  }
}));
