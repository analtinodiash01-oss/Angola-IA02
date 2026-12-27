import { createHash } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { isPro } from './pro.ts';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

// Fora do Google Cloud, a chave de serviço vem de uma variável de ambiente.
const account = process.env.FIREBASE_SERVICE_ACCOUNT;
const app = initializeApp({
  projectId: firebaseConfig.projectId,
  ...(account ? { credential: cert(JSON.parse(account)) } : {}),
});
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const isProd = process.env.NODE_ENV === 'production';

// Pedidos por dia
const DAILY_LIMITS = { guest: 7, free: 30, pro: 500 };
const PER_MINUTE = 15;
// Rotas que um visitante sem sessão pode usar (relativas a /api)
const GUEST_PATHS = new Set(['/assistant/stream', '/assistant/chat', '/audio/tts']);

const minuteHits = new Map<string, { count: number; reset: number }>();
const devUsage = new Map<string, number>();

function tooFast(key: string): boolean {
  const now = Date.now();
  if (minuteHits.size > 10000) {
    for (const [k, v] of minuteHits) if (v.reset < now) minuteHits.delete(k);
  }
  const hit = minuteHits.get(key);
  if (!hit || hit.reset < now) {
    minuteHits.set(key, { count: 1, reset: now + 60_000 });
    return false;
  }
  return ++hit.count > PER_MINUTE;
}

// Devolve false se o limite diário já foi atingido.
async function consume(key: string, limit: number): Promise<boolean> {
  const id = `${new Date().toISOString().slice(0, 10)}_${key}`;
  // Em desenvolvimento conta em memória; em produção, no Firestore.
  if (!isProd) {
    const used = devUsage.get(id) ?? 0;
    if (used >= limit) return false;
    devUsage.set(id, used + 1);
    return true;
  }
  const ref = db.collection('usage').doc(id);
  return db.runTransaction(async (tx) => {
    const used = Number((await tx.get(ref)).data()?.count ?? 0);
    if (used >= limit) return false;
    tx.set(ref, { count: used + 1 });
    return true;
  });
}

export async function protectApi(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/health') return next();

  let key: string;
  let tier: keyof typeof DAILY_LIMITS = 'guest';
  const header = req.headers.authorization;

  if (header?.startsWith('Bearer ')) {
    try {
      const token = await getAuth(app).verifyIdToken(header.slice(7));
      key = `u_${token.uid}`;
      res.locals.user = token;
      tier = 'free';
    } catch {
      return res.status(401).json({ error: 'Sessão inválida. Inicie sessão novamente.' });
    }
  } else {
    if (!GUEST_PATHS.has(req.path)) {
      return res.status(401).json({ error: 'Inicie sessão para usar esta função.' });
    }
    const ipHash = createHash('sha256').update(req.ip ?? '').digest('hex').slice(0, 32);
    key = `g_${ipHash}${req.path === '/audio/tts' ? '_tts' : ''}`;
  }

  if (tooFast(key)) {
    return res.status(429).json({ error: 'Muitos pedidos seguidos. Aguarde um minuto.' });
  }

  // As rotas do plano Pro não gastam o limite diário.
  if (req.path.startsWith('/pro/')) return next();

  try {
    if (res.locals.user && (await isPro(res.locals.user.uid))) tier = 'pro';
    if (!(await consume(key, DAILY_LIMITS[tier]))) {
      return res.status(429).json({ error: 'Atingiu o limite diário do seu plano.' });
    }
  } catch (error) {
    console.error('Falha ao verificar o limite de uso:', error);
    return res.status(503).json({ error: 'Serviço temporariamente indisponível.' });
  }
  next();
}
