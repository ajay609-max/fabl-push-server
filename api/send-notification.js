const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
    databaseURL: 'https://fabl-e837a-default-rtdb.firebaseio.com',
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { toUsername, fromUsername, messageText } = req.body;

    if (!toUsername || !fromUsername) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    // Recipient ka FCM token Firebase se fetch karo
    const snapshot = await admin.database()
      .ref('users/' + toUsername + '/fcmToken')
      .once('value');

    const fcmToken = snapshot.val();

    if (!fcmToken) {
      return res.status(404).json({ error: 'Recipient token not found' });
    }

    // Push bhejo
    await admin.messaging().send({
      token: fcmToken,
      notification: {
        title: 'Fast Blink',
        body: fromUsername + ' sent you a blink',
      },
      data: {
        sender: fromUsername,
        text: messageText || '',
      },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
