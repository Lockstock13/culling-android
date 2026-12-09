import { WorkerPool } from './workerQueue';
import { usePhotoStore } from '../store/usePhotoStore';
import { Photo } from '../types';
import { applyRatingCache } from './ratingCache';
import { isNativeAndroid, pickNativeFolder, listNativeFiles, readNativeFileSlice } from './nativeFolder';
import { Capacitor } from '@capacitor/core';
import MetadataWorker from '../workers/metadataWorker?worker';
import ThumbnailWorker from '../workers/thumbnailWorker?worker';

const CPU_COUNT = navigator.hardwareConcurrency || 4;
const META_WORKERS = Math.max(2, Math.min(6, Math.floor(CPU_COUNT * 0.75)));
const THUMB_WORKERS = Math.max(2, Math.min(6, Math.floor(CPU_COUNT * 0.75)));
const metadataPool = new WorkerPool<any, any>(() => new MetadataWorker(), META_WORKERS);
const thumbnailPool = new WorkerPool<any, any>(() => new ThumbnailWorker(), THUMB_WORKERS);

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

const isImageOrRawName = (name: string, mime?: string) => {
  if (mime && mime.startsWith('image/')) return true;
  const ext = getExt(name);
  return IMAGE_EXTS.has(ext) || RAW_EXTS.has(ext);
};

const base64ToBlob = (base64: string, mime?: string) => {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'application/octet-stream' });
};

const MAX_NATIVE_CACHE_ENTRIES = 24;
const nativeFileCache = new Map<string, File>();

const setNativeFileCache = (id: string, file: File) => {
  if (nativeFileCache.size >= MAX_NATIVE_CACHE_ENTRIES) {
    const oldestKey = nativeFileCache.keys().next().value;
    if (oldestKey) nativeFileCache.delete(oldestKey);
  }
  nativeFileCache.set(id, file);
};

const resolvePhotoFile = async (photo: Photo): Promise<File> => {
  if (!photo.nativeUri) return photo.file;
  if (nativeFileCache.has(photo.id)) return nativeFileCache.get(photo.id)!;
  const src = Capacitor.convertFileSrc(photo.nativeUri);
  const res = await fetch(src);
  const blob = await res.blob();
  const file = new File([blob], photo.name + (photo.name.includes('.') ? '' : '.jpg'), {
    type: photo.nativeMime || blob.type || 'image/jpeg',
    lastModified: photo.lastModified,
  });
  setNativeFileCache(photo.id, file);
  return file;
};

const resolveMetadataFile = async (photo: Photo): Promise<File> => {
  if (!photo.nativeUri) return photo.file;
  const data = await readNativeFileSlice(photo.nativeUri, 262144);
  const blob = base64ToBlob(data, photo.nativeMime || 'image/jpeg');
  return new File([blob], photo.name, { type: photo.nativeMime || 'image/jpeg', lastModified: photo.lastModified });
};

export const processImportNativeFolder = async () => {
  if (!isNativeAndroid()) return;

  let picked: { uri: string; name?: string } | null = null;
  try {
    picked = await pickNativeFolder();
  } catch (e: any) {
    alert(`Folder picker failed: ${e?.message || e}`);
    return;
  }
  if (!picked?.uri) return;

  const entries = await listNativeFiles(picked.uri);
  const imageEntries = entries.filter(e => isImageOrRawName(e.name, e.mime));
  if (imageEntries.length === 0) return;

  const files: File[] = [];
  for (let i = 0; i < imageEntries.length; i++) {
    const entry = imageEntries[i];
    const file = new File([], entry.name, {
      type: entry.mime || 'image/jpeg',
      lastModified: entry.lastModified || Date.now(),
    });
    (file as any).__nativeUri = entry.uri;
    (file as any).__nativeMime = entry.mime || 'image/jpeg';
    (file as any).__nativePath = entry.path || entry.name;
    files.push(file);
    if (i % 25 === 0) {
      await new Promise<void>(r => setTimeout(r, 0));
    }
  }

  if (files.length > 0) {
    await processImportBatch(files);
  }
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
    const rel = (f as any).__nativePath || (f as any).webkitRelativePath || f.name;
    return {
      id: `import-${rel}-${f.lastModified}`,
      file: f,
      rawFile: undefined,
      name: basename,
      path: rel,
      size: f.size,
      lastModified: f.lastModified,
      rating: 0,
      selected: false,
      rejected: false,
      nativeUri: (f as any).__nativeUri,
      nativeMime: (f as any).__nativeMime,
    };
  });

  // setPhotos triggers React re-render → explorer is visible NOW
  store.setPhotos(quickPhotos);

  // ── Phase 2: background grouping + metadata ─────────────────
  // Yield to browser so the explorer renders first
  await new Promise<void>(r => setTimeout(r, 0));

  // Group RAW + JPEG pairs by basename
  const fileGroups = new Map<string, { raw?: File; jpeg?: File; path: string; lastModified: number; size: number }>();

  const yieldToBrowser = () => new Promise<void>(r => setTimeout(r, 0));
  let lastYield = performance.now();
  const maybeYield = async () => {
    if (performance.now() - lastYield > 12) {
      await yieldToBrowser();
      lastYield = performance.now();
    }
  };

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    const ext = getExt(file.name);
    // Key by relative path so nested folders with the same basename stay
    // separate (e.g. Day1/IMG_0001.JPG vs Day2/IMG_0001.JPG).
    const rel = (file as any).__nativePath || (file as any).webkitRelativePath || file.name;
    const groupKey = rel.replace(/\.[^/.]+$/, '');

    if (!fileGroups.has(groupKey)) {
      fileGroups.set(groupKey, {
        path: rel,
        lastModified: file.lastModified,
        size: 0,
      });
    }
    const group = fileGroups.get(groupKey)!;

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

    if (i % 200 === 0) {
      await maybeYield();
    }
  }

  const groupedPhotos: Photo[] = [];
  fileGroups.forEach((group, groupKey) => {
    const previewFile = group.jpeg || group.raw;
    if (!previewFile) return;
    const displayName = (group.path.split('/').pop() || groupKey).replace(/\.[^/.]+$/, '');
    groupedPhotos.push({
      id: `${groupKey}-${group.lastModified}`,
      file: previewFile,
      rawFile: group.raw,
      name: displayName,
      path: group.path,
      size: group.size,
      lastModified: group.lastModified,
      rating: 0,
      selected: false,
      rejected: false,
      nativeUri: (previewFile as any).__nativeUri,
      nativeMime: (previewFile as any).__nativeMime,
    });
  });

  // ✅ Restore cached ratings (from previous sessions)
  // Ratings keyed by stable ID (basename-lastModified) survive page close
  const groupedWithRatings = applyRatingCache(groupedPhotos);

  // Update store with properly grouped + rating-restored photos
  usePhotoStore.getState().setPhotos(groupedWithRatings);
  usePhotoStore.getState().finishImport();

  // ── Phase 3: metadata extraction (EXIF + XMP rating & Bridge color labels) ──
  // Process with controlled bounded concurrency (max 6 in-flight) to prevent bridge flooding
  const processMetadataQueue = async (photos: Photo[], concurrency = 6) => {
    let index = 0;
    const worker = async () => {
      while (index < photos.length) {
        const current = photos[index++];
        try {
          const metaFile = await resolveMetadataFile(current);
          const res = await metadataPool.enqueue(current.id, { file: metaFile, id: current.id });
          if (res?.metadata) {
            enqueueMetadataUpdate(current.id, res.metadata);
          }
        } catch {
          // ignore individual metadata errors
        } finally {
          usePhotoStore.getState().incrementMetaDone();
        }
      }
    };

    const pool = Array.from({ length: Math.min(concurrency, photos.length) }, () => worker());
    await Promise.all(pool);
  };

  // Launch in background
  processMetadataQueue(groupedPhotos, 6);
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
    if (photo) loadThumbnail(photo.id, photo).catch(() => {});
  });
};

// Memory URL cache
const urlCache = new Map<string, string>();

// Metadata update batching (avoid 1000s of re-renders)
type MetadataUpdate = {
  id: string;
  metadata: { 
    rating: number; 
    colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null;
    dateTaken?: number; 
    cameraModel?: string; 
    lensModel?: string;
    focalLength?: number;
    iso?: number; 
    shutterSpeed?: number; 
    aperture?: number;
  };
};
const metadataQueue: MetadataUpdate[] = [];
let metadataFlushHandle: number | null = null;

const flushMetadataQueue = () => {
  metadataFlushHandle = null;
  if (metadataQueue.length === 0) return;

  const batch = metadataQueue.splice(0, metadataQueue.length);
  const store = usePhotoStore.getState();
  const photoMap = new Map(store.photos.map(p => [p.id, p]));
  const updates: Array<{ id: string; updates: Partial<Photo> }> = [];

  for (const item of batch) {
    const current = photoMap.get(item.id);
    if (!current) continue;

    const nextUpdates: Partial<Photo> = {};
    if (item.metadata.dateTaken !== undefined) nextUpdates.dateTaken = item.metadata.dateTaken;
    if (item.metadata.cameraModel !== undefined) nextUpdates.cameraModel = item.metadata.cameraModel;
    if (item.metadata.lensModel !== undefined) nextUpdates.lensModel = item.metadata.lensModel;
    if (item.metadata.focalLength !== undefined) nextUpdates.focalLength = item.metadata.focalLength;
    if (item.metadata.iso !== undefined) nextUpdates.iso = item.metadata.iso;
    if (item.metadata.shutterSpeed !== undefined) nextUpdates.shutterSpeed = item.metadata.shutterSpeed;
    if (item.metadata.aperture !== undefined) nextUpdates.aperture = item.metadata.aperture;

    if (item.metadata.colorLabel && !current.colorLabel) {
      nextUpdates.colorLabel = item.metadata.colorLabel;
    }

    if (item.metadata.rating > 0 && current.rating === 0 && !current.rejected) {
      nextUpdates.rating = item.metadata.rating;
    }

    if (Object.keys(nextUpdates).length > 0) {
      updates.push({ id: item.id, updates: nextUpdates });
    }
  }

  if (updates.length > 0) {
    store.updatePhotosBatch(updates);
  }
};

const enqueueMetadataUpdate = (
  id: string,
  metadata: { 
    rating: number; 
    colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null;
    dateTaken?: number; 
    cameraModel?: string; 
    lensModel?: string;
    focalLength?: number;
    iso?: number; 
    shutterSpeed?: number; 
    aperture?: number;
  },
) => {
  metadataQueue.push({ id, metadata });
  if (metadataFlushHandle === null) {
    metadataFlushHandle = window.setTimeout(flushMetadataQueue, 16);
  }
};

export const loadThumbnail = async (photoId: string, photo: Photo): Promise<string> => {
  if (urlCache.has(photoId)) return urlCache.get(photoId)!;
  if (thumbnailInflight.has(photoId)) return thumbnailInflight.get(photoId)!;

  const isLarge = photoId.endsWith('-large');
  const isPreview = photoId.endsWith('-preview');
  const promise = new Promise<string>(async (resolve, reject) => {
    try {
      const file = await resolvePhotoFile(photo);
      const res = await thumbnailPool.enqueue(photoId, {
        file,
        id: photoId,
        maxWidth: isLarge ? 1600 : (isPreview ? 900 : 300),
        quality: isLarge ? 0.92 : (isPreview ? 0.85 : 0.72),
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
