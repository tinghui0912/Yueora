import React from 'react';

/**
 * ScoreZoomViewport — canonical canvas-backed score preview viewport with smooth zoom scaling.
 */
export default function ScoreZoomViewport({ zoom = 1, children = null }) {
  return (
    <div className="flex justify-center overflow-auto rounded-container bg-surface-canvas p-4">
      <div
        style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
        className="aspect-[16/10] w-full max-w-2xl transition-transform duration-fast"
      >
        {children}
      </div>
    </div>
  );
}
