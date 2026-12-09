import { updateNativeRating } from './nativeFolder';

/**
 * Per-file serial queue for EXIF rating writes.
 *
 * Rating a photo rapidly (keyboard 1–5) used to fire concurrent
 * ExifInterface.saveAttributes() calls against the same content:// URI,
 * which can corrupt the write or lose the last value. This queue:
 *  - debounces bursts to the latest value
 *  - serialises writes per URI
 *  - coalesces any value that arrives while a write is in flight
 */

type QueueEntry = {
  latest: number;
  timer: ReturnType<typeof setTimeout> | null;
  running: boolean;
};

const queues = new Map<string, QueueEntry>();
const DEBOUNCE_MS = 300;

const drain = async (uri: string) => {
  const entry = queues.get(uri);
  if (!entry || entry.running) return;

  if (entry.timer !== null) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }

  entry.running = true;
  try {
    while (true) {
      const target = entry.latest;
      try {
        await updateNativeRating(uri, target);
      } catch (err) {
        console.warn('Native rating sync failed:', err);
      }
      if (entry.latest === target) break;
    }
  } finally {
    entry.running = false;
    // A new value may have arrived after the loop exited but before cleanup.
    if (entry.timer === null) queues.delete(uri);
  }
};

export const queueNativeRating = (uri: string, rating: number) => {
  let entry = queues.get(uri);
  if (!entry) {
    entry = { latest: rating, timer: null, running: false };
    queues.set(uri, entry);
  }
  entry.latest = rating;

  if (entry.timer !== null) clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    entry!.timer = null;
    void drain(uri);
  }, DEBOUNCE_MS);
};
