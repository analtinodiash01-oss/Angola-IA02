import { Router } from 'express';
import * as webpush from 'web-push';
import { getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const db = () => getFirestore(firebaseConfig.firestoreDatabaseId);

// As chaves das notificações são criadas uma vez e guardadas no Firestore.
async function vapid(): Promise<{ publicKey: string; privateKey: string }> {
  const ref = db().collection('serverConfig').doc('vapid');
  return db().runTransaction(async (tx) => {
    const saved = (await tx.get(ref)).data();
    if (saved) return saved as { publicKey: string; privateKey: string };
    const keys = webpush.generateVAPIDKeys();
    tx.set(ref, keys);
    return keys;
  });
}

export async function notify(email: string, title: string, body: string) {
  try {
    const subs = await db().collection('pushSubs').where('email', '==', email).limit(10).get();
    if (subs.empty) return;
    const keys = await vapid();
    await Promise.all(
      subs.docs.map((doc) =>
        webpush
          .sendNotification(doc.data().subscription, JSON.stringify({ title, body }), {
            vapidDetails: { subject: 'mailto:analtinodiash01@gmail.com', ...keys },
          })
          .catch((error) => {
            if (error.statusCode === 404 || error.statusCode === 410) return doc.ref.delete();
            console.error('Notificação falhou:', error.statusCode);
          })
      )
    );
  } catch (error) {
    console.error('Notificação falhou:', error);
  }
}

export const pushRouter = Router();

pushRouter.get('/key', async (_req, res) => {
  try {
    res.json({ key: (await vapid()).publicKey });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Notificações indisponíveis.' });
  }
});

pushRouter.post('/subscribe', async (req, res) => {
  const { user } = res.locals;
  const subscription = req.body?.subscription;
  if (!String(subscription?.endpoint ?? '').startsWith('https://')) {
    return res.status(400).json({ error: 'Subscrição inválida.' });
  }
  try {
    const id = Buffer.from(subscription.endpoint).toString('base64url').slice(-200);
    await db().collection('pushSubs').doc(id).set({ email: user.email ?? '', subscription });
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Notificações indisponíveis.' });
  }
});
