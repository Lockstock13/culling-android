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
  dateTaken?: number;
  cameraModel?: string;
  
  // Status
  selected: boolean;
  rejected: boolean;
  thumbnailUrl?: string; // Blob URL
}

export interface ExportSettings {
  folderName: string;
  renameMode: 'original' | 'filenumber' | 'sequence' | 'custom' | 'date' | 'camera';
  renamePrefix: string;
  qualityLevel: 100 | 90 | 85 | 80 | 70;
  resolution: 'original' | 4000 | 3000 | 2000 | 1600;
  includeCaption: boolean;
  captionText: string;
}
