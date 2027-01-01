import { useState } from 'react';
import { createPortal } from 'react-dom';
import { auth } from '../lib/firebase';

interface Line {
  role: string;
  text: string;
}
interface Saved {
  id: number;
  title: string;
  lines: Line[];
}

const key = () => `angola-ia-historico-${auth.currentUser?.uid ?? ''}`;

function read(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(key()) ?? '[]');
  } catch {
    return [];
  }
}

function write(list: Saved[]) {
  try {
    localStorage.setItem(key(), JSON.stringify(list));
  } catch {
    // Sem espaço ou armazenamento bloqueado.
  }
}

// Guarda a conversa actual antes de começar outra (só neste aparelho).
export function saveConversation(messages: object[]) {
  const lines = (messages as Array<Record<string, unknown>>).map((m) => ({
    role: String(m.role),
    text: String(m.content ?? m.text ?? ''),
  }));
  if (!lines.length) return;
  const first = lines.find((l) => l.role === 'user')?.text ?? 'Conversa';
  write([{ id: Date.now(), title: first.slice(0, 60), lines }, ...read()].slice(0, 20));
}

export function ConversationHistory() {
  const [list, setList] = useState<Saved[] | null>(null);
  const [current, setCurrent] = useState<Saved | null>(null);

  const close = () => {
    setList(null);
    setCurrent(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setList(read())}
        className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] whitespace-nowrap"
      >
        Conversas
      </button>
      {list &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-xl bg-white text-slate-900 p-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <strong>{current ? current.title : 'Conversas anteriores'}</strong>
                <button type="button" className="underline" onClick={current ? () => setCurrent(null) : close}>
                  {current ? 'Voltar' : 'Fechar'}
                </button>
              </div>
              {current ? (
                current.lines.map((line, i) => (
                  <p key={i} className="whitespace-pre-wrap break-words">
                    <strong>{line.role === 'user' ? 'Você' : 'Angola IA'}: </strong>
                    {line.text}
                  </p>
                ))
              ) : list.length === 0 ? (
                <p>Ainda não há conversas guardadas. Toque em “Nova conversa” para guardar a actual.</p>
              ) : (
                list.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 border-b border-slate-200 pb-2">
                    <button type="button" className="flex-1 text-left" onClick={() => setCurrent(item)}>
                      {item.title}
                      <span className="block text-xs text-slate-500">
                        {new Date(item.id).toLocaleDateString('pt-PT')}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="text-xs text-red-700 underline"
                      onClick={() => {
                        const next = list.filter((s) => s.id !== item.id);
                        write(next);
                        setList(next);
                      }}
                    >
                      Apagar
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
