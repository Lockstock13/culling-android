import { thumbnail as extractEmbeddedThumbnail } from 'exifr';
import { ExportSettings } from '../types';

/** Browsers cannot decode RAW; fall back to the embedded JPEG preview. */
const decodeImage = async (file: File): Promise<ImageBitmap> => {
  try {
    return await createImageBitmap(file);
  } catch {
    const preview = await extractEmbeddedThumbnail(file);
    if (!preview || preview.length === 0) {
      throw new Error('No decodable image or embedded RAW preview');
    }
    return createImageBitmap(new Blob([preview as unknown as BlobPart], { type: 'image/jpeg' }));
  }
};

self.onmessage = async (e: MessageEvent) => {
  const { file, settings, newName } = e.data as { file: File, settings: ExportSettings, newName: string };

  try {
    let finalBlob: Blob;

    if (settings.resolution === 'original' && settings.qualityLevel === 100) {
      // Just copy as is
      finalBlob = file;
    } else {
      // Process
      const bitmap = await decodeImage(file);
      
      let width = bitmap.width;
      let height = bitmap.height;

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
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Failed to get 2d context for export');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, width, height);

      finalBlob = await canvas.convertToBlob({ 
        type: 'image/jpeg', 
        quality: settings.qualityLevel / 100 
      });

      bitmap.close();
    }

    const buffer = await finalBlob.arrayBuffer();
    self.postMessage({ buffer, newName }, [buffer] as unknown as any);
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};
