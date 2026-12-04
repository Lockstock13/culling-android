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
const flush = (map: RatingMap) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    _cache = map;
  } catch {
    // localStorage full — trim and retry
    trimOldest(map);
  }
};

const trimOldest = (map: RatingMap) => {
  const entries = Object.entries(map).sort((a, b) => a[1].updatedAt - b[1].updatedAt);
  const trimmed = Object.fromEntries(entries.slice(-Math.floor(MAX_ENTRIES * 0.75)));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    _cache = trimmed;
  } catch {
    // Storage still full — give up silently
  }
};

export const saveRatingEntry = (
  id: string, 
  rating: number, 
  rejected: boolean, 
  colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null
) => {
  const map = { ...getCache() };
  map[id] = { rating, rejected, colorLabel, updatedAt: Date.now() };

  // Keep the map bounded
  const keys = Object.keys(map);
  if (keys.length > MAX_ENTRIES) {
    trimOldest(map);
    return;
  }
  flush(map);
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
