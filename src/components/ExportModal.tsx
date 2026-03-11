import React, { useState } from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { ExportSettings } from '../types';
import { supportsFileSystemAccess, supportsWebShare, extractFileNumber } from '../services/exportService';
import { runExport } from '../services/exportProcessor';
import { Download, X, Folder, Share2, FolderOpen } from 'lucide-react';

const RENAME_MODES: { value: ExportSettings['renameMode']; label: string; desc: string; hasPrefix: boolean }[] = [
  { value: 'original',   label: 'Original Name',    desc: 'IMG_7823.jpg',         hasPrefix: false },
  { value: 'filenumber', label: 'Custom + Cam #',   desc: 'TUGAS7823.jpg',        hasPrefix: true  },
  { value: 'sequence',   label: 'Original + Seq',   desc: 'IMG_7823_0001.jpg',    hasPrefix: false },
  { value: 'custom',     label: 'Custom Prefix',    desc: 'TUGAS_001.jpg',        hasPrefix: true  },
  { value: 'date',       label: 'Date + Seq',       desc: '20240412_0001.jpg',    hasPrefix: false },
  { value: 'camera',     label: 'Camera + Seq',     desc: 'Canon_EOS_R5_001.jpg', hasPrefix: false },
];

export const ExportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const store = usePhotoStore();

  const [settings, setSettings] = useState<ExportSettings>({
    folderName: '',
    renameMode: 'filenumber',
    renamePrefix: '',
    qualityLevel: 85,
    resolution: 2000,
    includeCaption: false,
    captionText: '',
  });

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [selectedDirName, setSelectedDirName] = useState<string | null>(null);

  const selectedPhotos = store.photos.filter(p => store.selectedPhotoIds.has(p.id));
  const sampleName = (selectedPhotos[0]?.name || 'IMG_7823') + '.jpg';

  const hasFolderPicker = supportsFileSystemAccess();
  const hasShare = supportsWebShare();

  // Live filename preview (inline, no imports)
  const sampleOutput = (() => {
    const lastDot = sampleName.lastIndexOf('.');
    const ext = lastDot > -1 ? sampleName.substring(lastDot + 1) : 'jpg';
    const baseName = lastDot > -1 ? sampleName.substring(0, lastDot) : sampleName;

    switch (settings.renameMode) {
      case 'original': return sampleName;
      case 'filenumber': {
        const num = extractFileNumber(sampleName);
        return `${settings.renamePrefix || ''}${num}.${ext}`;
      }
      case 'sequence': return `${baseName}_${String(1).padStart(4, '0')}.${ext}`;
      case 'custom': {
        let name = settings.renamePrefix || baseName;
        const m = name.match(/#+/);
        if (m) name = name.replace(m[0], String(1).padStart(m[0].length, '0'));
        return name ? `${name}.${ext}` : sampleName;
      }
      case 'date': { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}_0001.${ext}`; }
      case 'camera': return `Canon_EOS_R5_0001.${ext}`;
      default: return sampleName;
    }
  })();

  const selectedMode = RENAME_MODES.find(m => m.value === settings.renameMode);

  // ── CRITICAL: showDirectoryPicker RIGHT on click (user gesture) ──────────
  // Must be called BEFORE any async work, or browser blocks it.
  const handleFolderExport = async () => {
    if (!hasFolderPicker) {
      await handleShareExport();
      return;
    }
    let dirHandle: FileSystemDirectoryHandle;
    try {
      // @ts-ignore — File System Access API
      dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      setSelectedDirName((dirHandle as any).name);
    } catch (e: any) {
      if (e?.name === 'AbortError') return; // User cancelled
      console.error('Directory picker failed:', e);
      return;
    }

    setIsExporting(true);
    setProgress({ current: 0, total: selectedPhotos.length });
    try {
      await runExport(
        selectedPhotos,
        settings,
        (c: number, t: number) => setProgress({ current: c, total: t }),
        'folder',
        dirHandle,
      );
      setIsExporting(false);
      onClose();
    } catch (e) {
      console.error(e);
      setIsExporting(false);
    }
  };

  const handleShareExport = async () => {
    setIsExporting(true);
    setProgress({ current: 0, total: selectedPhotos.length });
    try {
      await runExport(
        selectedPhotos,
        settings,
        (c: number, t: number) => setProgress({ current: c, total: t }),
        'share',
      );
      setIsExporting(false);
      onClose();
    } catch (e: any) {
      if (e?.name !== 'AbortError') console.error(e);
      setIsExporting(false);
    }
  };

  const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-surface text-text w-full sm:max-w-[500px] rounded-t-2xl sm:rounded-xl shadow-2xl border border-border flex flex-col max-h-[94vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Download size={17} className="text-primary" />
              Export {selectedPhotos.length} Photos
            </h2>
            <p className="text-[11px] text-text-muted mt-0.5">Set up output, then pick where to save</p>
          </div>
          <button onClick={onClose} disabled={isExporting} className="p-2 hover:bg-white/10 rounded-full transition-colors text-text-muted hover:text-text">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

          {/* Step 1 — Subfolder */}
          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-bold text-text-muted uppercase tracking-widest mb-2">
              <Folder size={11} />
              New Subfolder <span className="font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={settings.folderName}
              onChange={(e) => setSettings({ ...settings, folderName: e.target.value })}
              className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors placeholder:text-text-muted/50"
              placeholder="e.g. Assignment_April_12"
              disabled={isExporting}
            />
            <p className="mt-1 text-[10px] text-text-muted">
              Created inside the folder you pick. Leave empty to export directly into chosen folder.
            </p>
          </div>

          {/* Step 2 — Rename */}
          <div>
            <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-2 block">Rename</label>
            <div className="grid grid-cols-3 gap-1.5">
              {RENAME_MODES.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setSettings({ ...settings, renameMode: opt.value })}
                  disabled={isExporting}
                  title={opt.desc}
                  className={`text-left text-xs px-2.5 py-2 rounded-lg border transition-all leading-tight ${
                    settings.renameMode === opt.value
                      ? 'bg-primary/20 border-primary text-primary font-semibold'
                      : 'bg-background border-border text-text-muted hover:border-gray-500 hover:text-text'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Prefix input — only shown for modes that need it */}
            {selectedMode?.hasPrefix && (
              <div className="mt-2">
                <input
                  type="text"
                  value={settings.renamePrefix}
                  onChange={(e) => setSettings({ ...settings, renamePrefix: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors"
                  placeholder={
                    settings.renameMode === 'filenumber'
                      ? 'Custom prefix, e.g. "TUGAS" → TUGAS7823.jpg'
                      : 'e.g. TUGAS_### → TUGAS_001, TUGAS_002...'
                  }
                  disabled={isExporting}
                />
                {settings.renameMode === 'filenumber' && (
                  <p className="mt-1 text-[10px] text-text-muted">
                    Your prefix is appended directly with the camera's file number. Leave blank to keep just the number.
                  </p>
                )}
              </div>
            )}

            {/* Live preview */}
            <div className="mt-2 flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-2">
              <span className="text-[10px] text-text-muted shrink-0">Preview:</span>
              <span className="text-xs font-mono text-primary truncate">{sampleOutput}</span>
            </div>
          </div>

          {/* Step 3 — Quality */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-1.5 block">Resolution</label>
              <select
                value={settings.resolution}
                onChange={(e) => setSettings({ ...settings, resolution: e.target.value === 'original' ? 'original' : parseInt(e.target.value) as any })}
                className="w-full bg-background border border-border rounded-lg px-2.5 py-2 text-sm outline-none focus:border-primary"
                disabled={isExporting}
              >
                <option value="original">Original</option>
                <option value={4000}>4000px</option>
                <option value={3000}>3000px</option>
                <option value={2000}>2000px ✓</option>
                <option value={1600}>1600px</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-1.5 block">Quality</label>
              <select
                value={settings.qualityLevel}
                onChange={(e) => setSettings({ ...settings, qualityLevel: parseInt(e.target.value) as any })}
                className="w-full bg-background border border-border rounded-lg px-2.5 py-2 text-sm outline-none focus:border-primary"
                disabled={isExporting}
              >
                <option value={100}>100% Max</option>
                <option value={90}>90%</option>
                <option value={85}>85% Pro ✓</option>
                <option value={80}>80%</option>
                <option value={70}>70%</option>
              </select>
            </div>
          </div>

          {/* Caption */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.includeCaption}
              onChange={(e) => setSettings({ ...settings, includeCaption: e.target.checked })}
              disabled={isExporting}
            />
            <span className="text-sm text-text-muted">Include sidecar caption (.txt)</span>
          </label>
          {settings.includeCaption && (
            <textarea
              value={settings.captionText}
              onChange={(e) => setSettings({ ...settings, captionText: e.target.value })}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-primary h-16 resize-none"
              placeholder="Caption / journalistic notes..."
              disabled={isExporting}
            />
          )}

          {/* Progress */}
          {isExporting && (
            <div>
              <div className="flex justify-between text-xs text-text-muted mb-1.5">
                <span>Exporting {progress.current} / {selectedPhotos.length}...</span>
                <span className="font-mono">{progressPct}%</span>
              </div>
              <div className="h-2 w-full bg-background rounded-full overflow-hidden border border-border">
                <div className="h-full bg-primary transition-all duration-200 rounded-full" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="px-5 py-4 border-t border-border shrink-0 space-y-2">

          {/* Primary: folder picker */}
          <button
            onClick={handleFolderExport}
            disabled={isExporting || selectedPhotos.length === 0}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold bg-primary text-white hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FolderOpen size={16} />
            {hasFolderPicker
              ? (selectedDirName ? `Save to "${selectedDirName}"…` : `Pick Folder & Save (${selectedPhotos.length})`)
              : `Download ${selectedPhotos.length} files`}
          </button>

          {/* Secondary: share */}
          {hasShare && (
            <button
              onClick={handleShareExport}
              disabled={isExporting || selectedPhotos.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-border text-text-muted hover:text-text hover:border-gray-500 transition-colors disabled:opacity-40"
            >
              <Share2 size={15} />
              Share / Social Media
            </button>
          )}

          <button onClick={onClose} disabled={isExporting} className="w-full py-1.5 text-xs text-text-muted hover:text-text transition-colors">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
