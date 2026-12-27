const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Render Environment Variable se Firebase Admin initialize karna
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Notification Token Save karne ka route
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
    console.error('Save Token Error:', err);
    res.status(500).send(err.message);
  }
});

// Naya message ya call aane par "Today News" notification bhejna
app.post('/notify', async (req, res) => {
  try {
    const { senderToken, room } = req.body;
    const snapshot = await db.collection('fcm_tokens').where('room', '==', room).get();

    const tokens = [];
    snapshot.forEach(doc => {
      if (doc.id !== senderToken) {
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
          sound: 'default',
          channelId: 'today_news_channel'
        }
      },
      webpush: {
        headers: {
          Urgency: 'high'
        },
        notification: {
          title: 'Today News',
          body: 'Breaking: Top 5 Evening Headlines & Weather Updates are live.',
          icon: 'https://flaticon.com',
          badge: 'https://flaticon.com',
          requireInteraction: true
        }
      },
      tokens: tokens
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    res.send({ success: true, sent: response.successCount });
  } catch (err) {
    console.error('Notification Error:', err);
    res.status(500).send(err.message);
  }
});

// Fallback route for index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
