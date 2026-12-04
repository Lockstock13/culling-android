import React, { useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { 
  SlidersHorizontal, CheckSquare, Download, X, 
  ArrowDownAZ, ArrowUpZA, Eye, EyeOff
} from 'lucide-react';
import { ExportModal } from './ExportModal';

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
    <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40">
      {/* Filter/Sort Menu (Slide-up) */}
      {showFilterMenu && (
        <div className="absolute bottom-full left-0 right-0 mb-2 px-4 animate-in slide-in-from-bottom-5 duration-200">
          <div className="bg-surface border border-border rounded-2xl shadow-2xl p-4 overflow-y-auto max-h-[70dvh]">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">Sort & Filter</span>
              <button onClick={() => setShowFilterMenu(false)} className="p-1 hover:bg-white/5 rounded-full transition-colors">
                <X size={18} className="text-text-muted" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Sort Section */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-text-muted font-medium ml-1">Sort By</label>
                  <div className="flex gap-1">
                    <select 
                      className="flex-1 bg-background border border-border rounded-xl px-3 py-2 text-xs outline-none text-text appearance-none"
                      value={store.sortBy}
                      onChange={(e) => store.setSortBy(e.target.value as any)}
                    >
                      <option value="name">Name</option>
                      <option value="date">Date</option>
                      <option value="rating">Rating</option>
                    </select>
                    <button 
                      onClick={toggleSortDirection}
                      className="aspect-square flex items-center justify-center bg-background border border-border rounded-xl px-2 text-text-muted"
                    >
                      {store.sortDirection === 'asc' ? <ArrowDownAZ size={16} /> : <ArrowUpZA size={16} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] text-text-muted font-medium ml-1">Rating</label>
                  <select 
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs outline-none text-text appearance-none"
                    value={store.filterRating}
                    onChange={(e) => store.setFilterRating(Number(e.target.value))}
                  >
                    <option value="0">All Ratings</option>
                    <option value="1">1 Star</option>
                    <option value="2">2 Stars</option>
                    <option value="3">3 Stars</option>
                    <option value="4">4 Stars</option>
                    <option value="5">5 Stars</option>
                    <option value="-1">Unrated</option>
                    <option value="-2">Rejected</option>
                  </select>
                </div>
              </div>

              {/* Bridge Color Label Section */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-text-muted font-medium ml-1">Color Label (Bridge)</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {[
                    { id: 'all', label: 'All', bg: 'bg-zinc-700' },
                    { id: 'red', label: 'Red', bg: 'bg-red-500' },
                    { id: 'yellow', label: 'Yel', bg: 'bg-yellow-500' },
                    { id: 'green', label: 'Grn', bg: 'bg-green-500' },
                    { id: 'blue', label: 'Blu', bg: 'bg-blue-500' },
                    { id: 'purple', label: 'Pur', bg: 'bg-purple-500' },
                  ].map(c => {
                    const active = store.filterColorLabel === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => store.setFilterColorLabel(c.id as any)}
                        className={`flex flex-col items-center py-2 rounded-xl border text-[10px] font-medium transition-all ${
                          active ? 'border-primary bg-primary/20 text-white' : 'border-border bg-background text-zinc-400'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${c.bg} mb-1`} />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggle Rejects */}
              <button
                onClick={() => store.setShowRejected(!store.showRejected)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${
                  store.showRejected 
                    ? 'border-border text-text-muted' 
                    : 'border-red-500/40 bg-red-500/10 text-red-500'
                }`}
              >
                <div className="flex items-center gap-2">
                  {store.showRejected ? <Eye size={16} /> : <EyeOff size={16} />}
                  <span className="text-sm font-medium">
                    {store.showRejected ? 'Rejected photos visible' : 'Rejected photos hidden'}
                  </span>
                </div>
                {!store.showRejected && <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Nav Bar */}
      <div 
        className="bg-surface/90 backdrop-blur-xl border-t border-border px-4 py-3 flex items-center justify-between gap-4 shadow-[0_-8px_30px_rgb(0,0,0,0.12)]"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)'
        }}
      >
        
        {/* Left: Filter Toggle */}
        <button
          onClick={() => setShowFilterMenu(!showFilterMenu)}
          className={`flex flex-col items-center gap-1 min-w-[56px] transition-colors ${
            showFilterMenu ? 'text-primary' : 'text-text-muted hover:text-text'
          }`}
        >
          <div className="relative">
            <SlidersHorizontal size={20} />
            {(store.filterRating !== 0 || !store.showRejected) && (
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full ring-2 ring-surface" />
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">{filterLabel()}</span>
        </button>

        {/* Center: Primary Actions */}
        <div className="flex-1 flex items-center justify-center gap-2">
          {selectedCount > 0 ? (
            <button
              onClick={() => setShowExportModal(true)}
              className="flex-1 flex items-center justify-center gap-2 bg-primary text-white rounded-full py-3 px-6 font-bold text-sm shadow-lg shadow-primary/25 active:scale-95 transition-all"
            >
              <Download size={18} />
              <span>Export {selectedCount}</span>
            </button>
          ) : (
             <div className="flex flex-col items-center gap-0.5 text-center leading-tight">
               <span className="text-xs font-semibold text-text">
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

        {/* Right: Select All / Clear */}
        <div className="flex flex-col items-center gap-1 min-w-[56px]">
          {selectedCount > 0 ? (
            <button 
              onClick={() => store.clearSelection()}
              className="flex flex-col items-center gap-1 text-red-400 active:scale-90 transition-transform"
            >
              <X size={20} />
              <span className="text-[10px] font-medium leading-none">Clear</span>
            </button>
          ) : (
            <button 
              onClick={() => store.selectAll()}
              className="flex flex-col items-center gap-1 text-text-muted hover:text-text active:scale-90 transition-transform"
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
