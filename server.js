const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

const ICON = 'https://cdn-icons-png.flaticon.' + 'com/512/2917/2917995.png';
const CDN = 'https://www.gstatic.' + 'com/firebasejs/10.7.1/';

app.get('/manifest.json', (req, res) => {
  res.json({
    name: "Mehndi Art Studio",
    short_name: "Mehndi Studio",
    start_url: "/",
    display: "standalone",
    background_color: "#fff8f0",
    theme_color: "#8b2635",
    icons: [{ src: ICON, sizes: "512x512", type: "image/png" }]
  });
});

app.get('/firebase-messaging-sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.send(`
    importScripts('${CDN}firebase-app-compat.js');
    importScripts('${CDN}firebase-messaging-compat.js');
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
      const title = payload.data?.title || payload.notification?.title || 'Today News';
      const body = payload.data?.body || payload.notification?.body || 'Breaking: Top 5 Evening Headlines & Weather Updates are live.';
      self.registration.showNotification(title, {
        body: body,
        icon: '${ICON}',
        badge: '${ICON}',
        tag: 'news-' + Date.now(),
        renotify: true,
        requireInteraction: true
      });
    });
  `);
});

app.post('/save-token', async (req, res) => {
  try {
    const { token, room, userId } = req.body;
    if (!token) return res.status(400).json({ error: 'No token' });
    await db.collection('fcm_tokens').doc(userId).set({
      token,
      room,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/notify', async (req, res) => {
  try {
    const { senderToken, room, isTest } = req.body;
    const snap = await db.collection('fcm_tokens').where('room', '==', room).get();
    const tokens = [];
    snap.forEach(d => {
      const t = d.data().token;
      if (t && (isTest || t !== senderToken)) tokens.push(t);
    });
    if (!tokens.length) return res.json({ success: true, sent: 0, info: 'No tokens saved in DB' });

    const response = await admin.messaging().sendEachForMulticast({
      data: {
        title: 'Today News',
        body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.'
      },
      notification: {
        title: 'Today News',
        body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.'
      },
      android: {
        priority: 'high',
        ttl: 86400000,
        notification: { sound: 'default', priority: 'max' }
      },
      webpush: {
        headers: { Urgency: 'high', TTL: '86400' },
        notification: {
          title: 'Today News',
          body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.',
          icon: ICON,
          badge: ICON,
          renotify: true,
          requireInteraction: true
        }
      },
      tokens
    });

    const errDetails = response.responses.filter(r => !r.success).map(r => r.error?.message).join(', ');
    res.json({ success: true, sent: response.successCount, failed: response.failureCount, error: errDetails });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(process.env.PORT || 3000);
