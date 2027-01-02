import React, { useState } from 'react';
import { Check, Plus, Search, Trash2 } from 'lucide-react';
import { TaskCategory, TaskItem, TaskPriority } from '../types';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  formatShortDate,
  PRIORITY_LABELS,
  sanitizeField,
} from '../lib/utils';

interface TasksViewProps {
  tasks: TaskItem[];
  onCreateTask: (data: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string;
  }) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

type StatusFilter = 'all' | 'open' | 'done';

export function TasksView({
  tasks,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
}: TasksViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('open');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<TaskCategory>('pessoal');
  const [priority, setPriority] = useState<TaskPriority>('media');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.completed).length;
  const openCount = tasks.length - completedCount;

  const filtered = tasks.filter((t) => {
    if (filter === 'open' && t.completed) return false;
    if (filter === 'done' && !t.completed) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.notes.toLowerCase().includes(q) ||
      CATEGORY_LABELS[t.category].toLowerCase().includes(q)
    );
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = sanitizeField(title, BLUEPRINT_LIMITS.taskTitle);
    if (!cleanTitle) {
      setErrorMsg('Digite o nome da tarefa.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onCreateTask({
        title: cleanTitle,
        notes: sanitizeField(notes, BLUEPRINT_LIMITS.taskNotes),
        category,
        priority,
        dueDate: dueDate.trim(),
      });
      setTitle('');
      setNotes('');
      setDueDate('');
    } catch {
      setErrorMsg('Não foi possível criar a tarefa.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[980px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <div className="grid grid-cols-3 gap-3 sm:gap-4 border-b border-[#e5e8ef] dark:border-[#46161c] pb-5 sm:pb-6">
        <div>
          <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">Pendentes</p>
          <p className="font-display text-2xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums mt-1">
            {openCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">Concluídas</p>
          <p className="font-display text-2xl font-semibold text-[#8a6100] dark:text-[#e0a92e] tabular-nums mt-1">
            {completedCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">Total</p>
          <p className="font-display text-2xl font-semibold text-[#0f172a] dark:text-[#f1f5f9] tabular-nums mt-1">
            {tasks.length}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.taskTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Adicionar nova tarefa..."
            className="flex-1 px-3.5 py-2.5 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#bfa3a5] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
          />
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#8a6100] rounded-lg hover:bg-[#6f4e00] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.taskNotes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observação opcional"
            className="sm:col-span-1 px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#bfa3a5] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TaskCategory)}
            aria-label="Categoria"
            className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
          >
            <option value="pessoal">Pessoal</option>
            <option value="trabalho">Trabalho</option>
            <option value="estudo">Estudo</option>
            <option value="comunicacao">Comunicação</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            aria-label="Prioridade"
            className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100]"
          >
            <option value="baixa">Prioridade baixa</option>
            <option value="media">Prioridade média</option>
            <option value="alta">Prioridade alta</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="Data limite"
            className="px-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#160305] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#8a6100] tabular-nums"
          />
        </div>

        {errorMsg && <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{errorMsg}</p>}
      </form>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#e9edf3] dark:bg-[#371015] rounded-lg self-start">
            {(
              [
                { id: 'open', label: 'Pendentes' },
                { id: 'all', label: 'Todas' },
                { id: 'done', label: 'Concluídas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white dark:bg-[#160305] text-[#0f172a] dark:text-[#f1f5f9]'
                    : 'text-[#526071] dark:text-[#bfa3a5] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-[#7a869a] dark:text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar tarefas..."
              className="w-full pl-9 pr-3 py-2 text-xs text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#bfa3a5] dark:placeholder:text-[#64748b] bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-lg focus:outline-none focus:border-[#8a6100]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9]">
              Nenhuma tarefa por aqui.
            </p>
            <p className="text-xs text-[#526071] dark:text-[#bfa3a5]">
              Adicione acima ou peça diretamente à Angola IA.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#220609] border border-[#e5e8ef] dark:border-[#46161c] rounded-2xl divide-y divide-[#e5e8ef] dark:divide-[#46161c]">
            {filtered.map((task) => (
              <div
                key={task.id}
                className="p-4 flex items-start gap-3.5 hover:bg-[#f7f8fa]/70 dark:hover:bg-[#371015]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => void onToggleTask(task)}
                  aria-label={task.completed ? `Marcar ${task.title} como pendente` : `Concluir ${task.title}`}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    task.completed
                      ? 'bg-[#8a6100] border-[#8a6100] text-white'
                      : 'border-[#cbd5e1] dark:border-[#475569] bg-white dark:bg-[#160305] hover:border-[#8a6100]'
                  }`}
                >
                  {task.completed && <Check className="w-3.5 h-3.5" />}
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={`text-sm font-medium break-words ${
                      task.completed
                        ? 'line-through text-[#7a869a] dark:text-[#64748b]'
                        : 'text-[#0f172a] dark:text-[#f1f5f9]'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.notes && (
                    <p className="text-xs text-[#526071] dark:text-[#bfa3a5] leading-relaxed break-words">{task.notes}</p>
                  )}
                  <p className="text-xs text-[#7a869a] dark:text-[#64748b] tabular-nums">
                    {CATEGORY_LABELS[task.category]} · Prioridade{' '}
                    <span
                      className={
                        task.priority === 'alta' && !task.completed
                          ? 'text-[#b45309] dark:text-[#fbbf24] font-medium'
                          : ''
                      }
                    >
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                    {task.dueDate ? ` · ${formatShortDate(task.dueDate)}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void onDeleteTask(task.id)}
                  aria-label={`Excluir ${task.title}`}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-[#7a869a] dark:text-[#64748b] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/30 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
