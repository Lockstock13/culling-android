import { thumbnail as extractEmbeddedThumbnail } from 'exifr';
import { getThumbnail, saveThumbnail } from '../services/db';

/**
 * Browsers cannot decode most camera RAW files, but almost every RAW contains
 * a full-size or medium JPEG preview. Fall back to that when the direct
 * decode fails.
 */
const decodeImage = async (file: File): Promise<ImageBitmap> => {
  try {
    return await createImageBitmap(file);
  } catch {
    const preview = await extractEmbeddedThumbnail(file);
    if (!preview || preview.length === 0) {
      throw new Error('No decodable image or embedded RAW preview');
    }
    const blob = new Blob([preview as unknown as BlobPart], { type: 'image/jpeg' });
    return createImageBitmap(blob);
  }
};

self.onmessage = async (e: MessageEvent) => {
  const { file, id, quality = 0.7, maxWidth = 300 } = e.data;

  try {
    // 1. Check cache first
    const cached = await getThumbnail(id);
    if (cached) {
      self.postMessage({ id, blob: cached, fromCache: true });
      return;
    }

    // 2. Generate thumbnail using OffscreenCanvas
    const bitmap = await decodeImage(file);
    
    // Calculate aspect ratio
    const scale = Math.min(maxWidth / bitmap.width, maxWidth / bitmap.height);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('Could not get 2d context for OffscreenCanvas');
    }

    // Smooth scaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);

    // 3. Convert to Blob
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });

    // 4. Save to cache
    await saveThumbnail(id, blob);

    // 5. Send back
    self.postMessage({ id, blob, fromCache: false });
    
    // Cleanup
    bitmap.close();

  } catch (error) {
    self.postMessage({ id, error: (error as Error).message });
  }
};
