import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { DeveloperPage } from './pages/DeveloperPage.tsx';
import { markSWOfflineReady } from './services/offlineCacheService';
import './index.css';

// Register PWA Service Worker with automatic background updates
registerSW({
  immediate: true,
  onOfflineReady() {
    markSWOfflineReady(true);
  },
  onRegisteredSW(_swUrl, registration) {
    if (registration?.active) {
      markSWOfflineReady(true);
    }
  },
});

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<App />} />
      <Route path="/developer" element={<DeveloperPage />} />
      <Route path="*" element={<App />} />
    </Routes>
  </BrowserRouter>
);
