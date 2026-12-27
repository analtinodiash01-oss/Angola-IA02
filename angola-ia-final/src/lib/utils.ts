export const BLUEPRINT_LIMITS = {
  ownerId: 128,
  taskTitle: 160,
  taskNotes: 1000,
  dueDate: 20,
  contactName: 100,
  contactPhone: 25,
  contactRelationship: 60,
  contactNotes: 300,
  noteTitle: 140,
  noteContent: 12000,
  deckTopic: 140,
  deckSubject: 80,
  deckSummary: 6000,
  deckMaxFlashcards: 20,
  deckMaxQuiz: 10,
  messageText: 10000,
  messageMaxActions: 8,
} as const;

export const PHONE_PATTERN = /^[0-9+()\-\s]+$/;
export const DUE_DATE_PATTERN = /^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$/;

export function cleanPhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function normalizeWhatsAppNumber(phone: string): string {
  const digits = cleanPhoneDigits(phone);
  if (!digits) return '';
  // Local Angola (9 digits starting with 9) -> prefix +244
  if (digits.length === 9 && digits.startsWith('9')) {
    return `244${digits}`;
  }
  // Local Brazil with DDD (10 or 11 digits) -> prefix +55
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encodedMsg = encodeURIComponent(message.trim());
  if (normalized) {
    return `https://wa.me/${normalized}${encodedMsg ? `?text=${encodedMsg}` : ''}`;
  }
  return `https://wa.me/${encodedMsg ? `?text=${encodedMsg}` : ''}`;
}

export function buildTelUrl(phone: string): string {
  const sanitized = phone.trim().replace(/[^\d+]/g, '');
  return sanitized ? `tel:${sanitized}` : '';
}

export function sanitizeField(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeDueDate(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  return DUE_DATE_PATTERN.test(trimmed) ? trimmed : '';
}

export function sanitizeSafeUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeActionForFirestore(action: {
  type?: unknown;
  title?: unknown;
  contactName?: unknown;
  phone?: unknown;
  message?: unknown;
  reason?: unknown;
  notes?: unknown;
  category?: unknown;
  priority?: unknown;
  dueDate?: unknown;
  content?: unknown;
  kind?: unknown;
  topic?: unknown;
  subject?: unknown;
  fact?: unknown;
  prompt?: unknown;
  style?: unknown;
  aspectRatio?: unknown;
}) {
  const validTypes = ['whatsapp', 'call', 'task', 'note', 'study', 'memory', 'image_template'];
  const type = validTypes.includes(String(action.type))
    ? (String(action.type) as 'whatsapp' | 'call' | 'task' | 'note' | 'study' | 'memory' | 'image_template')
    : 'note';

  const base: Record<string, string> = {
    type,
    title: sanitizeField(String(action.title ?? 'Ação'), 160) || 'Ação',
  };

  if (typeof action.contactName === 'string') base.contactName = sanitizeField(action.contactName, 100);
  if (typeof action.phone === 'string') base.phone = sanitizeField(action.phone, 25);
  if (typeof action.message === 'string') base.message = sanitizeField(action.message, 2000);
  if (typeof action.reason === 'string') base.reason = sanitizeField(action.reason, 200);
  if (typeof action.notes === 'string') base.notes = sanitizeField(action.notes, 800);
  if (typeof action.category === 'string') {
    base.category = ['pessoal', 'trabalho', 'estudo', 'comunicacao'].includes(action.category)
      ? action.category
      : 'pessoal';
  }
  if (typeof action.priority === 'string') {
    base.priority = ['baixa', 'media', 'alta'].includes(action.priority)
      ? action.priority
      : 'media';
  }
  if (typeof action.dueDate === 'string') base.dueDate = sanitizeDueDate(action.dueDate);
  if (typeof action.content === 'string') base.content = sanitizeField(action.content, 4000);
  if (typeof action.kind === 'string') {
    base.kind = ['ditado', 'texto', 'whatsapp', 'email'].includes(action.kind)
      ? action.kind
      : 'texto';
  }
  if (typeof action.topic === 'string') base.topic = sanitizeField(action.topic, 140);
  if (typeof action.subject === 'string') base.subject = sanitizeField(action.subject, 80);
  if (typeof action.fact === 'string') base.fact = sanitizeField(action.fact, 240);
  if (typeof action.prompt === 'string') base.prompt = sanitizeField(action.prompt, 600);
  if (typeof action.style === 'string') base.style = sanitizeField(action.style, 60);
  if (typeof action.aspectRatio === 'string') {
    base.aspectRatio = ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(action.aspectRatio)
      ? action.aspectRatio
      : '1:1';
  }

  return base;
}

export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  return (
    trimmed.length >= 6 &&
    trimmed.length <= BLUEPRINT_LIMITS.contactPhone &&
    PHONE_PATTERN.test(trimmed)
  );
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fileToImageAttachment(file: File): Promise<{
  data: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  previewUrl: string;
  name: string;
}> {
  const allowed: Array<'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'> = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ];
  const mimeType = allowed.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif')
    ? (file.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif')
    : 'image/jpeg';

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Não foi possível ler a imagem.'));
        return;
      }
      resolve({
        data: result.slice(commaIdx + 1),
        mimeType,
        previewUrl: result,
        name: file.name || 'imagem.jpg',
      });
    };
    reader.onerror = () => reject(new Error('Erro ao carregar o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

export const CATEGORY_LABELS: Record<'pessoal' | 'trabalho' | 'estudo' | 'comunicacao', string> = {
  pessoal: 'Pessoal',
  trabalho: 'Trabalho',
  estudo: 'Estudo',
  comunicacao: 'Comunicação',
};

export const PRIORITY_LABELS: Record<'baixa' | 'media' | 'alta', string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

export const NOTE_KIND_LABELS: Record<'ditado' | 'texto' | 'whatsapp' | 'email', string> = {
  ditado: 'Ditado',
  texto: 'Texto',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
};
