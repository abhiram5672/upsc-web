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
    'UPSC Study Tracker';

  const notificationOptions = {
    body:
      payload?.notification?.body ||
      payload?.data?.body ||
      'You have a new update.',
    icon: '/icon.svg',
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
