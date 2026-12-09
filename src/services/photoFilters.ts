import { Photo } from '../types';

/**
 * Pure filter/sort pipeline used by the store. Kept separate so it can be
 * unit-tested without pulling in the native bridge or Zustand.
 */
export const applySortAndFilter = (
  photos: Photo[],
  filterRating: number,
  filterColorLabel: string,
  showRejected: boolean,
  sortBy: string,
  sortDirection: string,
): Photo[] => {
  let result = [...photos];

  // 1. Rating filter
  if (filterRating === -2) {
    result = result.filter(p => p.rejected);
  } else if (filterRating === -1) {
    result = result.filter(p => !p.rejected && p.rating === 0);
  } else if (filterRating > 0) {
    // Exact star match: "3 Stars" shows only photos rated exactly 3.
    result = result.filter(p => !p.rejected && p.rating === filterRating);
  } else {
    if (!showRejected) {
      result = result.filter(p => !p.rejected);
    }
  }

  // 2. Color Label filter (Adobe Bridge standard)
  if (filterColorLabel && filterColorLabel !== 'all') {
    if (filterColorLabel === 'none') {
      result = result.filter(p => !p.colorLabel);
    } else {
      result = result.filter(p => p.colorLabel === filterColorLabel);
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
