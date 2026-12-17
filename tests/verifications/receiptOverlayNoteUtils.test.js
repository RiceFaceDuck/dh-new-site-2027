import assert from 'node:assert/strict';
import {
  OVERLAY_NOTE_COLORS,
  OVERLAY_NOTE_LIMITS,
  clampOverlayGeometry,
  createDefaultOverlayNote,
  normalizeOverlayNotes,
  sanitizeNoteColor,
  serializeOverlayNotesForSave
} from '../../dh-backoffice-react/src/pages/billing-v2/utils/receiptOverlayNoteUtils.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('normalizeOverlayNotes handles null/undefined/empty safely', () => {
  assert.deepEqual(normalizeOverlayNotes(null), []);
  assert.deepEqual(normalizeOverlayNotes(undefined), []);
  assert.deepEqual(normalizeOverlayNotes('invalid'), []);
  assert.deepEqual(normalizeOverlayNotes([]), []);
});

test('clampOverlayGeometry locks coordinates strictly inside 0-100% bounds', () => {
  const topLeft = clampOverlayGeometry({ xPct: -20, yPct: -15, widthPct: 40, heightPct: 15 });
  assert.equal(topLeft.xPct, 0);
  assert.equal(topLeft.yPct, 0);
  assert.equal(topLeft.widthPct, 40);

  const bottomRight = clampOverlayGeometry({ xPct: 95, yPct: 98, widthPct: 40, heightPct: 20 });
  assert.equal(bottomRight.xPct, 60);
  assert.equal(bottomRight.yPct, 80);
  assert.equal(bottomRight.widthPct, 40);
});

test('clampOverlayGeometry clamps extreme width values', () => {
  const tooSmall = clampOverlayGeometry({ xPct: 10, yPct: 10, widthPct: 2 });
  assert.equal(tooSmall.widthPct, OVERLAY_NOTE_LIMITS.minWidthPct);

  const tooWide = clampOverlayGeometry({ xPct: 50, yPct: 10, widthPct: 150 });
  assert.equal(tooWide.widthPct, OVERLAY_NOTE_LIMITS.maxWidthPct);
  assert.equal(tooWide.xPct, 4);
});

test('sanitizeNoteColor accepts valid hex or preset id and falls back safely', () => {
  assert.equal(sanitizeNoteColor('#2563EB'), '#2563eb');
  assert.equal(sanitizeNoteColor('emerald'), '#059669');
  assert.equal(sanitizeNoteColor('not-a-color'), OVERLAY_NOTE_COLORS[0].hex);
});

test('normalizeOverlayNotes clamps fontSize, deduplicates IDs, and caps max notes', () => {
  const normalized = normalizeOverlayNotes([
    { id: 'dup', text: 'Note 1', xPct: 200, yPct: -5, widthPct: 30, fontSize: 99, color: '#0f172a', bold: 1 },
    { id: 'dup', text: 'Note 2', xPct: 10, yPct: 20, widthPct: 30, fontSize: 4, color: 'blue', bold: false },
    null
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].xPct, 70);
  assert.equal(normalized[0].yPct, 0);
  assert.equal(normalized[0].fontSize, OVERLAY_NOTE_LIMITS.maxFontSize);
  assert.equal(normalized[0].bold, true);

  assert.notEqual(normalized[1].id, normalized[0].id);
  assert.equal(normalized[1].fontSize, OVERLAY_NOTE_LIMITS.minFontSize);
  assert.equal(normalized[1].color, '#2563eb');
});

test('createDefaultOverlayNote creates bounded note inside items zone', () => {
  const note = createDefaultOverlayNote(0, 0);
  assert.ok(note.id.startsWith('note_'));
  assert.equal(note.pageIndex, 0);
  assert.ok(note.xPct >= 0 && note.xPct + note.widthPct <= 100);
  assert.ok(note.yPct >= 0 && note.yPct <= 90);
});

test('serializeOverlayNotesForSave strips blank notes', () => {
  const saved = serializeOverlayNotesForSave([
    { id: 'a', text: '  ', xPct: 10, yPct: 10, widthPct: 30, fontSize: 16, color: '#dc2626' },
    { id: 'b', text: 'ห้ามโยนสินค้า', xPct: 10, yPct: 20, widthPct: 40, fontSize: 18, color: '#dc2626' }
  ]);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].id, 'b');
});

console.log(`ALL ${passed} TESTS PASSED`);
