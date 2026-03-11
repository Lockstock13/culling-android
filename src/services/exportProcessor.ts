import { ExportSettings, Photo } from '../types';
import { generateFilename, writeToDirectory } from './exportService';

// ─────────────────────────────────────────────────────────────
//  Process a single photo for export — runs on main thread
//  Uses createImageBitmap + OffscreenCanvas (where supported)
//  or a hidden <canvas> fallback
// ─────────────────────────────────────────────────────────────
const processPhotoForExport = async (
  file: File,
  settings: ExportSettings,
): Promise<Blob> => {
  // Fast path: no processing needed
  if (settings.resolution === 'original' && settings.qualityLevel === 100) {
    return file;
  }

  let blob: Blob;

  // Try OffscreenCanvas first (works in workers AND main thread on Chrome/Firefox)
  if (typeof OffscreenCanvas !== 'undefined') {
    const bitmap = await createImageBitmap(file);
    let { width, height } = bitmap;

    if (settings.resolution !== 'original') {
      const targetRes = settings.resolution as number;
      const minDim = Math.min(width, height);
      if (minDim > targetRes) {
        const scale = targetRes / minDim;
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
    }

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: settings.qualityLevel / 100 });
  } else {
    // HTMLCanvasElement fallback (Safari)
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    URL.revokeObjectURL(url);

    let { naturalWidth: width, naturalHeight: height } = img;
    if (settings.resolution !== 'original') {
      const targetRes = settings.resolution as number;
      const minDim = Math.min(width, height);
      if (minDim > targetRes) {
        const scale = targetRes / minDim;
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/jpeg', settings.qualityLevel / 100)
    );
  }

  return blob;
};

// ─────────────────────────────────────────────────────────────
//  Main export pipeline — no worker pool, direct processing
// ─────────────────────────────────────────────────────────────
export const runExport = async (
  photos: Photo[],
  settings: ExportSettings,
  onProgress: (current: number, total: number) => void,
  mode: 'folder' | 'share',
  dirHandle?: FileSystemDirectoryHandle,
) => {
  if (photos.length === 0) return;
  onProgress(0, photos.length);

  const results: Array<{ blob: Blob; name: string }> = [];

  // Process photos one-at-a-time to avoid memory spike with large batches
  // or in chunks of 4 parallel for speed
  const CHUNK = 4;
  for (let i = 0; i < photos.length; i += CHUNK) {
    const chunk = photos.slice(i, Math.min(i + CHUNK, photos.length));
    const chunkResults = await Promise.all(
      chunk.map(async (photo, chunkIdx) => {
        const index = i + chunkIdx;
        try {
          const blob = await processPhotoForExport(photo.file, settings);
          const name = generateFilename(settings, index, photo.name + '.jpg', photo.dateTaken, photo.cameraModel);
          return { blob, name };
        } catch (e) {
          console.warn(`Export failed for ${photo.name}:`, e);
          return null;
        }
      })
    );
    results.push(...chunkResults.filter(Boolean) as Array<{ blob: Blob; name: string }>);
    onProgress(Math.min(i + CHUNK, photos.length), photos.length);
  }

  if (results.length === 0) return;

  if (mode === 'share') {
    await exportViaShare(results);
  } else if (dirHandle) {
    await writeToDirectory(results, settings, dirHandle);
  } else {
    await exportViaShare(results);
  }
};

// ─────────────────────────────────────────────────────────────
//  Web Share + download fallback
// ─────────────────────────────────────────────────────────────
const exportViaShare = async (results: Array<{ blob: Blob; name: string }>) => {
  const files = results.map(r => new File([r.blob], r.name, { type: 'image/jpeg' }));

  if (typeof navigator !== 'undefined' && 'canShare' in navigator && (navigator as any).canShare({ files })) {
    await (navigator as any).share({ title: 'PhotoCull Export', files });
    return;
  }

  // Download fallback
  for (let i = 0; i < results.length; i++) {
    const { blob, name } = results[i];
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (i < results.length - 1) await new Promise(r => setTimeout(r, 150));
  }
};
