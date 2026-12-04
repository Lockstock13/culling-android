import { ExportSettings, Photo } from '../types';
import { WorkerPool } from './workerQueue';
import ExportWorker from '../workers/exportWorker?worker';
import { isNativeAndroid, pickNativeFolder, writeNativeFiles, shareNativeFiles } from './nativeFolder';
import { Capacitor } from '@capacitor/core';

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

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      const base64 = res.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const resolveExportFile = async (photo: Photo): Promise<File> => {
  if (!photo.nativeUri) return photo.file;
  const src = Capacitor.convertFileSrc(photo.nativeUri);
  const res = await fetch(src);
  const blob = await res.blob();
  return new File([blob], photo.name + (photo.name.includes('.') ? '' : '.jpg'), {
    type: photo.nativeMime || blob.type || 'image/jpeg',
    lastModified: photo.lastModified,
  });
};

export const pickExportFolder = async () => {
  if (isNativeAndroid()) {
    return pickNativeFolder();
  }
  if (typeof window !== 'undefined' && 'showDirectoryPicker' in window) {
    // @ts-ignore
    const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
    return { dirHandle: handle, name: (handle as any).name };
  }
  return null;
};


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
  mode: 'folder' | 'share' | 'native-folder',
  // Pre-obtained directory handle — must be acquired BEFORE calling this
  dirHandle?: FileSystemDirectoryHandle,
  nativeUri?: string,
) => {
  if (photos.length === 0) return;
  const total = photos.length;
  let completed = 0;
  onProgress(0, total);

  const batchSize = 8;
  for (let i = 0; i < total; i += batchSize) {
    const chunk = photos.slice(i, i + batchSize);
    
    // 1. Process batch in parallel (Resize & Quality)
    const processedBatch = await Promise.all(
      chunk.map(async (photo, index) => {
        try {
          const globalIndex = i + index;
          const newName = generateFilename(settings, globalIndex, photo.name, photo.dateTaken, photo.cameraModel);
          const srcFile = await resolveExportFile(photo);
          
          const res = await exportPool.enqueue(photo.id, { file: srcFile, settings, newName });
          if (res?.buffer) {
            return {
              blob: new Blob([res.buffer], { type: 'image/jpeg' }),
              name: res.newName,
            };
          }
        } catch (e) {
          console.warn(`Export processing failed for ${photo.name}:`, e);
        }
        return null;
      })
    );

    const validBatch = processedBatch.filter(Boolean) as Array<{ blob: Blob; name: string }>;
    if (validBatch.length === 0) {
      completed += chunk.length;
      onProgress(completed, total);
      continue;
    }

    // 2. Write batch to destination
    if (mode === 'native-folder' && nativeUri) {
      const nativeFiles = await Promise.all(validBatch.map(async (v) => ({
        name: v.name,
        data: await blobToBase64(v.blob),
        mime: 'image/jpeg'
      })));

      if (settings.includeCaption && settings.captionText) {
        for (const v of validBatch) {
          const txtName = v.name.replace(/\.[^/.]+$/, '') + '.txt';
          const txtBlob = new Blob([settings.captionText], { type: 'text/plain' });
          nativeFiles.push({ 
            name: txtName, 
            data: await blobToBase64(txtBlob), 
            mime: 'text/plain' 
          });
        }
      }
      await writeNativeFiles(nativeUri, nativeFiles, settings.folderName);
    } 
    else if (mode === 'share') {
      if (isNativeAndroid()) {
        const nativeFiles = await Promise.all(validBatch.map(async (v) => ({
          name: v.name,
          data: await blobToBase64(v.blob),
          mime: 'image/jpeg'
        })));
        await shareNativeFiles(nativeFiles);
      } else {
        await exportViaShare(validBatch);
      }
    } 
    else if (dirHandle) {
      await writeToDirectory(validBatch, settings, dirHandle);
    } 
    else {
      await exportViaShare(validBatch);
    }

    // 3. Update progress
    completed += chunk.length;
    onProgress(completed, total);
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
