import { ExportSettings } from '../types';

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

    case 'sequence': {
      const baseName = lastDot > -1 ? originalName.substring(0, lastDot) : originalName;
      return `${baseName}_${String(index + 1).padStart(4, '0')}.${ext}`;
    }

    case 'custom': {
      const baseName = lastDot > -1 ? originalName.substring(0, lastDot) : originalName;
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
