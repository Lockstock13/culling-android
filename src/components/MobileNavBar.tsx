import React, { useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import {
  SlidersHorizontal, CheckSquare, Download, X,
  ArrowDownAZ, ArrowUpZA, Eye, EyeOff,
} from 'lucide-react';
import { ExportModal } from './ExportModal';

const RATING_CHIPS = [
  { value: 0, label: 'All' },
  { value: 1, label: '1★' },
  { value: 2, label: '2★' },
  { value: 3, label: '3★' },
  { value: 4, label: '4★' },
  { value: 5, label: '5★' },
  { value: -1, label: 'Unrated' },
  { value: -2, label: 'Rejected' },
];

const LABEL_CHIPS = [
  { id: 'all', label: 'All', bg: 'bg-zinc-500' },
  { id: 'none', label: 'None', bg: 'border border-zinc-500 bg-transparent' },
  { id: 'red', label: 'Red', bg: 'bg-red-500' },
  { id: 'yellow', label: 'Yel', bg: 'bg-yellow-500' },
  { id: 'green', label: 'Grn', bg: 'bg-green-500' },
  { id: 'blue', label: 'Blu', bg: 'bg-blue-500' },
  { id: 'purple', label: 'Pur', bg: 'bg-purple-500' },
];

export const MobileNavBar: React.FC = () => {
  const store = usePhotoStore();
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const hasPhotos = store.photos.length > 0;
  const selectedCount = store.selectedPhotoIds.size;

  if (!hasPhotos) return null;

  const toggleSortDirection = () => {
    store.setSortDirection(store.sortDirection === 'asc' ? 'desc' : 'asc');
  };

  const filterLabel = () => {
    if (store.filterRating === -2) return 'Rejected';
    if (store.filterRating === -1) return 'Unrated';
    if (store.filterRating > 0) return `${store.filterRating} ★`;
    return 'All';
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40">
      {/* Filter/Sort Menu (Slide-up) */}
      {showFilterMenu && (
        <div className="absolute bottom-full left-0 right-0 mb-2 px-4 animate-in slide-in-from-bottom-5 duration-200">
          <div className="max-h-[70dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-2xl shadow-black/50">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted">
                Sort &amp; Filter
              </span>
              <button
                onClick={() => setShowFilterMenu(false)}
                aria-label="Close filters"
                className="rounded-full p-1 transition-colors hover:bg-white/5"
              >
                <X size={18} className="text-text-muted" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Sort */}
              <div className="space-y-1.5">
                <label className="ml-1 text-[10px] font-medium text-text-muted">Sort By</label>
                <div className="flex items-center gap-1.5">
                  <div className="flex flex-1 rounded-xl border border-border bg-background/60 p-1">
                    {(['name', 'date', 'rating'] as const).map(mode => {
                      const active = store.sortBy === mode;
                      return (
                        <button
                          key={mode}
                          onClick={() => store.setSortBy(mode)}
                          className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold capitalize transition-colors ${
                            active ? 'bg-primary/15 text-text' : 'text-text-muted'
                          }`}
                        >
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={toggleSortDirection}
                    aria-label="Toggle sort direction"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background/60 text-text-muted"
                  >
                    {store.sortDirection === 'asc' ? <ArrowDownAZ size={16} /> : <ArrowUpZA size={16} />}
                  </button>
                </div>
              </div>

              {/* Rating */}
              <div className="space-y-1.5">
                <label className="ml-1 text-[10px] font-medium text-text-muted">Rating</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {RATING_CHIPS.map(chip => {
                    const active = store.filterRating === chip.value;
                    return (
                      <button
                        key={chip.value}
                        onClick={() => store.setFilterRating(chip.value)}
                        className={`tabular h-9 rounded-xl border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-primary/60 bg-primary/15 text-text'
                            : 'border-border bg-background/60 text-text-muted'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Colour label */}
              <div className="space-y-1.5">
                <label className="ml-1 text-[10px] font-medium text-text-muted">Color Label (Bridge)</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {LABEL_CHIPS.map(c => {
                    const active = store.filterColorLabel === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => store.setFilterColorLabel(c.id as typeof store.filterColorLabel)}
                        className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-primary/60 bg-primary/15 text-text'
                            : 'border-border bg-background/60 text-text-muted'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${c.bg}`} />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rejected toggle */}
              <button
                onClick={() => store.setShowRejected(!store.showRejected)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                  store.showRejected
                    ? 'border-border text-text-muted'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {store.showRejected ? <Eye size={16} /> : <EyeOff size={16} />}
                  <span className="text-sm font-medium">
                    {store.showRejected ? 'Rejected photos visible' : 'Rejected photos hidden'}
                  </span>
                </div>
                {!store.showRejected && <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main nav bar */}
      <div
        className="flex items-center justify-between gap-4 border-t border-border bg-surface/90 px-4 py-3 shadow-[0_-8px_30px_rgb(0,0,0,0.25)] backdrop-blur-xl"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
      >
        <button
          onClick={() => setShowFilterMenu(!showFilterMenu)}
          className={`flex min-w-[56px] flex-col items-center gap-1 transition-colors ${
            showFilterMenu ? 'text-primary' : 'text-text-muted hover:text-text'
          }`}
        >
          <div className="relative">
            <SlidersHorizontal size={20} />
            {(store.filterRating !== 0 || store.filterColorLabel !== 'all') && (
              <div className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-primary ring-2 ring-surface" />
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">{filterLabel()}</span>
        </button>

        <div className="flex flex-1 items-center justify-center gap-2">
          {selectedCount > 0 ? (
            <button
              onClick={() => setShowExportModal(true)}
              className="accent-gradient flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary/25 transition-transform active:scale-95"
            >
              <Download size={18} />
              <span>Export {selectedCount}</span>
            </button>
          ) : (
            <div className="flex flex-col items-center gap-0.5 text-center leading-tight">
              <span className="tabular text-xs font-semibold text-text">
                {store.filteredPhotos.length === store.photos.length
                  ? `${store.photos.length} photos`
                  : `${store.filteredPhotos.length} of ${store.photos.length} photos`}
              </span>
              <span className="text-[10px] text-text-muted">
                {filterLabel()} · tap a photo to open
              </span>
            </div>
          )}
        </div>

        <div className="flex min-w-[56px] flex-col items-center gap-1">
          {selectedCount > 0 ? (
            <button
              onClick={() => store.clearSelection()}
              className="flex flex-col items-center gap-1 text-red-400 transition-transform active:scale-90"
            >
              <X size={20} />
              <span className="text-[10px] font-medium leading-none">Clear</span>
            </button>
          ) : (
            <button
              onClick={() => store.selectAll()}
              className="flex flex-col items-center gap-1 text-text-muted transition-transform hover:text-text active:scale-90"
            >
              <CheckSquare size={20} />
              <span className="text-[10px] font-medium leading-none">Select All</span>
            </button>
          )}
        </div>
      </div>

      {showExportModal && <ExportModal onClose={() => setShowExportModal(false)} />}
    </div>
  );
};
