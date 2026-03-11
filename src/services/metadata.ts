import exifr from 'exifr';

/**
 * Extracts partial metadata from an image file using exifr.
 * We only parse the IFD0/Exif tags to get Date, Rating, Camera Model.
 */
export const extractMetadata = async (file: File) => {
  try {
    // Slice only the first 64KB for faster reading 
    // Usually EXIF header is at the very beginning of standard JPEG
    const slice = file.slice(0, 65536);
    
    // exifr can parse Blobs directly
    const options = {
      tiff: true,
      ifd0: true,   // Camera model, Date
      ifd1: false,  // Thumbnail
      exif: true,   // Date Original
      gps: false,
      interop: false,
      makerNote: false,
      userComment: false,
      xmp: true,    // Some cameras write rating to XMP
      icc: false,
      iptc: false,
      jfif: false,
      ihdr: false,
      
      // We only pick specific tags to make parsing extremely fast
      pick: ['DateTimeOriginal', 'CreateDate', 'Model', 'Rating']
    };

    const parsed = await exifr.parse(slice, options);

    if (!parsed) {
      return { rating: 0 };
    }

    let dateTaken: number | undefined;
    if (parsed.DateTimeOriginal || parsed.CreateDate) {
      const d = parsed.DateTimeOriginal || parsed.CreateDate;
      if (d instanceof Date) {
        dateTaken = d.getTime();
      } else if (typeof d === 'string') {
        dateTaken = new Date(d).getTime();
      }
    }

    return {
      rating: parsed.Rating ? parseInt(parsed.Rating, 10) : 0,
      dateTaken,
      cameraModel: parsed.Model as string | undefined,
    };
  } catch (err) {
    console.warn('Failed to extract metadata for', file.name, err);
    return { rating: 0 };
  }
};
