import React, { useRef, useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { processImportBatch, processImportNativeFolder } from '../services/imageService';
import { isNativeAndroid } from '../services/nativeFolder';
import { 
  FolderUp, FileUp, ArrowDownAZ, ArrowUpZA, Star, SlidersHorizontal, 
  Download, CheckSquare, XSquare, EyeOff, Eye, X
} from 'lucide-react';
import { ExportModal } from './ExportModal';

export const TopBar: React.FC = () => {
  const store = usePhotoStore();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showExportModal, setShowExportModal] = useState(false);

  // Android WebView turns <input webkitdirectory> into a plain GET_CONTENT
  // file picker, so the folder button must use the native SAF tree picker.
  const handleImportFolder = () => {
    if (isNativeAndroid()) {
      void processImportNativeFolder();
      return;
    }
    folderInputRef.current?.click();
  };
  const handleImportFile = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files).filter(file => file.type.startsWith('image/') || isRawFile(file));
      processImportBatch(filesArray);
      e.target.value = '';
    }
  };

  const isRawFile = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    return ['cr2','cr3','nef','arw','dng','raf','orf','rw2','rwl','srw','pef','x3f','erf'].includes(ext);
  };

  const toggleSortDirection = () => {
    store.setSortDirection(store.sortDirection === 'asc' ? 'desc' : 'asc');
  };

  const hasPhotos = store.photos.length > 0;
  const isSelectionMode = store.selectedPhotoIds.size > 0;

  return (
    <>
      <div 
        className="bg-surface border-b border-border flex items-center justify-between px-3 sm:px-4 text-sm text-text gap-2 relative z-10 shrink-0"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 6px)',
          paddingBottom: '8px',
          minHeight: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        
        {/* Left: Dynamic Selection Mode OR Import buttons */}
        {isSelectionMode ? (
          <div className="flex items-center gap-2 shrink-0">
            <button 
              onClick={() => store.clearSelection()}
              aria-label="Cancel selection"
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-text-muted hover:text-white"
              title="Cancel Selection"
            >
              <X size={18} />
            </button>
            <span className="font-bold text-xs sm:text-sm text-primary">
              {store.selectedPhotoIds.size} selected
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button 
              onClick={handleImportFolder}
              className="flex items-center gap-1.5 bg-surface hover:bg-surface/80 border border-border px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors text-text-muted hover:text-text"
              title="Import Folder"
            >
              <FolderUp size={15} />
              <span className="hidden sm:inline">Folder</span>
            </button>
            <button 
              onClick={handleImportFile}
              className="flex items-center gap-1.5 bg-surface hover:bg-surface/80 border border-border px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors text-text-muted hover:text-text"
              title="Import Files"
            >
              <FileUp size={15} />
              <span className="hidden sm:inline">Files</span>
            </button>
            
            <input type="file" ref={folderInputRef} className="hidden" multiple
              {...{ webkitdirectory: "true", directory: "true" }}
              onChange={handleFileChange}
            />
            <input type="file" ref={fileInputRef} className="hidden" multiple
              accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
              onChange={handleFileChange}
            />
            
            {hasPhotos && (
              <span className="text-xs text-text-muted pl-2 border-l border-border hidden sm:block">
                {store.filteredPhotos.length}{store.filteredPhotos.length !== store.photos.length ? ` of ${store.photos.length}` : ''} photos
              </span>
            )}
          </div>
        )}

        {/* Center: Sort/Filter + Bridge Color Labels — HIDDEN ON MOBILE */}
        {hasPhotos && (
          <div className="hidden sm:flex items-center gap-2.5 bg-background rounded-md px-2.5 py-1 border border-border">
            {/* Sort */}
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-text-muted" />
              <select 
                className="bg-transparent outline-none text-text text-xs cursor-pointer"
                value={store.sortBy}
                onChange={(e) => store.setSortBy(e.target.value as any)}
              >
                <option value="name">Name</option>
                <option value="date">Date</option>
                <option value="rating">Rating</option>
              </select>
              <button onClick={toggleSortDirection} className="hover:text-primary transition-colors p-0.5" title="Toggle Sort Direction" aria-label="Toggle sort direction">
                {store.sortDirection === 'asc' ? <ArrowDownAZ size={14} /> : <ArrowUpZA size={14} />}
              </button>
            </div>

            <div className="w-px h-4 bg-border" />

            {/* Star Rating Filter */}
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-text-muted" />
              <select 
                className="bg-transparent outline-none text-text text-xs cursor-pointer"
                value={store.filterRating}
                onChange={(e) => store.setFilterRating(Number(e.target.value))}
              >
                <option value="0">All Stars</option>
                <option value="1">1 Star</option>
                <option value="2">2 Stars</option>
                <option value="3">3 Stars</option>
                <option value="4">4 Stars</option>
                <option value="5">5 Stars</option>
                <option value="-1">Unrated</option>
                <option value="-2">Rejected Only</option>
              </select>
            </div>

            <div className="w-px h-4 bg-border" />

            {/* Adobe Bridge Color Label Filter */}
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 shrink-0" />
              <select
                className="bg-transparent outline-none text-text text-xs cursor-pointer"
                value={store.filterColorLabel}
                onChange={(e) => store.setFilterColorLabel(e.target.value as any)}
              >
                <option value="all">All Labels</option>
                <option value="red">Red — Select</option>
                <option value="yellow">Yellow — Second</option>
                <option value="green">Green — Approved</option>
                <option value="blue">Blue — Review</option>
                <option value="purple">Purple — To Do</option>
                <option value="none">No Label</option>
              </select>
            </div>

            <div className="w-px h-4 bg-border" />

            {/* Show/Hide Rejected toggle */}
            <button
              onClick={() => store.setShowRejected(!store.showRejected)}
              aria-label={store.showRejected ? 'Hide rejected photos' : 'Show rejected photos'}
              aria-pressed={!store.showRejected}
              className={`flex items-center gap-1 text-xs transition-colors p-1 rounded ${store.showRejected ? 'text-text-muted hover:text-text' : 'text-red-400 hover:text-red-300'}`}
              title={store.showRejected ? 'Hide Rejected' : 'Show Rejected'}
            >
              {store.showRejected ? <Eye size={13} /> : <EyeOff size={13} />}
              <span className="hidden lg:inline">{store.showRejected ? 'Hide Rejects' : 'Show Rejects'}</span>
            </button>
          </div>
        )}

        {/* Right: Select + Export (Responsive hide mobile) */}
        <div className="flex items-center gap-2 shrink-0">
          
          {hasPhotos && (
            <div className="flex items-center gap-1">
              <button 
                onClick={() => store.selectAll()}
                className="flex items-center gap-1 text-xs px-2 py-1.5 text-text-muted hover:text-text hover:bg-surface rounded transition-colors"
                title="Select All"
              >
                <CheckSquare size={14} />
                <span className="hidden sm:inline">All</span>
              </button>
              {store.selectedPhotoIds.size > 0 && (
                <button 
                  onClick={() => store.clearSelection()}
                  className="flex items-center gap-1 text-xs px-2 py-1.5 text-text-muted hover:text-text hover:bg-surface rounded transition-colors"
                >
                  <XSquare size={14} />
                </button>
              )}
            </div>
          )}

          <button 
            disabled={store.selectedPhotoIds.size === 0}
            onClick={() => setShowExportModal(true)}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md font-semibold transition-colors ${
              store.selectedPhotoIds.size > 0 
                ? 'bg-primary text-white hover:bg-primary-hover' 
                : 'bg-surface border border-border text-text-muted cursor-not-allowed'
            }`}
          >
            <Download size={14} />
            <span>{store.selectedPhotoIds.size > 0 ? `Export (${store.selectedPhotoIds.size})` : 'Export'}</span>
          </button>
        </div>

        {showExportModal && <ExportModal onClose={() => setShowExportModal(false)} />}
      </div>

      {/* Mobile filter panel REMOVED — handled by MobileNavBar */}
    </>
  );
};
