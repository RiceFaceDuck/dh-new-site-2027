/**
 * 🗺️ Resolve Google Map Link (Cloud Functions v2 Callable — asia-southeast1)
 * Expands short share links (maps.app.goo.gl / goo.gl/maps) and full Google Maps URLs,
 * extracts true pin coordinates (!3d...!4d... priority over @lat,lng),
 * and parses Open Graph place preview metadata (placeName, placeAddress, previewImage).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");

const REGION = "asia-southeast1";
const FETCH_TIMEOUT_MS = 7000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 20;

const resultCache = new Map();
const rateLimitMap = new Map();

const extractFirstUrl = (raw = "") => {
  const match = String(raw).match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0].trim() : "";
};

const isAllowedGoogleMapsUrl = (rawUrl) => {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();

    if (host === "maps.app.goo.gl" || host === "maps.google.com" || host === "maps.google.co.th") {
      return true;
    }
    if (host === "goo.gl" && path.startsWith("/maps")) {
      return true;
    }
    if ((host === "google.com" || host === "www.google.com" || host === "google.co.th" || host === "www.google.co.th") && path.startsWith("/maps")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

const extractCoordsFromString = (str = "") => {
  if (!str) return null;

  // 1. Priority 1: True place pin (!3d...!4d...)
  let match = str.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (match) {
    return { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) };
  }

  // 2. Priority 2: Viewport / Place center (@lat,lng)
  match = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (match) {
    return { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) };
  }

  // 3. Priority 3: Query parameters (?q=lat,lng / ?ll=lat,lng / ?query=lat,lng)
  match = str.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i);
  if (match) {
    return { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) };
  }

  // 4. Priority 4: Static map center in HTML
  match = str.match(/center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i);
  if (match) {
    return { latitude: parseFloat(match[1]), longitude: parseFloat(match[2]) };
  }

  return null;
};

const isValidCoords = (coords) => {
  if (!coords) return false;
  const { latitude, longitude } = coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (latitude === 0 && longitude === 0) return false;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
};

const decodeHtmlEntities = (str = "") =>
  String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

const extractMetaTag = (html = "", propertyName) => {
  const regex1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${propertyName}["'][^>]+content=["']([^"']*)["']`,
    "i"
  );
  const regex2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${propertyName}["']`,
    "i"
  );
  const m = html.match(regex1) || html.match(regex2);
  return m ? decodeHtmlEntities(m[1]) : "";
};

const checkRateLimit = (uid) => {
  const now = Date.now();
  const entry = rateLimitMap.get(uid);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateLimitMap.set(uid, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
};

exports.resolveGoogleMapLink = onCall(
  { region: REGION, cors: true, maxInstances: 10 },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบก่อนใช้งานฟีเจอร์นี้");
    }

    const uid = request.auth.uid;
    if (!checkRateLimit(uid)) {
      throw new HttpsError(
        "resource-exhausted",
        "คุณตรวจสอบลิงก์ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง"
      );
    }

    const rawInput = String(request.data?.input || "").trim();
    const extractedUrl = extractFirstUrl(rawInput);

    if (!extractedUrl || !isAllowedGoogleMapsUrl(extractedUrl)) {
      throw new HttpsError(
        "invalid-argument",
        "ลิงก์นี้ไม่ใช่ลิงก์จาก Google Maps กรุณาคัดลอกลิงก์แชร์จากแอปหรือเว็บ Google Maps เท่านั้น"
      );
    }

    const cached = resultCache.get(extractedUrl);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return cached.payload;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(extractedUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "Accept-Language": "th,en;q=0.9",
          "User-Agent": "facebookexternalhit/1.1"
        }
      });

      const finalUrl = response.url || extractedUrl;
      const html = await response.text();

      let coords = extractCoordsFromString(finalUrl);
      if (!isValidCoords(coords)) {
        coords = extractCoordsFromString(html);
      }

      if (!isValidCoords(coords)) {
        throw new HttpsError(
          "not-found",
          "ไม่พบพิกัดในลิงก์ Google Maps นี้ กรุณาลองคัดลอกลิงก์หมุดร้านใหม่อีกครั้ง หรือวางตัวเลขพิกัดแทน"
        );
      }

      const { latitude, longitude } = coords;
      const isInThailand =
        latitude >= 5.5 && latitude <= 20.6 && longitude >= 97.3 && longitude <= 105.7;

      const rawTitle = extractMetaTag(html, "og:title")
        .replace(/\s*[-·]\s*Google\s*Maps\s*$/i, "")
        .replace(/^Google\s*Maps$/i, "")
        .trim();
      const rawDesc = extractMetaTag(html, "og:description");
      const previewImage = extractMetaTag(html, "og:image");

      let placeName = rawTitle;
      let placeAddress = rawDesc;
      if (rawTitle.includes(" · ")) {
        const parts = rawTitle.split(" · ");
        placeName = (parts[0] || "").trim();
        placeAddress = parts.slice(1).join(" · ").trim() || rawDesc;
      }

      if (!placeName) {
        const urlPlaceMatch = finalUrl.match(/\/maps\/place\/([^/@?]+)/i);
        if (urlPlaceMatch) {
          try {
            placeName = decodeURIComponent(urlPlaceMatch[1].replace(/\+/g, " "));
          } catch {
            // ignore decode errors
          }
        }
      }

      const payload = {
        success: true,
        shareUrl: extractedUrl,
        resolvedUrl: finalUrl,
        latitude,
        longitude,
        placeName,
        placeAddress,
        previewImage,
        isInThailand
      };

      resultCache.set(extractedUrl, { payload, cachedAt: Date.now() });
      return payload;
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error?.name === "AbortError") {
        throw new HttpsError(
          "deadline-exceeded",
          "การเชื่อมต่อ Google Maps ใช้เวลานานเกินไป กรุณาลองใหม่หรือวางตัวเลขพิกัดแทน"
        );
      }
      throw new HttpsError(
        "internal",
        "ไม่สามารถแกะลิงก์ Google Maps ได้ในขณะนี้ กรุณาวางตัวเลขพิกัดหรือกดดึง GPS แทน"
      );
    } finally {
      clearTimeout(timer);
    }
  }
);
