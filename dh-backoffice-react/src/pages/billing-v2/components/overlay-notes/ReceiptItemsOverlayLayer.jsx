import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { OVERLAY_NOTE_LIMITS } from '../../utils/receiptOverlayNoteUtils';

/**
 * Pure UI Overlay Layer anchored strictly inside the ReceiptItems container.
 * - Supports interactive drag, bottom-right proportional resize, right-edge width resize, and inline edit.
 * - All selection chrome (dashed border, handles, delete button) uses `.receipt-overlay-ui-only`
 *   so printed A5 originals and copies show only the crisp text at the exact same % coordinates.
 */
export default function ReceiptItemsOverlayLayer({
  notes = [],
  pageIndex = 0,
  interactive = false,
  selectedNoteId = null,
  editingNoteId = null,
  onSelectNote,
  onEditNote,
  onUpdateNote,
  onDeleteNote,
  onClearSelection
}) {
  const layerRef = useRef(null);
  const dragSessionRef = useRef(null);
  const textareaRef = useRef(null);

  const pageNotes = notes.filter((n) => (Number(n.pageIndex) || 0) === pageIndex);

  useEffect(() => {
    if (interactive && editingNoteId && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [interactive, editingNoteId]);

  if (pageNotes.length === 0 && !interactive) return null;

  const startPointerAction = (e, note, mode) => {
    if (!interactive) return;
    e.preventDefault();
    e.stopPropagation();

    const layerEl = layerRef.current;
    if (!layerEl) return;
    const layerRect = layerEl.getBoundingClientRect();
    if (layerRect.width <= 0 || layerRect.height <= 0) return;

    const boxEl = e.currentTarget.closest('[data-overlay-note-id]');
    const boxRect = boxEl ? boxEl.getBoundingClientRect() : null;
    const heightPct = boxRect
      ? Math.max(8, (boxRect.height / layerRect.height) * 100)
      : OVERLAY_NOTE_LIMITS.minHeightPct;

    onSelectNote?.(note.id);
    if (editingNoteId && editingNoteId !== note.id) {
      onEditNote?.(null);
    }

    dragSessionRef.current = {
      mode,
      noteId: note.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startXPct: note.xPct,
      startYPct: note.yPct,
      startWidthPct: note.widthPct,
      startFontSize: note.fontSize,
      layerWidth: layerRect.width,
      layerHeight: layerRect.height,
      heightPct
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture support
    }
  };

  const handlePointerMove = (e) => {
    const session = dragSessionRef.current;
    if (!session) return;

    const dx = e.clientX - session.startClientX;
    const dy = e.clientY - session.startClientY;
    const dxPct = (dx / session.layerWidth) * 100;
    const dyPct = (dy / session.layerHeight) * 100;

    if (session.mode === 'move') {
      onUpdateNote?.(
        session.noteId,
        {
          xPct: session.startXPct + dxPct,
          yPct: session.startYPct + dyPct
        },
        { heightPct: session.heightPct }
      );
      return;
    }

    if (session.mode === 'resize-width') {
      onUpdateNote?.(
        session.noteId,
        {
          widthPct: session.startWidthPct + dxPct
        },
        { heightPct: session.heightPct }
      );
      return;
    }

    if (session.mode === 'resize-corner') {
      const nextWidthPct = session.startWidthPct + dxPct;
      const scaleFactor = nextWidthPct / Math.max(10, session.startWidthPct);
      const nextFontSize = Math.round(session.startFontSize * scaleFactor);
      onUpdateNote?.(
        session.noteId,
        {
          widthPct: nextWidthPct,
          fontSize: nextFontSize
        },
        { heightPct: session.heightPct }
      );
    }
  };

  const endPointerAction = (e) => {
    if (!dragSessionRef.current) return;
    dragSessionRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  return (
    <div
      ref={layerRef}
      onMouseDown={(e) => {
        if (interactive && e.target === layerRef.current) {
          onClearSelection?.();
        }
      }}
      className={`absolute inset-0 z-20 overflow-hidden ${
        interactive && selectedNoteId ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Subtle boundary cue shown ONLY while a note is actively selected on screen */}
      {interactive && selectedNoteId && (
        <div
          className="receipt-overlay-ui-only absolute inset-0 border border-dashed border-blue-400/70 bg-blue-500/[0.02] pointer-events-none rounded-[2px]"
          aria-hidden="true"
        />
      )}

      {pageNotes.map((note) => {
        const isSelected = interactive && selectedNoteId === note.id;
        const isEditing = interactive && editingNoteId === note.id;

        return (
          <div
            key={note.id}
            data-overlay-note-id={note.id}
            style={{
              left: `${note.xPct}%`,
              top: `${note.yPct}%`,
              width: `${note.widthPct}%`
            }}
            onPointerDown={(e) => {
              if (!interactive || isEditing) return;
              startPointerAction(e, note, 'move');
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointerAction}
            onPointerCancel={endPointerAction}
            onDoubleClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onSelectNote?.(note.id);
              onEditNote?.(note.id);
            }}
            className={`receipt-overlay-note-box absolute pointer-events-auto rounded-[4px] px-1.5 py-0.5 transition-[border-color,box-shadow] ${
              isSelected
                ? 'border-[1.5px] border-blue-500 bg-white/70 shadow-xs'
                : interactive
                  ? 'border border-transparent hover:border-blue-300/80 hover:bg-white/40 cursor-move'
                  : 'border border-transparent bg-transparent'
            } ${interactive && !isEditing ? 'cursor-move select-none' : ''}`}
          >
            {isEditing ? (
              <textarea
                ref={textareaRef}
                value={note.text}
                rows={Math.max(1, String(note.text || '').split('\n').length)}
                onChange={(e) => onUpdateNote?.(note.id, { text: e.target.value })}
                onBlur={() => onEditNote?.(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    onEditNote?.(null);
                  }
                }}
                style={{
                  color: note.color,
                  fontSize: `${note.fontSize}px`,
                  fontWeight: note.bold ? 700 : 500,
                  lineHeight: 1.25,
                  fontFamily: "'IBM Plex Sans Thai', 'Sarabun', sans-serif"
                }}
                className="receipt-overlay-note-text w-full bg-transparent outline-hidden resize-none overflow-hidden block"
              />
            ) : (
              <div
                style={{
                  color: note.color,
                  fontSize: `${note.fontSize}px`,
                  fontWeight: note.bold ? 700 : 500,
                  lineHeight: 1.25,
                  fontFamily: "'IBM Plex Sans Thai', 'Sarabun', sans-serif"
                }}
                className="receipt-overlay-note-text whitespace-pre-wrap break-words"
              >
                {note.text || '\u00A0'}
              </div>
            )}

            {/* Selection Handles (hidden during print via .receipt-overlay-ui-only) */}
            {isSelected && (
              <>
                <button
                  type="button"
                  title="ลบข้อความ"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNote?.(note.id);
                  }}
                  className="receipt-overlay-ui-only absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={10} />
                </button>

                {/* Right-edge width resize handle */}
                <div
                  title="ลากปรับความกว้างกรอบ"
                  onPointerDown={(e) => startPointerAction(e, note, 'resize-width')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endPointerAction}
                  onPointerCancel={endPointerAction}
                  className="receipt-overlay-ui-only absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-5 rounded-full bg-white border-[1.5px] border-blue-500 shadow-xs cursor-ew-resize"
                />

                {/* Bottom-right proportional resize handle */}
                <div
                  title="ลากมุมเพื่อย่อ/ขยายข้อความ"
                  onPointerDown={(e) => startPointerAction(e, note, 'resize-corner')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endPointerAction}
                  onPointerCancel={endPointerAction}
                  className="receipt-overlay-ui-only absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow-sm cursor-nwse-resize"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
