import { create } from 'zustand';
import { Photo } from '../types';
import { saveRatingEntry } from '../services/ratingCache';

interface ImportProgress {
  total: number;
  metaDone: number;
  thumbsDone: number;
  isImporting: boolean;
  phase: 'idle' | 'scanning' | 'metadata' | 'thumbnails' | 'done';
}

interface PhotoState {
  photos: Photo[];
  filteredPhotos: Photo[];
  selectedPhotoIds: Set<string>;
  
  // Viewer state
  isViewerOpen: boolean;
  currentPhotoIndex: number;
  
  // Filters and Sort
  sortBy: 'date' | 'name' | 'rating';
  sortDirection: 'asc' | 'desc';
  // 0=all, 1-5=min stars, -1=unrated only, -2=rejected only
  filterRating: number;
  showRejected: boolean;

  // Live import progress
  importProgress: ImportProgress;
  
  // Actions
  setPhotos: (photos: Photo[]) => void;
  updatePhoto: (id: string, updates: Partial<Photo>) => void;
  toggleSelection: (id: string) => void;
  selectAll: () => void;
  clearSelection: () => void;
  
  setSortBy: (sortBy: 'date' | 'name' | 'rating') => void;
  setSortDirection: (direction: 'asc' | 'desc') => void;
  setFilterRating: (rating: number) => void;
  setShowRejected: (show: boolean) => void;
  startImport: (total: number) => void;
  finishImport: () => void;
  incrementMetaDone: () => void;
  incrementThumbsDone: () => void;
  
  openViewer: (index: number) => void;
  closeViewer: () => void;
  setPhotoIndex: (index: number) => void;
  nextPhoto: () => void;
  prevPhoto: () => void;
}

const applySortAndFilter = (photos: Photo[], filterRating: number, showRejected: boolean, sortBy: string, sortDirection: string) => {
  let result = [...photos];
  
  if (filterRating === -2) {
    // Rejected only
    result = result.filter(p => p.rejected);
  } else if (filterRating === -1) {
    // Unrated only (not rejected, rating === 0)
    result = result.filter(p => !p.rejected && p.rating === 0);
  } else if (filterRating > 0) {
    // BUG FIX: was === now >=, so "4+ Stars" shows 4 AND 5
    result = result.filter(p => !p.rejected && p.rating >= filterRating);
  } else {
    // All: optionally hide rejected
    if (!showRejected) {
      result = result.filter(p => !p.rejected);
    }
  }
  
  result.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortBy === 'rating') {
      comparison = (a.rating || 0) - (b.rating || 0);
    } else if (sortBy === 'date') {
      comparison = (a.dateTaken || 0) - (b.dateTaken || 0);
    }
    return sortDirection === 'asc' ? comparison : -comparison;
  });
  
  return result;
};

export const usePhotoStore = create<PhotoState>((set) => ({
  photos: [],
  filteredPhotos: [],
  selectedPhotoIds: new Set<string>(),
  
  isViewerOpen: false,
  currentPhotoIndex: 0,
  
  sortBy: 'name',
  sortDirection: 'asc',
  filterRating: 0,
  showRejected: true,
  importProgress: { total: 0, metaDone: 0, thumbsDone: 0, isImporting: false, phase: 'idle' },
  
  setPhotos: (photos) => set((state) => {
    const filteredPhotos = applySortAndFilter(photos, state.filterRating, state.showRejected, state.sortBy, state.sortDirection);
    return { 
      photos, 
      filteredPhotos,
      importProgress: { ...state.importProgress, total: photos.length },
    };
  }),
  
  updatePhoto: (id, updates) => set((state) => {
    const photos = state.photos.map(p => p.id === id ? { ...p, ...updates } : p);
    const isSortOrFilterAffected = updates.rating !== undefined || updates.dateTaken !== undefined || updates.name !== undefined || updates.rejected !== undefined;
    
    // ✅ Persist rating/rejected to localStorage so it survives page close
    if (updates.rating !== undefined || updates.rejected !== undefined) {
      const original = state.photos.find(p => p.id === id);
      if (original) {
        const rating = updates.rating !== undefined ? updates.rating : original.rating;
        const rejected = updates.rejected !== undefined ? updates.rejected : original.rejected;
        // Call outside set() to avoid blocking the reducer
        setTimeout(() => saveRatingEntry(id, rating, rejected), 0);
      }
    }

    let filteredPhotos: Photo[];
    if (isSortOrFilterAffected) {
       filteredPhotos = applySortAndFilter(photos, state.filterRating, state.showRejected, state.sortBy, state.sortDirection);
    } else {
       filteredPhotos = state.filteredPhotos.map(p => p.id === id ? { ...p, ...updates } : p);
    }
    
    return { photos, filteredPhotos };
  }),
  
  toggleSelection: (id) => set((state) => {
    const newSelected = new Set(state.selectedPhotoIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    return { selectedPhotoIds: newSelected };
  }),
  
  selectAll: () => set((state) => ({ selectedPhotoIds: new Set(state.filteredPhotos.map(p => p.id)) })),
  
  clearSelection: () => set({ selectedPhotoIds: new Set() }),
  
  setSortBy: (sortBy) => set((state) => ({ 
    sortBy, 
    filteredPhotos: applySortAndFilter(state.photos, state.filterRating, state.showRejected, sortBy, state.sortDirection) 
  })),
  
  setSortDirection: (sortDirection) => set((state) => ({ 
    sortDirection, 
    filteredPhotos: applySortAndFilter(state.photos, state.filterRating, state.showRejected, state.sortBy, sortDirection) 
  })),
  
  setFilterRating: (filterRating) => set((state) => ({ 
    filterRating, 
    filteredPhotos: applySortAndFilter(state.photos, filterRating, state.showRejected, state.sortBy, state.sortDirection),
    currentPhotoIndex: 0,
  })),

  setShowRejected: (show) => set((state) => ({
    showRejected: show,
    filteredPhotos: applySortAndFilter(state.photos, state.filterRating, show, state.sortBy, state.sortDirection),
    currentPhotoIndex: 0,
  })),

  startImport: (total) => set(() => ({
    importProgress: { total, metaDone: 0, thumbsDone: 0, isImporting: true, phase: 'scanning' },
    selectedPhotoIds: new Set(),
  })),

  finishImport: () => set((state) => ({
    importProgress: { ...state.importProgress, isImporting: false, phase: 'done' },
  })),

  incrementMetaDone: () => set((state) => ({
    importProgress: { 
      ...state.importProgress, 
      metaDone: state.importProgress.metaDone + 1,
      phase: 'metadata',
    },
  })),

  incrementThumbsDone: () => set((state) => ({
    importProgress: { 
      ...state.importProgress, 
      thumbsDone: state.importProgress.thumbsDone + 1,
      phase: 'thumbnails',
    },
  })),
  
  openViewer: (index) => set({ isViewerOpen: true, currentPhotoIndex: index }),
  
  closeViewer: () => set({ isViewerOpen: false }),
  
  setPhotoIndex: (index) => set({ currentPhotoIndex: index, isViewerOpen: true }),
  
  nextPhoto: () => set((state) => {
    if (state.currentPhotoIndex < state.filteredPhotos.length - 1) {
      return { currentPhotoIndex: state.currentPhotoIndex + 1 };
    }
    return state;
  }),
  
  prevPhoto: () => set((state) => {
    if (state.currentPhotoIndex > 0) {
      return { currentPhotoIndex: state.currentPhotoIndex - 1 };
    }
    return state;
  }),
}));
