import { GoldStar } from './GoldStar';
import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mic,
  MicOff,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { NoteItem, NoteKind } from '../types';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  BLUEPRINT_LIMITS,
  buildWhatsAppUrl,
  NOTE_KIND_LABELS,
  sanitizeField,
} from '../lib/utils';

interface DictationViewProps {
  notes: NoteItem[];
  onCreateNote: (data: {
    title: string;
    content: string;
    kind: NoteKind;
  }) => Promise<string>;
  onUpdateNote: (
    id: string,
    data: { title: string; content: string; kind: NoteKind }
  ) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onTransformText: (text: string, action: string) => Promise<string>;
}

const AI_ACTIONS = [
  { id: 'pontuar', label: 'Pontuar ditado' },
  { id: 'corrigir', label: 'Corrigir' },
  { id: 'formal', label: 'Mais formal' },
  { id: 'informal', label: 'Mais leve' },
  { id: 'resumir', label: 'Resumir' },
  { id: 'expandir', label: 'Expandir' },
  { id: 'whatsapp', label: 'Para WhatsApp' },
  { id: 'email', label: 'Para e-mail' },
];

export function DictationView({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onTransformText,
}: DictationViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [kind, setKind] = useState<NoteKind>('ditado');
  const [transforming, setTransforming] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const speech = useSpeechRecognition({
    lang: 'pt-BR',
    continuous: true,
    onFinalTranscript: (transcript) => {
      setContent((prev) => {
        const next = prev ? `${prev.trimEnd()} ${transcript}` : transcript;
        return next.slice(0, BLUEPRINT_LIMITS.noteContent);
      });
    },
  });

  function selectNote(note: NoteItem) {
    if (speech.isListening) speech.stop();
    setSelectedId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setKind(note.kind);
    setFeedback(null);
    setErrorMsg(null);
  }

  function startNew() {
    if (speech.isListening) speech.stop();
    setSelectedId(null);
    setTitle('');
    setContent('');
    setKind('ditado');
    setFeedback(null);
    setErrorMsg(null);
  }

  async function handleSave() {
    const cleanTitle =
      sanitizeField(title, BLUEPRINT_LIMITS.noteTitle) ||
      sanitizeField(content.split('\n')[0] || 'Novo texto', BLUEPRINT_LIMITS.noteTitle);
    const cleanContent = sanitizeField(content, BLUEPRINT_LIMITS.noteContent);

    if (!cleanContent && !cleanTitle) {
      setErrorMsg('Digite ou dite algum texto antes de salvar.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      if (selectedId) {
        await onUpdateNote(selectedId, {
          title: cleanTitle,
          content: cleanContent,
          kind,
        });
      } else {
        const id = await onCreateNote({
          title: cleanTitle,
          content: cleanContent,
          kind,
        });
        setSelectedId(id);
        setTitle(cleanTitle);
      }
      setFeedback('Texto salvo.');
      setTimeout(() => setFeedback(null), 2200);
    } catch {
      setErrorMsg('Não foi possível salvar o texto agora.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTransform(actionId: string) {
    if (!content.trim() || transforming) return;
    setTransforming(actionId);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const updated = await onTransformText(content, actionId);
      if (updated) {
        setContent(updated.slice(0, BLUEPRINT_LIMITS.noteContent));
        if (actionId === 'whatsapp') setKind('whatsapp');
        if (actionId === 'email') setKind('email');
        setFeedback('Texto atualizado.');
        setTimeout(() => setFeedback(null), 2200);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao revisar texto.');
    } finally {
      setTransforming(null);
    }
  }

  async function handleCopy() {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente.');
    }
  }

  async function handleDelete(noteId: string) {
    await onDeleteNote(noteId);
    if (selectedId === noteId) {
      startNew();
    }
  }

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="max-w-[1180px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <aside className="order-2 lg:order-1 lg:col-span-4 space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
            Textos salvos
          </h2>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#8a6100] dark:text-[#e0a92e] border border-[#e5e8ef] dark:border-[#334155] bg-white dark:bg-[#220609] rounded-lg hover:bg-[#fbf3dc] dark:hover:bg-[#8a6100]/20 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo texto
          </button>
        </div>

        {notes.length === 0 ? (
          <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 sm:p-6 text-sm text-[#526071] dark:text-[#bfa3a5] leading-relaxed">
            Seus ditados, rascunhos de e-mail e textos aparecerão aqui assim que você salvar.
          </div>
        ) : (
          <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl divide-y divide-[#e5e8ef] dark:divide-[#46161c] max-h-[280px] lg:max-h-[540px] overflow-y-auto">
            {notes.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-2 transition-colors ${
                  selectedId === n.id
                    ? 'bg-[#fbf3dc]/70 dark:bg-[#8a6100]/20'
                    : 'hover:bg-[#f7f8fa] dark:hover:bg-[#371015]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectNote(n)}
                  className="text-left min-w-0 flex-1 space-y-1"
                >
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                    {n.title}
                  </p>
                  <p className="text-xs text-[#526071] dark:text-[#bfa3a5] truncate">
                    {NOTE_KIND_LABELS[n.kind]} · {n.content || 'Sem conteúdo'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(n.id)}
                  aria-label={`Excluir ${n.title}`}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#7a869a] dark:text-[#64748b] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/30 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>

      <section className="order-1 lg:order-2 lg:col-span-8 bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 sm:p-6 space-y-5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pb-4 border-b border-[#e5e8ef] dark:border-[#46161c]">
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.noteTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título do texto..."
            className="flex-1 text-lg font-display font-semibold text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#bfa3a5] dark:placeholder:text-[#64748b] bg-transparent focus:outline-none"
          />

          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as NoteKind)}
            aria-label="Tipo de texto"
            className="px-3 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
          >
            <option value="ditado">Ditado</option>
            <option value="texto">Texto livre</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">E-mail</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={speech.toggle}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              speech.isListening
                ? 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                : 'bg-[#8a6100] text-white hover:bg-[#6f4e00]'
            }`}
          >
            {speech.isListening ? (
              <>
                <MicOff className="w-4 h-4" />
                Parar ditado
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                Ditar por voz
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#371015] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!content.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#526071] dark:text-[#bfa3a5] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] rounded-lg disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>

          {content.trim() && (
            <a
              href={buildWhatsAppUrl('', content)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#8a6100] dark:text-[#e0a92e] hover:bg-[#fbf3dc] dark:hover:bg-[#8a6100]/20 rounded-lg whitespace-nowrap shrink-0"
            >
              WhatsApp
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {(speech.isListening || speech.error || errorMsg || feedback) && (
          <div className="space-y-1 text-xs">
            {speech.isListening && (
              <p className="text-[#8a6100] dark:text-[#e0a92e]">
                Captando voz em português... {speech.interimText ? `"${speech.interimText}"` : 'pode falar naturalmente.'}
              </p>
            )}
            {(speech.error || errorMsg) && (
              <p role="alert" className="text-[#dc2626] dark:text-[#f87171]">{speech.error || errorMsg}</p>
            )}
            {feedback && <p className="text-[#8a6100] dark:text-[#e0a92e] font-medium">{feedback}</p>}
          </div>
        )}

        <textarea
          rows={11}
          maxLength={BLUEPRINT_LIMITS.noteContent}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Clique em “Ditar por voz” para transcrever enquanto você fala, ou comece a digitar seu texto aqui..."
          className="w-full p-4 text-[15px] leading-relaxed text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#bfa3a5] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#8a6100] resize-y"
        />

        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#bfa3a5]">
            <span>Ajustar com IA</span>
            <span className="tabular-nums font-mono">{wordCount} palavras</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {AI_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={!content.trim() || transforming !== null}
                onClick={() => void handleTransform(action.id)}
                className="px-3 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:border-[#8a6100] hover:text-[#8a6100] dark:hover:text-[#e0a92e] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                {transforming === action.id && <><GoldStar size={14} />{' '}</>}
              {transforming === action.id ? 'Aplicando...' : action.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
