import { TopBar } from './components/TopBar';
import { ExplorerGrid } from './components/ExplorerGrid';
import { HomeScreen } from './components/HomeScreen';
import { Viewer } from './components/Viewer';
import { usePhotoStore } from './store/usePhotoStore';

function App() {
  const isViewerOpen = usePhotoStore(state => state.isViewerOpen);
  const photoCount = usePhotoStore(state => state.photos.length);
  const filteredCount = usePhotoStore(state => state.filteredPhotos.length);
  const importProgress = usePhotoStore(state => state.importProgress);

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
    <div className="w-screen flex flex-col bg-background text-text overflow-hidden" style={{ height: '100dvh' }}>
      <TopBar />
      
      <main className="flex-1 relative overflow-hidden">
        {photoCount === 0 ? <HomeScreen /> : <ExplorerGrid />}
        {isViewerOpen && <Viewer />}
      </main>

      <footer className="shrink-0 h-6 bg-surface border-t border-border flex items-center px-4 text-[10px] text-text-muted justify-between">
        <span>PhotoCull Pro 1.0</span>
        <span className="truncate max-w-[60%] text-right">{statusMessage()}</span>
      </footer>
    </div>
  );
}

export default App;
