/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';
import { offlineResponse } from './lib/offline-page';

const worker = self as unknown as ServiceWorkerGlobalScope;
const cachePrefix = 'fresh-static-';
const cacheName = `${cachePrefix}${version}`;
// Only build output and shipped public files. Never cache pages or API data.
const assets = new Set([...build, ...files]);

worker.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll([...assets]);
    })(),
  );
  // Keep the normal waiting lifecycle: open editors must not be reloaded.
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name);
      }
      await worker.clients.claim();
    })(),
  );
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== worker.location.origin || request.headers.has('range')) return;
  // Even a direct browser navigation to a private endpoint stays network-only.
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => offlineResponse(worker.navigator.languages)));
    return;
  }

  if (!url.search && assets.has(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(request);
        if (cached) return cached;
        // A browser may evict cache entries. Repair only successful static responses.
        const response = await fetch(request);
        if (response.ok && !response.redirected && response.type === 'basic') {
          await cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      })(),
    );
  }
});
