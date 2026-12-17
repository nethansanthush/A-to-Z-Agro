// A to Z Agro — Safe, Versioned Service Worker
// Strictly leaves APIs, Supabase requests, auth, uploads, and HTML navigations untouched.

const CACHE_VERSION = 'v1';
const STATIC_CACHE = `atoz-agro-static-${CACHE_VERSION}`;

const SAFE_BRAND_ASSETS = [
  '/manifest.json',
  '/assets/logo.jpg',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => Promise.allSettled(SAFE_BRAND_ASSETS.map((url) => cache.add(url))))
      .finally(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('atoz-agro-') && key !== STATIC_CACHE)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isSafeStaticAsset(pathname) {
  if (pathname === '/manifest.json') return true;
  if (pathname.startsWith('/icons/')) return true;
  if (pathname.startsWith('/assets/') && /\.(?:png|jpg|jpeg|svg|webp|ico)$/i.test(pathname)) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept writes, auth submissions, uploads, or non-GET requests
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never intercept cross-origin traffic (Supabase, CDN fonts, external videos)
  if (url.origin !== self.location.origin) return;

  // Never intercept APIs, uploaded files, admin panel, producer portal, or page navigations
  if (
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/portal')
  ) {
    return;
  }

  // Only handle static branding/icon/manifest assets (network-first with cache fallback)
  if (!isSafeStaticAsset(url.pathname)) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkRes) => {
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          const clone = networkRes.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(request))
  );
});
