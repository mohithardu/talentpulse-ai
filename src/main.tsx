import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register network-only scope override & evict stale portfolio SW cache entries for /talentpulse-ai/
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.map(async (key) => {
              const cache = await caches.open(key);
              const requests = await cache.keys();
              await Promise.all(
                requests
                  .filter((req) => req.url.includes('/talentpulse-ai'))
                  .map((req) => cache.delete(req))
              );
            })
          )
        )
        .catch(() => {});
    }
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
