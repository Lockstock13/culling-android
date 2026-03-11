import exifr from 'exifr';

/**
 * Extracts metadata from an image file using exifr.
 * Picks only the tags we need for fast parsing.
 */
export const extractMetadata = async (file: File) => {
  try {
    // Slice only first 256KB — EXIF/XMP headers are almost always at the start
    const slice = file.slice(0, 262144);

    // Use the simple pick API (accepted as string[] by all exifr versions)
    const parsed = await exifr.parse(slice, {
      pick: ['DateTimeOriginal', 'CreateDate', 'Model', 'Rating'],
      xmp: true,
    });

    if (!parsed) return { rating: 0 };

    let dateTaken: number | undefined;
    const d = parsed.DateTimeOriginal || parsed.CreateDate;
    if (d instanceof Date) {
      dateTaken = d.getTime();
    } else if (typeof d === 'string') {
      dateTaken = new Date(d).getTime();
    }

    const rawRating = parsed.Rating;
    const rating = rawRating !== undefined && rawRating !== null
      ? Math.min(5, Math.max(0, parseInt(String(rawRating), 10)))
      : 0;

    return {
      rating,
      dateTaken,
      cameraModel: parsed.Model as string | undefined,
    };
  } catch (err) {
    console.warn('Failed to extract metadata for', file.name, err);
    return { rating: 0 };
  }
};
