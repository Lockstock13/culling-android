import { describe, expect, it } from 'vitest';
import { applySortAndFilter } from './photoFilters';
import type { Photo } from '../types';

const photo = (over: Partial<Photo>): Photo => ({
  id: over.id ?? 'p',
  file: {} as File,
  name: over.name ?? 'p',
  path: over.path ?? 'p.jpg',
  size: 0,
  lastModified: 0,
  rating: over.rating ?? 0,
  selected: false,
  rejected: over.rejected ?? false,
  colorLabel: over.colorLabel ?? null,
  dateTaken: over.dateTaken,
});

const photos = [
  photo({ id: 'a', name: 'a', rating: 5, colorLabel: 'green' }),
  photo({ id: 'b', name: 'b', rating: 3, colorLabel: 'red' }),
  photo({ id: 'c', name: 'c', rating: 0 }),
  photo({ id: 'd', name: 'd', rating: 4, rejected: true }),
];

describe('applySortAndFilter', () => {
  it('treats the rating filter as a minimum', () => {
    const result = applySortAndFilter(photos, 3, 'all', true, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['a', 'b']);
  });

  it('excludes rejected photos from positive rating filters', () => {
    const result = applySortAndFilter(photos, 4, 'all', true, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['a']);
  });

  it('can show only unrated photos', () => {
    const result = applySortAndFilter(photos, -1, 'all', true, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['c']);
  });

  it('can show only rejected photos', () => {
    const result = applySortAndFilter(photos, -2, 'all', true, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['d']);
  });

  it('filters by colour label', () => {
    const result = applySortAndFilter(photos, 0, 'green', true, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['a']);
  });

  it('sorts by rating descending', () => {
    const result = applySortAndFilter(photos, 0, 'all', true, 'rating', 'desc');
    expect(result.map(p => p.id)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('hides rejected photos when requested', () => {
    const result = applySortAndFilter(photos, 0, 'all', false, 'name', 'asc');
    expect(result.map(p => p.id)).toEqual(['a', 'b', 'c']);
  });
});
