import React, { useEffect } from 'react';

/**
 * EditorContextMenu — Floating right-click context menu for notes/rests and measures.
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

  const isMeasure = context.kind === 'measure';
  const items = isMeasure
    ? [
        { id: 'insert-before', label: 'Insert Before' },
        { id: 'insert-after', label: 'Insert After' },
        { id: 'duplicate', label: 'Duplicate' },
        { id: 'add-repeat', label: 'Add Repeat' },
        { id: 'measure-properties', label: 'Measure Properties' },
        { id: 'delete-measure', label: 'Delete', danger: true },
      ]
    : [
        { id: 'edit-note', label: 'Edit Note' },
        { id: 'change-duration', label: 'Change Duration (Quarter)' },
        { id: 'add-accidental', label: 'Add Accidental (♯)' },
        { id: 'add-fingering', label: 'Add Fingering (3)' },
        { id: 'add-articulation', label: 'Add Articulation (Staccato)' },
        { id: 'copy', label: 'Copy' },
        { id: 'delete-note', label: 'Delete', danger: true },
      ];

  const clampedLeft = Math.min(context.x || 200, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 220);
  const clampedTop = Math.min(context.y || 200, (typeof window !== 'undefined' ? window.innerHeight : 800) - 260);

  return (
    <div
      role="menu"
      aria-label={isMeasure ? 'Measure context menu' : 'Note context menu'}
      data-qa="editor-context-menu"
      style={{ left: `${clampedLeft}px`, top: `${clampedTop}px` }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 w-52 rounded-container border border-line-subtle bg-surface-raised p-1.5 shadow-overlay"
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
    </div>
  );
}
