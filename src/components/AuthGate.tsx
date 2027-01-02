import { BrandName } from './BrandName';
import { useState } from 'react';
import { Maximize2, Minimize2, Moon, Sun } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import {
  AssistantAction,
  ChatMessageItem,
  ImageAttachment,
  ResponseMode,
  WebSource,
} from '../types';
import { AssistantView } from './AssistantView';

interface AuthGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  guestMessages: ChatMessageItem[];
  guestMessagesUsed: number;
  guestLimit: number;
  onSendMessage: (
    text: string,
    options: { mode: ResponseMode; useSearch: boolean; image: ImageAttachment | null; specialistId?: string }
  ) => Promise<void>;
  onStopStreaming: () => void;
  onClearHistory: () => Promise<void>;
  isSending: boolean;
  streamingText: string;
  streamingActions: AssistantAction[];
  streamingSources: WebSource[];
  apiError: string | null;
  onClearError: () => void;
}

export function AuthGate({
  isDark,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  guestMessages,
  guestMessagesUsed,
  guestLimit,
  onSendMessage,
  onStopStreaming,
  onClearHistory,
  isSending,
  streamingText,
  streamingActions,
  streamingSources,
  apiError,
  onClearError,
}: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  async function handleSignIn() {
    setLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Login cancelado. Clique novamente para entrar.'
          : `Não foi possível entrar com o Google (${(err as { code?: string }).code ?? 'erro desconhecido'}).`;
      console.error('Erro no login:', err);
      setAuthError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-dvh w-full max-w-full overflow-hidden bg-[#f7f8fa] dark:bg-[#160305] text-[#0f172a] dark:text-[#f1f5f9] flex flex-col">
      <header className="shrink-0 z-30 bg-white/90 dark:bg-[#220609]/90 backdrop-blur border-b border-[#e5e8ef] dark:border-[#46161c] pt-safe px-safe">
        <div className="w-full max-w-[1100px] mx-auto px-3.5 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            <BrandName />
          </span>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[#e5e8ef] dark:border-[#46161c] bg-white dark:bg-[#220609] text-[#526071] dark:text-[#cbd5e1] hover:border-[#8a6100] hover:text-[#8a6100] transition-colors shrink-0"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={isDark ? 'Modo claro' : 'Modo escuro'}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[#e5e8ef] dark:border-[#46161c] bg-white dark:bg-[#220609] text-[#526071] dark:text-[#cbd5e1] hover:border-[#8a6100] hover:text-[#8a6100] transition-colors shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={loading}
              className="px-3.5 sm:px-4 h-9 text-xs sm:text-sm font-semibold text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </div>
        </div>
      </header>

      {authError && (
        <div
          role="alert"
          className="shrink-0 mx-3.5 sm:mx-6 mt-3 max-w-[900px] self-center w-[calc(100%-1.75rem)] flex items-center justify-between gap-3 px-4 py-2 text-xs text-[#dc2626] dark:text-[#f87171] bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-lg"
        >
          <span className="min-w-0 break-words">{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="font-medium underline shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden px-safe pb-safe">
        <AssistantView
          userName=""
          messages={guestMessages}
          contacts={[]}
          tasks={[]}
          onSendMessage={onSendMessage}
          onStopStreaming={onStopStreaming}
          onClearHistory={onClearHistory}
          onNavigate={() => void handleSignIn()}
          onGenerateStudyFromAction={async () => {
            await handleSignIn();
          }}
          isSending={isSending}
          streamingText={streamingText}
          streamingActions={streamingActions}
          streamingSources={streamingSources}
          apiError={apiError}
          onClearError={onClearError}
          isGuest
          guestLimit={guestLimit}
          guestMessagesUsed={guestMessagesUsed}
          onRequireSignIn={() => void handleSignIn()}
          signInLoading={loading}
        />
      </main>
    </div>
  );
}
