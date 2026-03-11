import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { useVirtualizer } from '@tanstack/react-virtual';
import { X, Star, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, XSquare, HelpCircle } from 'lucide-react';
import { loadThumbnail, evictLargePreviewsExcept } from '../services/imageService';
import { Thumbnail } from './Thumbnail';
import { KeyboardHelp } from './KeyboardHelp';

export const Viewer: React.FC = () => {
  const store = usePhotoStore();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panPos, setPanPos] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [touchStart, setTouchStart] = useState<{ x: number, y: number } | null>(null);
  const [lastTap, setLastTap] = useState<number>(0);
  const [initialPinchDist, setInitialPinchDist] = useState<number | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const currentIndex = store.currentPhotoIndex;
  const photo = store.filteredPhotos[currentIndex];

  const parentRef = useRef<HTMLDivElement>(null);

  // Filmstrip height: smaller on mobile
  const FILMSTRIP_H = 'h-20 sm:h-28';
  const FILMSTRIP_PX = 80; // in px for paddingBottom calc (mobile h-20 = 80px)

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

  useEffect(() => {
    if (!photo) return;
    
    setZoom(1);
    setPanPos({ x: 0, y: 0 });
    setImageUrl(null);
    
    let active = true;
    
    loadThumbnail(photo.id + '-large', photo.file)
      .then(url => { if (active) setImageUrl(url); })
      .catch(console.error);
      
    const keepIds = [photo.id + '-large'];

    // Preload N-2 to N+2
    [-2, -1, 1, 2].forEach(offset => {
      const p = store.filteredPhotos[currentIndex + offset];
      if (p) {
        loadThumbnail(p.id + '-large', p.file);
        keepIds.push(p.id + '-large');
      }
    });
    
    evictLargePreviewsExcept(keepIds);

    return () => { active = false; };
  }, [currentIndex, photo, store.filteredPhotos]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.key === '?') {
      setShowHelp(v => !v);
    } else if (e.key === 'Escape') {
      if (showHelp) setShowHelp(false);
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
      store.updatePhoto(photo.id, { rating: 0, rejected: false });
    } else if (e.key.toLowerCase() === 'x' && photo) {
      store.updatePhoto(photo.id, { rating: 0, rejected: true });
    } else if (e.key === ' ') {
      e.preventDefault();
      setZoom(z => z === 1 ? 2 : 1);
      setPanPos({ x: 0, y: 0 });
    } else if (e.key.toLowerCase() === 'f') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
          console.warn(`Fullscreen error: ${err.message}`);
        });
      } else {
        document.exitFullscreen();
      }
    }
  }, [store, photo, showHelp]);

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

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      setInitialPinchDist(dist);
      setTouchStart(null);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap < 300) {
        setZoom(z => z > 1 ? 1 : 2);
        setPanPos({ x: 0, y: 0 });
      }
      setLastTap(now);
      setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
      
      if (zoom > 1) {
        setIsPanning(true);
        setStartPos({ x: e.touches[0].clientX - panPos.x, y: e.touches[0].clientY - panPos.y });
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && initialPinchDist) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const scale = dist / initialPinchDist;
      setZoom(prev => Math.min(5, Math.max(1, prev * (scale > 1 ? 1.05 : 0.95))));
      setInitialPinchDist(dist);
    } else if (e.touches.length === 1 && isPanning && zoom > 1) {
      setPanPos({
        x: e.touches[0].clientX - startPos.x,
        y: e.touches[0].clientY - startPos.y,
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) setInitialPinchDist(null);
    setIsPanning(false);

    if (!touchStart || e.changedTouches.length === 0) return;
    
    if (zoom === 1) {
      const xDiff = touchStart.x - e.changedTouches[0].clientX;
      const yDiff = touchStart.y - e.changedTouches[0].clientY;
      
      if (Math.abs(xDiff) > 50 && Math.abs(xDiff) > Math.abs(yDiff)) {
        if (xDiff > 0 && currentIndex < store.filteredPhotos.length - 1) {
          store.nextPhoto();
        } else if (xDiff < 0 && currentIndex > 0) {
          store.prevPhoto();
        }
      }
    }
    setTouchStart(null);
  };

  if (!photo) return null;

  return (
    <div className={`fixed inset-0 z-50 bg-black flex flex-col items-center justify-center select-none overflow-hidden`}
      style={{ paddingBottom: `${FILMSTRIP_PX}px` }}
    >
      {/* Keyboard help overlay */}
      {showHelp && <KeyboardHelp onClose={() => setShowHelp(false)} />}

      {/* Top Bar Overlay */}
      <div className="absolute top-0 w-full min-h-14 bg-gradient-to-b from-black/80 via-black/40 to-transparent flex flex-wrap items-center justify-between p-3 sm:p-4 z-20 text-white gap-y-3">
        {/* Info */}
        <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
          <span className="text-sm font-medium truncate max-w-[140px] sm:max-w-xs text-white/90" title={photo.name}>{photo.name}</span>
          <span className="text-xs font-mono text-white/50 bg-black/40 px-2 py-0.5 rounded-full border border-white/5 whitespace-nowrap shrink-0">
            {currentIndex + 1} / {store.filteredPhotos.length}
          </span>
        </div>
        
        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-3 order-3 sm:order-2 w-full sm:w-auto justify-center">
          {/* Rating Stars */}
          <div className="flex items-center gap-1 bg-black/50 px-2.5 py-1.5 rounded-full border border-white/10 shadow-lg backdrop-blur-md">
            {[1, 2, 3, 4, 5].map(star => (
              <button 
                key={star} 
                onClick={() => store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false })}
                className={`p-1 transition-all outline-none hover:scale-125 ${photo.rating >= star ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 'text-white/30 hover:text-white/80'}`}
              >
                <Star className="w-5 h-5 sm:w-[17px] sm:h-[17px]" fill={photo.rating >= star ? "currentColor" : "none"} />
              </button>
            ))}
            <div className="w-px h-5 bg-white/20 mx-1" />
            <button 
              onClick={() => store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected })}
              className={`p-1 transition-all outline-none hover:scale-125 ${photo.rejected ? 'text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'text-white/30 hover:text-red-400'}`}
              title="Reject (X)"
            >
              <XSquare className="w-5 h-5 sm:w-[17px] sm:h-[17px]" />
            </button>
          </div>

          {/* Zoom controls — desktop only (mobile uses pinch) */}
          <div className="hidden sm:flex items-center bg-black/40 rounded-full border border-white/10 px-2 h-[38px] backdrop-blur-md shadow-lg">
            <button onClick={() => setZoom(z => Math.max(1, z - 0.5))} className="p-1 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors">
              <ZoomOut size={15} />
            </button>
            <span className="text-xs font-mono text-white/70 w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(5, z + 0.5))} className="p-1 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors">
              <ZoomIn size={15} />
            </button>
          </div>
        </div>

        {/* Right: Help + Close */}
        <div className="flex items-center gap-2 order-2 sm:order-3">
          <button
            onClick={() => setShowHelp(v => !v)}
            className="p-2 bg-black/40 hover:bg-white/10 text-white/50 hover:text-white rounded-full transition-all border border-white/10 backdrop-blur-md"
            title="Keyboard Shortcuts (?)"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button onClick={() => store.closeViewer()} className="p-2 bg-black/40 hover:bg-red-500/80 hover:text-white text-white/80 rounded-full transition-all border border-white/10 shadow-lg backdrop-blur-md">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div 
        className="w-full h-full flex items-center justify-center relative flex-1 touch-none"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <button 
          onClick={(e) => { e.stopPropagation(); store.prevPhoto(); }}
          className="absolute left-3 sm:left-6 p-3 sm:p-4 rounded-full bg-black/20 hover:bg-black/60 text-white/50 hover:text-white transition-all backdrop-blur-sm z-10 disabled:opacity-0"
          disabled={currentIndex === 0}
        >
          <ChevronLeft size={28} />
        </button>

        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt={photo.name}
            className={`max-w-full max-h-full transition-transform duration-200 ${isPanning ? 'cursor-grabbing' : (zoom > 1 ? 'cursor-grab' : '')}`}
            style={{ 
              transform: `scale(${zoom}) translate(${panPos.x / zoom}px, ${panPos.y / zoom}px)`,
              objectFit: 'contain'
            }}
            draggable={false}
          />
        ) : (
          <div className="flex flex-col items-center gap-3 text-white/40">
            <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
            <span className="text-xs">Loading preview...</span>
          </div>
        )}

        <button 
          onClick={(e) => { e.stopPropagation(); store.nextPhoto(); }}
          className="absolute right-3 sm:right-6 p-3 sm:p-4 rounded-full bg-black/20 hover:bg-black/60 text-white/50 hover:text-white transition-all backdrop-blur-sm z-10 disabled:opacity-0"
          disabled={currentIndex === store.filteredPhotos.length - 1}
        >
          <ChevronRight size={28} />
        </button>
      </div>

      {/* Filmstrip Bottom — adaptive height + iOS safe area */}
      <div 
        ref={parentRef}
        className={`absolute bottom-0 w-full ${FILMSTRIP_H} bg-[#1a1a1a] border-t border-[#2a2a2a] overflow-x-auto scrollbar-hide select-none flex items-center`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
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
                  <Thumbnail photo={p} active={isActive} index={virtualColumn.index} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
