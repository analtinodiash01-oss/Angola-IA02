import { Router } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import { notify } from './push.ts';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

export const ADMIN_EMAIL = 'analtinodiash01@gmail.com';
const PRO_DAYS = 30;
const isProd = process.env.NODE_ENV === 'production';

export interface ProRecord {
  uid: string;
  email: string;
  name: string;
  whatsapp: string;
  method: string;
  status: 'pendente' | 'aprovado' | 'recusado';
  requestedAt: string;
  until: string;
}

// Em desenvolvimento fica em memória; em produção, no Firestore.
const memory = new Map<string, ProRecord>();
const collection = () =>
  getFirestore(firebaseConfig.firestoreDatabaseId).collection('proAccounts');

async function getRecord(uid: string): Promise<ProRecord | undefined> {
  if (!isProd) return memory.get(uid);
  return (await collection().doc(uid).get()).data() as ProRecord | undefined;
}

async function saveRecord(record: ProRecord) {
  if (!isProd) return void memory.set(record.uid, record);
  await collection().doc(record.uid).set(record);
}

async function allRecords(): Promise<ProRecord[]> {
  if (!isProd) return [...memory.values()];
  return (await collection().limit(500).get()).docs.map((d) => d.data() as ProRecord);
}

interface Account {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

const isAdmin = (user: Account) =>
  user.email === ADMIN_EMAIL && user.email_verified === true;

export async function isPro(user: Account): Promise<boolean> {
  if (isAdmin(user)) return true;
  const record = await getRecord(user.uid);
  return Boolean(record?.until && record.until > new Date().toISOString());
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export const proRouter = Router();

proRouter.get('/me', async (_req, res) => {
  const { user } = res.locals;
  try {
    const record = await getRecord(user.uid);
    res.json({
      isAdmin: isAdmin(user),
      isPro: await isPro(user),
      status: record?.status ?? null,
      until: record?.until ?? '',
    });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Serviço temporariamente indisponível.' });
  }
});

proRouter.post('/request', async (req, res) => {
  const { user } = res.locals;
  const name = text(req.body?.name, 80);
  const whatsapp = text(req.body?.whatsapp, 25);
  const method = req.body?.method === 'PayPal' ? 'PayPal' : 'Multicaixa Express';
  if (!name || !/^[0-9+\s]{9,25}$/.test(whatsapp)) {
    return res.status(400).json({ error: 'Escreva o nome e um número de WhatsApp válido.' });
  }
  try {
    const old = await getRecord(user.uid);
    await saveRecord({
      uid: user.uid,
      email: user.email ?? '',
      name,
      whatsapp,
      method,
      status: 'pendente',
      requestedAt: new Date().toISOString(),
      until: old?.until ?? '',
    });
    await notify(ADMIN_EMAIL, 'Novo pedido Pro', `${name} enviou um pedido.`);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Não foi possível guardar o pedido.' });
  }
});

proRouter.use('/admin', (_req, res, next) => {
  const { user } = res.locals;
  if (user.email !== ADMIN_EMAIL || user.email_verified !== true) {
    return res.status(403).json({ error: 'Apenas o administrador.' });
  }
  next();
});

proRouter.get('/admin/list', async (_req, res) => {
  try {
    const list = await allRecords();
    list.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
    res.json({ list });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Não foi possível ler os pedidos.' });
  }
});

proRouter.post('/admin/decide', async (req, res) => {
  try {
    const record = await getRecord(text(req.body?.uid, 128) || '-');
    if (!record) return res.status(404).json({ error: 'Pedido não encontrado.' });
    if (req.body?.approve === true) {
      // Se ainda estiver activo, soma 30 dias ao fim do plano actual.
      const now = new Date().toISOString();
      const start = new Date(record.until > now ? record.until : now);
      start.setDate(start.getDate() + PRO_DAYS);
      record.status = 'aprovado';
      record.until = start.toISOString();
    } else {
      record.status = 'recusado';
    }
    await saveRecord(record);
    if (record.status === 'aprovado') {
      await notify(record.email, 'Plano Pro activado', 'O seu plano Pro já está activo. Estamos juntos!');
    }
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(503).json({ error: 'Não foi possível actualizar o pedido.' });
  }
});
