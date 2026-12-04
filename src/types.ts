export interface Photo {
  id: string; // Typically the basename like "IMG_001"
  file: File; // The JPEG file used for preview/export
  rawFile?: File; // The RAW file if one was found
  name: string; // The base name without extension, or the JPEG name
  path: string;
  size: number;
  lastModified: number;
  
  // Metadata
  rating: number; // 0-5
  colorLabel?: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null;
  dateTaken?: number;
  cameraModel?: string;
  lensModel?: string;
  focalLength?: number;
  width?: number;
  height?: number;
  iso?: number;
  shutterSpeed?: number; // seconds
  aperture?: number; // f-number
  
  // Status
  selected: boolean;
  rejected: boolean;
  thumbnailUrl?: string; // Blob URL
  nativeUri?: string; // Android SAF content://
  nativeMime?: string;
}

export interface ExportSettings {
  folderName: string;
  renameMode: 'original' | 'filenumber' | 'sequence' | 'custom' | 'date' | 'camera';
  renamePrefix: string;
  qualityLevel: number;
  resolution: 'original' | 4000 | 3000 | 2000 | 1600;
  includeCaption: boolean;
  captionText: string;
}
