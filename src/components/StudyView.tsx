import { GoldStar } from './GoldStar';
import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Download,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { StudyDeckItem } from '../types';
import { BLUEPRINT_LIMITS } from '../lib/utils';
import { exportStudyDeckAsDocument } from '../lib/exportDoc';

const STUDY_IMAGE = '/src/assets/images/study_editorial_scene_1798372498018.jpg';

interface StudyViewProps {
  decks: StudyDeckItem[];
  selectedDeckId: string | null;
  onSelectDeck: (id: string | null) => void;
  onGenerateDeck: (
    topic: string,
    subject: string,
    level: 'iniciante' | 'intermediario' | 'avancado'
  ) => Promise<void>;
  onUpdateMastered: (deckId: string, masteredCount: number) => Promise<void>;
  onDeleteDeck: (id: string) => Promise<void>;
  onAskTutor: (question: string, topicContext: string) => Promise<string>;
}

type StudyMode = 'resumo' | 'flashcards' | 'quiz' | 'duvidas';

export function StudyView({
  decks,
  selectedDeckId,
  onSelectDeck,
  onGenerateDeck,
  onUpdateMastered,
  onDeleteDeck,
  onAskTutor,
}: StudyViewProps) {
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState<'iniciante' | 'intermediario' | 'avancado'>('intermediario');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [mode, setMode] = useState<StudyMode>('resumo');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [question, setQuestion] = useState('');
  const [tutorReply, setTutorReply] = useState<string | null>(null);
  const [askingTutor, setAskingTutor] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);

  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const cleanTopic = topic.trim().slice(0, BLUEPRINT_LIMITS.deckTopic);
    const cleanSubject = subject.trim().slice(0, BLUEPRINT_LIMITS.deckSubject) || 'Geral';
    if (!cleanTopic || generating) return;

    setGenerating(true);
    setGenError(null);
    try {
      await onGenerateDeck(cleanTopic, cleanSubject, level);
      setTopic('');
      setSubject('');
      setMode('resumo');
      setCardIndex(0);
      setFlipped(false);
      setAnswers({});
      setTutorReply(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Erro ao gerar material de estudo.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || !activeDeck || askingTutor) return;
    setAskingTutor(true);
    setTutorError(null);
    try {
      const reply = await onAskTutor(question.trim(), `${activeDeck.topic} (${activeDeck.subject})`);
      setTutorReply(reply);
      setQuestion('');
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'Não foi possível responder agora.');
    } finally {
      setAskingTutor(false);
    }
  }

  function handleSelectDeck(id: string) {
    onSelectDeck(id);
    setCardIndex(0);
    setFlipped(false);
    setAnswers({});
    setTutorReply(null);
    setTutorError(null);
  }

  const totalCards = activeDeck?.flashcards?.length ?? 0;
  const currentCard = activeDeck?.flashcards?.[cardIndex] ?? null;

  return (
    <div className="max-w-[1180px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-6 space-y-4 flex flex-col justify-center">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Criar material de estudo
            </h2>
            <p className="text-sm text-[#526071] dark:text-[#94a3b8]">
              Informe um tema para gerar resumo claro, flashcards interativos e quiz de revisão.
            </p>
          </div>

          <form onSubmit={handleGenerate} className="space-y-3">
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.deckTopic}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ex: Revolução Francesa, Equações do 2º grau, Inglês para viagens..."
              className="w-full px-3.5 py-2.5 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.deckSubject}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Disciplina (ex: História)"
                className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              />
              <select
                value={level}
                onChange={(e) =>
                  setLevel(e.target.value as 'iniciante' | 'intermediario' | 'avancado')
                }
                aria-label="Nível de estudo"
                className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
              >
                <option value="iniciante">Nível iniciante</option>
                <option value="intermediario">Nível intermediário</option>
                <option value="avancado">Nível avançado</option>
              </select>
              <button
                type="submit"
                disabled={generating || !topic.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {generating && <><GoldStar size={14} />{' '}</>}
              {generating ? 'Gerando...' : 'Gerar estudo'}
              </button>
            </div>
            {genError && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{genError}</p>}
          </form>
        </div>

        <div className="lg:col-span-5 relative min-h-[180px] bg-[#e5e8ef] dark:bg-[#1e293b]">
          {!imgFailed ? (
            <img
              src={STUDY_IMAGE}
              alt="Mesa de estudos silenciosa com livros, caderno aberto e marcador verde escuro"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#e6efed] to-[#d9e2ec] dark:from-[#0f2926] dark:to-[#1e293b] p-6">
              <BookOpen className="w-8 h-8 text-[#0f766e] dark:text-[#2dd4bf]" />
            </div>
          )}
        </div>
      </section>

      {decks.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9]">
            Nenhum tema salvo ainda.
          </p>
          <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
            Gere seu primeiro material acima para começar a revisar com flashcards e quizzes.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#526071] dark:text-[#94a3b8]">
              Meus temas ({decks.length})
            </h3>
            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl divide-y divide-[#e5e8ef] dark:divide-[#1f2937] max-h-[520px] overflow-y-auto">
              {decks.map((deck) => (
                <div
                  key={deck.id}
                  className={`p-4 flex items-start justify-between gap-2 transition-colors ${
                    activeDeck?.id === deck.id
                      ? 'bg-[#ecf7f5]/70 dark:bg-[#0f766e]/20'
                      : 'hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectDeck(deck.id)}
                    className="text-left min-w-0 flex-1 space-y-1"
                  >
                    <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                      {deck.topic}
                    </p>
                    <p className="text-xs text-[#526071] dark:text-[#94a3b8] tabular-nums">
                      {deck.subject} · {deck.masteredCount}/{deck.flashcards.length} revisados
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteDeck(deck.id)}
                    aria-label={`Excluir ${deck.topic}`}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[#7a869a] dark:text-[#64748b] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/30 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </aside>

          {activeDeck && (
            <div className="lg:col-span-8 bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e5e8ef] dark:border-[#1f2937] pb-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                      {activeDeck.topic}
                    </h3>
                    <button
                      type="button"
                      onClick={() => exportStudyDeckAsDocument(activeDeck)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar guia
                    </button>
                  </div>
                  <p className="text-xs text-[#526071] dark:text-[#94a3b8] tabular-nums">
                    {activeDeck.subject} · {activeDeck.flashcards.length} flashcards · {activeDeck.quiz.length} questões
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-[#f0f3f7] dark:bg-[#1e293b] rounded-lg self-start overflow-x-auto no-scrollbar max-w-full">
                  {(
                    [
                      { id: 'resumo', label: 'Resumo' },
                      { id: 'flashcards', label: 'Flashcards' },
                      { id: 'quiz', label: 'Quiz' },
                      { id: 'duvidas', label: 'Dúvidas' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        mode === tab.id
                          ? 'bg-white dark:bg-[#0b1120] text-[#0f172a] dark:text-[#f1f5f9]'
                          : 'text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'resumo' && (
                <div className="space-y-4 min-w-0">
                  <div className="text-sm sm:text-[15px] text-[#0f172a] dark:text-[#e2e8f0] leading-[1.75] whitespace-pre-wrap break-words max-w-[68ch]">
                    {activeDeck.summary}
                  </div>
                </div>
              )}

              {mode === 'flashcards' && (
                <div className="space-y-5">
                  {currentCard ? (
                    <>
                      <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#94a3b8] tabular-nums">
                        <span>
                          Cartão {cardIndex + 1} de {totalCards}
                        </span>
                        <span>
                          Progresso revisado: {activeDeck.masteredCount}/{totalCards}
                        </span>
                      </div>

                      <div className="flashcard-perspective">
                        <button
                          type="button"
                          onClick={() => setFlipped((prev) => !prev)}
                          className={`flashcard-inner grid w-full min-h-[210px] text-left cursor-pointer ${
                            flipped ? 'is-flipped' : ''
                          }`}
                        >
                          <div className="flashcard-face col-start-1 row-start-1 rounded-2xl border border-[#e5e8ef] dark:border-[#334155] bg-[#f7f8fa] dark:bg-[#0b1120] p-5 sm:p-8 flex flex-col justify-between gap-5 break-words">
                            <span className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf]">Pergunta</span>
                            <p className="font-display text-base sm:text-xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] leading-snug">
                              {currentCard.front}
                            </p>
                            <span className="text-xs text-[#526071] dark:text-[#94a3b8]">
                              Toque para ver a resposta
                            </span>
                          </div>

                          <div className="flashcard-face flashcard-back col-start-1 row-start-1 rounded-2xl border border-[#0f766e]/30 dark:border-[#2dd4bf]/30 bg-[#ecf7f5] dark:bg-[#0f2926] p-5 sm:p-8 flex flex-col justify-between gap-5 break-words">
                            <span className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf]">Resposta</span>
                            <p className="text-sm sm:text-lg text-[#0f172a] dark:text-[#f1f5f9] leading-relaxed">
                              {currentCard.back}
                            </p>
                            <span className="text-xs text-[#526071] dark:text-[#94a3b8]">
                              Toque para voltar à pergunta
                            </span>
                          </div>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFlipped(false);
                              setCardIndex((prev) => (prev - 1 + totalCards) % totalCards);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Anterior
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFlipped(false);
                              setCardIndex((prev) => (prev + 1) % totalCards);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
                          >
                            Próximo
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFlipped(false);
                              void onUpdateMastered(activeDeck.id, 0);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reiniciar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextCount = Math.min(totalCards, activeDeck.masteredCount + 1);
                              void onUpdateMastered(activeDeck.id, nextCount);
                              setFlipped(false);
                              if (cardIndex + 1 < totalCards) {
                                setCardIndex(cardIndex + 1);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Já sei este
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-[#526071] dark:text-[#94a3b8]">Sem flashcards neste material.</p>
                  )}
                </div>
              )}

              {mode === 'quiz' && (
                <div className="space-y-6">
                  {activeDeck.quiz.map((q, qIdx) => {
                    const chosen = answers[qIdx];
                    const answered = chosen !== undefined;
                    return (
                      <div
                        key={`q-${qIdx}`}
                        className="pb-6 border-b border-[#e5e8ef] dark:border-[#1f2937] last:border-b-0 last:pb-0 space-y-3"
                      >
                        <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                          <span className="tabular-nums mr-1.5">{qIdx + 1}.</span>
                          {q.question}
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const isCorrect = oIdx === q.answerIndex;
                            const isSelected = chosen === oIdx;
                            let style =
                              'border-[#e5e8ef] dark:border-[#334155] bg-[#f7f8fa] dark:bg-[#0b1120] text-[#0f172a] dark:text-[#f1f5f9] hover:border-[#0f766e]';
                            if (answered) {
                              if (isCorrect) {
                                style =
                                  'border-[#16a34a] dark:border-[#22c55e] bg-[#f0fdf4] dark:bg-[#14532d]/30 text-[#14532d] dark:text-[#86efac]';
                              } else if (isSelected) {
                                style =
                                  'border-[#dc2626] dark:border-[#ef4444] bg-[#fef2f2] dark:bg-[#7f1d1d]/30 text-[#7f1d1d] dark:text-[#fca5a5]';
                              } else {
                                style =
                                  'border-[#e5e8ef] dark:border-[#1f2937] bg-white dark:bg-[#111827] text-[#7a869a] dark:text-[#64748b]';
                              }
                            }
                            return (
                              <button
                                key={`opt-${oIdx}`}
                                type="button"
                                disabled={answered}
                                onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                                className={`w-full text-left px-4 py-2.5 text-sm border rounded-lg transition-colors ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {answered && (
                          <p className="text-xs text-[#526071] dark:text-[#94a3b8] leading-relaxed">
                            <span className="font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                              {chosen === q.answerIndex ? 'Correto. ' : 'Quase lá. '}
                            </span>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {Object.keys(answers).length > 0 && (
                    <div className="flex items-center justify-between pt-2 border-t border-[#e5e8ef] dark:border-[#1f2937]">
                      <p className="text-xs text-[#526071] dark:text-[#94a3b8] tabular-nums">
                        Acertos:{' '}
                        {
                          activeDeck.quiz.filter((q, idx) => answers[idx] === q.answerIndex)
                            .length
                        }
                        /{activeDeck.quiz.length}
                      </p>
                      <button
                        type="button"
                        onClick={() => setAnswers({})}
                        className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline"
                      >
                        Refazer quiz
                      </button>
                    </div>
                  )}
                </div>
              )}

              {mode === 'duvidas' && (
                <div className="space-y-4">
                  <p className="text-sm text-[#526071] dark:text-[#94a3b8] break-words">
                    Tire uma dúvida específica sobre <strong className="text-[#0f172a] dark:text-[#f1f5f9] font-medium">{activeDeck.topic}</strong>.
                  </p>
                  <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ex: Pode dar um exemplo prático do dia a dia?"
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                    />
                    <button
                      type="submit"
                      disabled={askingTutor || !question.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      Perguntar
                    </button>
                  </form>
                  {tutorError && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{tutorError}</p>}
                  {askingTutor && <p role="status" className="flex items-center gap-2 text-xs text-[#526071] dark:text-[#94a3b8]"><GoldStar size={14} />Preparando explicação...</p>}
                  {tutorReply && (
                    <div className="p-4 rounded-xl bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] text-sm text-[#0f172a] dark:text-[#f1f5f9] leading-relaxed whitespace-pre-wrap break-words">
                      {tutorReply}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
