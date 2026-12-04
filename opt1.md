# PhotoCull Pro — Advanced Culling Workflow Upgrade

You are improving PhotoCull Pro to behave like a **professional photojournalist culling tool**.

The goal is to make the application feel closer to:

Photo Mechanic
Adobe Lightroom
Narrative Select

The focus is **speed of reviewing thousands of images**.

---

# Add Filmstrip Culling Mode

Introduce a **Filmstrip Mode** similar to Lightroom.

Layout:

Top: large preview image
Bottom: horizontal filmstrip of thumbnails

Example layout:

---

|                                 |
|        CURRENT PHOTO            |
|                                 |
-----------------------------------

## | thumb | thumb | thumb | thumb |

The currently selected photo must be centered in the filmstrip.

When navigating photos:

Filmstrip scrolls automatically to keep the selected image visible.

---

# Filmstrip Thumbnail Behavior

Each thumbnail must show:

Small preview
Star rating overlay
Selection highlight

Current image must have:

Blue border
Slight scale increase.

---

# Navigation Performance

Navigation must feel **instant**.

Implement prefetch system.

When viewing image N:

Preload:

N-2
N-1
N+1
N+2

Images should be decoded using:

createImageBitmap()

Store decoded bitmaps temporarily in memory.

Evict old images when moving far away in sequence.

---

# RAW + JPEG Pair Handling

Photojournalists often shoot:

RAW + JPEG pairs.

Example:

IMG_001.CR3
IMG_001.JPG

System should detect matching filenames.

Behavior:

Use JPEG for preview.

Treat RAW + JPEG as a **single photo unit** in the grid.

Export must prefer the JPEG unless RAW export is explicitly requested.

---

# Smart Memory Management

When thousands of images are loaded:

Avoid keeping full resolution images in memory.

Strategy:

Keep:

Current image
2 previous images
2 next images

Evict everything else.

This prevents browser memory crashes.

---

# Ultra Fast Keyboard Workflow

Professional photographers rely heavily on keyboard shortcuts.

Implement:

Arrow Left → previous photo
Arrow Right → next photo

1–5 → set rating stars

0 → clear rating

X → mark photo as reject

F → toggle fullscreen viewer

G → return to grid

Space → quick preview toggle

Navigation must work even when user holds the key.

---

# Gesture Support (Mobile)

Mobile experience must be fluid.

Gestures:

Swipe left → next photo
Swipe right → previous photo

Pinch → zoom

Double tap → zoom 100%

Tap center → toggle UI overlays

---

# Smart Import Pipeline

Import should feel instant.

When user selects folder:

Step 1
Grid appears immediately.

Step 2
Metadata loads progressively.

Step 3
Thumbnails load in background.

Display status message:

"Scanning photos…"

---

# Parallel Metadata Extraction

Metadata reading must be parallelized.

Use worker pool.

Concurrency:

4–8 workers.

Each worker processes EXIF from separate files.

Only extract necessary fields:

Rating
DateTimeOriginal
CameraModel

Avoid parsing unnecessary EXIF sections.

---

# Progressive Image Loading

Viewer must implement progressive resolution loading.

Step 1
Show thumbnail instantly.

Step 2
Load medium preview (1600px).

Step 3
Load full resolution if user zooms beyond 100%.

This keeps navigation extremely fast.

---

# Culling Workflow Optimization

Typical workflow:

Import memory card
Quickly review photos
Rate best shots
Filter by rating
Export selected photos

Ensure all interactions support this workflow.

---

# Grid Quick Culling

Allow rating directly in grid view.

Hover on thumbnail → star rating appears.

Click star to assign rating without opening viewer.

---

# Visual Feedback

Rating stars must appear:

Bottom-left corner of thumbnail.

Reject mark (X) must appear:

Top-right corner.

---

# Export Smart Defaults

Export should default to:

JPEG
Short edge 2000px
Quality 85%

But allow override in export modal.

---

# Performance Target

Import 3000 images → UI responsive immediately.

Viewer navigation → under 30ms.

Zoom / pan → smooth 60fps.

Filmstrip scrolling → smooth even with 5000 photos.

---

# Final Goal

PhotoCull Pro must feel like a **real professional culling software**, capable of handling large photojournalism assignments quickly and smoothly.
