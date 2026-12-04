import exifr from 'exifr';

const normalizeRating = (value: unknown): number => {
  if (value === undefined || value === null) return 0;
  const num = Number.parseInt(String(value), 10);
  if (Number.isNaN(num)) return 0;
  if (num <= 5) return Math.min(5, Math.max(0, num));
  if (num <= 100) return Math.min(5, Math.max(0, Math.round(num / 20)));
  return Math.min(5, Math.max(0, Math.round(num / 20)));
};

const parseNumber = (value: unknown): number | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const num = Number.parseFloat(value);
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
};

const parseExposureTime = (value: unknown): number | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.includes('/')) {
      const [numStr, denStr] = trimmed.split('/');
      const num = Number.parseFloat(numStr);
      const den = Number.parseFloat(denStr);
      if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
        return num / den;
      }
    }
    const num = Number.parseFloat(trimmed);
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
};

/**
 * Extracts metadata from an image file using exifr.
 * Picks only the tags we need for fast parsing.
 */
export const extractMetadata = async (file: File) => {
  try {
    // Slice size: 1MB for all. Some Canon JPEGs have large metadata blocks or huge previews 
    // that push XMP further down.
    const slice = file.slice(0, 1048576);

    const parsed = await exifr.parse(slice, {
      xmp: true,
      mergeOutput: true,
    });

    if (!parsed) return { rating: 0 };

    let dateTaken: number | undefined;
    const d = parsed.DateTimeOriginal || parsed.CreateDate;
    if (d instanceof Date) {
      dateTaken = d.getTime();
    } else if (typeof d === 'string') {
      dateTaken = new Date(d).getTime();
    }

    // Comprehensive rating check
    let rawRating = parsed.Rating ?? 
                    parsed.RatingPercent ?? 
                    parsed['xmp:Rating'] ?? 
                    parsed['Xmp.xmp.Rating'] ??
                    parsed['MicrosoftPhoto:Rating'];

    if (rawRating === undefined || rawRating === null) {
      // Fallback: iterate all keys and look for "rating" case-insensitive
      const keys = Object.keys(parsed);
      for (const key of keys) {
        if (key.toLowerCase().includes('rating')) {
          rawRating = parsed[key];
          if (rawRating !== undefined && rawRating !== null) break;
        }
      }
    }

    const rating = normalizeRating(rawRating);
    const isoValue = Array.isArray(parsed.ISO) ? parsed.ISO[0] : parsed.ISO;
    const iso = parseNumber(isoValue);
    const shutterSpeed = parseExposureTime(parsed.ExposureTime);
    const aperture = parseNumber(parsed.FNumber ?? parsed.ApertureValue);
    const focalLength = parseNumber(parsed.FocalLength);
    const lensModel = (parsed.LensModel || parsed.Lens || parsed.LensInfo) as string | undefined;

    // Check Bridge color label in XMP
    let colorLabel: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null = null;
    const rawLabel = (parsed.Label || parsed['xmp:Label'] || parsed['photoshop:ColorLabel'])?.toString().toLowerCase();
    if (rawLabel) {
      if (rawLabel.includes('red') || rawLabel.includes('select')) colorLabel = 'red';
      else if (rawLabel.includes('yellow') || rawLabel.includes('second')) colorLabel = 'yellow';
      else if (rawLabel.includes('green') || rawLabel.includes('approved')) colorLabel = 'green';
      else if (rawLabel.includes('blue') || rawLabel.includes('review')) colorLabel = 'blue';
      else if (rawLabel.includes('purple') || rawLabel.includes('to do')) colorLabel = 'purple';
    }

    return {
      rating,
      colorLabel,
      dateTaken,
      cameraModel: parsed.Model as string | undefined,
      lensModel,
      focalLength,
      iso,
      shutterSpeed,
      aperture,
    };
  } catch (err) {
    console.warn('Failed to extract metadata for', file.name, err);
    return { rating: 0 };
  }
};
