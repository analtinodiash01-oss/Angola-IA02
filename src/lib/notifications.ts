import { apiFetch } from './apiFetch';

export async function enableNotifications(): Promise<string> {
  if (!('Notification' in window) || !('PushManager' in window)) {
    return 'Este aparelho não suporta notificações.';
  }
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Notificações não autorizadas.';
  }
  const res = await apiFetch('/api/push/key');
  const data = await res.json();
  if (!res.ok) return data.error;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: data.key,
  });
  const saved = await apiFetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription }),
  });
  return saved.ok ? 'Notificações activadas.' : 'Não foi possível activar.';
}
