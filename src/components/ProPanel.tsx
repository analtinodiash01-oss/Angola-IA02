import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { enableNotifications } from '../lib/notifications';
import { apiFetch } from '../lib/apiFetch';

const PRICE = 'Preço: 3.000 Kz por 30 dias';
const PHONE = '942 33 75 42';
const PAYPAL = 'analtinodiash01@gmail.com';
const WHATSAPP_LINK = 'https://wa.me/244942337542';

interface Me {
  isAdmin: boolean;
  isPro: boolean;
  status: string | null;
  until: string;
}

interface Item {
  uid: string;
  email: string;
  name: string;
  whatsapp: string;
  method: string;
  status: string;
  until: string;
}

async function api(path: string, body?: unknown) {
  const res = await apiFetch(
    `/api/pro/${path}`,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Erro');
  return data;
}

const field =
  'w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 text-sm';
const button = 'rounded-lg bg-teal-700 text-white px-3 py-2 text-sm font-semibold';
const date = (iso: string) => new Date(iso).toLocaleDateString('pt-PT');

export function ProPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Item[]>([]);
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [method, setMethod] = useState('Multicaixa Express');
  const [message, setMessage] = useState('');

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  async function load() {
    try {
      const data: Me = await api('me');
      setMe(data);
      if (data.isAdmin) setList((await api('admin/list')).list);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  useEffect(() => {
    setMe(null);
    setList([]);
    setOpen(false);
    setMessage('');
    setName(user?.displayName ?? '');
    if (user) void load();
  }, [user]);

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      await load();
      setMessage(done);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  if (!user) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void load();
        }}
        className={`shrink-0 whitespace-nowrap !py-1.5 !px-2.5 !text-xs ${button}`}
      >
        {me?.isAdmin ? 'Admin' : me?.isPro ? 'Pro ✓' : 'Quero o Pro'}
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl bg-white text-slate-900 p-4 space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <strong className="text-base">
                {me?.isAdmin ? 'Pedidos Pro' : 'Plano Pro'}
              </strong>
              <button type="button" onClick={() => setOpen(false)} className="underline">
                Fechar
              </button>
            </div>
            {message && <p role="status" className="text-teal-800">{message}</p>}

            <button
              type="button"
              className="underline text-teal-800"
              onClick={() =>
                void enableNotifications()
                  .then(setMessage)
                  .catch(() => setMessage('Não foi possível activar.'))
              }
            >
              Activar notificações
            </button>

            {me?.isAdmin ? (
              <>
                {list.length === 0 && <p>Ainda não há pedidos.</p>}
                {list.map((item) => (
                  <div key={item.uid} className="border border-slate-200 rounded-lg p-3 space-y-1">
                    <p className="font-semibold">{item.name}</p>
                    <p className="break-all">{item.email}</p>
                    <p>WhatsApp: {item.whatsapp} · {item.method}</p>
                    <p>
                      Estado: {item.status}
                      {item.until && ` · válido até ${date(item.until)}`}
                    </p>
                    {item.status === 'pendente' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          className={button}
                          onClick={() => {
                            if (window.confirm(`Confirmou o pagamento de ${item.name}?`)) {
                              void run(
                                () => api('admin/decide', { uid: item.uid, approve: true }),
                                'Plano Pro activado por 30 dias.'
                              );
                            }
                          }}
                        >
                          Aprovar Pro
                        </button>
                        <button
                          type="button"
                          className="underline text-red-700"
                          onClick={() =>
                            void run(
                              () => api('admin/decide', { uid: item.uid, approve: false }),
                              'Pedido recusado.'
                            )
                          }
                        >
                          Recusar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <>
                {me?.isPro && <p>O seu plano Pro é válido até {date(me.until)}.</p>}
                {me?.status === 'pendente' && <p>O seu pedido está à espera de aprovação.</p>}
                <p>{PRICE}</p>
                <p>Pro por dia: 150 mensagens, 50 pedidos de estudo, 50 de texto, 10 fotos realistas e Cérebro &amp; Evolução.</p>
                <p>1. Pague por Multicaixa Express para <strong>{PHONE}</strong> ou por PayPal para <strong className="break-all">{PAYPAL}</strong>.</p>
                <p>
                  2. Envie o comprovativo pelo{' '}
                  <a href={WHATSAPP_LINK} target="_blank" rel="noreferrer" className="underline text-teal-800">
                    WhatsApp {PHONE}
                  </a>
                  .
                </p>
                <p>3. Preencha os dados abaixo. Conta: <strong className="break-all">{user.email}</strong></p>
                <input className={field} placeholder="O seu nome" value={name} onChange={(e) => setName(e.target.value)} />
                <input className={field} placeholder="O seu número de WhatsApp" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
                <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option>Multicaixa Express</option>
                  <option>PayPal</option>
                </select>
                <button
                  type="button"
                  className={`w-full ${button}`}
                  onClick={() =>
                    void run(
                      () => api('request', { name, whatsapp, method }),
                      'Pedido enviado. Será activado depois de confirmarmos o pagamento.'
                    )
                  }
                >
                  Enviar pedido
                </button>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
