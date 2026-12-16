import { usePrototypeStore } from '@/stores/prototypeStore';

/**
 * Application-level background import lifecycle orchestrator.
 * Keeps active prototype import progression running across route changes
 * independently of whether Imports.jsx or ImportDetail.jsx is mounted.
 */

let activeSubscribers = 0;
let intervalId = null;

export function tickImportLifecycle() {
  const state = usePrototypeStore.getState();
  const hasProcessing = (state.imports || []).some((imp) => imp.status === 'processing');
  if (hasProcessing && typeof state.advanceImportProgress === 'function') {
    state.advanceImportProgress();
  }
}

export function startImportLifecycle(intervalMs = 1200) {
  activeSubscribers += 1;
  if (intervalId === null) {
    intervalId = setInterval(tickImportLifecycle, intervalMs);
  }
  return () => {
    activeSubscribers = Math.max(0, activeSubscribers - 1);
    if (activeSubscribers === 0 && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}
