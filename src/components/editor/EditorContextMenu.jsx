import React, { useEffect } from 'react';
import { VOICE_OPTIONS } from '@/lib/editorConfig';

/**
 * EditorContextMenu — Floating right-click contextual command menu for
 * Notes/Rests, Measures, and Piano Staves. Reuses canonical editor handlers.
 *
 * @param {Record<string, any>} props
 */
export default function EditorContextMenu({ context, onClose, onAction }) {
  useEffect(() => {
    if (!context) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClick = () => onClose();
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('click', handleClick);
    };
  }, [context, onClose]);

  if (!context) return null;

  const kind = context.kind;
  const isMeasure = kind === 'measure';
  const isStaff = kind === 'staff';
  const isNoteOrRest = !isMeasure && !isStaff;
  const isRest = kind === 'rest' || context.item?.type === 'rest';

  const items = isMeasure
    ? [
        { id: 'insert-before', label: 'Insert Before' },
        { id: 'insert-after', label: 'Insert After' },
        { id: 'insert-multiple', label: 'Insert Multiple...' },
        { id: 'duplicate', label: 'Duplicate' },
        { id: 'clear', label: 'Clear Measure' },
        { id: 'measure-properties', label: 'Properties' },
        { id: 'delete-measure', label: 'Delete', danger: true },
      ]
    : isStaff
      ? [
          { id: 'clef-treble', label: 'Set Treble Clef' },
          { id: 'clef-bass', label: 'Set Bass Clef' },
          { id: 'staff-properties', label: 'Properties' },
        ]
      : [
          { id: 'copy', label: 'Copy' },
          { id: 'duplicate-note', label: 'Duplicate' },
          ...(isRest
            ? []
            : [{ id: 'convert-to-rest', label: 'Convert to Rest' }]),
          { id: 'edit-note', label: 'Properties' },
          { id: 'delete-note', label: 'Delete', danger: true },
        ];

  const clampedLeft = Math.min(context.x || 200, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 230);
  const clampedTop = Math.min(context.y || 200, (typeof window !== 'undefined' ? window.innerHeight : 800) - 310);

  return (
    <div
      role="menu"
      aria-label={isMeasure ? 'Measure context menu' : isStaff ? 'Staff context menu' : 'Element context menu'}
      data-qa="editor-context-menu"
      style={{ left: `${clampedLeft}px`, top: `${clampedTop}px` }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 w-56 rounded-container border border-line-subtle bg-surface-raised p-1.5 shadow-overlay"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          onClick={() => {
            onAction(item.id, context);
            onClose();
          }}
          className={`flex w-full items-center rounded-control px-2.5 py-1.5 text-left type-body-small transition-colors hover:bg-neutral-hover ${
            item.danger ? 'text-danger' : 'text-ink-primary'
          }`}
        >
          {item.label}
        </button>
      ))}

      {isNoteOrRest && (
        <div className="mt-1 border-t border-line-subtle pt-1.5 px-1.5 pb-1">
          <p className="type-detail text-ink-tertiary pb-1">Move to Voice</p>
          <div className="grid grid-cols-4 gap-1">
            {VOICE_OPTIONS.map((v) => {
              const current = (context.item?.voice || 1) === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onAction(`move-voice-${v.id}`, context);
                    onClose();
                  }}
                  className={`rounded-control border px-1.5 py-1 type-detail font-medium transition-colors ${
                    current
                      ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                      : 'border-line-subtle bg-surface-panel text-ink-secondary hover:bg-neutral-hover'
                  }`}
                >
                  {v.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
