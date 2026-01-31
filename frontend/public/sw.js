/**
 * Service Worker for ArthSetu PWA
 *
 * Caching strategy:
 * - App shell: Cache first, network fallback
 * - API requests: Network first, cache fallback
 * - Static assets: Cache first
 */

const CACHE_NAME = 'arthsetu-v1';
const STATIC_CACHE = 'arthsetu-static-v1';

// Assets to cache immediately
const PRECACHE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
];

// Install event - precache static assets
self.addEventListener('install', (event) => {
    console.log('[SW] Install');
    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) => {
            console.log('[SW] Precaching app shell');
            return cache.addAll(PRECACHE_ASSETS);
        })
    );
    // Activate immediately
    self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('[SW] Activate');
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((name) => name !== CACHE_NAME && name !== STATIC_CACHE)
                    .map((name) => {
                        console.log('[SW] Deleting old cache:', name);
                        return caches.delete(name);
                    })
            );
        })
    );
    // Take control immediately
    self.clients.claim();
});

// Fetch event - caching strategy
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== 'GET') return;

    // Skip WebSocket upgrades
    if (url.protocol === 'ws:' || url.protocol === 'wss:') return;

    // API requests - network first
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/health/')) {
        event.respondWith(networkFirst(request));
        return;
    }

    // Static assets - cache first
    if (
        url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|woff2|ico)$/) ||
        url.pathname === '/' ||
        url.pathname.endsWith('.html')
    ) {
        event.respondWith(cacheFirst(request));
        return;
    }

    // Default - network first
    event.respondWith(networkFirst(request));
});

/**
 * Cache first strategy
 */
async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) {
        return cached;
    }

    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        // Return offline fallback if available
        return caches.match('/');
    }
}

/**
 * Network first strategy
 */
async function networkFirst(request) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) {
            return cached;
        }
        // Return error response for API calls
        return new Response(
            JSON.stringify({ error: 'Offline', detail: 'No cached data available' }),
            {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }
}
