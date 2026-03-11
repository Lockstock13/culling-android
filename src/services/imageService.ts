import { WorkerPool } from './workerQueue';
import { usePhotoStore } from '../store/usePhotoStore';
import { Photo } from '../types';
import { applyRatingCache } from './ratingCache';
import MetadataWorker from '../workers/metadataWorker?worker';
import ThumbnailWorker from '../workers/thumbnailWorker?worker';

const metadataPool = new WorkerPool<any, any>(() => new MetadataWorker(), 6);
const thumbnailPool = new WorkerPool<any, any>(() => new ThumbnailWorker(), 6);

// In-flight deduplication map
const thumbnailInflight = new Map<string, Promise<string>>();

// --- Simple helpers ---
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'tiff', 'tif', 'bmp', 'heic', 'heif', 'avif']);
const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf', 'rw2', 'rwl', 'srw', 'pef', 'x3f', 'erf']);

const getExt = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';
const isImageOrRaw = (f: File) => {
  const ext = getExt(f.name);
  return IMAGE_EXTS.has(ext) || RAW_EXTS.has(ext);
};

// ─────────────────────────────────────────────────────────────
//  FAST IMPORT — two-phase to eliminate UI lag
//
//  Phase 1 (sync, <1 frame):  register all files immediately → explorer appears
//  Phase 2 (async, background): group RAW+JPEG pairs, read EXIF rating
// ─────────────────────────────────────────────────────────────
export const processImportBatch = async (files: File[]) => {
  const imageFiles = files.filter(isImageOrRaw);
  if (imageFiles.length === 0) return;

  const store = usePhotoStore.getState();

  // ── Phase 1: instant registration ──────────────────────────
  // Create a quick, flat list of photos from every file — no grouping.
  // This lets React render the ExplorerGrid in the SAME animation frame.
  store.startImport(imageFiles.length);

  const quickPhotos: Photo[] = imageFiles.map(f => {
    const ext = getExt(f.name);
    const basename = ext ? f.name.slice(0, -(ext.length + 1)) : f.name;
    return {
      id: `import-${f.name}-${f.lastModified}`,
      file: f,
      rawFile: undefined,
      name: basename,
      path: (f as any).webkitRelativePath || f.name,
      size: f.size,
      lastModified: f.lastModified,
      rating: 0,
      selected: false,
      rejected: false,
    };
  });

  // setPhotos triggers React re-render → explorer is visible NOW
  store.setPhotos(quickPhotos);

  // ── Phase 2: background grouping + metadata ─────────────────
  // Yield to browser so the explorer renders first
  await new Promise<void>(r => setTimeout(r, 0));

  // Group RAW + JPEG pairs by basename
  const fileGroups = new Map<string, { raw?: File; jpeg?: File; path: string; lastModified: number; size: number }>();

  imageFiles.forEach(file => {
    const ext = getExt(file.name);
    const basename = ext ? file.name.slice(0, -(ext.length + 1)) : file.name;

    if (!fileGroups.has(basename)) {
      fileGroups.set(basename, {
        path: (file as any).webkitRelativePath || file.name,
        lastModified: file.lastModified,
        size: 0,
      });
    }
    const group = fileGroups.get(basename)!;

    if (IMAGE_EXTS.has(ext)) {
      // Prefer JPEGs for preview; only take the first image ext found
      if (!group.jpeg || ['jpg', 'jpeg'].includes(ext)) {
        group.jpeg = file;
        group.lastModified = file.lastModified;
      }
      group.size += file.size;
    } else if (RAW_EXTS.has(ext)) {
      group.raw = file;
      if (!group.jpeg) group.lastModified = file.lastModified;
      group.size += file.size;
    }
  });

  const groupedPhotos: Photo[] = [];
  fileGroups.forEach((group, basename) => {
    const previewFile = group.jpeg || group.raw;
    if (!previewFile) return;
    groupedPhotos.push({
      id: `${basename}-${group.lastModified}`,
      file: previewFile,
      rawFile: group.raw,
      name: basename,
      path: group.path,
      size: group.size,
      lastModified: group.lastModified,
      rating: 0,
      selected: false,
      rejected: false,
    });
  });

  // ✅ Restore cached ratings (from previous sessions)
  // Ratings keyed by stable ID (basename-lastModified) survive page close
  const groupedWithRatings = applyRatingCache(groupedPhotos);

  // Update store with properly grouped + rating-restored photos
  usePhotoStore.getState().setPhotos(groupedWithRatings);
  usePhotoStore.getState().finishImport();

  // ── Phase 3: metadata extraction (EXIF + XMP rating) ────────
  // Runs fully in background worker pool — each result updates photo individually
  groupedPhotos.forEach(async (photo) => {
    try {
      const res = await metadataPool.enqueue(photo.id, { file: photo.file, id: photo.id });
      if (res?.metadata) {
        usePhotoStore.getState().updatePhoto(photo.id, res.metadata);
      }
    } catch {
      // ignore individual metadata errors
    }
    usePhotoStore.getState().incrementMetaDone();
  });
};

// ─────────────────────────────────────────────────────────────
//  THUMBNAIL LOADING
// ─────────────────────────────────────────────────────────────

/**
 * Queue thumbnail loading only for the given photo IDs (viewport-aware).
 * Called from ExplorerGrid based on what's visible.
 */
export const queueThumbnailBatch = (photoIds: string[], photos: Photo[]) => {
  const photoMap = new Map(photos.map(p => [p.id, p]));
  photoIds.forEach(id => {
    const photo = photoMap.get(id);
    if (photo) loadThumbnail(photo.id, photo.file).catch(() => {});
  });
};

// Memory URL cache
const urlCache = new Map<string, string>();

export const loadThumbnail = async (photoId: string, file: File): Promise<string> => {
  if (urlCache.has(photoId)) return urlCache.get(photoId)!;
  if (thumbnailInflight.has(photoId)) return thumbnailInflight.get(photoId)!;

  const isLarge = photoId.endsWith('-large');
  const promise = new Promise<string>(async (resolve, reject) => {
    try {
      const res = await thumbnailPool.enqueue(photoId, {
        file,
        id: photoId,
        maxWidth: isLarge ? 1600 : 300,
        quality: isLarge ? 0.92 : 0.72,
      });
      if (res?.blob) {
        const url = URL.createObjectURL(res.blob);
        urlCache.set(photoId, url);
        thumbnailInflight.delete(photoId);
        usePhotoStore.getState().incrementThumbsDone();
        resolve(url);
      } else {
        thumbnailInflight.delete(photoId);
        reject(new Error('No blob returned'));
      }
    } catch (e) {
      thumbnailInflight.delete(photoId);
      reject(e);
    }
  });

  thumbnailInflight.set(photoId, promise);
  return promise;
};

export const evictLargePreviewsExcept = (keepIds: string[]) => {
  const keepSet = new Set(keepIds);
  for (const [id, url] of urlCache.entries()) {
    if (id.endsWith('-large') && !keepSet.has(id)) {
      URL.revokeObjectURL(url);
      urlCache.delete(id);
    }
  }
};
