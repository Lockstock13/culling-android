/**
 * ratingCache — persists photo ratings + rejected state to localStorage.
 *
 * Key insight: File objects cannot survive a page close (browser security).
 * But rating metadata is tiny (~40 bytes/photo) and localStorage holds fine
 * for up to ~10 000 photos (≈400 KB). When the user re-imports the same
 * folder, stable IDs (basename + lastModified) match and ratings come back.
 */

const STORAGE_KEY = 'photocull-ratings-v1';
const MAX_ENTRIES = 20_000; // guard against unbounded growth

export interface RatingEntry {
  rating: number;
  rejected: boolean;
  colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null;
  updatedAt: number; // epoch ms — used for LRU trimming
}

type RatingMap = Record<string, RatingEntry>;

// ─── Read ────────────────────────────────────────────────────
let _cache: RatingMap | null = null;

const getCache = (): RatingMap => {
  if (_cache) return _cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    _cache = raw ? (JSON.parse(raw) as RatingMap) : {};
  } catch {
    _cache = {};
  }
  return _cache!;
};

export const getRatingEntry = (id: string): RatingEntry | null =>
  getCache()[id] ?? null;

// ─── Write ───────────────────────────────────────────────────
// Serialising the whole map on every keystroke is expensive at 10k photos.
// Mutate the in-memory cache immediately and coalesce disk writes.
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const trimOldest = (map: RatingMap) => {
  const entries = Object.entries(map).sort((a, b) => a[1].updatedAt - b[1].updatedAt);
  const trimmed = Object.fromEntries(entries.slice(-Math.floor(MAX_ENTRIES * 0.75)));
  _cache = trimmed;
  return trimmed;
};

const flushNow = () => {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!_cache) return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_cache));
  } catch {
    // localStorage full — trim and retry once
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimOldest(_cache)));
    } catch {
      // Storage still full — give up silently
    }
  }
};

const scheduleFlush = () => {
  if (flushTimer !== null) return;
  flushTimer = setTimeout(flushNow, 300);
};

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushNow);
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushNow();
  });
}

export const saveRatingEntry = (
  id: string, 
  rating: number, 
  rejected: boolean, 
  colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null
) => {
  const map = getCache();
  map[id] = { rating, rejected, colorLabel, updatedAt: Date.now() };

  // Keep the map bounded
  if (Object.keys(map).length > MAX_ENTRIES) {
    trimOldest(map);
    flushNow();
    return;
  }
  scheduleFlush();
};

// ─── Batch restore (call after grouping photos) ──────────────
export const applyRatingCache = <T extends { id: string; rating: number; rejected: boolean; colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null }>(
  photos: T[],
): T[] => {
  const cache = getCache();
  return photos.map(p => {
    const entry = cache[p.id];
    if (!entry) return p;
    return { 
      ...p, 
      rating: entry.rating, 
      rejected: entry.rejected,
      colorLabel: entry.colorLabel ?? p.colorLabel 
    };
  });
};
