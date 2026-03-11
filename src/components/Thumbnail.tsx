import React, { useEffect, useState, memo } from 'react';
import { Photo } from '../types';
import { loadThumbnail } from '../services/imageService';
import { CheckCircle2, Star, X, XSquare } from 'lucide-react';
import { usePhotoStore } from '../store/usePhotoStore';

interface ThumbnailProps {
  photo: Photo;
  index: number;
  active?: boolean;
}

export const Thumbnail = memo(({ photo, index, active }: ThumbnailProps) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(photo.thumbnailUrl || null);
  const store = usePhotoStore();
  
  useEffect(() => {
    let active = true;
    if (!thumbUrl) {
      loadThumbnail(photo.id, photo.file).then(url => {
        if (active) setThumbUrl(url);
      }).catch(() => {
        // usually happens if file is unreadable, ignore for now
      });
    }
    return () => { active = false; };
  }, [photo.id, thumbUrl]);

  const isSelected = store.selectedPhotoIds.has(photo.id);

  const toggleSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    store.toggleSelection(photo.id);
  };

  const openViewer = () => {
    store.openViewer(index);
  };

  return (
    <div 
      className={`relative w-full h-full bg-surface rounded-md overflow-hidden cursor-pointer group border transition-all ${
        active ? 'border-primary ring-2 ring-primary/50' : isSelected ? 'border-primary' : 'border-border hover:border-gray-400'
      } ${photo.rejected ? 'opacity-50 grayscale' : ''}`}
      onClick={openViewer}
    >
      {/* Selection Overlay Checkbox */}
      <div 
        className={`absolute top-2 left-2 z-10 p-1 rounded-full bg-black/50 backdrop-blur-sm shadow hover:bg-black/70 transition-opacity ${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
        onClick={toggleSelect}
      >
        <CheckCircle2 size={20} className={isSelected ? 'text-primary' : 'text-white/50'} />
      </div>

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
        <div className="w-full h-full p-2 pb-8 flex items-center justify-center">
          <img 
            src={thumbUrl} 
            alt={photo.name}
            className="w-full h-full object-contain drop-shadow-md"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="flex items-center justify-center w-full h-full text-text-muted text-xs">
          Loading...
        </div>
      )}

      {/* Rating & File Name Bar */}
      <div className="absolute w-full bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 pt-6 flex items-end justify-between">
        <span className="text-white text-xs truncate max-w-[70%]" title={photo.name}>
          {photo.name}
        </span>
        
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
