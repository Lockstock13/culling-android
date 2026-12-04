import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { usePhotoStore } from '../store/usePhotoStore';
import { Thumbnail } from './Thumbnail';
import { queueThumbnailBatch } from '../services/imageService';

export const ExplorerGrid: React.FC = () => {
  const store = usePhotoStore();
  const parentRef = useRef<HTMLDivElement>(null);
  
  // Responsive grid columns based on container width
  const [columns, setColumns] = useState(4);
  const [containerWidth, setContainerWidth] = useState(800);
  const itemsCount = store.filteredPhotos.length;
  
  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width === 0) continue;
        setContainerWidth(width);
        
        let cols = Math.floor(width / 220);
        if (width < 480) cols = 2;
        else if (width < 768) cols = 3;
        if (cols < 2) cols = 2;
        if (cols > 10) cols = 10;
        
        setColumns(cols);
      }
    });
    
    if (parentRef.current) observer.observe(parentRef.current);
    return () => observer.disconnect();
  }, []);

  const gap = containerWidth < 640 ? 6 : 16;
  const padding = containerWidth < 640 ? 12 : 28;
  const usableWidth = Math.max(0, containerWidth - padding);
  const rowHeight = Math.max(90, Math.floor((usableWidth - (columns - 1) * gap) / columns));
  const rows = Math.ceil(itemsCount / columns);

  const rowVirtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight + gap,
    overscan: 3,
  });

  // ✅ Viewport-aware thumbnail queueing
  // Only queue thumbnails for visible rows + 1 buffer row on each side
  const queueVisibleThumbnails = useCallback(() => {
    const virtualItems = rowVirtualizer.getVirtualItems();
    if (virtualItems.length === 0) return;

    const minRow = Math.max(0, virtualItems[0].index - 1);
    const maxRow = Math.min(rows - 1, virtualItems[virtualItems.length - 1].index + 1);

    const visiblePhotoIds: string[] = [];
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = 0; col < columns; col++) {
        const idx = row * columns + col;
        if (idx < store.filteredPhotos.length) {
          visiblePhotoIds.push(store.filteredPhotos[idx].id);
        }
      }
    }

    if (visiblePhotoIds.length > 0) {
      queueThumbnailBatch(visiblePhotoIds, store.filteredPhotos);
    }
  }, [rowVirtualizer, rows, columns, store.filteredPhotos]);

  // Queue thumbnails when virtual rows change (scroll / resize)
  useEffect(() => {
    queueVisibleThumbnails();
  }, [queueVisibleThumbnails]);

  return (
    <div 
      ref={parentRef} 
      className="flex-1 overflow-auto bg-background scrollbar-hide pb-20 sm:pb-4"
      style={{ 
        paddingLeft: `${padding / 2}px`,
        paddingRight: `${padding / 2}px`,
        paddingTop: `${padding / 2}px`,
        height: '100%',
      }}
    >
      {itemsCount === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-text-muted">
          <p className="text-xl font-medium mb-2">No photos found</p>
          <p className="text-sm">Try adjusting your filter settings.</p>
        </div>
      ) : (
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => (
            <div
              key={virtualRow.index}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${rowHeight}px`,
                transform: `translateY(${virtualRow.start}px)`,
                display: 'grid',
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                gap: `${gap}px`,
              }}
            >
              {Array.from({ length: columns }).map((_, colIndex) => {
                const itemIndex = virtualRow.index * columns + colIndex;
                const photo = store.filteredPhotos[itemIndex];
                
                if (!photo) return <div key={colIndex} />;

                return (
                  <Thumbnail 
                    key={photo.id} 
                    photo={photo} 
                    index={itemIndex}
                  />
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
