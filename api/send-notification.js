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
    const { idToken, toUsername, type, content, mediaUrl } = req.body;

    if (!idToken || !toUsername) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    // Verify karo ki request genuinely logged-in user se aayi hai
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch (e) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    const senderUid = decodedToken.uid;

    // UID se real username nikalo (client se bheja hua fromUsername ab trust nahi karenge)
    const usernameSnap = await admin.database()
      .ref('uidToUsername/' + senderUid)
      .once('value');
    const fromUsername = usernameSnap.val();

    if (!fromUsername) {
      return res.status(403).json({ error: 'Sender not recognized' });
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
      data: {
        sender: fromUsername,
        type: type || 'text',
        text: content || '',
        mediaUrl: mediaUrl || '',
      },
      android: {
        priority: 'high',
      },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
