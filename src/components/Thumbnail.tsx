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
      className={`relative h-full w-full cursor-pointer select-none overflow-hidden rounded-xl bg-surface transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        isPressing ? 'scale-[0.98] brightness-110 ring-2 ring-primary/50' : ''
      } ${
        active 
          ? 'border border-primary/70 ring-2 ring-primary/40' 
          : isSelected 
            ? 'border border-primary/60 ring-2 ring-primary/40' 
            : isSelectionMode 
              ? 'border border-border/80 hover:border-primary/40' 
              : 'border border-border/60 hover:border-white/25'
      } ${photo.rejected ? 'opacity-55 grayscale' : ''}`}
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
      {/* Image */}
      {thumbUrl ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-1.5 pb-7">
          <img 
            src={thumbUrl} 
            alt={photo.name}
            className="h-full w-full object-contain pointer-events-none select-none"
            loading="lazy"
            draggable={false}
            style={{ WebkitUserDrag: 'none' } as React.CSSProperties}
          />
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center pb-5 text-[11px] text-text-muted">
          Loading…
        </div>
      )}

      {/* Bottom scrim */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

      {/* Meta */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-2.5 pb-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {photo.colorLabel && (
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                photo.colorLabel === 'red' ? 'bg-red-500' :
                photo.colorLabel === 'yellow' ? 'bg-yellow-500' :
                photo.colorLabel === 'green' ? 'bg-green-500' :
                photo.colorLabel === 'blue' ? 'bg-blue-500' :
                'bg-purple-500'
              }`}
              title={`Label: ${photo.colorLabel}`}
            />
          )}
          <span className="truncate text-[11px] font-medium tracking-tight text-white/85" title={photo.name}>
            {photo.name}
          </span>
        </div>

        {photo.rating > 0 && (
          <div className="tabular flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-yellow-300">
            <span className="leading-none">{photo.rating}</span>
            <Star size={10} fill="currentColor" className="mb-px" />
          </div>
        )}
      </div>

      {/* Selection checkbox */}
      <button
        type="button"
        aria-label={isSelected ? `Deselect ${photo.name}` : `Select ${photo.name}`}
        aria-pressed={isSelected}
        className={`absolute left-2 top-2 z-10 rounded-full p-1.5 shadow-md backdrop-blur-md transition-all active:scale-90 ${
          isSelected 
            ? 'scale-105 bg-primary text-white ring-2 ring-primary/60' 
            : isSelectionMode 
              ? 'border border-white/25 bg-black/60 text-white/70 opacity-90' 
              : 'border border-white/20 bg-black/45 text-white/65 opacity-0 sm:group-hover:opacity-100'
        }`}
        onClick={handleCheckboxClick}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        <CheckCircle2 size={15} className={isSelected ? 'text-white' : 'currentColor'} />
      </button>

      {/* Rejected badge */}
      {photo.rejected && (
        <div className="absolute right-2 top-2 z-10 rounded-full bg-red-500/90 p-1 text-white shadow">
          <X size={13} />
        </div>
      )}

      {/* Hover quick rating */}
      <div className={`absolute right-2 z-20 flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-1.5 py-1 shadow-lg backdrop-blur-sm transition-opacity ${
        photo.rejected ? 'top-10' : 'top-2'
      } ${!active ? 'opacity-0 group-hover:opacity-100' : ''}`}>
        {[1, 2, 3, 4, 5].map(star => (
          <button 
            key={star} 
            onClick={(e) => { e.stopPropagation(); store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false }); }}
            className={`p-0.5 transition-transform hover:scale-110 ${photo.rating >= star ? 'text-yellow-400' : 'text-white/35 hover:text-white'}`}
          >
            <Star size={13} fill={photo.rating >= star ? 'currentColor' : 'none'} />
          </button>
        ))}
        <div className="mx-0.5 h-3 w-px bg-white/25" />
        <button 
          onClick={(e) => { e.stopPropagation(); store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected }); }}
          className={`p-0.5 transition-transform hover:scale-110 ${photo.rejected ? 'text-red-400' : 'text-white/35 hover:text-red-400'}`}
          title="Reject"
        >
          <XSquare size={13} />
        </button>
      </div>
    </div>
  );
});
