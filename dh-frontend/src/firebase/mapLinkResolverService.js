import { httpsCallable } from 'firebase/functions';
import { functions } from './config';

const linkCache = new Map();

export const extractFirstUrl = (text = '') => {
  const match = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0].trim() : '';
};

export const isGoogleMapsUrl = (rawUrl = '') => {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();

    if (host === 'maps.app.goo.gl' || host === 'maps.google.com' || host === 'maps.google.co.th') {
      return true;
    }
    if (host === 'goo.gl' && path.startsWith('/maps')) {
      return true;
    }
    if (
      (host === 'google.com' ||
        host === 'www.google.com' ||
        host === 'google.co.th' ||
        host === 'www.google.co.th') &&
      path.startsWith('/maps')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

export const checkIsInThailand = (lat, lng) =>
  lat >= 5.5 && lat <= 20.6 && lng >= 97.3 && lng <= 105.7;

export const parseDirectCoordinates = (text = '') => {
  const raw = String(text || '').trim();
  if (!raw) return null;

  const validate = (lat, lng) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat === 0 && lng === 0) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { latitude: lat, longitude: lng };
  };

  // 1. Priority 1: True place pin (!3d...!4d...)
  let match = raw.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (match) return validate(parseFloat(match[1]), parseFloat(match[2]));

  // 2. Priority 2: URL viewport/center (@lat,lng)
  match = raw.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (match) return validate(parseFloat(match[1]), parseFloat(match[2]));

  // 3. Priority 3: Direct numeric coordinates (13.956, 100.567 or 13.956 100.567 or 13.956+100.567)
  match = raw.match(/(-?\d+\.\d+)(?:\s*,\s*|\s+|\+)(-?\d+\.\d+)/);
  if (match) return validate(parseFloat(match[1]), parseFloat(match[2]));

  // 4. Priority 4: Query parameters (?lat=...&lng=... or ?q=lat,lng)
  match = raw.match(/[?&]lat=(-?\d+\.\d+)[^&\s]*[?&]l(?:ng|on)=(-?\d+\.\d+)/i);
  if (match) return validate(parseFloat(match[1]), parseFloat(match[2]));
  match = raw.match(/[?&]l(?:ng|on)=(-?\d+\.\d+)[^&\s]*[?&]lat=(-?\d+\.\d+)/i);
  if (match) return validate(parseFloat(match[2]), parseFloat(match[1]));
  match = raw.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i);
  if (match) return validate(parseFloat(match[1]), parseFloat(match[2]));

  return null;
};

/**
 * Resolves either a Google Maps share/full URL or raw GPS coordinates.
 * Preserves the full shareUrl in `googleMapLink` & `mapPlacePreview` when a smart link is used.
 */
export const resolveMapInput = async (rawText = '') => {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    throw new Error('กรุณาวางลิงก์แชร์ Google Maps หรือตัวเลขพิกัดก่อนครับ');
  }

  const url = extractFirstUrl(trimmed);
  if (url) {
    if (!isGoogleMapsUrl(url)) {
      throw new Error(
        'ลิงก์นี้ไม่ใช่ลิงก์จาก Google Maps ครับ — กรุณาคัดลอกจากปุ่ม "แชร์ > Copy Link" บน Google Maps หรือวางตัวเลขพิกัดแทน'
      );
    }

    if (linkCache.has(url)) {
      return linkCache.get(url);
    }

    try {
      let data = null;

      // 🧪 On localhost (vite dev), use local Vite middleware first so short links work without deploying Cloud Functions
      if (import.meta.env.DEV) {
        try {
          const devResp = await fetch('/__dev_api/resolve-map-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ input: url })
          });
          if (devResp.ok) {
            data = await devResp.json();
          }
        } catch {
          // Fall through to Cloud Function callable
        }
      }

      if (!data?.success) {
        const callable = httpsCallable(functions, 'resolveGoogleMapLink');
        const res = await callable({ input: url });
        data = res?.data;
      }

      if (data?.success && Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
        const result = {
          latitude: data.latitude,
          longitude: data.longitude,
          googleMapLink: data.shareUrl || url,
          isInThailand: Boolean(data.isInThailand),
          mapPlacePreview: {
            shareUrl: data.shareUrl || url,
            resolvedUrl: data.resolvedUrl || url,
            placeName: data.placeName || '',
            placeAddress: data.placeAddress || '',
            previewImage: data.previewImage || '',
            source: 'smart_link',
            updatedAt: Date.now()
          }
        };
        linkCache.set(url, result);
        return result;
      }
    } catch (err) {
      // Fallback: if URL already contains coordinates (long Google Maps URL) and backend isn't deployed/reachable
      const directCoords = parseDirectCoordinates(url);
      if (directCoords) {
        return {
          latitude: directCoords.latitude,
          longitude: directCoords.longitude,
          googleMapLink: url,
          isInThailand: checkIsInThailand(directCoords.latitude, directCoords.longitude),
          mapPlacePreview: {
            shareUrl: url,
            resolvedUrl: url,
            placeName: '',
            placeAddress: '',
            previewImage: '',
            source: 'smart_link',
            updatedAt: Date.now()
          }
        };
      }

      const msg =
        err?.message && !err.message.includes('internal')
          ? err.message
          : 'ไม่สามารถแกะลิงก์สั้นได้ในขณะนี้ (ระบบอาจยังไม่ได้เปิดใช้งานฟังก์ชันแกะลิงก์) กรุณากด "ดึงพิกัด GPS" หรือวางตัวเลขพิกัด (เช่น 13.956, 100.567) แทนครับ';
      throw new Error(msg);
    }
  }

  const coords = parseDirectCoordinates(trimmed);
  if (!coords) {
    throw new Error(
      'ไม่พบลิงก์ Google Maps หรือตัวเลขพิกัดในข้อความ กรุณาวางลิงก์แชร์ หรือตัวเลขพิกัด (เช่น 13.956842, 100.567251) ครับ'
    );
  }

  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    googleMapLink: `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`,
    isInThailand: checkIsInThailand(coords.latitude, coords.longitude),
    mapPlacePreview: null
  };
};
