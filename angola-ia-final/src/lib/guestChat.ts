import { AssistantAction, ChatMessageItem } from '../types';

export const GUEST_MESSAGE_LIMIT = 7;
const GUEST_STORAGE_KEY = 'angola-ia-guest-chat-v1';

interface StoredGuestMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions: AssistantAction[];
}

export interface GuestChatState {
  messages: ChatMessageItem[];
  sentCount: number;
}

export function loadGuestChatState(): GuestChatState {
  if (typeof window === 'undefined') {
    return { messages: [], sentCount: 0 };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return { messages: [], sentCount: 0 };
    const parsed = JSON.parse(raw) as {
      messages?: unknown;
      sentCount?: unknown;
    };

    const messages: ChatMessageItem[] = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter(
            (m): m is StoredGuestMessage =>
              typeof m === 'object' &&
              m !== null &&
              typeof (m as StoredGuestMessage).id === 'string' &&
              ((m as StoredGuestMessage).role === 'user' ||
                (m as StoredGuestMessage).role === 'assistant') &&
              typeof (m as StoredGuestMessage).text === 'string'
          )
          .slice(-40)
          .map((m) => ({
            id: m.id,
            ownerId: 'guest',
            role: m.role,
            text: m.text,
            actions: Array.isArray(m.actions) ? m.actions : [],
          }))
      : [];

    const userMsgCount = messages.filter((m) => m.role === 'user').length;
    const rawSent = typeof parsed.sentCount === 'number' && Number.isFinite(parsed.sentCount)
      ? Math.max(0, Math.floor(parsed.sentCount))
      : userMsgCount;

    return {
      messages,
      sentCount: Math.max(rawSent, userMsgCount),
    };
  } catch {
    return { messages: [], sentCount: 0 };
  }
}

export function saveGuestChatState(state: GuestChatState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = {
      sentCount: Math.max(0, Math.floor(state.sentCount)),
      messages: state.messages.slice(-40).map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        actions: Array.isArray(m.actions) ? m.actions : [],
      })),
    };
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // storage quota or private mode
  }
}
