import React, { useRef, useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { processImportBatch, processImportNativeFolder } from '../services/imageService';
import { isNativeAndroid } from '../services/nativeFolder';
import {
  FolderUp, FileUp, ArrowDownAZ, ArrowUpZA, Star, Tags,
  Download, CheckSquare, XSquare, EyeOff, Eye, X,
} from 'lucide-react';
import { ExportModal } from './ExportModal';
import { FilterMenu } from './FilterMenu';

const RATING_OPTIONS = [
  { value: 0, label: 'All Stars' },
  { value: 1, label: '1 Star' },
  { value: 2, label: '2 Stars' },
  { value: 3, label: '3 Stars' },
  { value: 4, label: '4 Stars' },
  { value: 5, label: '5 Stars' },
  { value: -1, label: 'Unrated' },
  { value: -2, label: 'Rejected Only' },
];

const LABEL_OPTIONS = [
  { value: 'all', label: 'All Labels' },
  { value: 'red', label: 'Red — Select', dot: 'bg-red-500' },
  { value: 'yellow', label: 'Yellow — Second', dot: 'bg-yellow-500' },
  { value: 'green', label: 'Green — Approved', dot: 'bg-green-500' },
  { value: 'blue', label: 'Blue — Review', dot: 'bg-blue-500' },
  { value: 'purple', label: 'Purple — To Do', dot: 'bg-purple-500' },
  { value: 'none', label: 'No Label', dot: 'border border-zinc-500 bg-transparent' },
];

const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'date', label: 'Date' },
  { value: 'rating', label: 'Rating' },
];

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
      const filesArray = Array.from(e.target.files).filter(
        file => file.type.startsWith('image/') || isRawFile(file),
      );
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
        className="relative z-20 flex shrink-0 items-center gap-3 border-b border-border bg-surface/80 px-3 text-sm text-text backdrop-blur-xl sm:px-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
          paddingBottom: '8px',
          minHeight: 'calc(3.5rem + env(safe-area-inset-top, 0px))',
        }}
      >
        {/* Left: import / selection summary */}
        {isSelectionMode ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => store.clearSelection()}
              aria-label="Cancel selection"
              className="rounded-full p-1.5 text-text-muted transition-colors hover:bg-white/10 hover:text-white"
              title="Cancel Selection"
            >
              <X size={18} />
            </button>
            <span className="tabular text-xs font-semibold text-text sm:text-sm">
              {store.selectedPhotoIds.size} selected
            </span>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              onClick={handleImportFolder}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white/[0.05] px-2.5 text-xs font-semibold text-text transition-colors hover:bg-white/10"
              title="Import Folder"
            >
              <FolderUp size={15} className="text-primary" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              onClick={handleImportFile}
              aria-label="Import files"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white/[0.03] text-text-muted transition-colors hover:bg-white/10 hover:text-text"
              title="Import Files"
            >
              <FileUp size={15} />
            </button>

            <input type="file" ref={folderInputRef} className="hidden" multiple
              {...{ webkitdirectory: 'true', directory: 'true' }}
              onChange={handleFileChange}
            />
            <input type="file" ref={fileInputRef} className="hidden" multiple
              accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
              onChange={handleFileChange}
            />

            {hasPhotos && (
              <div className="ml-1.5 hidden flex-col leading-none sm:flex">
                <span className="tabular text-xs font-semibold text-text">
                  {store.filteredPhotos.length}
                  {store.filteredPhotos.length !== store.photos.length && (
                    <span className="font-normal text-text-muted"> / {store.photos.length}</span>
                  )}
                </span>
                <span className="mt-0.5 text-[10px] text-text-muted">photos</span>
              </div>
            )}
          </div>
        )}

        <div className="flex-1" />

        {/* Filters */}
        {hasPhotos && (
          <div className="hidden items-center gap-1.5 md:flex">
            <FilterMenu
              label="Sort"
              ariaLabel="Sort photos"
              icon={<ArrowDownAZ size={14} />}
              value={store.sortBy}
              options={SORT_OPTIONS}
              onChange={v => store.setSortBy(v as 'name' | 'date' | 'rating')}
            />
            <button
              onClick={toggleSortDirection}
              aria-label="Toggle sort direction"
              title={store.sortDirection === 'asc' ? 'Ascending' : 'Descending'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/80 bg-surface/50 text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              {store.sortDirection === 'asc' ? <ArrowDownAZ size={15} /> : <ArrowUpZA size={15} />}
            </button>

            <FilterMenu
              label="Stars"
              ariaLabel="Filter by star rating"
              icon={<Star size={14} />}
              value={store.filterRating}
              options={RATING_OPTIONS}
              onChange={v => store.setFilterRating(Number(v))}
              active={store.filterRating !== 0}
            />

            <FilterMenu
              label="Label"
              ariaLabel="Filter by colour label"
              icon={<Tags size={14} />}
              value={store.filterColorLabel}
              options={LABEL_OPTIONS}
              onChange={v => store.setFilterColorLabel(v as typeof store.filterColorLabel)}
              active={store.filterColorLabel !== 'all'}
            />

            <button
              onClick={() => store.setShowRejected(!store.showRejected)}
              aria-label={store.showRejected ? 'Hide rejected photos' : 'Show rejected photos'}
              aria-pressed={!store.showRejected}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                store.showRejected
                  ? 'border-border/80 bg-surface/50 text-text-muted hover:bg-surface-2 hover:text-text'
                  : 'border-red-500/40 bg-red-500/10 text-red-400'
              }`}
              title={store.showRejected ? 'Hide Rejected' : 'Show Rejected'}
            >
              {store.showRejected ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>

            <div className="mx-1 h-5 w-px bg-border" />
          </div>
        )}

        {/* Right: select + export */}
        <div className="flex shrink-0 items-center gap-1.5">
          {hasPhotos && (
            <button
              onClick={() => store.selectAll()}
              className="hidden h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text md:flex"
              title="Select All"
            >
              <CheckSquare size={15} />
              <span>All</span>
            </button>
          )}

          {store.selectedPhotoIds.size > 0 && (
            <button
              onClick={() => store.clearSelection()}
              aria-label="Clear selection"
              className="hidden h-8 items-center rounded-lg px-2 text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text md:flex"
              title="Clear selection"
            >
              <XSquare size={15} />
            </button>
          )}

          <button
            disabled={store.selectedPhotoIds.size === 0}
            onClick={() => setShowExportModal(true)}
            className={`hidden h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-all md:flex ${
              store.selectedPhotoIds.size > 0
                ? 'accent-gradient text-white shadow-lg shadow-primary/20 hover:brightness-110 active:scale-[0.98]'
                : 'cursor-not-allowed border border-border bg-surface text-text-muted'
            }`}
          >
            <Download size={14} />
            <span>
              {store.selectedPhotoIds.size > 0 ? `Export ${store.selectedPhotoIds.size}` : 'Export'}
            </span>
          </button>
        </div>

        {showExportModal && <ExportModal onClose={() => setShowExportModal(false)} />}
      </div>
    </>
  );
};
