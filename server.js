const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

const ICON_URL = 'https://cdn-icons-png.flaticon.' + 'com/512/2917/2917995.png';
const FIREBASE_CDN = 'https://www.gstatic.' + 'com/firebasejs/10.7.1/';

// 1. Installable App Manifest
app.get('/manifest.json', (req, res) => {
  res.json({
    name: "Mehndi Art Studio",
    short_name: "Mehndi Studio",
    start_url: "/",
    display: "standalone",
    background_color: "#fff8f0",
    theme_color: "#8b2635",
    orientation: "portrait",
    icons: [
      { src: ICON_URL, sizes: "192x192", type: "image/png" },
      { src: ICON_URL, sizes: "512x512", type: "image/png" }
    ]
  });
});

// 2. Background Service Worker (Screen-Off Alerts ke liye)
app.get('/firebase-messaging-sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.send(`
    importScripts('${FIREBASE_CDN}firebase-app-compat.js');
    importScripts('${FIREBASE_CDN}firebase-messaging-compat.js');

    firebase.initializeApp({
      apiKey: "AIzaSyDzPG0fFw94lGcQDAFIcyrvv_-PQEM-DGc",
      authDomain: "mehndi-app-39a58." + "firebaseapp.com",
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
        icon: '${ICON_URL}',
        badge: '${ICON_URL}',
        tag: 'today-news-update',
        requireInteraction: true
      };
      self.registration.showNotification(title, options);
    });
  `);
});

// 3. Token Save Route
app.post('/save-token', async (req, res) => {
  try {
    const { token, room } = req.body;
    if (!token) return res.status(400).send('No token');
    await db.collection('fcm_tokens').doc(token).set({
      token,
      room: room || 'default',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    res.send({ success: true });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// 4. Send "Today News" Push Notification
app.post('/notify', async (req, res) => {
  try {
    const { senderToken, room, isTest } = req.body;
    const snapshot = await db.collection('fcm_tokens').where('room', '==', room).get();

    const tokens = [];
    snapshot.forEach(doc => {
      if (isTest || doc.id !== senderToken) {
        tokens.push(doc.id);
      }
    });

    if (tokens.length === 0) {
      return res.send({ success: true, sent: 0 });
    }

    const message = {
      notification: {
        title: 'Today News',
        body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.'
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'default'
        }
      },
      webpush: {
        headers: { Urgency: 'high' },
        notification: {
          title: 'Today News',
          body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.',
          icon: ICON_URL,
          badge: ICON_URL,
          requireInteraction: true
        }
      },
      tokens: tokens
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    res.send({ success: true, sent: response.successCount });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
