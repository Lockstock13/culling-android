import { extractMetadata } from '../services/metadata';
import { getMetadata, saveMetadata } from '../services/db';

self.onmessage = async (e: MessageEvent) => {
  const { file, id } = e.data;
  
  try {
    // 1. Check if metadata is cached
    const cached = await getMetadata(id);
    if (cached) {
      self.postMessage({ id, metadata: cached, fromCache: true });
      return;
    }

    // 2. Extract metadata
    const metadata = await extractMetadata(file);

    // 3. Cache it
    await saveMetadata(id, metadata);

    // 4. Send back
    self.postMessage({ id, metadata, fromCache: false });
  } catch (error) {
    self.postMessage({ id, error: (error as Error).message });
  }
};
