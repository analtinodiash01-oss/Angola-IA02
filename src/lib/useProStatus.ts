import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { apiFetch } from './apiFetch';

// null enquanto se verifica
export function useProStatus(activeTab: string): boolean | null {
  const [isPro, setIsPro] = useState<boolean | null>(null);
  const [uid, setUid] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (user) => setUid(user?.uid ?? null)), []);

  useEffect(() => {
    if (!uid) return setIsPro(false);
    // Só consulta o servidor quando é preciso.
    if (activeTab !== 'brain') return;
    let cancelled = false;
    apiFetch('/api/pro/me')
      .then((res) => res.json())
      .then((data) => !cancelled && setIsPro(Boolean(data.isPro)))
      .catch(() => !cancelled && setIsPro(false));
    return () => {
      cancelled = true;
    };
  }, [uid, activeTab]);

  return isPro;
}
