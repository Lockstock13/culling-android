import { ExportSettings, Photo } from '../types';
import { WorkerPool } from './workerQueue';
import ExportWorker from '../workers/exportWorker?worker';
import { isNativeAndroid, pickNativeFolder, writeNativeFiles, shareNativeFiles, shareNativeSources, copyNativeFile } from './nativeFolder';
import { Capacitor } from '@capacitor/core';
import { extractFileNumber, generateFilename } from './filename';

export { extractFileNumber, generateFilename };

const exportPool = new WorkerPool<any, any>(() => new ExportWorker(), navigator.hardwareConcurrency || 4);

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
    // For an untouched export on Android we can copy the original content://
    // URI natively, avoiding a full-file base64 round trip through the bridge.
    const passthrough = settings.resolution === 'original' && settings.qualityLevel === 100;
    // Both folder export and share can stream the original content:// URI
    // natively on Android; no need to re-encode or base64 it.
    const canStreamSource = mode !== 'folder' && passthrough;

    const processedBatch = await Promise.all(
      chunk.map(async (photo, index) => {
        try {
          const globalIndex = i + index;
          // Pass-through exports keep the source extension; processed exports
          // are always re-encoded as JPEG.
          const namingSource = passthrough
            ? (photo.file.name || `${photo.name}.jpg`)
            : `${photo.name}.jpg`;
          const newName = generateFilename(settings, globalIndex, namingSource, photo.dateTaken, photo.cameraModel);

          if (canStreamSource && photo.nativeUri) {
            return {
              directCopy: true as const,
              name: newName,
              sourceUri: photo.nativeUri,
              mime: photo.nativeMime || 'application/octet-stream',
            };
          }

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

    type ProcessedItem =
      | { directCopy: true; name: string; sourceUri: string; mime: string }
      | { blob: Blob; name: string };

    const validBatch = processedBatch.filter(Boolean) as ProcessedItem[];
    if (validBatch.length === 0) {
      completed += chunk.length;
      onProgress(completed, total);
      continue;
    }
    const blobItems = validBatch.filter((v): v is { blob: Blob; name: string } => 'blob' in v);

    // 2. Write batch to destination
    if (mode === 'native-folder' && nativeUri) {
      for (const v of validBatch) {
        if ('directCopy' in v) {
          await copyNativeFile(v.sourceUri, nativeUri, v.name, settings.folderName, v.mime);
        } else {
          // One file per bridge call keeps peak memory bounded.
          await writeNativeFiles(
            nativeUri,
            [{ name: v.name, data: await blobToBase64(v.blob), mime: 'image/jpeg' }],
            settings.folderName,
          );
        }

        if (settings.includeCaption && settings.captionText) {
          const txtName = v.name.replace(/\.[^/.]+$/, '') + '.txt';
          const txtBlob = new Blob([settings.captionText], { type: 'text/plain' });
          await writeNativeFiles(
            nativeUri,
            [{ name: txtName, data: await blobToBase64(txtBlob), mime: 'text/plain' }],
            settings.folderName,
          );
        }
      }
    } 
    else if (mode === 'share') {
      if (isNativeAndroid()) {
        const sourceItems = validBatch.filter(
          (v): v is { directCopy: true; name: string; sourceUri: string; mime: string } =>
            'directCopy' in v && !!v.sourceUri,
        );

        if (sourceItems.length > 0) {
          await shareNativeSources(
            sourceItems.map(v => ({ sourceUri: v.sourceUri, name: v.name, mime: v.mime })),
          );
        }
        if (blobItems.length > 0) {
          const nativeFiles = await Promise.all(blobItems.map(async (v) => ({
            name: v.name,
            data: await blobToBase64(v.blob),
            mime: 'image/jpeg'
          })));
          await shareNativeFiles(nativeFiles);
        }
      } else {
        await exportViaShare(blobItems);
      }
    } 
    else if (dirHandle) {
      await writeToDirectory(blobItems, settings, dirHandle);
    } 
    else {
      await exportViaShare(blobItems);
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
