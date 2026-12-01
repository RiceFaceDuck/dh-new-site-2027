/* global __APP_BUILD_ID__ */
import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { get, set, del } from 'idb-keyval'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import App from './App'
import './index.css'
import { ErrorBoundary } from './components/ErrorBoundary'
import { registerSW } from 'virtual:pwa-register'

const APP_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';

// Detect hard/normal browser refresh (F5 / Reload button)
const isPageReload = (() => {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return false;
  try {
    const navEntries = performance.getEntriesByType?.('navigation');
    if (Array.isArray(navEntries) && navEntries.length > 0) {
      return navEntries[0].type === 'reload';
    }
    return performance.navigation?.type === 1;
  } catch {
    return false;
  }
})();

// 🔄 Auto-Refresh PWA when a new version is deployed (0 Firestore Reads — checks sw.js on Hosting)
if (typeof window !== 'undefined' && import.meta.env.PROD) {
  let swRegistration = null;
  let isReloading = false;

  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration || null;
      if (!swRegistration) return;
      // Check immediately on page load / F5 reload
      swRegistration.update().catch(() => {});
      // Check for new version every 5 minutes
      setInterval(() => {
        swRegistration?.update().catch(() => {});
      }, 5 * 60 * 1000);
      // Also check whenever staff returns to the tab
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          swRegistration?.update().catch(() => {});
        }
      });
    },
    onNeedRefresh() {
      updateSW(true);
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (isReloading) return;
      isReloading = true;
      window.location.reload();
    });
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
      staleTime: 1000 * 60 * 5, // 5 minutes cache
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

const indexedDBPersister = createAsyncStoragePersister({
  storage: {
    getItem: async (key) => await get(key),
    setItem: async (key, value) => await set(key, value),
    removeItem: async (key) => await del(key),
  },
})


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PersistQueryClientProvider 
      client={queryClient}
      persistOptions={{
        persister: indexedDBPersister,
        buster: APP_BUILD_ID,
      }}
      onSuccess={() => {
        if (isPageReload) {
          queryClient.invalidateQueries({ refetchType: 'active' });
        }
      }}
    >
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
      <ReactQueryDevtools initialIsOpen={false} />
    </PersistQueryClientProvider>
  </React.StrictMode>
)