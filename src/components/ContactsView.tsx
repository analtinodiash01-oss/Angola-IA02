import { GoldStar } from './GoldStar';
import React, { useState } from 'react';
import {
  ExternalLink,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ContactItem } from '../types';
import {
  BLUEPRINT_LIMITS,
  buildTelUrl,
  buildWhatsAppUrl,
  isValidPhone,
  sanitizeField,
} from '../lib/utils';

interface ContactsViewProps {
  contacts: ContactItem[];
  onCreateContact: (data: {
    name: string;
    phone: string;
    relationship: string;
    notes: string;
  }) => Promise<void>;
  onUpdateContact: (
    id: string,
    data: { name: string; phone: string; relationship: string; notes: string }
  ) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onTransformText: (text: string, action: string) => Promise<string>;
}

export function ContactsView({
  contacts,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onTransformText,
}: ContactsViewProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ContactItem | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [quickPhone, setQuickPhone] = useState('');
  const [quickMessage, setQuickMessage] = useState('');
  const [polishing, setPolishing] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);

  const filtered = contacts.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.relationship.toLowerCase().includes(q)
    );
  });

  function openNew() {
    setEditing(null);
    setName('');
    setPhone('');
    setRelationship('');
    setNotes('');
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(contact: ContactItem) {
    setEditing(contact);
    setName(contact.name);
    setPhone(contact.phone);
    setRelationship(contact.relationship);
    setNotes(contact.notes);
    setFormError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = sanitizeField(name, BLUEPRINT_LIMITS.contactName);
    const cleanPhone = sanitizeField(phone, BLUEPRINT_LIMITS.contactPhone);
    const cleanRel = sanitizeField(relationship, BLUEPRINT_LIMITS.contactRelationship);
    const cleanNotes = sanitizeField(notes, BLUEPRINT_LIMITS.contactNotes);

    if (!cleanName) {
      setFormError('Informe o nome do contato.');
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      setFormError('Use um número válido (ex: +55 11 99999-9999).');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: cleanName,
        phone: cleanPhone,
        relationship: cleanRel,
        notes: cleanNotes,
      };
      if (editing) {
        await onUpdateContact(editing.id, payload);
      } else {
        await onCreateContact(payload);
      }
      setShowForm(false);
    } catch {
      setFormError('Não foi possível salvar o contato. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePolishMessage() {
    if (!quickMessage.trim() || polishing) return;
    setPolishing(true);
    setQuickError(null);
    try {
      const improved = await onTransformText(quickMessage, 'whatsapp');
      if (improved) setQuickMessage(improved);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Erro ao melhorar mensagem.');
    } finally {
      setPolishing(false);
    }
  }

  const quickWaUrl = buildWhatsAppUrl(quickPhone, quickMessage);
  const quickTelUrl = buildTelUrl(quickPhone);

  return (
    <div className="max-w-[1120px] mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-4 sm:p-6 space-y-4 min-w-0">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
              Ação rápida
            </h2>
            <p className="text-sm text-[#526071] dark:text-[#94a3b8]">
              Escolha um contato ao lado ou digite um número para enviar WhatsApp ou ligar.
            </p>
          </div>

          <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
            Telefone (com DDD)
            <input
              type="tel"
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
              placeholder="Ex: 11 99999-9999"
              className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono tabular-nums text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
            />
          </label>

          <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
            Mensagem para WhatsApp
            <textarea
              rows={4}
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              placeholder="Escreva o que deseja enviar..."
              className="mt-1.5 w-full px-3 py-2.5 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e] resize-y"
            />
          </label>

          {quickError && (
            <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{quickError}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={quickWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4" />
              Enviar WhatsApp
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {quickTelUrl ? (
              <a
                href={quickTelUrl}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4" />
                Ligar
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#7a869a] dark:text-[#64748b] border border-[#e5e8ef] dark:border-[#334155] rounded-lg whitespace-nowrap shrink-0">
                <Phone className="w-4 h-4" />
                Ligar
              </span>
            )}

            <button
              type="button"
              onClick={() => void handlePolishMessage()}
              disabled={!quickMessage.trim() || polishing}
              className="px-3 py-2 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {polishing && <><GoldStar size={14} />{' '}</>}
              {polishing ? 'Ajustando...' : 'Melhorar texto'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#7a869a] dark:text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar contato..."
                className="w-full pl-9 pr-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg focus:outline-none focus:border-[#0f766e]"
              />
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0f172a] dark:bg-[#0f766e] rounded-lg hover:bg-[#1e293b] dark:hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Novo contato
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#0f172a] dark:text-[#f1f5f9]">
                {contacts.length === 0
                  ? 'Sua agenda ainda está vazia.'
                  : 'Nenhum contato encontrado para esta busca.'}
              </p>
              <p className="text-xs text-[#526071] dark:text-[#94a3b8]">
                {contacts.length === 0
                  ? 'Salve contatos frequentes para que a Angola IA encontre os números automaticamente ao pedir mensagens ou ligações.'
                  : 'Tente buscar por outro nome ou telefone.'}
              </p>
              {contacts.length === 0 && (
                <button
                  type="button"
                  onClick={openNew}
                  className="mt-1 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors"
                >
                  Adicionar primeiro contato
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-2xl divide-y divide-[#e5e8ef] dark:divide-[#1f2937]">
              {filtered.map((c) => {
                const waUrl = buildWhatsAppUrl(c.phone, quickMessage);
                const telUrl = buildTelUrl(c.phone);
                return (
                  <div
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f7f8fa]/70 dark:hover:bg-[#1e293b]/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setQuickPhone(c.phone)}
                      className="text-left min-w-0 flex-1 space-y-0.5"
                    >
                      <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                        {c.name}
                      </p>
                      <p className="text-xs text-[#526071] dark:text-[#94a3b8] font-mono tabular-nums">
                        {c.phone}
                        {c.relationship ? ` · ${c.relationship}` : ''}
                      </p>
                      {c.notes && (
                        <p className="text-xs text-[#7a869a] dark:text-[#64748b] truncate">{c.notes}</p>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir WhatsApp"
                        className="px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#ecf7f5] dark:hover:bg-[#0f766e]/20 transition-colors whitespace-nowrap"
                      >
                        WhatsApp
                      </a>
                      <a
                        href={telUrl}
                        title="Ligar"
                        className="px-3 py-1.5 text-xs font-medium text-[#0f172a] dark:text-[#f1f5f9] border border-[#e5e8ef] dark:border-[#334155] rounded-lg hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] transition-colors whitespace-nowrap"
                      >
                        Ligar
                      </a>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Editar ${c.name}`}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteContact(c.id)}
                        aria-label={`Remover ${c.name}`}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/30 hover:text-[#dc2626] dark:hover:text-[#f87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-[#0f172a]/50 dark:bg-black/65 flex items-center justify-center p-4 pt-safe pb-safe">
          <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-white dark:bg-[#111827] rounded-2xl border border-[#e5e8ef] dark:border-[#1f2937] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                {editing ? 'Editar contato' : 'Novo contato'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Fechar formulário"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Nome
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.contactName}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Souza"
                  className="mt-1 w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                />
              </label>

              <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Telefone / WhatsApp
                <input
                  type="tel"
                  required
                  maxLength={BLUEPRINT_LIMITS.contactPhone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex: +55 11 99999-9999"
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                />
              </label>

              <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Grupo ou relação
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.contactRelationship}
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Ex: Família, Trabalho, Faculdade"
                  className="mt-1 w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                />
              </label>

              <label className="block text-xs font-medium text-[#526071] dark:text-[#94a3b8]">
                Observações
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.contactNotes}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full px-3 py-2 text-sm text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#94a3b8] dark:placeholder:text-[#64748b] bg-[#f7f8fa] dark:bg-[#0b1120] border border-[#e5e8ef] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#0f766e]"
                />
              </label>

              {formError && (
                <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">{formError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
