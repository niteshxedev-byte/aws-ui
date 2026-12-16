import { useSyncExternalStore } from 'react';

let currentPlaybackTime = 0;
const listeners = new Set();

/**
 * Subscribe to high-frequency playback time updates without triggering root React re-renders.
 */
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Read the latest playback time synchronously.
 */
export function getPlaybackTime() {
  return currentPlaybackTime;
}

/**
 * Publish a new playback time and notify subscribed leaf components (scrubbers, lyrics).
 */
export function setPlaybackTime(nextTime) {
  const normalized = Number.isFinite(nextTime) && nextTime >= 0 ? nextTime : 0;
  if (normalized === currentPlaybackTime) return;
  currentPlaybackTime = normalized;
  listeners.forEach((listener) => listener());
}

/**
 * React hook for leaf components (progress bars, timecodes) that need live currentTime.
 */
export function usePlaybackTime() {
  return useSyncExternalStore(subscribe, getPlaybackTime, getPlaybackTime);
}
