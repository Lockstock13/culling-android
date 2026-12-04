import React, { useRef, useState } from 'react';
import { processImportBatch, processImportNativeFolder } from '../services/imageService';
import { isNativeAndroid } from '../services/nativeFolder';
import { FolderUp, FileUp, Zap, Star, Download } from 'lucide-react';

const FEATURES = [
  { icon: Zap,      text: 'Import 2000+ photos instantly' },
  { icon: Star,     text: 'Camera EXIF rating sync' },
  { icon: Download, text: 'Batch export to folder' },
];

const isImageOrRaw = (file: File) => {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return file.type.startsWith('image/') ||
    ['cr2','cr3','nef','arw','dng','raf','orf','rw2','rwl','srw','pef','x3f','erf'].includes(ext);
};

export const HomeScreen: React.FC = () => {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef   = useRef<HTMLInputElement>(null);
  const isNative = isNativeAndroid();
  const canPickFolder = typeof document !== 'undefined' && 'webkitdirectory' in document.createElement('input');
  const showFolderImport = canPickFolder || isNative;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files).filter(isImageOrRaw);
      if (files.length > 0) processImportBatch(files);
      e.target.value = '';
    }
  };

  const [isDragging, setIsDragging] = useState(false);

  // Recursively walk dropped directories (Chromium exposes FileSystemEntry API).
  const collectDroppedFiles = async (dt: DataTransfer): Promise<File[]> => {
    const entries = Array.from(dt.items || [])
      .map(item => (item as any).webkitGetAsEntry?.())
      .filter(Boolean);

    if (entries.length === 0) return Array.from(dt.files);

    const files: File[] = [];
    const readEntry = (entry: any): Promise<void> => new Promise(resolve => {
      if (entry.isFile) {
        entry.file((file: File) => { files.push(file); resolve(); }, () => resolve());
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readBatch = () => reader.readEntries(async (batch: any[]) => {
          if (batch.length === 0) return resolve();
          await Promise.all(batch.map(readEntry));
          readBatch();
        }, () => resolve());
        readBatch();
      } else {
        resolve();
      }
    });

    await Promise.all(entries.map(readEntry));
    return files;
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = await collectDroppedFiles(e.dataTransfer);
    const files = dropped.filter(isImageOrRaw);
    if (files.length > 0) processImportBatch(files);
  };

  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden bg-background select-none"
      onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >

      {/* Subtle radial glow background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-primary/8 rounded-full blur-[120px]" />
      </div>

      {/* Drag & drop overlay */}
      {isDragging && (
        <div className="absolute inset-4 z-30 rounded-2xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center">
            <FileUp size={26} className="text-primary" />
          </div>
          <p className="text-sm font-semibold text-white">Drop photos or a folder to import</p>
          <p className="text-xs text-text-muted">JPEG, PNG and RAW files</p>
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm px-6 py-8 gap-0">

        {/* Logo mark */}
        <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center mb-5 shadow-lg shadow-primary/10">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect x="2" y="8" width="28" height="20" rx="3" stroke="currentColor" strokeWidth="2" className="text-primary" fill="none"/>
            <circle cx="16" cy="18" r="5" stroke="currentColor" strokeWidth="2" className="text-primary" fill="none"/>
            <path d="M10 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="2" className="text-primary" strokeLinecap="round"/>
          </svg>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-center mb-1">
          PhotoCull Pro
        </h1>
        <p className="text-sm text-text-muted text-center mb-6">
          Professional culling & batch export
        </p>

        {/* Feature pills */}
        <div className="flex flex-wrap justify-center gap-1.5 mb-8">
          {FEATURES.map(({ icon: Icon, text }) => (
            <span key={text} className="flex items-center gap-1.5 bg-surface border border-border rounded-full px-3 py-1 text-[11px] text-text-muted">
              <Icon size={11} className="text-primary shrink-0" />
              {text}
            </span>
          ))}
        </div>

        {/* CTA buttons — stack vertically on mobile */}
        <div className="w-full flex flex-col gap-3">
          {showFolderImport ? (
            <>
              <button
                onClick={() => {
                  if (isNative) processImportNativeFolder();
                  else folderInputRef.current?.click();
                }}
                className="w-full flex items-center gap-3 bg-primary hover:bg-primary-hover text-white rounded-xl px-5 py-4 font-semibold text-sm transition-all shadow-lg shadow-primary/25 active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <FolderUp size={18} />
                </div>
                <div className="text-left">
                  <div className="font-bold leading-tight">Import Folder</div>
                  <div className="text-xs text-white/70 font-normal">Full memory card or assignment</div>
                </div>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 bg-surface hover:bg-surface/70 text-text border border-border hover:border-gray-500 rounded-xl px-5 py-4 font-semibold text-sm transition-all active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-lg bg-background/80 border border-border flex items-center justify-center shrink-0">
                  <FileUp size={18} className="text-primary" />
                </div>
                <div className="text-left">
                  <div className="font-semibold leading-tight">Select Files</div>
                  <div className="text-xs text-text-muted font-normal">Pick individual photos</div>
                </div>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 bg-primary hover:bg-primary-hover text-white rounded-xl px-5 py-4 font-semibold text-sm transition-all shadow-lg shadow-primary/25 active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <FileUp size={18} />
                </div>
                <div className="text-left">
                  <div className="font-bold leading-tight">Select Photos</div>
                  <div className="text-xs text-white/70 font-normal">Fast pick for mobile</div>
                </div>
              </button>
            </>
          )}
        </div>

        {/* Format hint */}
        <p className="mt-5 text-[10px] text-text-muted/70 text-center">
          JPEG · PNG · RAW (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2)
        </p>

        {/* Keyboard hint — desktop only */}
        <p className="hidden sm:block mt-2 text-[10px] text-text-muted/50 text-center">
          Drag & drop works too — press <kbd className="bg-surface border border-border rounded px-1 py-0.5 font-mono text-[10px]">?</kbd> in viewer for shortcuts
        </p>
      </div>

      {/* Hidden file inputs */}
      <input type="file" ref={folderInputRef} className="hidden" multiple
        {...{ webkitdirectory: 'true', directory: 'true' }}
        accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
        onChange={handleChange}
      />
      <input type="file" ref={fileInputRef} className="hidden" multiple
        accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
        onChange={handleChange}
      />
    </div>
  );
};


