/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs')
const path = require('path')
const dotenv = require('dotenv')

// Load .env.local if present
const envLocalPath = path.resolve(__dirname, '../.env.local')
if (fs.existsSync(envLocalPath)) {
  const envConfig = dotenv.parse(fs.readFileSync(envLocalPath))
  for (const k in envConfig) {
    if (!process.env[k]) {
      process.env[k] = envConfig[k]
    }
  }
}

function cleanVal(val) {
  if (!val) return ''
  return val.trim().replace(/^["']|["'],?$/g, '').replace(/,$/, '').trim()
}

const config = {
  apiKey: cleanVal(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  projectId: cleanVal(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  messagingSenderId: cleanVal(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanVal(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
}

const swContent = `/* eslint-disable no-undef */
// Firebase Messaging Service Worker
// Inlined with public web config values only

importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

const firebaseConfig = ${JSON.stringify(config, null, 2)};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notificationTitle =
    payload?.notification?.title ||
    payload?.data?.title ||
    'revizora';

  const notificationOptions = {
    body:
      payload?.notification?.body ||
      payload?.data?.body ||
      'You have a new update.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: {
      url: payload?.data?.url || '/revise',
      ...payload?.data,
    },
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Standard Web Push handler (for web-push VAPID payload)
self.addEventListener('push', (event) => {
  let data = {
    title: 'revizora',
    body: 'You have a new study update!',
    action_route: '/revise',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      data.body = event.data.text() || data.body;
    }
  }

  const title = data.title || 'revizora';
  const options = {
    body: data.body || 'You have a new alert.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: {
      url: data.action_route || data.url || '/revise',
    },
    requireInteraction: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  const isTimerTag = event.notification?.tag === 'revizora-timer';
  let targetUrl = event.notification?.data?.url || (isTimerTag ? '/focus' : '/revise');

  if (isTimerTag) {
    if (event.action === 'pause') {
      targetUrl = '/focus?timer=pause';
    } else if (event.action === 'stop') {
      targetUrl = '/focus?timer=stop';
      event.notification.close();
    } else if (event.action === 'resume') {
      targetUrl = '/focus?timer=resume';
    }
  } else {
    event.notification.close();
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

const CACHE_NAME = 'revizora-static-v2';

// Specific icon and manifest URLs to cache
const STATIC_ASSETS_TO_CACHE = [
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/apple-icon.png',
  '/icon.png',
  '/favicon.ico',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS_TO_CACHE).catch(() => {}))
  );
});

// Delete old caches on activate so a new deploy isn't served from stale files
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch listener: only caches icon and manifest files
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Page navigations: always go to network first, show nothing cached for logged-in pages
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(
          '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline - revizora</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0B1220;color:#fff;text-align:center;"><div style="padding:20px;"><h2>You are offline</h2><p>Please check your internet connection to continue.</p></div></body></html>',
          {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }
        );
      })
    );
    return;
  }

  const url = new URL(event.request.url);

  // Never cache HTML pages, Next.js chunks (/_next/), or API / Supabase requests
  if (
    url.pathname.startsWith('/_next/') ||
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('supabase.co') ||
    url.pathname.startsWith('/rest') ||
    url.pathname.startsWith('/auth')
  ) {
    return;
  }

  // Only cache the app's icon and manifest files
  if (STATIC_ASSETS_TO_CACHE.includes(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // All other GET requests pass straight through to the network without caching
});
`

const outPath = path.resolve(__dirname, '../public/firebase-messaging-sw.js')
fs.writeFileSync(outPath, swContent, 'utf8')
console.log('Generated public/firebase-messaging-sw.js successfully')
