/* eslint-disable no-undef */
// Firebase Messaging Service Worker
// Inlined with public web config values only

importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

const firebaseConfig = {
  "apiKey": "AIzaSyDG3Fovs7MXb08xL6kKvLeanWjJEq1Avnk",
  "projectId": "study-tracker-90c47",
  "messagingSenderId": "810249072642",
  "appId": "1:810249072642:web:e2a538d35429d17418371b"
};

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
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/revise';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

// Network-first fetch listener for PWA installability
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // Don't cache API or Supabase requests
  if (
    url.pathname.startsWith('/api') ||
    url.hostname.includes('supabase.co') ||
    url.pathname.startsWith('/rest') ||
    url.pathname.startsWith('/auth')
  ) {
    return;
  }

  // Pass requests straight to the network (network first)
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});
