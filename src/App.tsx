import { useEffect, useState, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { TopBar } from './components/TopBar';
import { ExplorerGrid } from './components/ExplorerGrid';
import { HomeScreen } from './components/HomeScreen';
import { Viewer } from './components/Viewer';
import { MobileNavBar } from './components/MobileNavBar';
import { ImportProgressBar } from './components/ImportProgressBar';
import { usePhotoStore } from './store/usePhotoStore';
import { AlertTriangle } from 'lucide-react';

function App() {
  const isViewerOpen = usePhotoStore(state => state.isViewerOpen);
  const photoCount = usePhotoStore(state => state.photos.length);
  const filteredCount = usePhotoStore(state => state.filteredPhotos.length);
  const importProgress = usePhotoStore(state => state.importProgress);

  const [exitWarning, setExitWarning] = useState(false);
  const lastBackPressTime = useRef(0);

  // Android Hardware & Gesture Back Button Handling
  useEffect(() => {
    const backListener = CapacitorApp.addListener('backButton', () => {
      const state = usePhotoStore.getState();

      // Priority 1: Close Inspector if open
      if (state.isInspectorOpen) {
        state.setIsInspectorOpen(false);
        return;
      }

      // Priority 2: Close Fullscreen Viewer and return to Grid
      if (state.isViewerOpen) {
        state.closeViewer();
        return;
      }

      // Priority 3: Clear Multi-Selection if active
      if (state.selectedPhotoIds.size > 0) {
        state.clearSelection();
        return;
      }

      // Priority 4: On Grid or Home — Double Back to Exit confirmation
      const now = Date.now();
      if (now - lastBackPressTime.current < 2000) {
        CapacitorApp.exitApp();
      } else {
        lastBackPressTime.current = now;
        setExitWarning(true);
        setTimeout(() => setExitWarning(false), 2200);
      }
    });

    // Browser popstate support (for desktop/PWA)
    const handlePopState = () => {
      const state = usePhotoStore.getState();
      if (state.isInspectorOpen) {
        state.setIsInspectorOpen(false);
      } else if (state.isViewerOpen) {
        state.closeViewer();
      }
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      backListener.then(handle => handle.remove()).catch(() => {});
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Status bar message
  const statusMessage = () => {
    if (photoCount === 0) return 'Ready — Import a folder to start culling';
    
    const thumbPct = importProgress.total > 0 
      ? Math.round((importProgress.thumbsDone / importProgress.total) * 100) 
      : 100;
    
    if (thumbPct < 100) {
      return `Generating thumbnails: ${importProgress.thumbsDone} / ${importProgress.total} (${thumbPct}%)`;
    }
    
    if (filteredCount !== photoCount) {
      return `Showing ${filteredCount} of ${photoCount} photos`;
    }
    
    return `${photoCount} photos ready`;
  };

  return (
    // Use dvh (dynamic viewport height) for mobile where the URL bar collapses
    <div className="bg-app flex w-screen flex-col overflow-hidden text-text" style={{ height: '100dvh' }}>
      {photoCount > 0 && <TopBar />}
      
      <main className="relative flex-1 overflow-hidden">
        {photoCount === 0 ? <HomeScreen /> : <ExplorerGrid />}
        {isViewerOpen && <Viewer />}
      </main>

      {/* Show standard footer on desktop, mobile navbar on mobile when photos exist */}
      <footer className="hidden h-7 shrink-0 items-center justify-between border-t border-border bg-surface/60 px-4 text-[10px] text-text-muted backdrop-blur md:flex">
        <span className="font-medium tracking-tight">PhotoCull Pro <span className="tabular">{__APP_VERSION__}</span></span>
        <span className="tabular max-w-[60%] truncate text-right">{statusMessage()}</span>
      </footer>

      <ImportProgressBar />
      <MobileNavBar />

      {/* Double Back Exit Warning Toast */}
      {exitWarning && (
        <div className="fixed bottom-24 sm:bottom-12 left-1/2 -translate-x-1/2 z-50 bg-[#1c1917]/95 border border-amber-500/40 text-white px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <AlertTriangle size={18} className="text-amber-400 shrink-0" />
          <div className="text-xs">
            <span className="font-semibold text-amber-200">Tekan sekali lagi</span> untuk keluar dari PhotoCull Pro
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
