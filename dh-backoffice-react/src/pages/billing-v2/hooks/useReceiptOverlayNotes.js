import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  OVERLAY_NOTE_LIMITS,
  clampNumber,
  clampOverlayGeometry,
  createDefaultOverlayNote,
  normalizeOverlayNotes,
  sanitizeNoteColor,
  serializeOverlayNotesForSave
} from '../utils/receiptOverlayNoteUtils';

/**
 * Controller hook for managing draggable, resizable, color-customizable overlay notes
 * anchored strictly inside the ReceiptItems zone of an A5 receipt.
 */
export function useReceiptOverlayNotes({
  orderKey = '',
  initialNotes = null,
  onSaveNotes = null
} = {}) {
  const normalizedInitial = useMemo(() => normalizeOverlayNotes(initialNotes), [initialNotes]);
  const initialSignature = useMemo(() => JSON.stringify(normalizedInitial), [normalizedInitial]);
  const lastSyncRef = useRef(`${orderKey}::${initialSignature}`);

  const [notes, setNotes] = useState(normalizedInitial);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync only when switching order OR persisted notes content actually changes
  useEffect(() => {
    const nextSyncKey = `${orderKey}::${initialSignature}`;
    if (lastSyncRef.current === nextSyncKey) return;
    lastSyncRef.current = nextSyncKey;
    setNotes(normalizedInitial);
    setSelectedNoteId(null);
    setEditingNoteId(null);
    setIsDirty(false);
  }, [orderKey, initialSignature, normalizedInitial]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  const addNote = useCallback(
    (pageIndex = 0) => {
      if (notes.length >= OVERLAY_NOTE_LIMITS.maxNotesPerOrder) return null;
      const created = createDefaultOverlayNote(pageIndex, notes.length);
      setNotes((prev) =>
        prev.length >= OVERLAY_NOTE_LIMITS.maxNotesPerOrder ? prev : [...prev, created]
      );
      setSelectedNoteId(created.id);
      setEditingNoteId(created.id);
      setIsDirty(true);
      return created;
    },
    [notes.length]
  );

  const updateNote = useCallback((noteId, patch, { heightPct } = {}) => {
    if (!noteId || !patch) return;
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id !== noteId) return note;
        const next = { ...note, ...patch };
        if (patch.color !== undefined) {
          next.color = sanitizeNoteColor(patch.color);
        }
        if (patch.fontSize !== undefined) {
          next.fontSize = Math.round(
            clampNumber(
              patch.fontSize,
              OVERLAY_NOTE_LIMITS.minFontSize,
              OVERLAY_NOTE_LIMITS.maxFontSize,
              note.fontSize
            )
          );
        }
        if (patch.text !== undefined) {
          next.text = String(patch.text).slice(0, OVERLAY_NOTE_LIMITS.maxTextLength);
        }
        if (
          patch.xPct !== undefined ||
          patch.yPct !== undefined ||
          patch.widthPct !== undefined
        ) {
          const clamped = clampOverlayGeometry({
            xPct: next.xPct,
            yPct: next.yPct,
            widthPct: next.widthPct,
            heightPct: heightPct ?? OVERLAY_NOTE_LIMITS.minHeightPct
          });
          next.xPct = clamped.xPct;
          next.yPct = clamped.yPct;
          next.widthPct = clamped.widthPct;
        }
        return next;
      })
    );
    setIsDirty(true);
  }, []);

  const deleteNote = useCallback((noteId) => {
    if (!noteId) return;
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    setSelectedNoteId((cur) => (cur === noteId ? null : cur));
    setEditingNoteId((cur) => (cur === noteId ? null : cur));
    setIsDirty(true);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedNoteId(null);
    setEditingNoteId(null);
  }, []);

  const saveNotes = useCallback(async () => {
    if (typeof onSaveNotes !== 'function' || isSaving) return false;
    const payload = serializeOverlayNotesForSave(notes);
    setIsSaving(true);
    try {
      const ok = await onSaveNotes(payload);
      if (ok !== false) {
        setNotes(payload);
        setIsDirty(false);
        return true;
      }
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, notes, onSaveNotes]);

  return {
    notes,
    selectedNoteId,
    selectedNote,
    editingNoteId,
    isDirty,
    isSaving,
    setSelectedNoteId,
    setEditingNoteId,
    addNote,
    updateNote,
    deleteNote,
    clearSelection,
    saveNotes
  };
}
