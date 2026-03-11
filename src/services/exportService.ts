import { ExportSettings, Photo } from '../types';
import { WorkerPool } from './workerQueue';
import ExportWorker from '../workers/exportWorker?worker';

const exportPool = new WorkerPool<any, any>(() => new ExportWorker(), navigator.hardwareConcurrency || 4);

// ─────────────────────────────────────────────────────────────
//  Extract trailing camera number from filename
//  IMG_7823.jpg → "7823" | DSC04521.jpg → "04521"
// ─────────────────────────────────────────────────────────────
export const extractFileNumber = (name: string): string => {
  const base = name.replace(/\.[^/.]+$/, '');
  const match = base.match(/(\d{3,})\s*$/) || base.match(/(\d{3,})/);
  return match ? match[1] : base;
};

// ─────────────────────────────────────────────────────────────
//  FILENAME GENERATION
// ─────────────────────────────────────────────────────────────
export const generateFilename = (
  settings: ExportSettings,
  index: number,
  originalName: string,
  date?: number,
  cameraModel?: string,
): string => {
  const lastDot = originalName.lastIndexOf('.');
  const ext = lastDot > -1 ? originalName.substring(lastDot + 1) : 'jpg';
  const baseName = lastDot > -1 ? originalName.substring(0, lastDot) : originalName;

  switch (settings.renameMode) {
    case 'original':
      return originalName;

    case 'filenumber': {
      // User types a prefix, camera's original file number is appended DIRECTLY
      // "BEBAS" + "7823" = "BEBAS7823.jpg"
      const num = extractFileNumber(originalName);
      const prefix = settings.renamePrefix || '';
      return `${prefix}${num}.${ext}`;
    }

    case 'sequence':
      return `${baseName}_${String(index + 1).padStart(4, '0')}.${ext}`;

    case 'custom': {
      let name = settings.renamePrefix || baseName;
      const seqMatch = name.match(/#+/);
      if (seqMatch) {
        const seq = String(index + 1).padStart(seqMatch[0].length, '0');
        name = name.replace(seqMatch[0], seq);
      }
      return name ? `${name}.${ext}` : originalName;
    }

    case 'date': {
      const d = date ? new Date(date) : new Date();
      const ds = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      return `${ds}_${String(index + 1).padStart(4, '0')}.${ext}`;
    }

    case 'camera': {
      const cam = (cameraModel || 'Unknown').replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
      return `${cam}_${String(index + 1).padStart(4, '0')}.${ext}`;
    }

    default:
      return originalName;
  }
};

// ─────────────────────────────────────────────────────────────
//  PLATFORM HELPERS
// ─────────────────────────────────────────────────────────────
export const supportsFileSystemAccess = () =>
  typeof window !== 'undefined' && 'showDirectoryPicker' in window;

export const supportsWebShare = () =>
  typeof navigator !== 'undefined' && 'share' in navigator;

// ─────────────────────────────────────────────────────────────
//  MAIN EXPORT — folder picker MUST be called first (user gesture!)
//
//  Browser security: showDirectoryPicker() must be called
//  synchronously inside a click handler, BEFORE any async work.
//  If called after await, the browser blocks it as a non-gesture.
// ─────────────────────────────────────────────────────────────
export const startExport = async (
  photos: Photo[],
  settings: ExportSettings,
  onProgress: (current: number, total: number) => void,
  mode: 'folder' | 'share',
  // Pre-obtained directory handle — must be acquired BEFORE calling this
  dirHandle?: FileSystemDirectoryHandle,
) => {
  if (photos.length === 0) return;
  const total = photos.length;
  onProgress(0, total);

  // Process all photos via worker pool (parallel)
  let completed = 0;
  const results: Array<{ blob: Blob; name: string } | null> = new Array(photos.length).fill(null);

  await Promise.all(
    photos.map(async (photo, index) => {
      try {
        const newName = generateFilename(settings, index, photo.name, photo.dateTaken, photo.cameraModel);
        const res = await exportPool.enqueue(photo.id, { file: photo.file, settings, newName });
        if (res?.buffer) {
          results[index] = {
            blob: new Blob([res.buffer], { type: 'image/jpeg' }),
            name: res.newName,
          };
        }
      } catch (e) {
        console.warn(`Export failed for ${photo.name}:`, e);
      }
      completed++;
      onProgress(completed, total);
    })
  );

  const valid = results.filter(Boolean) as Array<{ blob: Blob; name: string }>;
  if (valid.length === 0) return;

  if (mode === 'share') {
    await exportViaShare(valid);
  } else if (dirHandle) {
    await writeToDirectory(valid, settings, dirHandle);
  } else {
    // Should not reach here in normal flow
    await exportViaShare(valid);
  }
};

// ─────────────────────────────────────────────────────────────
//  Write files to a directory handle
// ─────────────────────────────────────────────────────────────
export const writeToDirectory = async (
  results: Array<{ blob: Blob; name: string }>,
  settings: ExportSettings,
  rootHandle: FileSystemDirectoryHandle,
) => {
  // Create subfolder if specified
  let targetDir = rootHandle;
  if (settings.folderName?.trim()) {
    // @ts-ignore
    targetDir = await rootHandle.getDirectoryHandle(settings.folderName.trim(), { create: true });
  }

  for (const r of results) {
    // @ts-ignore
    const fh = await targetDir.getFileHandle(r.name, { create: true });
    // @ts-ignore
    const writable = await fh.createWritable();
    await writable.write(r.blob);
    await writable.close();

    if (settings.includeCaption && settings.captionText) {
      const txtName = r.name.replace(/\.[^/.]+$/, '') + '.txt';
      // @ts-ignore
      const txtFh = await targetDir.getFileHandle(txtName, { create: true });
      // @ts-ignore
      const txtWritable = await txtFh.createWritable();
      await txtWritable.write(settings.captionText);
      await txtWritable.close();
    }
  }
};

// ─────────────────────────────────────────────────────────────
//  Web Share API + download fallback
// ─────────────────────────────────────────────────────────────
export const exportViaShare = async (results: Array<{ blob: Blob; name: string }>) => {
  const files = results.map(r => new File([r.blob], r.name, { type: 'image/jpeg' }));

  if (typeof navigator !== 'undefined' && 'canShare' in navigator && navigator.canShare({ files })) {
    await navigator.share({ title: 'PhotoCull Pro Export', files });
    return;
  }

  // Download fallback
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = r.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (i < results.length - 1) await new Promise(r => setTimeout(r, 150));
  }
};
