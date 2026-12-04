import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface PhotoDB extends DBSchema {
  thumbnails: {
    key: string; // combination of file path/name and lastModified
    value: Blob;
  };
  metadata: {
    key: string;
    value: {
      rating: number;
      dateTaken?: number;
      cameraModel?: string;
      iso?: number;
      shutterSpeed?: number;
      aperture?: number;
    }
  }
}

let dbPromise: Promise<IDBPDatabase<PhotoDB>> | null = null;

const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB<PhotoDB>('photocull-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('thumbnails')) {
          db.createObjectStore('thumbnails');
        }
        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata');
        }
      },
    });
  }
  return dbPromise;
};

// Thumbnail Caching
export const saveThumbnail = async (id: string, blob: Blob) => {
  const db = await getDB();
  await db.put('thumbnails', blob, id);
};

export const getThumbnail = async (id: string): Promise<Blob | undefined> => {
  const db = await getDB();
  return db.get('thumbnails', id);
};

// Metadata Caching (optional optimization for faster subsequent opens)
export const saveMetadata = async (
  id: string,
  metadata: { rating: number; dateTaken?: number; cameraModel?: string; iso?: number; shutterSpeed?: number; aperture?: number },
) => {
  const db = await getDB();
  await db.put('metadata', metadata, id);
};

export const getMetadata = async (id: string) => {
  const db = await getDB();
  return db.get('metadata', id);
};
