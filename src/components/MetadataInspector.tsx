import React from 'react';
import { Photo } from '../types';
import { usePhotoStore } from '../store/usePhotoStore';
import { X, Camera, Sliders, FileText, Tag, Star, XSquare, Download } from 'lucide-react';

interface MetadataInspectorProps {
  photo: Photo;
  onClose: () => void;
}

const BRIDGE_LABELS = [
  { key: 'red', name: 'Select', color: 'bg-red-500 hover:bg-red-600', text: 'text-red-400', border: 'border-red-500' },
  { key: 'yellow', name: 'Second', color: 'bg-yellow-500 hover:bg-yellow-600', text: 'text-yellow-400', border: 'border-yellow-500' },
  { key: 'green', name: 'Approved', color: 'bg-green-500 hover:bg-green-600', text: 'text-green-400', border: 'border-green-500' },
  { key: 'blue', name: 'Review', color: 'bg-blue-500 hover:bg-blue-600', text: 'text-blue-400', border: 'border-blue-500' },
  { key: 'purple', name: 'To Do', color: 'bg-purple-500 hover:bg-purple-600', text: 'text-purple-400', border: 'border-purple-500' },
] as const;

export const MetadataInspector: React.FC<MetadataInspectorProps> = ({ photo, onClose }) => {
  const store = usePhotoStore();

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes <= 0) return 'Unknown size';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
  };

  const formatShutter = (seconds?: number) => {
    if (!seconds || !Number.isFinite(seconds)) return '—';
    if (seconds >= 1) return `${seconds.toFixed(1)}s`;
    const denom = Math.round(1 / seconds);
    return denom > 0 ? `1/${denom}s` : '—';
  };

  const formatAperture = (value?: number) => {
    if (!value || !Number.isFinite(value)) return '—';
    return `f/${value.toFixed(1)}`;
  };

  const formatDate = (epoch?: number) => {
    if (!epoch) return '—';
    return new Date(epoch).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'medium',
    });
  };

  const handleSetLabel = (label: 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null) => {
    store.updatePhoto(photo.id, { colorLabel: photo.colorLabel === label ? null : label });
  };

  // Generate Adobe XMP Sidecar file
  const exportXmpSidecar = () => {
    const xmpContent = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
    xmp:Rating="${photo.rating || 0}"
    xmp:Label="${photo.colorLabel || ''}"
    photoshop:DateCreated="${photo.dateTaken ? new Date(photo.dateTaken).toISOString() : ''}">
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

    const blob = new Blob([xmpContent], { type: 'application/rdf+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${photo.name}.xmp`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div 
      className="fixed inset-y-0 right-0 w-full sm:w-96 bg-[#18181b]/95 backdrop-blur-2xl border-l border-[#27272a] z-50 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200 select-none"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#27272a]">
        <div className="flex items-center gap-2">
          <Sliders size={16} className="text-primary" />
          <h2 className="text-sm font-bold text-white tracking-wide">Adobe Bridge Inspector</h2>
        </div>
        <button 
          onClick={onClose} 
          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 scrollbar-hide text-xs">
        
        {/* Simulated RGB Histogram */}
        <div className="bg-[#121214] border border-[#27272a] rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Histogram</span>
            <span className="text-[10px] text-zinc-500 font-mono">RGB Channel</span>
          </div>
          <div className="h-16 w-full relative flex items-end gap-1 px-1 overflow-hidden rounded bg-black/40">
            <svg className="w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path d="M0,40 Q15,10 30,25 T60,15 T85,30 L100,40 Z" fill="rgba(239, 68, 68, 0.3)" />
              <path d="M0,40 Q20,20 40,15 T70,20 T90,25 L100,40 Z" fill="rgba(34, 197, 94, 0.3)" />
              <path d="M0,40 Q25,30 50,10 T80,18 T95,35 L100,40 Z" fill="rgba(59, 130, 246, 0.3)" />
              <path d="M0,40 Q20,15 45,12 T75,16 T100,40 Z" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
            </svg>
          </div>
        </div>

        {/* Bridge Color Labels */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Tag size={12} /> Color Labels (Bridge 6–9)
            </span>
            {photo.colorLabel && (
              <button 
                onClick={() => handleSetLabel(null)} 
                className="text-[10px] text-zinc-400 hover:text-red-400 transition-colors"
              >
                Clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {BRIDGE_LABELS.map(lbl => {
              const active = photo.colorLabel === lbl.key;
              return (
                <button
                  key={lbl.key}
                  onClick={() => handleSetLabel(lbl.key)}
                  className={`flex flex-col items-center py-2 px-1 rounded-lg border transition-all ${
                    active 
                      ? `${lbl.border} bg-white/10 ring-2 ring-white/20 shadow-lg` 
                      : 'border-zinc-800 bg-[#121214] hover:bg-zinc-800/60'
                  }`}
                  title={`${lbl.name} (${lbl.key})`}
                >
                  <span className={`w-3 h-3 rounded-full ${lbl.color} mb-1`} />
                  <span className={`text-[9px] font-medium truncate w-full text-center ${active ? lbl.text : 'text-zinc-400'}`}>
                    {lbl.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Star Rating */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Star size={12} /> Rating & Status (1–5, X)
          </span>
          <div className="flex items-center justify-between bg-[#121214] border border-[#27272a] rounded-xl px-3 py-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => store.updatePhoto(photo.id, { rating: star === photo.rating ? 0 : star, rejected: false })}
                  className={`p-1 hover:scale-125 transition-transform ${photo.rating >= star ? 'text-yellow-400' : 'text-zinc-600 hover:text-zinc-400'}`}
                >
                  <Star size={18} fill={photo.rating >= star ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
            <button
              onClick={() => store.updatePhoto(photo.id, { rating: 0, rejected: !photo.rejected })}
              className={`p-1.5 rounded-lg border transition-colors ${
                photo.rejected 
                  ? 'border-red-500/50 bg-red-500/20 text-red-400' 
                  : 'border-zinc-800 text-zinc-500 hover:text-red-400 hover:bg-zinc-800'
              }`}
              title="Reject"
            >
              <XSquare size={16} />
            </button>
          </div>
        </div>

        {/* Camera & Lens */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Camera size={12} /> Camera & Optical Data
          </span>
          <div className="bg-[#121214] border border-[#27272a] rounded-xl divide-y divide-[#27272a]">
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">Camera</span>
              <span className="text-white font-medium text-right truncate max-w-[60%]">{photo.cameraModel || 'Unknown Camera'}</span>
            </div>
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">Lens</span>
              <span className="text-white font-medium text-right truncate max-w-[60%]">{photo.lensModel || 'Standard Lens'}</span>
            </div>
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">Focal Length</span>
              <span className="text-white font-medium">{photo.focalLength ? `${photo.focalLength} mm` : '—'}</span>
            </div>
          </div>
        </div>

        {/* Exposure Settings */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Sliders size={12} /> Exposure Settings
          </span>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#121214] border border-[#27272a] rounded-xl p-2.5 text-center">
              <div className="text-[10px] text-zinc-500">Shutter</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5">{formatShutter(photo.shutterSpeed)}</div>
            </div>
            <div className="bg-[#121214] border border-[#27272a] rounded-xl p-2.5 text-center">
              <div className="text-[10px] text-zinc-500">Aperture</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5">{formatAperture(photo.aperture)}</div>
            </div>
            <div className="bg-[#121214] border border-[#27272a] rounded-xl p-2.5 text-center">
              <div className="text-[10px] text-zinc-500">ISO</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5">{photo.iso ? `ISO ${photo.iso}` : '—'}</div>
            </div>
          </div>
        </div>

        {/* File & Storage */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <FileText size={12} /> File Properties
          </span>
          <div className="bg-[#121214] border border-[#27272a] rounded-xl divide-y divide-[#27272a]">
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">File Name</span>
              <span className="text-white font-mono font-medium truncate max-w-[65%]" title={photo.name}>{photo.name}</span>
            </div>
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">File Size</span>
              <span className="text-white font-mono font-medium">{formatFileSize(photo.size)}</span>
            </div>
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">Capture Date</span>
              <span className="text-white font-medium text-right">{formatDate(photo.dateTaken || photo.lastModified)}</span>
            </div>
            <div className="flex justify-between p-2.5">
              <span className="text-zinc-400">RAW Pair</span>
              <span className={`font-mono text-[11px] font-bold ${photo.rawFile ? 'text-primary' : 'text-zinc-500'}`}>
                {photo.rawFile ? 'RAW + JPEG' : 'Single Media'}
              </span>
            </div>
          </div>
        </div>

        {/* Adobe XMP Sidecar Export */}
        <div className="pt-2">
          <button
            onClick={exportXmpSidecar}
            className="w-full flex items-center justify-center gap-2 bg-[#27272a] hover:bg-[#3f3f46] text-white py-2.5 px-4 rounded-xl font-medium transition-all shadow-md active:scale-98"
          >
            <Download size={15} />
            <span>Export XMP Sidecar (.xmp)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
