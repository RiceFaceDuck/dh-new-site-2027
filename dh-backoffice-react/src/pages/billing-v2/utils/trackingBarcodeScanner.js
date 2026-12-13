/**
 * Client-side Tracking Number Barcode / QR Scanner & Thai Courier Pattern Parser.
 * Uses Browser Native BarcodeDetector API (zero backend calls, instant execution).
 */

const THAI_TRACKING_PATTERNS = [
  // Flash Express: TH + 11-16 alphanumeric (e.g., TH01234567890A)
  /\b(TH[0-9A-Z]{10,18})\b/i,
  // Kerry / KEX Express: KEX / SHP / SDOF + digits/alnum
  /\b((?:KEX|SHP|SDOF|KER)[0-9A-Z]{8,18})\b/i,
  // Shopee Express: SPXTH + digits/alnum
  /\b(SPXTH[0-9A-Z]{8,18})\b/i,
  // Thailand Post / EMS: 2 letters + 9 digits + TH (e.g., EF123456789TH)
  /\b(E[A-Z]\d{9}TH|[A-Z]{2}\d{9}TH)\b/i,
  // Ninja Van: NJ / NVTH
  /\b((?:NJ|NVTH)[0-9A-Z]{8,18})\b/i,
  // J&T Express: 12-15 digits starting with 82, 6, or 7
  /\b((?:82|6[0-9]|7[0-9])\d{10,13})\b/,
  // Generic alphanumeric tracking code (10-24 chars, must contain digits)
  /\b([A-Z0-9]{10,24})\b/i
];

/**
 * Extract the most likely Thai courier tracking number from raw barcode/text string.
 * @param {string} rawText
 * @returns {string}
 */
export function parseThaiTrackingCode(rawText) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return '';

  // If QR code contains a URL with tracking query param, check params first
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const url = new URL(cleaned);
      const candidateParams = ['track', 'tracking', 'trackNumber', 'bills', 'se', 'waybill', 'awb'];
      for (const key of candidateParams) {
        const val = url.searchParams.get(key);
        if (val) {
          const parsed = parseThaiTrackingCode(val);
          if (parsed) return parsed;
        }
      }
    } catch {
      // Fall through to regex matching
    }
  }

  for (let i = 0; i < THAI_TRACKING_PATTERNS.length; i += 1) {
    const match = cleaned.match(THAI_TRACKING_PATTERNS[i]);
    if (match && match[1]) {
      const candidate = match[1].toUpperCase();
      // Generic pattern must contain at least 4 digits to avoid matching plain words
      if (i === THAI_TRACKING_PATTERNS.length - 1) {
        const digitCount = (candidate.match(/\d/g) || []).length;
        if (digitCount < 4) continue;
      }
      return candidate;
    }
  }

  return '';
}

function loadImageElementFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err || new Error('ไม่สามารถโหลดไฟล์รูปภาพได้'));
    };
    img.src = objectUrl;
  });
}

function scoreDetectionCandidate(detection, parsedCode) {
  const raw = String(detection?.rawValue || '').trim();
  if (!parsedCode) return 0;

  let score = 10;
  // Prefer 1D shipping barcodes over QR codes (QR on labels often holds URLs or order metadata)
  if (detection?.format && detection.format !== 'qr_code') score += 20;
  // Prefer known courier prefixes
  if (/^(TH|KEX|SHP|SDOF|SPXTH|E[A-Z]|NJ|NVTH)/i.test(parsedCode)) score += 30;
  // Prefer clean raw match without extra URL wrapper
  if (raw.toUpperCase() === parsedCode) score += 15;
  return score;
}

/**
 * Scan an image File/Blob for shipping label barcodes using native BarcodeDetector API.
 * @param {File|Blob} file
 * @returns {Promise<{ supported: boolean, trackingNumber: string, rawValue: string, format: string }>}
 */
export async function scanTrackingFromImageFile(file) {
  if (!file) {
    return { supported: true, trackingNumber: '', rawValue: '', format: '' };
  }

  if (typeof window === 'undefined' || typeof window.BarcodeDetector !== 'function') {
    return { supported: false, trackingNumber: '', rawValue: '', format: '' };
  }

  const desiredFormats = ['code_128', 'code_39', 'qr_code', 'ean_13', 'itf', 'codabar'];
  let activeFormats = desiredFormats;
  if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      const filtered = desiredFormats.filter((fmt) => supported.includes(fmt));
      if (filtered.length > 0) activeFormats = filtered;
    } catch {
      // Use desiredFormats fallback
    }
  }

  const detector = new window.BarcodeDetector({ formats: activeFormats });

  let bitmap = null;
  let source;
  try {
    if (typeof window.createImageBitmap === 'function') {
      bitmap = await window.createImageBitmap(file);
      source = bitmap;
    } else {
      source = await loadImageElementFromFile(file);
    }

    const detections = await detector.detect(source);
    if (!Array.isArray(detections) || detections.length === 0) {
      return { supported: true, trackingNumber: '', rawValue: '', format: '' };
    }

    let best = null;
    let bestScore = -1;

    for (const det of detections) {
      const rawValue = String(det?.rawValue || '').trim();
      const parsed = parseThaiTrackingCode(rawValue);
      const score = scoreDetectionCandidate(det, parsed);
      if (score > bestScore && parsed) {
        bestScore = score;
        best = {
          supported: true,
          trackingNumber: parsed,
          rawValue,
          format: det?.format || ''
        };
      }
    }

    if (best) return best;

    const firstRaw = String(detections[0]?.rawValue || '').trim();
    return {
      supported: true,
      trackingNumber: '',
      rawValue: firstRaw,
      format: detections[0]?.format || ''
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
  }
}
