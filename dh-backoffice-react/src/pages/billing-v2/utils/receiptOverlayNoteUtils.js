/**
 * Pure utilities for Billing v2 A5 Receipt Overlay Notes.
 * Notes are anchored strictly inside the ReceiptItems zone using percentage coordinates (0–100%)
 * so on-screen scaled preview, original A5 print, and copy A5 print match 1:1.
 */

export const OVERLAY_NOTE_COLORS = [
  { id: 'red', label: 'แดง', hex: '#dc2626' },
  { id: 'blue', label: 'น้ำเงิน', hex: '#2563eb' },
  { id: 'black', label: 'ดำ', hex: '#0f172a' },
  { id: 'emerald', label: 'เขียว', hex: '#059669' },
  { id: 'amber', label: 'ส้ม', hex: '#d97706' },
  { id: 'purple', label: 'ม่วง', hex: '#9333ea' }
];

export const OVERLAY_NOTE_LIMITS = {
  minFontSize: 10,
  maxFontSize: 36,
  defaultFontSize: 18,
  minWidthPct: 16,
  maxWidthPct: 96,
  defaultWidthPct: 48,
  minHeightPct: 10,
  maxNotesPerOrder: 20,
  maxTextLength: 300
};

const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;

const round2 = (num) => Math.round(Number(num || 0) * 100) / 100;

export function clampNumber(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * Clamp overlay box geometry strictly inside the 0–100% bounds of the ReceiptItems zone.
 */
export function clampOverlayGeometry({
  xPct = 10,
  yPct = 40,
  widthPct = OVERLAY_NOTE_LIMITS.defaultWidthPct,
  heightPct = OVERLAY_NOTE_LIMITS.minHeightPct
} = {}) {
  const safeWidth = round2(
    clampNumber(
      widthPct,
      OVERLAY_NOTE_LIMITS.minWidthPct,
      OVERLAY_NOTE_LIMITS.maxWidthPct,
      OVERLAY_NOTE_LIMITS.defaultWidthPct
    )
  );
  const safeHeight = round2(clampNumber(heightPct, 6, 95, OVERLAY_NOTE_LIMITS.minHeightPct));
  const maxX = Math.max(0, 100 - safeWidth);
  const maxY = Math.max(0, 100 - safeHeight);

  return {
    xPct: round2(clampNumber(xPct, 0, maxX, 0)),
    yPct: round2(clampNumber(yPct, 0, maxY, 0)),
    widthPct: safeWidth
  };
}

export function sanitizeNoteColor(color) {
  const raw = String(color || '').trim();
  if (VALID_HEX_RE.test(raw)) return raw.toLowerCase();
  const matched = OVERLAY_NOTE_COLORS.find((c) => c.id === raw.toLowerCase());
  return matched ? matched.hex : OVERLAY_NOTE_COLORS[0].hex;
}

/**
 * Normalize raw overlay notes array from Firestore or client state (Null/Schema guard).
 */
export function normalizeOverlayNotes(rawNotes) {
  if (!Array.isArray(rawNotes) || rawNotes.length === 0) return [];

  const seenIds = new Set();
  const normalized = [];

  for (let i = 0; i < rawNotes.length && normalized.length < OVERLAY_NOTE_LIMITS.maxNotesPerOrder; i += 1) {
    const item = rawNotes[i];
    if (!item || typeof item !== 'object') continue;

    let id = String(item.id || '').trim();
    if (!id || seenIds.has(id)) {
      id = `note_${i + 1}`;
    }
    seenIds.add(id);

    const geom = clampOverlayGeometry({
      xPct: item.xPct,
      yPct: item.yPct,
      widthPct: item.widthPct
    });

    const pageIndex = Math.max(0, Math.floor(Number(item.pageIndex) || 0));
    const fontSize = Math.round(
      clampNumber(
        item.fontSize,
        OVERLAY_NOTE_LIMITS.minFontSize,
        OVERLAY_NOTE_LIMITS.maxFontSize,
        OVERLAY_NOTE_LIMITS.defaultFontSize
      )
    );
    const text = String(item.text ?? '').slice(0, OVERLAY_NOTE_LIMITS.maxTextLength);

    normalized.push({
      id,
      pageIndex,
      text,
      xPct: geom.xPct,
      yPct: geom.yPct,
      widthPct: geom.widthPct,
      fontSize,
      color: sanitizeNoteColor(item.color),
      bold: Boolean(item.bold)
    });
  }

  return normalized;
}

/**
 * Create a new default overlay note positioned inside the lower empty rows of the items table.
 */
export function createDefaultOverlayNote(pageIndex = 0, existingCount = 0) {
  const offsetStep = (existingCount % 4) * 5;
  const geom = clampOverlayGeometry({
    xPct: 18 + offsetStep,
    yPct: 48 + offsetStep,
    widthPct: OVERLAY_NOTE_LIMITS.defaultWidthPct
  });

  const rand = Math.random().toString(36).slice(2, 6);
  return {
    id: `note_${Date.now()}_${rand}`,
    pageIndex: Math.max(0, Math.floor(Number(pageIndex) || 0)),
    text: 'พิมพ์ข้อความโน๊ต...',
    xPct: geom.xPct,
    yPct: geom.yPct,
    widthPct: geom.widthPct,
    fontSize: OVERLAY_NOTE_LIMITS.defaultFontSize,
    color: OVERLAY_NOTE_COLORS[0].hex,
    bold: false
  };
}

/**
 * Strip empty/whitespace-only notes before persisting to Firestore.
 */
export function serializeOverlayNotesForSave(notes) {
  return normalizeOverlayNotes(notes).filter((n) => String(n.text || '').trim().length > 0);
}
