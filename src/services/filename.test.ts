import { describe, expect, it } from 'vitest';
import { extractFileNumber, generateFilename } from './filename';
import type { ExportSettings } from '../types';

const settings = (over: Partial<ExportSettings> = {}): ExportSettings => ({
  folderName: '',
  renameMode: 'original',
  renamePrefix: '',
  qualityLevel: 90,
  resolution: 'original',
  includeCaption: false,
  captionText: '',
  ...over,
});

describe('extractFileNumber', () => {
  it('takes the trailing camera number', () => {
    expect(extractFileNumber('IMG_7823.jpg')).toBe('7823');
    expect(extractFileNumber('DSC04521.CR2')).toBe('04521');
    expect(extractFileNumber('P1000123.JPG')).toBe('1000123');
  });

  it('falls back to the basename when there is no number', () => {
    expect(extractFileNumber('holiday.jpg')).toBe('holiday');
  });
});

describe('generateFilename', () => {
  it('keeps the original name', () => {
    expect(generateFilename(settings({ renameMode: 'original' }), 0, 'IMG_0001.jpg')).toBe('IMG_0001.jpg');
  });

  it('prepends the prefix to the camera number', () => {
    expect(
      generateFilename(settings({ renameMode: 'filenumber', renamePrefix: 'BEBAS' }), 0, 'IMG_7823.jpg'),
    ).toBe('BEBAS7823.jpg');
  });

  it('pads sequence numbers', () => {
    expect(generateFilename(settings({ renameMode: 'sequence' }), 41, 'IMG_0001.jpg')).toBe('IMG_0001_0042.jpg');
  });

  it('expands hashes in custom names', () => {
    expect(
      generateFilename(settings({ renameMode: 'custom', renamePrefix: 'wedding_###' }), 6, 'IMG_0001.jpg'),
    ).toBe('wedding_007.jpg');
  });

  it('builds a date-based name', () => {
    const date = new Date(2026, 11, 4, 10, 0, 0).getTime();
    expect(generateFilename(settings({ renameMode: 'date' }), 2, 'IMG_0001.jpg', date)).toBe('20261204_0003.jpg');
  });

  it('sanitises the camera model', () => {
    expect(
      generateFilename(settings({ renameMode: 'camera' }), 0, 'IMG_0001.jpg', undefined, 'Canon EOS R5'),
    ).toBe('Canon_EOS_R5_0001.jpg');
  });
});
