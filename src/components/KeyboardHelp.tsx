import React from 'react';
import { Keyboard } from 'lucide-react';

interface KeyboardHelpProps {
  onClose: () => void;
}

const shortcuts = [
  { keys: ['←', '→'], label: 'Previous / Next photo' },
  { keys: ['1', '–', '5'], label: 'Star rating (1–5)' },
  { keys: ['6', '–', '9'], label: 'Bridge Color Labels (Red, Yel, Grn, Blu)' },
  { keys: ['0'], label: 'Clear rating & label' },
  { keys: ['X'], label: 'Mark as rejected' },
  { keys: ['I'], label: 'Toggle Metadata Inspector' },
  { keys: ['G', 'Esc'], label: 'Return to grid' },
  { keys: ['F'], label: 'Toggle fullscreen' },
  { keys: ['Space'], label: 'Quick zoom toggle' },
  { keys: ['?'], label: 'Show this help' },
];

const mobileGestures = [
  { action: '1:1 Swipe', label: 'Fluid photo carousel (with inertia)' },
  { action: 'Long press', label: 'Select a photo in the grid' },
  { action: 'Flick Up ↑', label: 'Assign 5 Stars' },
  { action: 'Flick Down ↓', label: 'Dismiss viewer, back to grid' },
  { action: 'Double Tap', label: 'Focal Zoom to Tap Point' },
  { action: 'Pinch', label: 'Continuous optical zoom' },
  { action: 'Tap Center', label: 'Toggle UI / Immersive mode' },
];

export const KeyboardHelp: React.FC<KeyboardHelpProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <Keyboard size={17} className="text-primary" />
          <span className="font-semibold text-sm">Keyboard Shortcuts</span>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Keyboard shortcuts */}
          <div className="space-y-2">
            {shortcuts.map((s) => (
              <div key={s.label} className="flex items-center justify-between gap-3">
                <span className="text-xs text-text-muted">{s.label}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {s.keys.map((k, i) => (
                    <React.Fragment key={i}>
                      <kbd className="text-[10px] font-mono bg-background border border-border rounded px-1.5 py-0.5 text-text shadow-sm">
                        {k}
                      </kbd>
                      {i < s.keys.length - 1 && <span className="text-text-muted text-[10px]">/</span>}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Mobile gestures */}
          <div className="border-t border-border pt-3">
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-2">Mobile Gestures</p>
            <div className="space-y-1.5">
              {mobileGestures.map((g) => (
                <div key={g.label} className="flex items-center justify-between gap-3">
                  <span className="text-xs text-text-muted">{g.label}</span>
                  <span className="text-[10px] bg-background border border-border rounded px-2 py-0.5 text-text shrink-0">{g.action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 pb-4">
          <button
            onClick={onClose}
            className="w-full py-2 text-xs text-text-muted hover:text-text border border-border rounded-lg transition-colors hover:bg-white/5"
          >
            Close (or press ?)
          </button>
        </div>
      </div>
    </div>
  );
};
