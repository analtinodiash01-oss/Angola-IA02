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

// Pedidos por dia, por função
const LIMITS = {
  chat: { guest: 7, free: 15, pro: 150 },
  study: { guest: 0, free: 3, pro: 50 },
  text: { guest: 0, free: 3, pro: 50 },
  art: { guest: 0, free: 10, pro: 500 },
  photo: { guest: 0, free: 0, pro: 10 },
  tts: { guest: 7, free: 30, pro: 500 },
};

function bucketFor(path: string): keyof typeof LIMITS {
  if (path.startsWith('/study/')) return 'study';
  if (path.startsWith('/text/')) return 'text';
  if (path === '/images/generate') return 'art';
  if (path === '/images/photo') return 'photo';
  if (path === '/audio/tts') return 'tts';
  return 'chat';
}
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

// O dia muda à meia-noite de Luanda (UTC+1, sem hora de verão).
const usageId = (key: string) =>
  `${new Date(Date.now() + 3_600_000).toISOString().slice(0, 10)}_${key}`;

// Soma `change` ao contador. Devolve false se o limite já foi atingido.
async function count(id: string, change: 1 | -1, limit = Infinity): Promise<boolean> {
  // Em desenvolvimento conta em memória; em produção, no Firestore.
  if (!isProd) {
    const used = devUsage.get(id) ?? 0;
    if (change > 0 && used >= limit) return false;
    devUsage.set(id, Math.max(0, used + change));
    return true;
  }
  const ref = db.collection('usage').doc(id);
  return db.runTransaction(async (tx) => {
    const used = Number((await tx.get(ref)).data()?.count ?? 0);
    if (change > 0 && used >= limit) return false;
    tx.set(ref, { count: Math.max(0, used + change) });
    return true;
  });
}

// Pedidos com erro são devolvidos antes de a resposta terminar.
function refundOnError(res: Response, id: string) {
  const end = res.end.bind(res) as (...args: unknown[]) => Response;
  res.end = ((...args: unknown[]) => {
    res.end = end as Response['end'];
    if (res.statusCode < 400 && !res.locals.failed) return end(...args);
    count(id, -1)
      .catch((error) => console.error('Falha ao devolver o pedido:', error))
      .finally(() => end(...args));
    return res;
  }) as Response['end'];
}

export async function protectApi(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/health') return next();

  let key: string;
  let tier: 'guest' | 'free' | 'pro' = 'guest';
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
  if (req.path.startsWith('/pro/') || req.path.startsWith('/push/')) return next();

  const bucket = bucketFor(req.path);
  try {
    if (res.locals.user && (await isPro(res.locals.user))) tier = 'pro';
    const limit = LIMITS[bucket][tier];
    if (limit === 0) {
      return res.status(403).json({ error: 'Esta função está disponível no plano Pro.' });
    }
    // A voz dos visitantes já tem uma chave própria (_tts).
    const id = usageId(bucket === 'chat' || (tier === 'guest' && bucket === 'tts') ? key : `${key}_${bucket}`);
    if (!(await count(id, 1, limit))) {
      return res.status(429).json({ error: 'Atingiu o limite diário desta função no seu plano.' });
    }
    refundOnError(res, id);
  } catch (error) {
    console.error('Falha ao verificar o limite de uso:', error);
    return res.status(503).json({ error: 'Serviço temporariamente indisponível.' });
  }
  next();
}
