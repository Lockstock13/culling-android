import React from 'react';
import { usePhotoStore } from '../store/usePhotoStore';
import { Loader2, Database, Image as ImageIcon, CheckCircle2 } from 'lucide-react';

export const ImportProgressBar: React.FC = () => {
  const { importProgress } = usePhotoStore();
  
  if (!importProgress.isImporting && importProgress.phase !== 'done') return null;
  if (importProgress.phase === 'done' && importProgress.total === 0) return null;

  const metaPct = importProgress.total > 0 
    ? Math.min(100, Math.round((importProgress.metaDone / importProgress.total) * 100)) 
    : 0;
  
  const thumbPct = importProgress.total > 0 
    ? Math.min(100, Math.round((importProgress.thumbsDone / importProgress.total) * 100)) 
    : 0;

  const isFinished = importProgress.phase === 'done' && thumbPct === 100 && metaPct === 100;

  return (
    <div className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-32px)] max-w-sm transition-all duration-500 ${isFinished ? 'opacity-0 pointer-events-none translate-y-4' : 'opacity-100 translate-y-0'}`}>
      <div className="bg-surface/90 backdrop-blur-md border border-primary/20 rounded-2xl p-4 shadow-2xl shadow-primary/10 ring-1 ring-white/5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-primary/20 flex items-center justify-center">
               {isFinished ? (
                 <CheckCircle2 size={14} className="text-primary" />
               ) : (
                 <Loader2 size={14} className="text-primary animate-spin" />
               )}
            </div>
            <span className="text-xs font-bold text-white tracking-wide">
              {isFinished ? 'Import Finished!' : `Importing ${importProgress.total} Photos...`}
            </span>
          </div>
          <span className="text-[10px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded">
            {Math.round((metaPct + thumbPct) / 2)}%
          </span>
        </div>

        <div className="space-y-3">
          {/* Metadata Progress */}
          <div>
            <div className="flex justify-between text-[10px] text-text-muted mb-1 px-0.5">
              <span className="flex items-center gap-1">
                <Database size={10} /> Reading Metadata
              </span>
              <span>{importProgress.metaDone} / {importProgress.total}</span>
            </div>
            <div className="h-1 bg-background rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-300 ease-out" 
                style={{ width: `${metaPct}%` }}
              />
            </div>
          </div>

          {/* Thumbnail Progress */}
          <div>
            <div className="flex justify-between text-[10px] text-text-muted mb-1 px-0.5">
              <span className="flex items-center gap-1">
                <ImageIcon size={10} /> Generating Previews
              </span>
              <span>{importProgress.thumbsDone} / {importProgress.total}</span>
            </div>
            <div className="h-1 bg-background rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-300 ease-out" 
                style={{ width: `${thumbPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
