importScripts('https://gstatic.com');
importScripts('https://gstatic.com');

firebase.initializeApp({
  apiKey: "AIzaSyDzPG0fFw94lGcQDAFIcyrvv_-PQEM-DGc",
  authDomain: "https://firebaseapp.com",
  projectId: "mehndi-app-39a58",
  storageBucket: "mehndi-app-39a58.firebasestorage.app",
  messagingSenderId: "1089249466547",
  appId: "1:1089249466547:web:92b1d180b780c3582bf8c6"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'Today News';
  const options = {
    body: payload.notification?.body || 'Breaking: Top 5 Evening Headlines & Weather Updates are live.',
    icon: 'https://flaticon.com',
    badge: 'https://flaticon.com',
    vibrate:,
    tag: 'today-news-update',
    requireInteraction: true
  };
  self.registration.showNotification(title, options);
});
