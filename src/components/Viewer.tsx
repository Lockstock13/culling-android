import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { useVirtualizer } from '@tanstack/react-virtual';
import { 
  X, Star, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, XSquare, 
  HelpCircle, Sliders 
} from 'lucide-react';
import { loadThumbnail, evictLargePreviewsExcept } from '../services/imageService';
import { Thumbnail } from './Thumbnail';
import { KeyboardHelp } from './KeyboardHelp';
import { MetadataInspector } from './MetadataInspector';

const BRIDGE_LABELS = [
  { key: 'red', name: 'Select', color: 'bg-red-500', text: 'text-red-400' },
  { key: 'yellow', name: 'Second', color: 'bg-yellow-500', text: 'text-yellow-400' },
  { key: 'green', name: 'Approved', color: 'bg-green-500', text: 'text-green-400' },
  { key: 'blue', name: 'Review', color: 'bg-blue-500', text: 'text-blue-400' },
  { key: 'purple', name: 'To Do', color: 'bg-purple-500', text: 'text-purple-400' },
] as const;

export const Viewer: React.FC = () => {
  const store = usePhotoStore();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panPos, setPanPos] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  
  // Fluid gesture states
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [showChrome, setShowChrome] = useState(true);
  const showInspector = store.isInspectorOpen;
  const setShowInspector = store.setIsInspectorOpen;
  const [showHelp, setShowHelp] = useState(false);
  const [showMeta, setShowMeta] = useState(true);
  const [gestureFeedback, setGestureFeedback] = useState<string | null>(null);

  // Gesture tracking refs
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);
  const lastTapTime = useRef(0);
  const initialPinchDist = useRef<number | null>(null);
  const initialPinchZoom = useRef<number>(1);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentIndex = store.currentPhotoIndex;
  const photo = store.filteredPhotos[currentIndex];

  const formatShutter = (seconds?: number) => {
    if (!seconds || !Number.isFinite(seconds)) return null;
    if (seconds >= 1) return `${seconds.toFixed(1)}s`;
    const denom = Math.round(1 / seconds);
    return denom > 0 ? `1/${denom}` : null;
  };

  const formatAperture = (value?: number) => {
    if (!value || !Number.isFinite(value)) return null;
    return `f/${value.toFixed(1)}`;
  };

  const parentRef = useRef<HTMLDivElement>(null);

  // Filmstrip height
  const FILMSTRIP_PX = 80;

  const rowVirtualizer = useVirtualizer({
    horizontal: true,
    count: store.filteredPhotos.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 110,
    overscan: 10,
  });

  // Auto-scroll filmstrip to current photo
  useEffect(() => {
    if (parentRef.current) {
      rowVirtualizer.scrollToIndex(currentIndex, { align: 'center', behavior: 'smooth' });
    }
  }, [currentIndex, rowVirtualizer]);

  // Load preview & preload adjacent
  useEffect(() => {
    if (!photo) return;
    
    setZoom(1);
    setPanPos({ x: 0, y: 0 });
    setDragX(0);
    setDragY(0);
    setImageUrl(null);
    
    let active = true;
    
    loadThumbnail(photo.id + '-preview', photo)
      .then(url => { if (active) setImageUrl(url); })
      .catch(() => {});

    loadThumbnail(photo.id + '-large', photo)
      .then(url => { if (active) setImageUrl(url); })
      .catch(() => {});
      
    const keepIds = [photo.id + '-large'];

    // Preload N-2 to N+2
    [-2, -1, 1, 2].forEach(offset => {
      const p = store.filteredPhotos[currentIndex + offset];
      if (p) {
        loadThumbnail(p.id + '-large', p);
        keepIds.push(p.id + '-large');
      }
    });
    
    evictLargePreviewsExcept(keepIds);

    return () => { active = false; };
  }, [currentIndex, photo, store.filteredPhotos]);

  // Keyboard Shortcuts (Standard Adobe Bridge)
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.key === '?') {
      setShowHelp(v => !v);
    } else if (e.key.toLowerCase() === 'i') {
      setShowInspector(!showInspector);
    } else if (e.key === 'Escape') {
      if (showInspector) setShowInspector(false);
      else if (showHelp) setShowHelp(false);
      else store.closeViewer();
    } else if (e.key.toLowerCase() === 'g') {
      store.closeViewer();
    } else if (e.key === 'ArrowRight') {
      store.nextPhoto();
    } else if (e.key === 'ArrowLeft') {
      store.prevPhoto();
    } else if (['1', '2', '3', '4', '5'].includes(e.key) && photo) {
      store.updatePhoto(photo.id, { rating: parseInt(e.key, 10), rejected: false });
    } else if (e.key === '0' && photo) {
      store.updatePhoto(photo.id, { rating: 0, colorLabel: null, rejected: false });
    } else if (e.key.toLowerCase() === 'x' && photo) {
      store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected });
    } else if (e.key === '6' && photo) {
      store.updatePhoto(photo.id, { colorLabel: photo.colorLabel === 'red' ? null : 'red' });
    } else if (e.key === '7' && photo) {
      store.updatePhoto(photo.id, { colorLabel: photo.colorLabel === 'yellow' ? null : 'yellow' });
    } else if (e.key === '8' && photo) {
      store.updatePhoto(photo.id, { colorLabel: photo.colorLabel === 'green' ? null : 'green' });
    } else if (e.key === '9' && photo) {
      store.updatePhoto(photo.id, { colorLabel: photo.colorLabel === 'blue' ? null : 'blue' });
    } else if (e.key === ' ') {
      e.preventDefault();
      setZoom(z => z === 1 ? 2.5 : 1);
      setPanPos({ x: 0, y: 0 });
    } else if (e.key.toLowerCase() === 'f') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, [store, photo, showHelp, showInspector]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setZoom(prev => Math.max(1, Math.min(5, prev - e.deltaY * 0.01)));
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsPanning(true);
      setStartPos({ x: e.clientX - panPos.x, y: e.clientY - panPos.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning && zoom > 1) {
      setPanPos({ x: e.clientX - startPos.x, y: e.clientY - startPos.y });
    }
  };

  const handleMouseUp = () => setIsPanning(false);

  // ─────────────────────────────────────────────────────────────
  //  FLUID TOUCH GESTURE ENGINE (Lightroom / Photos Standard)
  // ─────────────────────────────────────────────────────────────
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch to Zoom
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      initialPinchDist.current = dist;
      initialPinchZoom.current = zoom;
      setIsDragging(false);
      return;
    }

    if (e.touches.length === 1) {
      const now = performance.now();
      const clientX = e.touches[0].clientX;
      const clientY = e.touches[0].clientY;

      // Focal Double Tap
      if (now - lastTapTime.current < 280) {
        if (zoom > 1) {
          setZoom(1);
          setPanPos({ x: 0, y: 0 });
        } else {
          // Calculate focal offset relative to center of screen
          const centerX = window.innerWidth / 2;
          const centerY = window.innerHeight / 2;
          const targetZoom = 2.5;
          setZoom(targetZoom);
          setPanPos({
            x: (centerX - clientX) * 1.5,
            y: (centerY - clientY) * 1.5,
          });
        }
        lastTapTime.current = 0;
        return;
      }
      lastTapTime.current = now;

      touchStartX.current = clientX;
      touchStartY.current = clientY;
      touchStartTime.current = now;

      if (zoom > 1) {
        setIsPanning(true);
        setStartPos({ x: clientX - panPos.x, y: clientY - panPos.y });
      } else {
        setIsDragging(true);
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    // 1. Continuous Pinch Zoom
    if (e.touches.length === 2 && initialPinchDist.current) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const ratio = dist / initialPinchDist.current;
      const nextZoom = Math.min(5, Math.max(1, initialPinchZoom.current * ratio));
      setZoom(nextZoom);
      return;
    }

    // 2. Pan when zoomed
    if (e.touches.length === 1 && isPanning && zoom > 1) {
      setPanPos({
        x: e.touches[0].clientX - startPos.x,
        y: e.touches[0].clientY - startPos.y,
      });
      return;
    }

    // 3. Fluid 1:1 Direct Manipulation Swipe (When zoom === 1)
    if (e.touches.length === 1 && isDragging && zoom === 1) {
      const deltaX = e.touches[0].clientX - touchStartX.current;
      const deltaY = e.touches[0].clientY - touchStartY.current;

      // Dominant horizontal
      if (Math.abs(deltaX) > Math.abs(deltaY) * 0.7) {
        // Rubber-band resistance at list boundaries
        const isBoundary = (currentIndex === 0 && deltaX > 0) || 
                           (currentIndex === store.filteredPhotos.length - 1 && deltaX < 0);
        setDragX(isBoundary ? deltaX * 0.32 : deltaX);
        setDragY(0);
      } else if (Math.abs(deltaY) > 20) {
        // Vertical dragging for flick-cull gesture
        setDragY(deltaY * 0.5);
        setDragX(0);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      initialPinchDist.current = null;
    }
    setIsPanning(false);

    if (isDragging && zoom === 1) {
      const elapsed = Math.max(1, performance.now() - touchStartTime.current);
      const velocityX = Math.abs(dragX) / elapsed; // px/ms
      const velocityY = Math.abs(dragY) / elapsed;
      const thresholdX = window.innerWidth * 0.22;

      // Horizontal swipe navigation
      if (Math.abs(dragX) > 10) {
        if (dragX < -thresholdX || (dragX < -25 && velocityX > 0.42)) {
          if (currentIndex < store.filteredPhotos.length - 1) {
            store.nextPhoto();
          }
        } else if (dragX > thresholdX || (dragX > 25 && velocityX > 0.42)) {
          if (currentIndex > 0) {
            store.prevPhoto();
          }
        }
      } else if (Math.abs(dragY) > 40) {
        // Vertical Flick Culling Gestures
        if (dragY < -60 || (dragY < -20 && velocityY > 0.45)) {
          // Flick Up: Flag with 5 Stars!
          store.updatePhoto(photo.id, { rating: 5, rejected: false });
          triggerFeedback('★ 5 Stars Assigned');
        } else if (dragY > 60 || (dragY > 20 && velocityY > 0.45)) {
          // Flick Down: Dismiss Viewer and return to grid!
          store.closeViewer();
        }
      } else {
        // Single Tap without drag -> Toggle Chrome / UI visibility
        if (Math.abs(dragX) < 6 && Math.abs(dragY) < 6 && elapsed < 250) {
          setShowChrome(prev => !prev);
        }
      }

      setDragX(0);
      setDragY(0);
      setIsDragging(false);
    }
  };

  const triggerFeedback = (msg: string) => {
    setGestureFeedback(msg);
    setTimeout(() => setGestureFeedback(null), 1200);
  };

  if (!photo) return null;

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center select-none overflow-hidden"
      style={{ paddingBottom: showChrome ? `${FILMSTRIP_PX}px` : '0px' }}
    >
      {/* Keyboard help overlay */}
      {showHelp && <KeyboardHelp onClose={() => setShowHelp(false)} />}

      {/* Adobe Bridge Metadata Inspector Slide-Over */}
      {showInspector && <MetadataInspector photo={photo} onClose={() => setShowInspector(false)} />}

      {/* Gesture Micro-Feedback Pill */}
      {gestureFeedback && (
        <div className="absolute top-24 z-40 bg-black/80 backdrop-blur-md border border-white/20 text-white px-4 py-2 rounded-full font-bold text-xs tracking-wider animate-in fade-in zoom-in-90 duration-150 shadow-2xl">
          {gestureFeedback}
        </div>
      )}

      {/* Top Bar Overlay — Safe Area Protected */}
      <div 
        className={`absolute top-0 w-full bg-gradient-to-b from-black/85 via-black/45 to-transparent flex flex-wrap items-center justify-between p-3 sm:p-4 z-20 text-white gap-y-2 transition-all duration-200 ${
          showChrome ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none'
        }`}
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
          paddingLeft: 'max(env(safe-area-inset-left, 0px), 12px)',
          paddingRight: 'max(env(safe-area-inset-right, 0px), 12px)',
        }}
      >
        {/* Info */}
        <div className="flex items-center gap-2 flex-1 min-w-0 pr-2 flex-wrap">
          <span className="text-sm font-semibold truncate max-w-[140px] sm:max-w-xs text-white/95" title={photo.name}>
            {photo.name}
          </span>
          <span className="text-xs font-mono text-white/60 bg-black/40 px-2 py-0.5 rounded-full border border-white/10 whitespace-nowrap shrink-0">
            {currentIndex + 1} / {store.filteredPhotos.length}
          </span>
          {showMeta && (photo.iso || photo.shutterSpeed || photo.aperture) && (
            <span className="text-[10px] font-mono text-white/70 bg-black/35 px-2 py-0.5 rounded-full border border-white/10 whitespace-nowrap shrink-0">
              {photo.iso ? `ISO${photo.iso}` : ''}
              {photo.iso && (photo.shutterSpeed || photo.aperture) ? ' | ' : ''}
              {formatShutter(photo.shutterSpeed) || ''}
              {photo.shutterSpeed && photo.aperture ? ' | ' : ''}
              {formatAperture(photo.aperture) || ''}
            </span>
          )}
        </div>
        
        {/* Center: Rating Stars & Bridge Color Labels — desktop only; mobile uses bottom action bar */}
        <div className="hidden sm:flex items-center gap-2 order-2 w-auto justify-center">
          {/* Rating Stars & Reject */}
          <div className="flex items-center gap-1 bg-black/60 px-2.5 py-1.5 rounded-full border border-white/15 shadow-xl backdrop-blur-md">
            {[1, 2, 3, 4, 5].map(star => (
              <button 
                key={star} 
                onClick={() => store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false })}
                className={`p-1 transition-all outline-none hover:scale-125 ${photo.rating >= star ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 'text-white/30 hover:text-white/80'}`}
              >
                <Star className="w-5 h-5 sm:w-4 sm:h-4" fill={photo.rating >= star ? "currentColor" : "none"} />
              </button>
            ))}
            <div className="w-px h-4 bg-white/20 mx-1" />
            <button 
              onClick={() => store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected })}
              className={`p-1 transition-all outline-none hover:scale-125 ${photo.rejected ? 'text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'text-white/30 hover:text-red-400'}`}
              title="Reject (X)"
            >
              <XSquare className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Bridge Color Labels (Desktop & Mobile) */}
          <div className="flex items-center gap-1 bg-black/60 px-2 py-1.5 rounded-full border border-white/15 shadow-xl backdrop-blur-md">
            {BRIDGE_LABELS.map(lbl => {
              const active = photo.colorLabel === lbl.key;
              return (
                <button
                  key={lbl.key}
                  onClick={() => store.updatePhoto(photo.id, { colorLabel: active ? null : lbl.key })}
                  className={`w-4 h-4 rounded-full ${lbl.color} transition-transform hover:scale-125 ${
                    active ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-40 hover:opacity-100'
                  }`}
                  title={`${lbl.name} (Key: ${lbl.key === 'red' ? 6 : lbl.key === 'yellow' ? 7 : lbl.key === 'green' ? 8 : 9})`}
                />
              );
            })}
          </div>

          {/* Zoom controls (desktop only) */}
          <div className="hidden sm:flex items-center bg-black/40 rounded-full border border-white/10 px-2 h-[34px] backdrop-blur-md shadow-lg">
            <button onClick={() => setZoom(z => Math.max(1, z - 0.5))} className="p-1 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors">
              <ZoomOut size={14} />
            </button>
            <span className="text-[11px] font-mono text-white/70 w-9 text-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(5, z + 0.5))} className="p-1 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors">
              <ZoomIn size={14} />
            </button>
          </div>
        </div>

        {/* Right: Bridge Inspector + Meta toggle + Help + Close */}
        <div className="flex items-center gap-1.5 order-2 sm:order-3">
          <button
            onClick={() => setShowMeta(v => !v)}
            aria-label="Toggle EXIF bar"
            aria-pressed={showMeta}
            className={`p-2 bg-black/50 hover:bg-white/15 text-white/70 hover:text-white rounded-full transition-all border border-white/15 backdrop-blur-md ${
              showMeta ? 'ring-1 ring-primary/60 text-primary' : 'opacity-60'
            }`}
            title="Toggle EXIF Bar"
          >
            <span className="text-[10px] font-mono font-bold leading-none">EXIF</span>
          </button>
          <button
            onClick={() => setShowInspector(!showInspector)}
            aria-label="Toggle metadata inspector"
            aria-pressed={showInspector}
            className={`p-2 bg-black/50 hover:bg-white/15 text-white/70 hover:text-white rounded-full transition-all border border-white/15 backdrop-blur-md ${
              showInspector ? 'ring-2 ring-primary text-primary' : ''
            }`}
            title="Adobe Bridge Metadata Inspector (I)"
          >
            <Sliders className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowHelp(v => !v)}
            aria-label="Keyboard shortcuts"
            className="p-2 bg-black/50 hover:bg-white/15 text-white/60 hover:text-white rounded-full transition-all border border-white/15 backdrop-blur-md"
            title="Shortcuts (?)"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button 
            onClick={() => store.closeViewer()} 
            aria-label="Close viewer"
            className="p-2 bg-black/50 hover:bg-red-500 text-white/80 hover:text-white rounded-full transition-all border border-white/15 shadow-lg backdrop-blur-md"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Image Area with Direct 1:1 Manipulation */}
      <div 
        className="w-full h-full flex items-center justify-center relative flex-1 touch-none overflow-hidden"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Left Arrow Button — Touch-Protected with Instant Response */}
        <button 
          type="button"
          onTouchStart={(e) => { e.stopPropagation(); }}
          onTouchMove={(e) => { e.stopPropagation(); }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (currentIndex > 0) store.prevPhoto();
          }}
          onClick={(e) => { 
            e.stopPropagation(); 
            if (currentIndex > 0) store.prevPhoto(); 
          }}
          className={`absolute left-3 sm:left-6 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-black/60 hover:bg-black/90 active:scale-90 active:bg-primary border border-white/25 text-white transition-all backdrop-blur-md z-30 shadow-2xl disabled:opacity-0 disabled:pointer-events-none cursor-pointer ${
            !showChrome ? 'opacity-0 pointer-events-none' : ''
          }`}
          disabled={currentIndex === 0}
          title="Previous Photo"
        >
          <ChevronLeft size={30} />
        </button>

        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt={photo.name}
            className={`max-w-full max-h-full ${isPanning ? 'cursor-grabbing' : (zoom > 1 ? 'cursor-grab' : '')}`}
            style={{ 
              transform: `translate3d(${dragX}px, ${dragY}px, 0px) scale(${zoom}) translate(${panPos.x / zoom}px, ${panPos.y / zoom}px)`,
              transition: isDragging ? 'none' : 'transform 0.26s cubic-bezier(0.2, 0.9, 0.4, 1.1)',
              objectFit: 'contain',
              willChange: 'transform',
            }}
            draggable={false}
          />
        ) : (
          <div className="flex flex-col items-center gap-3 text-white/40">
            <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
            <span className="text-xs">Loading preview...</span>
          </div>
        )}

        {/* Right Arrow Button — Touch-Protected with Instant Response */}
        <button 
          type="button"
          onTouchStart={(e) => { e.stopPropagation(); }}
          onTouchMove={(e) => { e.stopPropagation(); }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (currentIndex < store.filteredPhotos.length - 1) store.nextPhoto();
          }}
          onClick={(e) => { 
            e.stopPropagation(); 
            if (currentIndex < store.filteredPhotos.length - 1) store.nextPhoto(); 
          }}
          className={`absolute right-3 sm:right-6 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-black/60 hover:bg-black/90 active:scale-90 active:bg-primary border border-white/25 text-white transition-all backdrop-blur-md z-30 shadow-2xl disabled:opacity-0 disabled:pointer-events-none cursor-pointer ${
            !showChrome ? 'opacity-0 pointer-events-none' : ''
          }`}
          disabled={currentIndex === store.filteredPhotos.length - 1}
          title="Next Photo"
        >
          <ChevronRight size={30} />
        </button>
      </div>

      {/* Mobile Action Bar — thumb-friendly rating & color labels above filmstrip */}
      <div
        className={`sm:hidden absolute bottom-20 left-0 right-0 z-30 px-3 pb-2 transition-all duration-200 ${
          showChrome ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-center gap-2">
          <div className="flex items-center gap-0.5 bg-black/70 backdrop-blur-xl px-2 py-1.5 rounded-full border border-white/15 shadow-2xl">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                onClick={() => store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false })}
                aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                className={`p-1.5 rounded-full transition-all active:scale-90 ${
                  photo.rating >= star
                    ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]'
                    : 'text-white/35'
                }`}
              >
                <Star size={20} fill={photo.rating >= star ? 'currentColor' : 'none'} />
              </button>
            ))}
            <div className="w-px h-5 bg-white/20 mx-0.5" />
            <button
              onClick={() => store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected })}
              aria-label={photo.rejected ? 'Unreject photo' : 'Reject photo'}
              aria-pressed={photo.rejected}
              className={`p-1.5 rounded-full transition-all active:scale-90 ${
                photo.rejected ? 'text-red-500' : 'text-white/35'
              }`}
            >
              <XSquare size={20} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-xl px-2.5 py-2 rounded-full border border-white/15 shadow-2xl">
            {BRIDGE_LABELS.map(lbl => {
              const active = photo.colorLabel === lbl.key;
              return (
                <button
                  key={lbl.key}
                  onClick={() => store.updatePhoto(photo.id, { colorLabel: active ? null : lbl.key })}
                  aria-label={`${lbl.name} label`}
                  aria-pressed={active}
                  className={`w-6 h-6 rounded-full ${lbl.color} transition-transform active:scale-90 ${
                    active ? 'ring-2 ring-white scale-110' : 'opacity-45'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Filmstrip Bottom — Safe Area Bottom Protected */}
      <div 
        ref={parentRef}
        className={`absolute bottom-0 w-full h-20 bg-[#141416]/95 border-t border-[#27272a] overflow-x-auto scrollbar-hide select-none flex items-center transition-all duration-200 ${
          showChrome ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'
        }`}
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 2px)' }}
      >
        <div
          className="h-full flex items-center relative"
          style={{ width: `${rowVirtualizer.getTotalSize()}px` }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualColumn) => {
            const p = store.filteredPhotos[virtualColumn.index];
            const isActive = virtualColumn.index === currentIndex;
            
            return (
              <div
                key={virtualColumn.key}
                onClick={() => store.setPhotoIndex(virtualColumn.index)}
                className={`absolute top-0 h-full cursor-pointer transition-all duration-150 flex items-center justify-center p-1.5 ${
                  isActive ? 'bg-primary/20 z-10' : 'hover:bg-white/5'
                }`}
                style={{
                  width: `${virtualColumn.size}px`,
                  transform: `translateX(${virtualColumn.start}px)`,
                }}
              >
                <div className={`w-full h-full relative ${isActive ? 'ring-2 ring-primary shadow-lg shadow-primary/30 rounded-sm' : 'border border-transparent'}`}>
                  <Thumbnail photo={p} active={isActive} index={virtualColumn.index} compact />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
