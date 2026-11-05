// Service Worker for Web Push Notifications
// File: public/sw.js

self.addEventListener('push', function (event) {
  let data = {
    title: 'revizora',
    body: 'You have a new study update!',
    action_route: '/',
  }

  if (event.data) {
    try {
      const parsed = event.data.json()
      data = { ...data, ...parsed }
    } catch {
      data.body = event.data.text() || data.body
    }
  }

  const title = data.title || 'revizora'
  const options = {
    body: data.body || 'You have a new alert.',
    icon: '/icon-192x192.png',
    badge: '/icon-192x192.png',
    data: {
      url: data.action_route || '/',
    },
    requireInteraction: true,
    vibrate: [200, 100, 200],
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  const targetUrl = event.notification?.data?.url || '/'

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i]
          if (client.url && 'focus' in client) {
            if ('navigate' in client) {
              client.navigate(targetUrl)
            }
            return client.focus()
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl)
        }
      })
  )
})

// Chrome PWA criteria requires an active fetch handler to mint WebAPK on Android
self.addEventListener('fetch', function (event) {
  // Let browser handle requests normally while fulfilling PWA criteria
  return
})
