import React, { useRef, useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { processImportBatch } from '../services/imageService';
import { 
  FolderUp, FileUp, ArrowDownAZ, ArrowUpZA, Star, SlidersHorizontal, 
  Download, CheckSquare, XSquare, SlidersVertical, X, EyeOff, Eye
} from 'lucide-react';
import { ExportModal } from './ExportModal';

export const TopBar: React.FC = () => {
  const store = usePhotoStore();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const handleImportFolder = () => folderInputRef.current?.click();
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

  // Label for current filter
  const filterLabel = () => {
    if (store.filterRating === -2) return 'Rejected';
    if (store.filterRating === -1) return 'Unrated';
    if (store.filterRating > 0) return `${store.filterRating}+ ★`;
    return 'All';
  };

  return (
    <>
      <div className="h-14 bg-surface border-b border-border flex items-center justify-between px-3 sm:px-4 text-sm text-text gap-2 relative z-10">
        
        {/* Left: Import buttons */}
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
              {store.filteredPhotos.length}{store.filteredPhotos.length !== store.photos.length ? `/${store.photos.length}` : ''} photos
            </span>
          )}
        </div>

        {/* Center: Sort/Filter — desktop inline, mobile hidden */}
        {hasPhotos && (
          <div className="hidden sm:flex items-center gap-3 bg-background rounded-md px-2 py-1 border border-border">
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
              <button onClick={toggleSortDirection} className="hover:text-primary transition-colors p-0.5" title="Toggle Sort Direction">
                {store.sortDirection === 'asc' ? <ArrowDownAZ size={14} /> : <ArrowUpZA size={14} />}
              </button>
            </div>

            <div className="w-px h-4 bg-border" />

            {/* Filter */}
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-text-muted" />
              <select 
                className="bg-transparent outline-none text-text text-xs cursor-pointer"
                value={store.filterRating}
                onChange={(e) => store.setFilterRating(Number(e.target.value))}
              >
                <option value="0">All Ratings</option>
                <option value="1">1+ Stars</option>
                <option value="2">2+ Stars</option>
                <option value="3">3+ Stars</option>
                <option value="4">4+ Stars</option>
                <option value="5">5 Stars</option>
                <option value="-1">Unrated</option>
                <option value="-2">Rejected Only</option>
              </select>
            </div>

            <div className="w-px h-4 bg-border" />

            {/* Show/Hide Rejected toggle */}
            <button
              onClick={() => store.setShowRejected(!store.showRejected)}
              className={`flex items-center gap-1 text-xs transition-colors p-1 rounded ${store.showRejected ? 'text-text-muted hover:text-text' : 'text-red-400 hover:text-red-300'}`}
              title={store.showRejected ? 'Hide Rejected' : 'Show Rejected'}
            >
              {store.showRejected ? <Eye size={13} /> : <EyeOff size={13} />}
              <span className="hidden lg:inline">{store.showRejected ? 'Hide Rejects' : 'Show Rejects'}</span>
            </button>
          </div>
        )}

        {/* Right: Filter toggle (mobile) + Select + Export */}
        <div className="flex items-center gap-2 shrink-0">
          
          {/* Mobile filter button */}
          {hasPhotos && (
            <button
              onClick={() => setShowFilterPanel(v => !v)}
              className={`sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs border transition-colors ${
                showFilterPanel ? 'bg-primary/20 border-primary text-primary' : 'border-border text-text-muted hover:text-text'
              }`}
            >
              <SlidersVertical size={14} />
              <span>{filterLabel()}</span>
            </button>
          )}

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
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md font-semibold transition-colors ${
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

      {/* Mobile filter panel — slides down below topbar */}
      {showFilterPanel && hasPhotos && (
        <div className="sm:hidden bg-surface border-b border-border px-4 py-3 flex flex-col gap-3 z-10 relative">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Sort & Filter</span>
            <button onClick={() => setShowFilterPanel(false)} className="text-text-muted hover:text-text">
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Sort */}
            <div>
              <label className="text-[10px] text-text-muted mb-1 block">Sort By</label>
              <div className="flex gap-1">
                <select 
                  className="flex-1 bg-background border border-border rounded-md px-2 py-1.5 text-xs outline-none text-text"
                  value={store.sortBy}
                  onChange={(e) => store.setSortBy(e.target.value as any)}
                >
                  <option value="name">Name</option>
                  <option value="date">Date</option>
                  <option value="rating">Rating</option>
                </select>
                <button onClick={toggleSortDirection} className="border border-border rounded-md px-2 text-text-muted hover:text-text hover:border-gray-500 transition-colors">
                  {store.sortDirection === 'asc' ? <ArrowDownAZ size={14} /> : <ArrowUpZA size={14} />}
                </button>
              </div>
            </div>

            {/* Filter Rating */}
            <div>
              <label className="text-[10px] text-text-muted mb-1 block">Filter</label>
              <select 
                className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-xs outline-none text-text"
                value={store.filterRating}
                onChange={(e) => store.setFilterRating(Number(e.target.value))}
              >
                <option value="0">All Ratings</option>
                <option value="1">1+ Stars</option>
                <option value="2">2+ Stars</option>
                <option value="3">3+ Stars</option>
                <option value="4">4+ Stars</option>
                <option value="5">5 Stars Only</option>
                <option value="-1">Unrated</option>
                <option value="-2">Rejected Only</option>
              </select>
            </div>
          </div>

          <button
            onClick={() => { store.setShowRejected(!store.showRejected); }}
            className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border transition-colors ${
              store.showRejected 
                ? 'border-border text-text-muted' 
                : 'border-red-500/40 bg-red-500/10 text-red-400'
            }`}
          >
            {store.showRejected ? <Eye size={13} /> : <EyeOff size={13} />}
            {store.showRejected ? 'Rejected photos visible (tap to hide)' : 'Rejected photos hidden (tap to show)'}
          </button>
        </div>
      )}
    </>
  );
};
