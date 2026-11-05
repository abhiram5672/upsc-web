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

// Chrome PWA criteria requires an active fetch handler to mint WebAPK on Android
self.addEventListener('fetch', (event) => {
  // Let browser handle requests normally while fulfilling PWA criteria
  return;
});
`

const outPath = path.resolve(__dirname, '../public/firebase-messaging-sw.js')
fs.writeFileSync(outPath, swContent, 'utf8')
console.log('Generated public/firebase-messaging-sw.js successfully')
