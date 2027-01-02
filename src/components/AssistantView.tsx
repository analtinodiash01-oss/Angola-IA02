import { GoldStar } from './GoldStar';
import { ConversationHistory, saveConversation } from './ConversationHistory';
import { apiFetch } from '../lib/apiFetch';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  Copy,
  Crop,
  Download,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Palette,
  Phone,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  AssistantAction,
  ChatMessageItem,
  ContactItem,
  CustomSpecialist,
  ImageAttachment,
  ResponseMode,
  TaskItem,
  WebSource,
} from '../types';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useDynamicGreeting } from '../lib/greetings';
import { BUILT_IN_SPECIALISTS } from '../lib/specialists';
import { exportMessageAsDocument } from '../lib/exportDoc';
import { fileToOptimizedImageAttachment } from '../lib/imagePrep';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  CATEGORY_LABELS,
  formatShortDate,
  PRIORITY_LABELS,
} from '../lib/utils';
import { MarkdownMessage } from './MarkdownMessage';
import { ImagePrepModal } from './ImagePrepModal';

interface AssistantViewProps {
  userName: string;
  messages: ChatMessageItem[];
  contacts: ContactItem[];
  tasks: TaskItem[];
  onSendMessage: (
    text: string,
    options: { mode: ResponseMode; useSearch: boolean; image: ImageAttachment | null; specialistId?: string }
  ) => Promise<void>;
  onStopStreaming: () => void;
  onClearHistory: () => Promise<void>;
  onNavigate: (tab: ActiveTab) => void;
  onGenerateStudyFromAction: (topic: string, subject: string) => Promise<void>;
  isSending: boolean;
  streamingText: string;
  streamingActions: AssistantAction[];
  streamingSources: WebSource[];
  apiError: string | null;
  onClearError: () => void;
  isGuest?: boolean;
  guestLimit?: number;
  guestMessagesUsed?: number;
  onRequireSignIn?: () => void;
  signInLoading?: boolean;
  specialistId?: string;
  onChangeSpecialist?: (id: string) => void;
  customSpecialists?: CustomSpecialist[];
  initialAttachment?: ImageAttachment | null;
  onClearInitialAttachment?: () => void;
  onOpenImageStudio?: (prefill: {
    title?: string;
    prompt: string;
    style?: string;
    aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  }) => void;
}

function ActionCard({
  action,
  contacts,
  onNavigate,
  onGenerateStudy,
  onOpenImageStudio,
  isGuest,
  onRequireSignIn,
}: {
  action: AssistantAction;
  contacts: ContactItem[];
  onNavigate: (tab: ActiveTab) => void;
  onGenerateStudy: (topic: string, subject: string) => Promise<void>;
  onOpenImageStudio?: AssistantViewProps['onOpenImageStudio'];
  isGuest?: boolean;
  onRequireSignIn?: () => void;
}) {
  const matchedPhone =
    action.phone ||
    contacts.find((c) =>
      action.contactName
        ? c.name.toLowerCase().includes(action.contactName.toLowerCase())
        : false
    )?.phone ||
    '';

  const [phone, setPhone] = useState(matchedPhone);
  const [message, setMessage] = useState(action.message ?? '');
  const [copied, setCopied] = useState(false);
  const [generatingStudy, setGeneratingStudy] = useState(false);

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  }

  if (action.type === 'whatsapp') {
    const waUrl = buildWhatsAppUrl(phone, message);
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
            <span className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
              WhatsApp · {action.contactName || 'Destinatário'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy(message)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#2dd4bf]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 min-w-0">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Telefone com DDI/DDD (ex: +244 923 000 000)"
            aria-label="Telefone do destinatário"
            className="w-full min-w-0 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg focus:outline-none focus:border-[#0f766e]"
          />
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="Mensagem do WhatsApp"
            className="w-full min-w-0 px-3 py-2 text-base sm:text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg focus:outline-none focus:border-[#0f766e] resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs text-[#526071] dark:text-[#94a3b8] min-w-0">
            {phone ? 'Pronto para abrir com a mensagem preenchida.' : 'Sem número: escolha o contato no WhatsApp.'}
          </span>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
          >
            Abrir no WhatsApp
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (action.type === 'call') {
    const telUrl = buildTelUrl(phone);
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-3.5 sm:p-4 space-y-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Phone className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
          <span className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
            Ligação · {action.contactName || 'Contato'}
          </span>
        </div>
        {action.reason && (
          <p className="text-xs text-[#526071] dark:text-[#94a3b8] break-words">Assunto: {action.reason}</p>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Digite o número"
            className="flex-1 min-w-0 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg focus:outline-none focus:border-[#0f766e]"
          />
          {telUrl ? (
            <a
              href={telUrl}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
            >
              <Phone className="w-3.5 h-3.5" />
              Ligar agora
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('contacts')}
              className="px-4 py-2 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] transition-colors whitespace-nowrap shrink-0"
            >
              Ver contatos
            </button>
          )}
        </div>
      </div>
    );
  }

  if (action.type === 'task') {
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
            {isGuest ? `Sugestão de tarefa: ${action.title}` : `Tarefa salva: ${action.title}`}
          </p>
          <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
            {CATEGORY_LABELS[action.category ?? 'pessoal']} · Prioridade{' '}
            {PRIORITY_LABELS[action.priority ?? 'media']}
            {action.dueDate ? ` · ${formatShortDate(action.dueDate)}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (isGuest ? onRequireSignIn?.() : onNavigate('tasks'))}
          className="px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 transition-colors whitespace-nowrap shrink-0"
        >
          {isGuest ? 'Entrar p/ salvar' : 'Ver tarefas'}
        </button>
      </div>
    );
  }

  if (action.type === 'note') {
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
            <span className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
              {isGuest ? `Rascunho · ${action.title}` : `Texto salvo · ${action.title}`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy(action.content ?? '')}
              className="text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white whitespace-nowrap"
            >
              {copied ? 'Copiado' : 'Copiar'}
            </button>
            <button
              type="button"
              onClick={() => (isGuest ? onRequireSignIn?.() : onNavigate('dictation'))}
              className="px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 transition-colors whitespace-nowrap"
            >
              {isGuest ? 'Entrar p/ salvar' : 'Abrir editor'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (action.type === 'study') {
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
              Estudo: {action.topic || action.title}
            </p>
            <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
              {action.subject || 'Geral'} · Resumo, flashcards e quiz
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={generatingStudy}
          onClick={async () => {
            if (isGuest) {
              onRequireSignIn?.();
              return;
            }
            setGeneratingStudy(true);
            try {
              await onGenerateStudy(action.topic || action.title, action.subject || 'Geral');
            } finally {
              setGeneratingStudy(false);
            }
          }}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {isGuest ? 'Entrar p/ gerar' : generatingStudy ? 'Gerando...' : 'Abrir material'}
        </button>
      </div>
    );
  }

  if (action.type === 'memory') {
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Brain className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] break-words">
              {isGuest
                ? `Para memorizar: ${action.fact || action.title}`
                : `Memorizado: ${action.fact || action.title}`}
            </p>
            <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
              {isGuest
                ? 'Inicie sessão para salvar esta memória no seu Cérebro Pessoal.'
                : 'Salvo no seu Cérebro Pessoal para as próximas conversas.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (isGuest ? onRequireSignIn?.() : onNavigate('brain'))}
          className="px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 transition-colors whitespace-nowrap shrink-0"
        >
          {isGuest ? 'Entrar p/ salvar' : 'Ver memória'}
        </button>
      </div>
    );
  }

  if (action.type === 'image_template') {
    return (
      <div className="mt-3 border border-[#e5e8ef] dark:border-[#1f2937] rounded-xl bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Palette className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
              Arte pronta: {action.title}
            </p>
            <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
              {action.style || 'Moderno'} · {action.aspectRatio || '1:1'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              onRequireSignIn?.();
              return;
            }
            onOpenImageStudio?.({
              title: action.title,
              prompt: action.prompt || action.title,
              style: action.style,
              aspectRatio: action.aspectRatio,
            });
          }}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
        >
          {isGuest ? 'Entrar p/ gerar' : 'Abrir no Estúdio'}
        </button>
      </div>
    );
  }

  return null;
}

export function AssistantView({
  userName,
  messages,
  contacts,
  onSendMessage,
  onStopStreaming,
  onClearHistory,
  onNavigate,
  onGenerateStudyFromAction,
  isSending,
  streamingText,
  streamingActions,
  streamingSources,
  apiError,
  onClearError,
  isGuest = false,
  guestLimit = 7,
  guestMessagesUsed = 0,
  onRequireSignIn,
  signInLoading = false,
  specialistId,
  onChangeSpecialist,
  customSpecialists = [],
  initialAttachment = null,
  onClearInitialAttachment,
  onOpenImageStudio,
}: AssistantViewProps) {
  const greeting = useDynamicGreeting(!isGuest, userName);
  const guestRemaining = Math.max(0, guestLimit - guestMessagesUsed);
  const guestLimitReached = isGuest && guestMessagesUsed >= guestLimit;
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ResponseMode>('fast');
  const [useSearch, setUseSearch] = useState(true);
  const [localSpecialistId, setLocalSpecialistId] = useState('geral');
  const activeSpecialistId = specialistId ?? localSpecialistId;
  const setActiveSpecialistId = (id: string) => {
    if (onChangeSpecialist) {
      onChangeSpecialist(id);
    } else {
      setLocalSpecialistId(id);
    }
  };
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [showPrepModal, setShowPrepModal] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  // Texto ou foto partilhados de outra app
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('partilha')) return;
    history.replaceState(null, '', '/');
    void (async () => {
      const cache = await caches.open('partilha');
      const text = await (await cache.match('/texto'))?.text();
      if (text) setInput(text);
      const image = await (await cache.match('/imagem'))?.blob();
      if (image) {
        const file = new File([image], 'partilhada', { type: image.type });
        setAttachment(await fileToOptimizedImageAttachment(file));
      }
      await caches.delete('partilha');
    })().catch(() => setAttachmentError('Não foi possível abrir o conteúdo partilhado.'));
  }, []);

  // Atalho "Nova conversa": guarda a actual e começa outra
  const newChatUntil = useRef(
    new URLSearchParams(location.search).has('nova') ? Date.now() + 8000 : 0
  );
  useEffect(() => {
    if (Date.now() > newChatUntil.current || !messages.length || isSending || isGuest) return;
    newChatUntil.current = 0;
    history.replaceState(null, '', '/');
    saveConversation(messages);
    void onClearHistory();
  }, [messages.length, isGuest]);

  // Vibra quando a resposta termina
  const wasSending = useRef(false);
  useEffect(() => {
    if (wasSending.current && !isSending) navigator.vibrate?.(60);
    wasSending.current = isSending;
  }, [isSending]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAttachment) {
      setAttachment(initialAttachment);
      setAttachmentError(null);
      onClearInitialAttachment?.();
    }
  }, [initialAttachment, onClearInitialAttachment]);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioAbortRef = useRef<AbortController | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const speech = useSpeechRecognition({
    lang: 'pt-PT',
    continuous: false,
    onFinalTranscript: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

  // O ecrã só se move quando o utilizador envia uma pergunta (que sobe para o topo).
  // Enquanto a resposta é escrita, a posição de leitura não muda.
  const lastUserId = [...messages].reverse().find((m) => m.role === 'user')?.id;
  const historyShown = useRef(false);
  const [roomForReply, setRoomForReply] = useState(false);

  useEffect(() => {
    if (!lastUserId) {
      historyShown.current = false;
      setRoomForReply(false);
      return;
    }
    if (isSending) {
      setRoomForReply(true);
      requestAnimationFrame(() => {
        const questions = document.querySelectorAll('[data-user-message]');
        questions[questions.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else if (!historyShown.current) {
      // Ao abrir uma conversa guardada, mostra o fim uma única vez.
      endRef.current?.scrollIntoView();
    }
    historyShown.current = true;
  }, [lastUserId]);

  useEffect(() => {
    return () => {
      audioAbortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      for (const url of audioCacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      audioCacheRef.current.clear();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAttachmentError('Selecione uma imagem válida (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setAttachmentError('A imagem deve ter no máximo 12 MB.');
      return;
    }
    setAttachmentError(null);
    try {
      const img = await fileToOptimizedImageAttachment(file);
      setAttachment(img);
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'Erro ao carregar foto.');
    }
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || isSending) return;
    if (guestLimitReached) {
      onRequireSignIn?.();
      return;
    }
    if (speech.isListening) speech.stop();
    const currentAttachment = attachment;
    setInput('');
    setAttachment(null);
    onClearError();
    await onSendMessage(trimmed, {
      mode,
      useSearch,
      image: currentAttachment,
      specialistId: activeSpecialistId,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  async function handleCopyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard blocked
    }
  }

  function stopAudioPlayback() {
    audioAbortRef.current?.abort();
    audioAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLoadingAudioId(null);
    setSpeakingId(null);
  }

  function tryBrowserSpeechFallback(id: string, cleanText: string): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      synth.resume();
      const voices = synth.getVoices();
      const ptVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('pt-ao')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('pt-pt')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('pt-br')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = ptVoice?.lang || 'pt-PT';
      if (ptVoice) utter.voice = ptVoice;
      utter.rate = 1.0;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => {
        setSpeakingId(null);
        setAudioError('Não foi possível reproduzir o áudio neste dispositivo.');
      };
      setSpeakingId(id);
      synth.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  async function handleToggleSpeak(id: string, text: string) {
    setAudioError(null);
    if (speakingId === id || loadingAudioId === id) {
      stopAudioPlayback();
      return;
    }

    stopAudioPlayback();

    const clean = text
      .replace(/```[\s\S]*?```/g, ' bloco de código. ')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
      .replace(/\*\*Fontes\*\*[\s\S]*$/i, '')
      .replace(/[#*_`>~]/g, '')
      .trim();

    if (!clean) {
      setAudioError('Não há texto legível nesta mensagem.');
      return;
    }

    const playBlobUrl = async (url: string) => {
      const audio = audioRef.current ?? new Audio();
      audioRef.current = audio;
      audio.src = url;
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => {
        setSpeakingId(null);
        setAudioError('Erro ao reproduzir o áudio gerado.');
      };
      setSpeakingId(id);
      await audio.play();
    };

    const cachedUrl = audioCacheRef.current.get(id);
    if (cachedUrl) {
      try {
        await playBlobUrl(cachedUrl);
      } catch {
        setSpeakingId(null);
        setAudioError('Toque novamente para permitir a reprodução de áudio no navegador.');
      }
      return;
    }

    const controller = new AbortController();
    audioAbortRef.current = controller;
    setLoadingAudioId(id);

    try {
      const res = await apiFetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ text, language: 'pt-PT' }),
      });

      if (!res.ok) {
        let msg = 'Falha ao gerar áudio.';
        try {
          const errData = await res.json();
          if (errData?.error) msg = errData.error;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Áudio vazio retornado pelo servidor.');
      }

      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const blobUrl = URL.createObjectURL(blob);
      audioCacheRef.current.set(id, blobUrl);

      if (controller.signal.aborted) return;
      setLoadingAudioId(null);
      await playBlobUrl(blobUrl);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setLoadingAudioId(null);
      const usedFallback = tryBrowserSpeechFallback(id, clean.slice(0, 1500));
      if (!usedFallback) {
        setAudioError(
          err instanceof Error
            ? err.message
            : 'Não foi possível reproduzir o áudio agora. Tente novamente.'
        );
      }
    } finally {
      if (audioAbortRef.current === controller) {
        audioAbortRef.current = null;
      }
    }
  }

  return (
    <div className="flex-1 min-h-0 min-w-0 flex flex-col max-w-[900px] mx-auto w-full">
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col">
        {messages.length === 0 && !isSending ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 px-2 py-6">
            <h2
              className={`font-display font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9] max-w-2xl break-words ${
                greeting.isTimedMessage
                  ? 'text-[clamp(1.2rem,3.4vw,1.95rem)] leading-[1.34]'
                  : 'text-[clamp(1.7rem,5vw,2.35rem)] leading-[1.15]'
              }`}
            >
              {greeting.headline}
            </h2>
            <p className="text-sm sm:text-base text-[#526071] dark:text-[#94a3b8] max-w-lg leading-relaxed">
              {greeting.subtitle}
            </p>
            {!isGuest && <ConversationHistory />}
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-7 min-w-0">
            {messages.length > 0 && (
              <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#e5e8ef] dark:border-[#1f2937] py-2 bg-[#f7f8fa] dark:bg-[#0b1120]">
                <span className="text-xs text-[#526071] dark:text-[#94a3b8] tabular-nums">
                  {isGuest
                    ? `${Math.min(guestMessagesUsed, guestLimit)}/${guestLimit} mensagens grátis`
                    : `${messages.length} mensagens`}
                </span>
                {!isGuest && <ConversationHistory />}
                {!isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      stopAudioPlayback();
                      for (const url of audioCacheRef.current.values()) {
                        URL.revokeObjectURL(url);
                      }
                      audioCacheRef.current.clear();
                      saveConversation(messages);
                      void onClearHistory();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#dc2626] dark:hover:text-[#f87171] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Nova conversa
                  </button>
                )}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                data-user-message={msg.role === 'user' ? '' : undefined}
                className={msg.role === 'user' ? 'flex justify-end min-w-0' : 'flex justify-start min-w-0'}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[88%] sm:max-w-[75%] bg-[#0f172a] dark:bg-[#0f766e] text-white rounded-2xl px-4 py-2.5 sm:py-3 text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {msg.text}
                  </div>
                ) : (
                  <div className="w-full max-w-full sm:max-w-[96%] min-w-0 space-y-2">
                    <span className="text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf] block">
                      Angola IA
                    </span>
                    <MarkdownMessage content={msg.text} />

                    {Array.isArray(msg.actions) &&
                      msg.actions.map((action, idx) => (
                        <ActionCard
                          key={`${msg.id}-act-${idx}`}
                          action={action}
                          contacts={contacts}
                          onNavigate={onNavigate}
                          onGenerateStudy={onGenerateStudyFromAction}
                          onOpenImageStudio={onOpenImageStudio}
                          isGuest={isGuest}
                          onRequireSignIn={onRequireSignIn}
                        />
                      ))}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-xs text-[#7a869a] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#2dd4bf]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === msg.id ? 'Copiado' : 'Copiar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleSpeak(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-xs text-[#7a869a] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white"
                      >
                        {loadingAudioId === msg.id ? (
                          <GoldStar size={14} />
                        ) : speakingId === msg.id ? (
                          <VolumeX className="w-3.5 h-3.5 text-[#0f766e] dark:text-[#2dd4bf]" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        {loadingAudioId === msg.id
                          ? 'Gerando áudio...'
                          : speakingId === msg.id
                          ? 'Parar leitura'
                          : 'Ouvir'}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportMessageAsDocument(msg.text)}
                        className="inline-flex items-center gap-1 text-xs text-[#7a869a] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Exportar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="w-full max-w-full sm:max-w-[96%] min-w-0 space-y-2">
                <span className="text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf] block">
                  Angola IA {streamingText && <GoldStar size={14} />}
                </span>
                {streamingText ? (
                  <MarkdownMessage content={streamingText} />
                ) : (
                  <p role="status" className="flex items-center gap-2 text-sm text-[#526071] dark:text-[#94a3b8]">
                    <GoldStar size={18} />
                    Pensando...
                  </p>
                )}
                {streamingActions.map((action, idx) => (
                  <ActionCard
                    key={`stream-act-${idx}`}
                    action={action}
                    contacts={contacts}
                    onNavigate={onNavigate}
                    onGenerateStudy={onGenerateStudyFromAction}
                    onOpenImageStudio={onOpenImageStudio}
                    isGuest={isGuest}
                    onRequireSignIn={onRequireSignIn}
                  />
                ))}
                {streamingSources.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526071] dark:text-[#94a3b8]">
                    <span className="font-medium text-[#0f172a] dark:text-[#f1f5f9]">Fontes:</span>
                    {streamingSources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#0f766e] dark:text-[#2dd4bf] underline underline-offset-2 truncate max-w-[240px]"
                      >
                        {s.title || s.url}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {/* Espaço para a pergunta poder subir ao topo antes de a resposta chegar */}
        <div ref={endRef} className={roomForReply ? 'min-h-[60dvh] shrink-0' : ''} />
      </div>

      <div className="shrink-0 px-3 sm:px-6 pb-3 sm:pb-4 pt-2 bg-[#f7f8fa] dark:bg-[#0b1120]">
        {(apiError || speech.error || attachmentError || audioError) && (
          <div
            role="alert"
            className="mb-2.5 flex items-center justify-between gap-3 text-xs text-[#dc2626] dark:text-[#f87171] bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg px-3 py-2"
          >
            <span className="min-w-0 break-words">
              {apiError || speech.error || attachmentError || audioError}
            </span>
            <button
              type="button"
              onClick={() => {
                onClearError();
                speech.clearError();
                setAttachmentError(null);
                setAudioError(null);
              }}
              className="font-medium underline shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />

        {guestLimitReached && !isSending ? (
          <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                Você atingiu o limite de {guestLimit} mensagens sem iniciar sessão.
              </p>
              <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
                Entre com sua conta Google para continuar conversando sem limites e salvar tudo na nuvem.
              </p>
            </div>
            <button
              type="button"
              disabled={signInLoading}
              onClick={() => onRequireSignIn?.()}
              className="px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {signInLoading ? 'Conectando...' : 'Entrar com Google'}
            </button>
          </div>
        ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111827] border border-[#dfe3eb] dark:border-[#1f2937] rounded-2xl p-2 sm:p-2.5 focus-within:border-[#0f766e] transition-colors space-y-2"
        >
          {attachment && (
            <div className="flex items-center justify-between gap-3 px-2 pt-1 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border border-[#e5e8ef] dark:border-[#1f2937] shrink-0">
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remover imagem"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#0f172a]/80 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-[#0f172a] dark:text-[#f1f5f9] truncate">
                    {attachment.name}
                  </span>
                  <span className="block text-[11px] text-[#7a869a] dark:text-[#64748b]">
                    Recorte ou use Modo Scan para ler melhor.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPrepModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] bg-[#ecf7f5] dark:bg-[#0f766e]/20 border border-[#0f766e]/25 rounded-lg hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Crop className="w-3.5 h-3.5" />
                Ajustar p/ IA
              </button>
            </div>
          )}

          {speech.isListening && (
            <p className="px-2 text-xs text-[#0f766e] dark:text-[#2dd4bf] break-words">
              Ouvindo... {speech.interimText ? `"${speech.interimText}"` : 'fale sua pergunta.'}
            </p>
          )}

          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pergunte qualquer coisa à Angola IA..."
            className="w-full max-h-32 sm:max-h-36 px-2 py-1.5 text-base sm:text-[15px] text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#7a869a] dark:placeholder:text-[#64748b] bg-transparent focus:outline-none resize-none"
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Anexar foto (exercícios, código, documentos)"
                aria-label="Anexar foto"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white transition-colors shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={speech.toggle}
                title={speech.isListening ? 'Parar ditado' : 'Falar com Angola IA'}
                aria-label={speech.isListening ? 'Parar ditado' : 'Falar por voz'}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  speech.isListening
                    ? 'bg-[#dc2626] text-white'
                    : 'text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                {speech.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setUseSearch((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  useSearch
                    ? 'border-[#0f766e]/40 bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                    : 'border-transparent text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Web
              </button>

              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ResponseMode)}
                aria-label="Modo de resposta"
                className="h-8 px-2 text-xs font-medium text-[#526071] dark:text-[#cbd5e1] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg focus:outline-none focus:border-[#0f766e] shrink-0"
              >
                <option value="fast">Rápido</option>
                <option value="balanced">Equilibrado</option>
                <option value="deep">Profundo</option>
              </select>

              <select
                value={activeSpecialistId}
                onChange={(e) => setActiveSpecialistId(e.target.value)}
                aria-label="Especialista"
                title="Escolher modo especialista"
                className={`h-8 max-w-[140px] sm:max-w-[175px] px-2 text-xs font-medium border rounded-lg focus:outline-none focus:border-[#0f766e] shrink-0 ${
                  activeSpecialistId !== 'geral'
                    ? 'border-[#0f766e]/40 bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                    : 'text-[#526071] dark:text-[#cbd5e1] bg-[#f7f8fa] dark:bg-[#0b1120] border-[#e5e8ef] dark:border-[#1f2937]'
                }`}
              >
                {BUILT_IN_SPECIALISTS.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {spec.shortName}
                  </option>
                ))}
                {customSpecialists.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    ★ {spec.name}
                  </option>
                ))}
              </select>
            </div>

            {isSending ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Parar resposta"
                className="w-9 h-9 rounded-lg bg-[#0f172a] dark:bg-[#334155] text-white flex items-center justify-center hover:bg-[#1e293b] transition-colors shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !attachment}
                aria-label="Enviar mensagem"
                className="w-9 h-9 rounded-lg bg-[#0f766e] text-white flex items-center justify-center hover:bg-[#0d5f59] disabled:opacity-35 transition-colors shrink-0"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
        )}

        {isGuest && !guestLimitReached && (
          <p className="mt-2 px-1 text-center text-[11px] text-[#7a869a] dark:text-[#64748b] tabular-nums">
            {guestMessagesUsed === 0
              ? `Você pode enviar até ${guestLimit} mensagens sem iniciar sessão.`
              : `Restam ${guestRemaining} ${guestRemaining === 1 ? 'mensagem' : 'mensagens'} sem iniciar sessão.`}
          </p>
        )}
      </div>

      {showPrepModal && attachment && (
        <ImagePrepModal
          attachment={attachment}
          onApply={(prepared) => setAttachment(prepared)}
          onClose={() => setShowPrepModal(false)}
        />
      )}
    </div>
  );
}
