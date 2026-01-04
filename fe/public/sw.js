// Basic Service Worker for PWA
self.addEventListener('install', (event) => {
    console.log('Service Worker installed');
});

self.addEventListener('fetch', (event) => {
    // Pass-through for now, can be extended for offline support
});
