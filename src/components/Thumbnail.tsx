import React, { useEffect, useState, useRef, memo } from 'react';
import { Photo } from '../types';
import { loadThumbnail } from '../services/imageService';
import { CheckCircle2, Star, X, XSquare } from 'lucide-react';
import { usePhotoStore } from '../store/usePhotoStore';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface ThumbnailProps {
  photo: Photo;
  index: number;
  active?: boolean;
  compact?: boolean;
}

const LABEL_DOT: Record<string, string> = {
  red: 'bg-red-500',
  yellow: 'bg-yellow-500',
  green: 'bg-green-500',
  blue: 'bg-blue-500',
  purple: 'bg-purple-500',
};

const triggerHaptic = async (style: ImpactStyle = ImpactStyle.Medium) => {
  try {
    await Haptics.impact({ style });
  } catch {
    if ('vibrate' in navigator) {
      try { navigator.vibrate(40); } catch {}
    }
  }
};

export const Thumbnail = memo(({ photo, index, active, compact }: ThumbnailProps) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(photo.thumbnailUrl || null);
  const [isPressing, setIsPressing] = useState(false);
  const store = usePhotoStore();
  
  useEffect(() => {
    let active = true;
    if (!thumbUrl) {
      loadThumbnail(photo.id, photo).then(url => {
        if (active) setThumbUrl(url);
      }).catch(() => {
        // usually happens if file is unreadable, ignore for now
      });
    }
    return () => { active = false; };
  }, [photo.id, thumbUrl]);

  const isSelected = store.selectedPhotoIds.has(photo.id);
  const isSelectionMode = store.selectedPhotoIds.size > 0;

  const longPressTimer = useRef<number | null>(null);
  const isLongPressActive = useRef(false);
  const lastActionTime = useRef(0);
  const touchStartPos = useRef({ x: 0, y: 0 });

  const handleTouchStart = (e: React.TouchEvent) => {
    // Only track single-finger touches
    if (e.touches.length !== 1) return;

    touchStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    isLongPressActive.current = false;
    setIsPressing(true);
    
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }

    // Snappy 320ms Android long press threshold
    longPressTimer.current = window.setTimeout(() => {
      isLongPressActive.current = true;
      lastActionTime.current = Date.now();
      setIsPressing(false);
      triggerHaptic(ImpactStyle.Heavy);
      store.toggleSelection(photo.id);
    }, 320);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!longPressTimer.current) return;
    const dx = e.touches[0].clientX - touchStartPos.current.x;
    const dy = e.touches[0].clientY - touchStartPos.current.y;
    // Android standard touch slop (24px) allows natural thumb flesh wobble
    if (Math.hypot(dx, dy) > 24) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      setIsPressing(false);
    }
  };

  const handleTouchEnd = () => {
    setIsPressing(false);
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleTouchCancel = () => {
    setIsPressing(false);
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleCheckboxClick = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    lastActionTime.current = Date.now();
    triggerHaptic(ImpactStyle.Light);
    store.toggleSelection(photo.id);
  };

  const handleClick = (e: React.MouseEvent) => {
    // If long press just fired (within 600ms), swallow the click event
    if (isLongPressActive.current || (Date.now() - lastActionTime.current < 600)) {
      e.preventDefault();
      e.stopPropagation();
      isLongPressActive.current = false;
      return;
    }

    // In selection mode, ANY tap immediately toggles selection!
    if (isSelectionMode) {
      e.preventDefault();
      e.stopPropagation();
      lastActionTime.current = Date.now();
      triggerHaptic(ImpactStyle.Light);
      store.toggleSelection(photo.id);
      return;
    }

    // Normal mode: open full viewer
    store.openViewer(index);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Prevent Android OS long-press from double-toggling if timer already fired
    if (Date.now() - lastActionTime.current < 800 || isLongPressActive.current) {
      return;
    }

    // Desktop right-click or native contextmenu fallback
    lastActionTime.current = Date.now();
    isLongPressActive.current = true;
    triggerHaptic(ImpactStyle.Medium);
    store.toggleSelection(photo.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isSelectionMode) store.toggleSelection(photo.id);
      else store.openViewer(index);
    }
  };

  // Compact mode — used by the viewer filmstrip. Renders just the image,
  // rating and label dot so an 80px strip stays clean and legible.
  if (compact) {
    return (
      <div
        className={`relative w-full h-full bg-surface rounded overflow-hidden ${
          active ? 'ring-2 ring-primary' : ''
        } ${photo.rejected ? 'opacity-45 grayscale' : ''}`}
      >
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={photo.name}
            className="w-full h-full object-cover pointer-events-none select-none"
            loading="lazy"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted text-[10px]">
            …
          </div>
        )}
        {photo.colorLabel && (
          <span className={`absolute top-1 left-1 w-1.5 h-1.5 rounded-full ${LABEL_DOT[photo.colorLabel] || 'bg-purple-500'}`} />
        )}
        {photo.rating > 0 && (
          <span className="absolute bottom-0.5 right-0.5 flex items-center gap-0.5 rounded bg-black/75 px-1 py-px text-[9px] font-bold leading-none text-yellow-400">
            {photo.rating}
            <Star size={7} fill="currentColor" />
          </span>
        )}
        {photo.rejected && (
          <span className="absolute inset-0 flex items-center justify-center">
            <X size={20} className="text-red-400 drop-shadow" />
          </span>
        )}
      </div>
    );
  }

  return (
    <div 
      role="button"
      tabIndex={0}
      aria-label={`${photo.name}${photo.rating ? `, ${photo.rating} stars` : ''}${photo.rejected ? ', rejected' : ''}`}
      aria-pressed={isSelected}
      className={`relative w-full h-full bg-surface rounded-md overflow-hidden cursor-pointer group border transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        isPressing ? 'scale-[0.97] brightness-110 ring-2 ring-primary/50' : ''
      } ${
        active 
          ? 'border-primary ring-2 ring-primary/50' 
          : isSelected 
            ? 'border-primary ring-2 ring-primary/60 bg-primary/10' 
            : isSelectionMode 
              ? 'border-border/80 hover:border-primary/50' 
              : 'border-border hover:border-gray-400'
      } ${photo.rejected ? 'opacity-50 grayscale' : ''}`}
      style={{
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
        touchAction: 'pan-y',
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onContextMenu={handleContextMenu}
    >
      {/* Selection Overlay Checkbox */}
      <button
        type="button"
        aria-label={isSelected ? `Deselect ${photo.name}` : `Select ${photo.name}`}
        aria-pressed={isSelected}
        className={`absolute top-2 left-2 z-10 p-2 rounded-full backdrop-blur-md shadow-md transition-all active:scale-90 ${
          isSelected 
            ? 'opacity-100 ring-2 ring-primary bg-primary text-white scale-110 shadow-lg shadow-primary/30' 
            : isSelectionMode 
              ? 'opacity-85 text-white/70 border border-white/25 bg-black/60' 
              : 'opacity-0 sm:group-hover:opacity-100 text-white/60 border border-white/20 bg-black/50'
        }`}
        onClick={handleCheckboxClick}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <CheckCircle2 size={18} className={isSelected ? 'text-white' : 'currentColor'} />
      </button>

      {/* Reject Overlay */}
      {photo.rejected && (
        <div className="absolute top-2 right-2 z-10 p-1 rounded-full bg-red-500 text-white shadow">
          <X size={16} />
        </div>
      )}

      {/* Hover Quick Rating */}
      <div className={`absolute top-2 right-2 z-20 flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-1 pb-1.5 rounded-full border border-white/20 shadow-lg opacity-0 transition-opacity ${
        !active ? 'group-hover:opacity-100' : ''
      }`}>
        {[1, 2, 3, 4, 5].map(star => (
          <button 
            key={star} 
            onClick={(e) => { e.stopPropagation(); store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false }); }}
            className={`p-0.5 transition-transform hover:scale-125 ${photo.rating >= star ? 'text-yellow-400' : 'text-white/40 hover:text-white'}`}
          >
            <Star size={14} fill={photo.rating >= star ? "currentColor" : "none"} />
          </button>
        ))}
        <div className="w-px h-3 bg-white/30 mx-0.5"></div>
        <button 
          onClick={(e) => { e.stopPropagation(); store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected }); }}
          className={`p-0.5 transition-transform hover:scale-125 ${photo.rejected ? 'text-red-500' : 'text-white/40 hover:text-red-400'}`}
          title="Reject"
        >
          <XSquare size={14} />
        </button>
      </div>

      {/* Image Rendering */}
      {thumbUrl ? (
        <div className="w-full h-full p-2 pb-8 flex items-center justify-center pointer-events-none select-none">
          <img 
            src={thumbUrl} 
            alt={photo.name}
            className="w-full h-full object-contain drop-shadow-md pointer-events-none select-none"
            loading="lazy"
            draggable={false}
            style={{ WebkitUserDrag: 'none' } as React.CSSProperties}
          />
        </div>
      ) : (
        <div className="flex items-center justify-center w-full h-full text-text-muted text-xs pointer-events-none select-none">
          Loading...
        </div>
      )}

      {/* Rating & File Name Bar + Bridge Color Label */}
      <div className="absolute w-full bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 pt-6 flex items-end justify-between">
        <div className="flex items-center gap-1.5 min-w-0 max-w-[70%]">
          {photo.colorLabel && (
            <span 
              className={`w-2 h-2 rounded-full shrink-0 shadow-sm ${
                photo.colorLabel === 'red' ? 'bg-red-500 shadow-red-500/50' :
                photo.colorLabel === 'yellow' ? 'bg-yellow-500 shadow-yellow-500/50' :
                photo.colorLabel === 'green' ? 'bg-green-500 shadow-green-500/50' :
                photo.colorLabel === 'blue' ? 'bg-blue-500 shadow-blue-500/50' :
                'bg-purple-500 shadow-purple-500/50'
              }`}
              title={`Label: ${photo.colorLabel}`}
            />
          )}
          <span className="text-white text-xs truncate" title={photo.name}>
            {photo.name}
          </span>
        </div>
        
        {photo.rating > 0 && (
          <div className="flex items-center gap-0.5 text-yellow-400">
            <span className="text-xs font-bold leading-none">{photo.rating}</span>
            <Star size={12} fill="currentColor" />
          </div>
        )}
      </div>
    </div>
  );
});
