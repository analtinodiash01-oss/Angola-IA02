import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  CheckSquare,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  ActiveTab,
  CustomSpecialist,
  PreferredStyle,
  StudyDeckItem,
  TaskItem,
  UserBrainProfile,
} from '../types';
import {
  BUILT_IN_SPECIALISTS,
  computeLevelInfo,
  getTodayIsoLocal,
  STYLE_LABELS,
} from '../lib/specialists';

interface BrainEvolutionViewProps {
  profile: UserBrainProfile;
  tasks: TaskItem[];
  decks: StudyDeckItem[];
  onSaveProfile: (patch: Partial<UserBrainProfile>) => Promise<void>;
  onSelectSpecialistForChat: (specialistId: string) => void;
  onOpenDeck: (deckId: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export function BrainEvolutionView({
  profile,
  tasks,
  decks,
  onSaveProfile,
  onSelectSpecialistForChat,
  onOpenDeck,
  onNavigate,
}: BrainEvolutionViewProps) {
  const [bio, setBio] = useState(profile.profileBio);
  const [goals, setGoals] = useState(profile.goals);
  const [projects, setProjects] = useState(profile.activeProjects);
  const [style, setStyle] = useState<PreferredStyle>(profile.preferredStyle);
  const [weeklyGoal, setWeeklyGoal] = useState(profile.weeklyGoal);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setBio(profile.profileBio);
    setGoals(profile.goals);
    setProjects(profile.activeProjects);
    setStyle(profile.preferredStyle);
    setWeeklyGoal(profile.weeklyGoal);
  }, [
    profile.profileBio,
    profile.goals,
    profile.activeProjects,
    profile.preferredStyle,
    profile.weeklyGoal,
  ]);

  const [newFact, setNewFact] = useState('');
  const [specName, setSpecName] = useState('');
  const [specInstruction, setSpecInstruction] = useState('');

  const level = computeLevelInfo(profile.xp);
  const todayIso = getTodayIsoLocal();

  // Compute real proactive alerts from user data
  const openTasks = tasks.filter((t) => !t.completed);
  const overdueOrToday = openTasks.filter((t) => t.dueDate && t.dueDate <= todayIso);
  const highPriority = openTasks.filter((t) => t.priority === 'alta');
  const decksToReview = decks.filter((d) => d.masteredCount < d.flashcards.length);

  const totalCards = decks.reduce((acc, d) => acc + d.flashcards.length, 0);
  const masteredCards = decks.reduce((acc, d) => acc + Math.min(d.masteredCount, d.flashcards.length), 0);
  const masteryPercent = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;

  async function handleSaveBrain(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        profileBio: bio.trim().slice(0, 400),
        goals: goals.trim().slice(0, 600),
        activeProjects: projects.trim().slice(0, 600),
        preferredStyle: style,
        weeklyGoal: Math.min(50, Math.max(1, Number(weeklyGoal) || 7)),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFact(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFact.trim().slice(0, 220);
    if (!trimmed || profile.memoryNotes.length >= 20) return;
    if (profile.memoryNotes.includes(trimmed)) {
      setNewFact('');
      return;
    }
    await onSaveProfile({
      memoryNotes: [trimmed, ...profile.memoryNotes].slice(0, 20),
      xp: profile.xp + 10,
    });
    setNewFact('');
  }

  async function handleDeleteFact(index: number) {
    const next = profile.memoryNotes.filter((_, i) => i !== index);
    await onSaveProfile({ memoryNotes: next });
  }

  async function handleAddCustomSpecialist(e: React.FormEvent) {
    e.preventDefault();
    const name = specName.trim().slice(0, 40);
    const instruction = specInstruction.trim().slice(0, 1200);
    if (!name || !instruction || profile.customSpecialists.length >= 6) return;
    const next: CustomSpecialist = {
      id: `custom-${Date.now()}`,
      name,
      instruction,
    };
    await onSaveProfile({
      customSpecialists: [...profile.customSpecialists, next],
    });
    setSpecName('');
    setSpecInstruction('');
  }

  async function handleDeleteCustomSpecialist(id: string) {
    await onSaveProfile({
      customSpecialists: profile.customSpecialists.filter((s) => s.id !== id),
    });
  }

  return (
    <div className="max-w-[1120px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* 1. Real Progress & Gamification */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#bfa3a5]">
            <span>Nível atual</span>
            <Trophy className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
            Nv. {level.level} · {level.title}
          </p>
          <div className="h-1.5 w-full bg-[#e5e8ef] dark:bg-[#46161c] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#8a6100] dark:bg-[#e0a92e] transition-all"
              style={{ width: `${level.progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-[#526071] dark:text-[#bfa3a5] tabular-nums">
            {level.currentXp} XP {level.nextLevelXp > level.currentXp ? `/ ${level.nextLevelXp} XP` : '(máximo)'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#bfa3a5]">
            <span>Ofensiva diária</span>
            <Flame className="w-4 h-4 text-[#ea580c] dark:text-[#fb923c]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
            {profile.streakDays} {profile.streakDays === 1 ? 'dia' : 'dias'}
          </p>
          <p className="text-[11px] text-[#526071] dark:text-[#bfa3a5]">
            {profile.lastActiveDate === todayIso
              ? 'Ativo hoje — continue firme!'
              : 'Envie uma mensagem para manter o ritmo.'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#bfa3a5]">
            <span>Domínio de estudos</span>
            <BookOpen className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
            {masteryPercent}%
          </p>
          <p className="text-[11px] text-[#526071] dark:text-[#bfa3a5] tabular-nums">
            {masteredCards}/{totalCards} cartões dominados
          </p>
        </div>

        <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#526071] dark:text-[#bfa3a5]">
            <span>Sessões registradas</span>
            <Target className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums">
            {profile.totalSessions}
          </p>
          <p className="text-[11px] text-[#526071] dark:text-[#bfa3a5] tabular-nums">
            Meta semanal: {profile.weeklyGoal} sessões
          </p>
        </div>
      </section>

      {/* 2. Proactive Briefing / Smart Alerts */}
      <section className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
            Resumo inteligente do seu dia
          </h2>
        </div>

        {overdueOrToday.length === 0 && highPriority.length === 0 && decksToReview.length === 0 ? (
          <p className="text-sm text-[#526071] dark:text-[#bfa3a5]">
            Tudo em dia! Crie um novo estudo ou teste o modo <strong>Professor Avaliador (0–20)</strong> para continuar evoluindo.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(overdueOrToday.length > 0 || highPriority.length > 0) && (
              <div className="border border-[#e5e8ef] dark:border-[#46161c] rounded-xl p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-[#ea580c]" />
                    Tarefas em foco ({overdueOrToday.length || highPriority.length})
                  </p>
                  <p className="text-xs text-[#526071] dark:text-[#bfa3a5] truncate">
                    {(overdueOrToday[0] ?? highPriority[0])?.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="px-3 py-1.5 text-xs font-medium text-[#8a6100] dark:text-[#e0a92e] bg-[#fbf3dc] dark:bg-[#8a6100]/20 rounded-lg hover:opacity-90 shrink-0"
                >
                  Ver
                </button>
              </div>
            )}

            {decksToReview.length > 0 && (
              <div className="border border-[#e5e8ef] dark:border-[#46161c] rounded-xl p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
                    Revisão sugerida
                  </p>
                  <p className="text-xs text-[#526071] dark:text-[#bfa3a5] truncate">
                    {decksToReview[0].topic} ({decksToReview[0].masteredCount}/{decksToReview[0].flashcards.length} dominados)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDeck(decksToReview[0].id)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] shrink-0"
                >
                  Revisar
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Long-Term Memory ("Cérebro Pessoal") */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveBrain}
          className="lg:col-span-7 bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Cérebro Pessoal (Memória da IA)
            </h2>
          </div>
          <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">
            Tudo o que você salvar aqui acompanha a Angola IA automaticamente em todas as conversas.
          </p>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9]">Quem você é / curso / área</span>
              <input
                type="text"
                maxLength={400}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex: Estudante de Engenharia Informática em Luanda"
                className="w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9]">Metas atuais</span>
              <textarea
                rows={2}
                maxLength={600}
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="Ex: Passar nos exames finais com média 16+, dominar TypeScript e lançar meu app."
                className="w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100] resize-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9]">Projetos ativos</span>
              <textarea
                rows={2}
                maxLength={600}
                value={projects}
                onChange={(e) => setProjects(e.target.value)}
                placeholder="Ex: TCC sobre segurança de dados, site de portfólio..."
                className="w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100] resize-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9]">Estilo preferido</span>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as PreferredStyle)}
                  className="w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
                >
                  {(Object.keys(STYLE_LABELS) as PreferredStyle[]).map((k) => (
                    <option key={k} value={k}>
                      {STYLE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9]">Meta semanal (sessões)</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Salvando...' : 'Salvar memória'}
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-[#8a6100] dark:text-[#e0a92e]">
                Memória atualizada!
              </span>
            )}
          </div>
        </form>

        <div className="lg:col-span-5 bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Fatos memorizados ({profile.memoryNotes.length}/20)
            </h3>
            <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">
              No chat você também pode dizer: &ldquo;lembra que...&rdquo;
            </p>
          </div>

          <form onSubmit={handleAddFact} className="flex gap-2">
            <input
              type="text"
              maxLength={220}
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              placeholder="Adicionar preferência ou fato..."
              className="flex-1 min-w-0 px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
            />
            <button
              type="submit"
              disabled={!newFact.trim() || profile.memoryNotes.length >= 20}
              aria-label="Adicionar memória"
              className="px-3 py-2 bg-[#8a6100] text-white rounded-lg hover:bg-[#6f4e00] disabled:opacity-40 shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          {profile.memoryNotes.length === 0 ? (
            <p className="text-xs text-[#7a869a] dark:text-[#64748b] py-3">
              Nenhum fato salvo ainda.
            </p>
          ) : (
            <ul className="divide-y divide-[#e5e8ef] dark:divide-[#46161c] max-h-72 overflow-y-auto">
              {profile.memoryNotes.map((fact, idx) => (
                <li key={`${fact}-${idx}`} className="py-2.5 flex items-start justify-between gap-2">
                  <span className="text-xs text-[#0f172a] dark:text-[#e2e8f0] leading-relaxed min-w-0 break-words">
                    {fact}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFact(idx)}
                    aria-label="Remover memória"
                    className="p-1 text-[#7a869a] hover:text-[#dc2626] dark:hover:text-[#f87171] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 4. Specialists (1-click modes + custom) */}
      <section className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#8a6100] dark:text-[#e0a92e]" />
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
            Especialistas em 1 clique
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BUILT_IN_SPECIALISTS.map((spec) => (
            <div
              key={spec.id}
              className="border border-[#e5e8ef] dark:border-[#46161c] rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">{spec.name}</p>
                <p className="text-xs text-[#526071] dark:text-[#bfa3a5] leading-relaxed">
                  {spec.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSpecialistForChat(spec.id)}
                className="self-start px-3 py-1.5 text-xs font-medium text-[#8a6100] dark:text-[#e0a92e] bg-[#fbf3dc] dark:bg-[#8a6100]/20 rounded-lg hover:opacity-90"
              >
                Usar no chat
              </button>
            </div>
          ))}

          {profile.customSpecialists.map((spec) => (
            <div
              key={spec.id}
              className="border border-[#8a6100]/30 dark:border-[#e0a92e]/30 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                    {spec.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustomSpecialist(spec.id)}
                    aria-label={`Excluir ${spec.name}`}
                    className="p-1 text-[#7a869a] hover:text-[#dc2626] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#526071] dark:text-[#bfa3a5] line-clamp-2">
                  {spec.instruction}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSpecialistForChat(spec.id)}
                className="self-start px-3 py-1.5 text-xs font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00]"
              >
                Usar no chat
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddCustomSpecialist}
          className="border-t border-[#e5e8ef] dark:border-[#46161c] pt-5 space-y-3"
        >
          <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
            Criar especialista próprio ({profile.customSpecialists.length}/6)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              maxLength={40}
              value={specName}
              onChange={(e) => setSpecName(e.target.value)}
              placeholder="Nome (ex: Coach de Inglês)"
              className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
            />
            <input
              type="text"
              maxLength={1200}
              value={specInstruction}
              onChange={(e) => setSpecInstruction(e.target.value)}
              placeholder="Instrução: como ele deve responder e o que cobrar..."
              className="sm:col-span-2 px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
            />
          </div>
          <button
            type="submit"
            disabled={
              !specName.trim() ||
              !specInstruction.trim() ||
              profile.customSpecialists.length >= 6
            }
            className="px-4 py-2 text-xs font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] disabled:opacity-40"
          >
            Salvar especialista
          </button>
        </form>
      </section>
    </div>
  );
}
