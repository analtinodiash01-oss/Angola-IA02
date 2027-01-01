import { apiFetch } from './lib/apiFetch';
import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BookOpen,
  Brain,
  CheckSquare,
  Image as ImageIcon,
  LogOut,
  Maximize2,
  MessageSquareText,
  Mic,
  Minimize2,
  Moon,
  Palette,
  Phone,
  Plus,
  Sun,
} from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { useFullscreen } from './hooks/useFullscreen';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
} from './lib/firebase';
import {
  ActiveTab,
  AssistantAction,
  ChatMessageItem,
  ContactItem,
  ImageAttachment,
  NoteItem,
  NoteKind,
  ResponseMode,
  StudyDeckItem,
  TaskCategory,
  TaskItem,
  TaskPriority,
  UserBrainProfile,
  WebSource,
} from './types';
import {
  BLUEPRINT_LIMITS,
  sanitizeActionForFirestore,
  sanitizeDueDate,
  sanitizeField,
} from './lib/utils';
import {
  GUEST_MESSAGE_LIMIT,
  loadGuestChatState,
  saveGuestChatState,
} from './lib/guestChat';
import {
  createEmptyBrainProfile,
  getTodayIsoLocal,
  getYesterdayIsoLocal,
  resolveSpecialistPrompt,
} from './lib/specialists';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { AssistantView } from './components/AssistantView';
import { PhotoEditorView } from './components/PhotoEditorView';
import { ContactsView } from './components/ContactsView';
import { DictationView } from './components/DictationView';
import { TasksView } from './components/TasksView';
import { StudyView } from './components/StudyView';
import { ProPanel } from './components/ProPanel';
import { useProStatus } from './lib/useProStatus';
import { BrainEvolutionView } from './components/BrainEvolutionView';
import { ImageStudioView, StudioPrefill } from './components/ImageStudioView';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof MessageSquareText;
}> = [
  { id: 'assistant', label: 'Angola IA', shortLabel: 'IA', icon: MessageSquareText },
  { id: 'photo', label: 'Editor de Fotos', shortLabel: 'Fotos', icon: ImageIcon },
  { id: 'study', label: 'Estudos', shortLabel: 'Estudos', icon: BookOpen },
  { id: 'dictation', label: 'Ditado e Textos', shortLabel: 'Textos', icon: Mic },
  { id: 'tasks', label: 'Tarefas', shortLabel: 'Tarefas', icon: CheckSquare },
  { id: 'contacts', label: 'WhatsApp e Ligações', shortLabel: 'Contatos', icon: Phone },
];

const SIDEBAR_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof MessageSquareText;
}> = [
  ...NAV_ITEMS,
  { id: 'image_studio', label: 'Gerar Imagens', shortLabel: 'Criar', icon: Palette },
  { id: 'brain', label: 'Cérebro & Evolução', shortLabel: 'Cérebro', icon: Brain },
];

const VIEW_TITLES: Record<ActiveTab, string> = {
  assistant: 'Angola IA',
  photo: 'Editor de Fotos',
  image_studio: 'Gerar Imagens e Modelos',
  study: 'Estudos',
  dictation: 'Ditado e Textos',
  tasks: 'Tarefas',
  contacts: 'WhatsApp e Ligações',
  brain: 'Cérebro & Evolução',
};

function Workspace() {
  const { isDark, toggleTheme } = useTheme();
  const { isFullscreen, isImmersiveFallback, toggleFullscreen } = useFullscreen();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const isProUser = useProStatus(activeTab);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [decks, setDecks] = useState<StudyDeckItem[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [guestMessages, setGuestMessages] = useState<ChatMessageItem[]>(
    () => loadGuestChatState().messages
  );
  const [guestSentCount, setGuestSentCount] = useState<number>(
    () => loadGuestChatState().sentCount
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [selectedSpecialistId, setSelectedSpecialistId] = useState<string>('geral');
  const [pendingChatImage, setPendingChatImage] = useState<ImageAttachment | null>(null);
  const [pendingStudioPrefill, setPendingStudioPrefill] = useState<StudioPrefill | null>(null);
  const [pendingEditorImage, setPendingEditorImage] = useState<{ url: string; name: string } | null>(null);
  const [brainProfile, setBrainProfile] = useState<UserBrainProfile>(() =>
    createEmptyBrainProfile('')
  );

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingActions, setStreamingActions] = useState<AssistantAction[]>([]);
  const [streamingSources, setStreamingSources] = useState<WebSource[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const brainProfileRef = useRef<UserBrainProfile>(brainProfile);
  brainProfileRef.current = brainProfile;

  useEffect(() => {
    saveGuestChatState({ messages: guestMessages, sentCount: guestSentCount });
  }, [guestMessages, guestSentCount]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) {
      setTasks([]);
      setContacts([]);
      setNotes([]);
      setDecks([]);
      setMessages([]);
      setBrainProfile(createEmptyBrainProfile(''));
      return;
    }

    const tasksPath = `users/${uid}/tasks`;
    const tasksQuery = query(collection(db, tasksPath), where('ownerId', '==', uid), limit(60));
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as TaskItem));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setTasks(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, tasksPath)
    );

    const contactsPath = `users/${uid}/contacts`;
    const contactsQuery = query(collection(db, contactsPath), where('ownerId', '==', uid), limit(60));
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ContactItem));
        items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setContacts(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, contactsPath)
    );

    const notesPath = `users/${uid}/notes`;
    const notesQuery = query(collection(db, notesPath), where('ownerId', '==', uid), limit(60));
    const unsubNotes = onSnapshot(
      notesQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as NoteItem));
        items.sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setNotes(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, notesPath)
    );

    const decksPath = `users/${uid}/studyDecks`;
    const decksQuery = query(collection(db, decksPath), where('ownerId', '==', uid), limit(30));
    const unsubDecks = onSnapshot(
      decksQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudyDeckItem));
        items.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setDecks(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, decksPath)
    );

    const msgPath = `users/${uid}/messages`;
    const msgQuery = query(collection(db, msgPath), where('ownerId', '==', uid), limit(60));
    const unsubMsg = onSnapshot(
      msgQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessageItem));
        items.sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
        setMessages(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, msgPath)
    );

    const brainPath = `users/${uid}/profile/brain`;
    const unsubBrain = onSnapshot(
      doc(db, brainPath),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserBrainProfile>;
          setBrainProfile({
            ...createEmptyBrainProfile(uid),
            ...data,
            ownerId: uid,
            memoryNotes: Array.isArray(data.memoryNotes) ? data.memoryNotes.slice(0, 20) : [],
            customSpecialists: Array.isArray(data.customSpecialists)
              ? data.customSpecialists.slice(0, 6)
              : [],
          });
        } else {
          setBrainProfile(createEmptyBrainProfile(uid));
        }
      },
      (error) => {
        console.warn('Brain profile listener warning:', error);
      }
    );

    return () => {
      unsubTasks();
      unsubContacts();
      unsubNotes();
      unsubDecks();
      unsubMsg();
      unsubBrain();
    };
  }, [authReady, uid]);

  async function saveBrainProfile(patch: Partial<UserBrainProfile>) {
    if (!uid) return;
    const current = brainProfileRef.current;
    const next: UserBrainProfile = {
      ownerId: uid,
      profileBio: sanitizeField(patch.profileBio ?? current.profileBio, 400),
      goals: sanitizeField(patch.goals ?? current.goals, 600),
      activeProjects: sanitizeField(patch.activeProjects ?? current.activeProjects, 600),
      preferredStyle: ['direto', 'didatico', 'tecnico', 'executivo'].includes(
        patch.preferredStyle ?? current.preferredStyle
      )
        ? (patch.preferredStyle ?? current.preferredStyle)
        : 'direto',
      memoryNotes: (patch.memoryNotes ?? current.memoryNotes)
        .map((n) => sanitizeField(String(n), 220))
        .filter(Boolean)
        .slice(0, 20),
      customSpecialists: (patch.customSpecialists ?? current.customSpecialists)
        .map((s) => ({
          id: sanitizeField(s.id, 60) || `custom-${Date.now()}`,
          name: sanitizeField(s.name, 40) || 'Especialista',
          instruction: sanitizeField(s.instruction, 1200),
        }))
        .filter((s) => s.instruction.length > 0)
        .slice(0, 6),
      xp: Math.max(0, Math.min(1000000, Math.floor(patch.xp ?? current.xp))),
      streakDays: Math.max(0, Math.min(3650, Math.floor(patch.streakDays ?? current.streakDays))),
      lastActiveDate: sanitizeDueDate(patch.lastActiveDate ?? current.lastActiveDate),
      totalSessions: Math.max(0, Math.min(100000, Math.floor(patch.totalSessions ?? current.totalSessions))),
      weeklyGoal: Math.max(1, Math.min(50, Math.floor(patch.weeklyGoal ?? current.weeklyGoal))),
    };

    brainProfileRef.current = next;
    setBrainProfile(next);

    try {
      await setDoc(doc(db, `users/${uid}/profile/brain`), {
        ...next,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError('Não foi possível salvar sua memória agora.');
      console.error(error);
    }
  }

  async function awardProgress(xpDelta: number, countSession = false) {
    if (!uid) return;
    const current = brainProfileRef.current;
    const todayIso = getTodayIsoLocal();
    const yesterdayIso = getYesterdayIsoLocal();

    let nextStreak = current.streakDays;
    if (current.lastActiveDate === todayIso) {
      nextStreak = Math.max(1, current.streakDays);
    } else if (current.lastActiveDate === yesterdayIso) {
      nextStreak = Math.max(1, current.streakDays) + 1;
    } else {
      nextStreak = 1;
    }

    await saveBrainProfile({
      xp: current.xp + Math.max(0, xpDelta),
      streakDays: nextStreak,
      lastActiveDate: todayIso,
      totalSessions: countSession ? current.totalSessions + 1 : current.totalSessions,
    });
  }

  function reportError(message: string) {
    setGlobalError(message);
  }

  async function createTask(data: {
    title: string;
    notes: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string;
  }) {
    if (!uid) return;
    const path = `users/${uid}/tasks`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        title: sanitizeField(data.title, BLUEPRINT_LIMITS.taskTitle) || 'Nova tarefa',
        notes: sanitizeField(data.notes, BLUEPRINT_LIMITS.taskNotes),
        category: ['pessoal', 'trabalho', 'estudo', 'comunicacao'].includes(data.category)
          ? data.category
          : 'pessoal',
        priority: ['baixa', 'media', 'alta'].includes(data.priority)
          ? data.priority
          : 'media',
        dueDate: sanitizeDueDate(data.dueDate),
        completed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError('Não foi possível salvar a tarefa.');
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function toggleTask(task: TaskItem) {
    if (!uid) return;
    const path = `users/${uid}/tasks/${task.id}`;
    const willComplete = !task.completed;
    try {
      await updateDoc(doc(db, path), {
        completed: willComplete,
        updatedAt: serverTimestamp(),
      });
      if (willComplete) {
        await awardProgress(15, false);
      }
    } catch (error) {
      reportError('Não foi possível atualizar a tarefa.');
      console.error(error);
    }
  }

  async function deleteTask(id: string) {
    if (!uid) return;
    const path = `users/${uid}/tasks/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      reportError('Não foi possível excluir a tarefa.');
      console.error(error);
    }
  }

  async function createContact(data: {
    name: string;
    phone: string;
    relationship: string;
    notes: string;
  }) {
    if (!uid) return;
    const path = `users/${uid}/contacts`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        name: sanitizeField(data.name, BLUEPRINT_LIMITS.contactName),
        phone: sanitizeField(data.phone, BLUEPRINT_LIMITS.contactPhone),
        relationship: sanitizeField(data.relationship, BLUEPRINT_LIMITS.contactRelationship),
        notes: sanitizeField(data.notes, BLUEPRINT_LIMITS.contactNotes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError('Não foi possível salvar o contato.');
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function updateContact(
    id: string,
    data: { name: string; phone: string; relationship: string; notes: string }
  ) {
    if (!uid) return;
    const path = `users/${uid}/contacts/${id}`;
    try {
      await updateDoc(doc(db, path), {
        name: sanitizeField(data.name, BLUEPRINT_LIMITS.contactName),
        phone: sanitizeField(data.phone, BLUEPRINT_LIMITS.contactPhone),
        relationship: sanitizeField(data.relationship, BLUEPRINT_LIMITS.contactRelationship),
        notes: sanitizeField(data.notes, BLUEPRINT_LIMITS.contactNotes),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError('Não foi possível atualizar o contato.');
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function deleteContact(id: string) {
    if (!uid) return;
    const path = `users/${uid}/contacts/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      reportError('Não foi possível remover o contato.');
      console.error(error);
    }
  }

  async function createNote(data: { title: string; content: string; kind: NoteKind }): Promise<string> {
    if (!uid) return '';
    const path = `users/${uid}/notes`;
    try {
      const ref = await addDoc(collection(db, path), {
        ownerId: uid,
        title: sanitizeField(data.title, BLUEPRINT_LIMITS.noteTitle) || 'Novo texto',
        content: sanitizeField(data.content, BLUEPRINT_LIMITS.noteContent),
        kind: ['ditado', 'texto', 'whatsapp', 'email'].includes(data.kind) ? data.kind : 'texto',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return ref.id;
    } catch (error) {
      reportError('Não foi possível salvar o texto.');
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function updateNote(
    id: string,
    data: { title: string; content: string; kind: NoteKind }
  ) {
    if (!uid) return;
    const path = `users/${uid}/notes/${id}`;
    try {
      await updateDoc(doc(db, path), {
        title: sanitizeField(data.title, BLUEPRINT_LIMITS.noteTitle) || 'Texto',
        content: sanitizeField(data.content, BLUEPRINT_LIMITS.noteContent),
        kind: data.kind,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError('Não foi possível atualizar o texto.');
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async function deleteNote(id: string) {
    if (!uid) return;
    const path = `users/${uid}/notes/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      reportError('Não foi possível excluir o texto.');
      console.error(error);
    }
  }

  async function transformText(text: string, action: string): Promise<string> {
    const res = await apiFetch('/api/text/transform', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao revisar texto.');
    }
    return data.result ?? '';
  }

  async function generateStudyDeck(
    topic: string,
    subject: string,
    level: 'iniciante' | 'intermediario' | 'avancado' = 'intermediario'
  ) {
    if (!uid) return;
    const res = await apiFetch('/api/study/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, subject, level }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao gerar material de estudo.');
    }

    const path = `users/${uid}/studyDecks`;
    try {
      const ref = await addDoc(collection(db, path), {
        ownerId: uid,
        topic: sanitizeField(data.topic || topic, BLUEPRINT_LIMITS.deckTopic) || 'Estudo',
        subject: sanitizeField(data.subject || subject, BLUEPRINT_LIMITS.deckSubject) || 'Geral',
        summary: sanitizeField(data.summary || '', BLUEPRINT_LIMITS.deckSummary),
        flashcards: Array.isArray(data.flashcards)
          ? data.flashcards.slice(0, BLUEPRINT_LIMITS.deckMaxFlashcards)
          : [],
        quiz: Array.isArray(data.quiz)
          ? data.quiz.slice(0, BLUEPRINT_LIMITS.deckMaxQuiz)
          : [],
        masteredCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedDeckId(ref.id);
      setActiveTab('study');
      await awardProgress(20, true);
    } catch (error) {
      reportError('Não foi possível salvar o material de estudo.');
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async function updateDeckMastered(deckId: string, masteredCount: number) {
    if (!uid) return;
    const path = `users/${uid}/studyDecks/${deckId}`;
    const clamped = Math.max(0, Math.min(20, masteredCount));
    const prevCount = decks.find((d) => d.id === deckId)?.masteredCount ?? 0;
    try {
      await updateDoc(doc(db, path), {
        masteredCount: clamped,
        updatedAt: serverTimestamp(),
      });
      if (clamped > prevCount) {
        await awardProgress(5, false);
      }
    } catch (error) {
      reportError('Não foi possível atualizar seu progresso.');
      console.error(error);
    }
  }

  async function deleteDeck(id: string) {
    if (!uid) return;
    const path = `users/${uid}/studyDecks/${id}`;
    try {
      await deleteDoc(doc(db, path));
      if (selectedDeckId === id) setSelectedDeckId(null);
    } catch (error) {
      reportError('Não foi possível excluir este material.');
      console.error(error);
    }
  }

  async function askTutor(question: string, topicContext: string): Promise<string> {
    const res = await apiFetch('/api/study/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, topicContext }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao responder dúvida.');
    }
    return data.answer ?? '';
  }

  function stopStreaming() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  async function sendAssistantMessage(
    text: string,
    options: { mode: ResponseMode; useSearch: boolean; image: ImageAttachment | null; specialistId?: string }
  ) {
    const isGuestMode = !uid;

    if (isGuestMode && guestSentCount >= GUEST_MESSAGE_LIMIT) {
      setChatError(`Você atingiu o limite de ${GUEST_MESSAGE_LIMIT} mensagens sem iniciar sessão.`);
      return;
    }

    setIsSendingChat(true);
    setChatError(null);
    setStreamingText('');
    setStreamingActions([]);
    setStreamingSources([]);

    const userDisplayText = options.image
      ? `${text || 'Analise esta imagem.'}\n\n[Imagem anexada: ${options.image.name}]`
      : text;
    const sanitizedUserText = sanitizeField(userDisplayText, BLUEPRINT_LIMITS.messageText) || 'Mensagem';

    const msgPath = uid ? `users/${uid}/messages` : '';
    const historySource = isGuestMode ? guestMessages : messages;

    let guestUserMsgId = '';
    if (isGuestMode) {
      guestUserMsgId = `guest-u-${Date.now()}`;
      const guestUserMsg: ChatMessageItem = {
        id: guestUserMsgId,
        ownerId: 'guest',
        role: 'user',
        text: sanitizedUserText,
        actions: [],
      };
      setGuestMessages((prev) => [...prev, guestUserMsg]);
      setGuestSentCount((prev) => prev + 1);
    } else if (uid) {
      try {
        await addDoc(collection(db, msgPath), {
          ownerId: uid,
          role: 'user',
          text: sanitizedUserText,
          actions: [],
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        setIsSendingChat(false);
        reportError('Não foi possível enviar sua mensagem.');
        console.error(error);
        return;
      }
    }

    const controller = new AbortController();
    abortRef.current = controller;

    let fullReply = '';
    const collectedActions: AssistantAction[] = [];
    let collectedSources: WebSource[] = [];

    const appendAssistantMessage = async (replyContent: string, actionsList: AssistantAction[]) => {
      const cleanText = sanitizeField(replyContent || 'Pronto!', BLUEPRINT_LIMITS.messageText);
      const cleanActions = actionsList.slice(0, BLUEPRINT_LIMITS.messageMaxActions);

      if (isGuestMode) {
        setGuestMessages((prev) => [
          ...prev,
          {
            id: `guest-a-${Date.now()}`,
            ownerId: 'guest',
            role: 'assistant',
            text: cleanText,
            actions: cleanActions,
          },
        ]);
      } else if (uid) {
        await addDoc(collection(db, msgPath), {
          ownerId: uid,
          role: 'assistant',
          text: cleanText,
          actions: cleanActions,
          createdAt: serverTimestamp(),
        });
      }
    };

    try {
      const response = await apiFetch('/api/assistant/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          mode: options.mode,
          useSearch: options.useSearch,
          image: options.image
            ? { data: options.image.data, mimeType: options.image.mimeType }
            : null,
          history: historySource.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          timezone: (() => {
            try {
              return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
            } catch {
              return '';
            }
          })(),
          contacts: isGuestMode ? [] : contacts.map((c) => ({ name: c.name, phone: c.phone })),
          openTasks: isGuestMode
            ? []
            : tasks
                .filter((t) => !t.completed)
                .slice(0, 15)
                .map((t) => ({ title: t.title, dueDate: t.dueDate })),
          userMemory: isGuestMode
            ? null
            : {
                profileBio: brainProfileRef.current.profileBio,
                goals: brainProfileRef.current.goals,
                activeProjects: brainProfileRef.current.activeProjects,
                preferredStyle: brainProfileRef.current.preferredStyle,
                memoryNotes: brainProfileRef.current.memoryNotes.slice(0, 15),
              },
          specialist: resolveSpecialistPrompt(
            options.specialistId ?? selectedSpecialistId,
            isGuestMode ? [] : brainProfileRef.current.customSpecialists
          ),
        }),
      });

      if (!response.ok || !response.body) {
        let errorText = 'Erro ao conectar com a Angola IA.';
        try {
          const errJson = await response.json();
          if (errJson?.error) errorText = errJson.error;
        } catch {
          // ignore non-json
        }
        throw new Error(errorText);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processChunk = async (chunk: string) => {
        const dataLine = chunk
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!dataLine) return;

        let payload: {
          type?: string;
          text?: string;
          action?: AssistantAction;
          sources?: WebSource[];
          error?: string;
        };
        try {
          payload = JSON.parse(dataLine.slice(5).trim());
        } catch {
          return;
        }

        if (payload.type === 'delta' && typeof payload.text === 'string') {
          fullReply += payload.text;
          setStreamingText(fullReply);
        } else if (payload.type === 'action' && payload.action) {
          const sanitizedAction = sanitizeActionForFirestore(payload.action) as unknown as AssistantAction;
          collectedActions.push(sanitizedAction);
          setStreamingActions([...collectedActions]);

          // Only persist task/note/memory mutations when signed in.
          if (!isGuestMode) {
            if (sanitizedAction.type === 'task') {
              await createTask({
                title: sanitizedAction.title || 'Nova tarefa',
                notes: sanitizedAction.notes || '',
                category: sanitizedAction.category || 'pessoal',
                priority: sanitizedAction.priority || 'media',
                dueDate: sanitizedAction.dueDate || '',
              });
            } else if (sanitizedAction.type === 'note') {
              await createNote({
                title: sanitizedAction.title || 'Novo texto',
                content: sanitizedAction.content || '',
                kind: sanitizedAction.kind || 'texto',
              });
            } else if (sanitizedAction.type === 'memory') {
              const factText = sanitizeField(sanitizedAction.fact || sanitizedAction.title || '', 220);
              if (factText && !brainProfileRef.current.memoryNotes.includes(factText)) {
                await saveBrainProfile({
                  memoryNotes: [factText, ...brainProfileRef.current.memoryNotes].slice(0, 20),
                  xp: brainProfileRef.current.xp + 10,
                });
              }
            }
          }
        } else if (payload.type === 'sources' && Array.isArray(payload.sources)) {
          collectedSources = payload.sources;
          setStreamingSources(collectedSources);
        } else if (payload.type === 'error') {
          throw new Error(payload.error || 'Erro ao gerar resposta.');
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          await processChunk(chunk);
        }
      }

      const tail = (buffer + decoder.decode()).trim();
      if (tail) {
        await processChunk(tail);
      }

      if (collectedSources.length > 0 && fullReply.trim()) {
        const sourcesMarkdown = collectedSources
          .map((s) => `- [${s.title || s.url}](${s.url})`)
          .join('\n');
        fullReply = `${fullReply.trim()}\n\n**Fontes**\n${sourcesMarkdown}`;
      }

      if (fullReply.trim() || collectedActions.length > 0) {
        await appendAssistantMessage(fullReply, collectedActions);
        if (!isGuestMode) {
          await awardProgress(5, true);
        }
      } else {
        throw new Error('A Angola IA não retornou resposta agora. Tente enviar novamente.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        if (fullReply.trim()) {
          await appendAssistantMessage(fullReply, collectedActions);
        }
      } else {
        if (isGuestMode && !fullReply.trim()) {
          if (guestUserMsgId) {
            setGuestMessages((prev) => prev.filter((m) => m.id !== guestUserMsgId));
          }
          setGuestSentCount((prev) => Math.max(0, prev - 1));
        }
        setChatError(
          error instanceof Error
            ? error.message
            : 'Não foi possível obter resposta agora. Tente novamente.'
        );
      }
    } finally {
      abortRef.current = null;
      setStreamingText('');
      setStreamingActions([]);
      setStreamingSources([]);
      setIsSendingChat(false);
    }
  }

  async function clearGuestChatHistory() {
    setGuestMessages([]);
    setChatError(null);
  }

  async function clearChatHistory() {
    if (!uid || messages.length === 0) return;
    const msgPath = `users/${uid}/messages`;
    try {
      const batch = writeBatch(db);
      for (const msg of messages) {
        batch.delete(doc(db, msgPath, msg.id));
      }
      await batch.commit();
    } catch (error) {
      reportError('Não foi possível limpar o histórico.');
      console.error(error);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#f7f8fa] dark:bg-[#0b1120] flex items-center justify-center pt-safe pb-safe px-safe">
        <span className="font-display text-lg font-semibold text-[#526071] dark:text-[#94a3b8]">
          Angola IA
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        isDark={isDark}
        onToggleTheme={toggleTheme}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => void toggleFullscreen()}
        guestMessages={guestMessages}
        guestMessagesUsed={guestSentCount}
        guestLimit={GUEST_MESSAGE_LIMIT}
        onSendMessage={sendAssistantMessage}
        onStopStreaming={stopStreaming}
        onClearHistory={clearGuestChatHistory}
        isSending={isSendingChat}
        streamingText={streamingText}
        streamingActions={streamingActions}
        streamingSources={streamingSources}
        apiError={chatError}
        onClearError={() => setChatError(null)}
      />
    );
  }

  const openTasksCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="h-dvh w-full max-w-full overflow-hidden bg-[#f7f8fa] dark:bg-[#0b1120] text-[#0f172a] dark:text-[#f1f5f9] flex">
      {!isImmersiveFallback && (
      <aside className="hidden lg:flex w-[252px] shrink-0 bg-white dark:bg-[#111827] border-r border-[#e5e8ef] dark:border-[#1f2937] flex-col justify-between h-full pt-safe pb-safe pl-safe overflow-y-auto">
        <div className="p-5 space-y-6">
          <div className="px-2 flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight text-[#0f172a] dark:text-[#f1f5f9]">
              Angola IA
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('assistant');
                void clearChatHistory();
              }}
              title="Nova conversa"
              aria-label="Nova conversa"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                      : 'text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'tasks' && openTasksCount > 0 && (
                    <span className="text-xs tabular-nums font-mono text-[#526071] dark:text-[#94a3b8]">
                      {openTasksCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#e5e8ef] dark:border-[#1f2937] space-y-2">
          <div className="flex items-center gap-3 px-2 min-w-0 pb-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Foto de perfil'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 bg-[#e5e8ef] dark:bg-[#1e293b]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf] flex items-center justify-center text-xs font-semibold shrink-0">
                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                {user.displayName || 'Minha conta'}
              </p>
              <p className="text-[11px] text-[#526071] dark:text-[#94a3b8] truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] rounded-lg transition-colors"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {isDark ? 'Modo claro' : 'Modo escuro'}
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#526071] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </aside>
      )}

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        <header className="shrink-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-[#e5e8ef] dark:border-[#1f2937] pt-safe px-safe">
          <div className="h-14 lg:h-16 px-3.5 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#0f172a] dark:text-[#f1f5f9] truncate">
                {VIEW_TITLES[activeTab]}
              </h1>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <ProPanel />
              {activeTab !== 'assistant' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('assistant')}
                  className="px-2.5 sm:px-3.5 py-1.5 text-xs font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d5f59] transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="sm:hidden">Chat</span>
                  <span className="hidden sm:inline">Abrir chat</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
                title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                className="w-9 h-9 hidden sm:flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white transition-colors shrink-0"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('image_studio')}
                aria-label="Gerar Imagens"
                title="Gerar Imagens e Modelos"
                className={`lg:hidden w-9 h-9 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                  activeTab === 'image_studio'
                    ? 'bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                    : 'text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                }`}
              >
                <Palette className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('brain')}
                aria-label="Cérebro e Evolução"
                title="Cérebro e Evolução"
                className={`lg:hidden w-9 h-9 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                  activeTab === 'brain'
                    ? 'bg-[#ecf7f5] dark:bg-[#0f766e]/20 text-[#0f766e] dark:text-[#2dd4bf]'
                    : 'text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b]'
                }`}
              >
                <Brain className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
                title={isDark ? 'Modo claro' : 'Modo escuro'}
                className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] shrink-0"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                aria-label="Sair da conta"
                title="Sair da conta"
                className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-[#526071] dark:text-[#94a3b8] hover:bg-[#f7f8fa] dark:hover:bg-[#1e293b] shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {globalError && (
          <div
            role="alert"
            className="shrink-0 mx-3.5 sm:mx-6 mt-3 flex items-center justify-between gap-3 px-4 py-2 text-xs text-[#dc2626] dark:text-[#f87171] bg-white dark:bg-[#111827] border border-[#e5e8ef] dark:border-[#1f2937] rounded-lg"
          >
            <span className="min-w-0 break-words">{globalError}</span>
            <button
              type="button"
              onClick={() => setGlobalError(null)}
              className="font-medium underline shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        <main
          className={
            activeTab === 'assistant'
              ? 'flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden px-safe'
              : 'flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain px-safe'
          }
        >
          {activeTab === 'assistant' && (
            <AssistantView
              userName={
                user.displayName?.trim() ||
                user.email?.split('@')[0] ||
                'usuário'
              }
              messages={messages}
              contacts={contacts}
              tasks={tasks}
              onSendMessage={sendAssistantMessage}
              onStopStreaming={stopStreaming}
              onClearHistory={clearChatHistory}
              onNavigate={setActiveTab}
              onGenerateStudyFromAction={(topic, subject) =>
                generateStudyDeck(topic, subject, 'intermediario')
              }
              isSending={isSendingChat}
              streamingText={streamingText}
              streamingActions={streamingActions}
              streamingSources={streamingSources}
              apiError={chatError}
              onClearError={() => setChatError(null)}
              specialistId={selectedSpecialistId}
              onChangeSpecialist={setSelectedSpecialistId}
              customSpecialists={brainProfile.customSpecialists}
              initialAttachment={pendingChatImage}
              onClearInitialAttachment={() => setPendingChatImage(null)}
              onOpenImageStudio={(pf) => {
                setPendingStudioPrefill(pf);
                setActiveTab('image_studio');
              }}
            />
          )}

          {activeTab === 'photo' && (
            <PhotoEditorView
              initialImageUrl={pendingEditorImage?.url ?? null}
              initialImageName={pendingEditorImage?.name ?? 'arte-angola-ia'}
              onClearInitialImage={() => setPendingEditorImage(null)}
              onOpenStudio={() => setActiveTab('image_studio')}
              onSendToAssistant={(img) => {
                setPendingChatImage(img);
                setActiveTab('assistant');
              }}
            />
          )}

          {activeTab === 'image_studio' && (
            <ImageStudioView
              prefill={pendingStudioPrefill}
              onClearPrefill={() => setPendingStudioPrefill(null)}
              onSendToEditor={(dataUrl, name) => {
                setPendingEditorImage({ url: dataUrl, name });
                setActiveTab('photo');
              }}
              onSendToAssistant={(img) => {
                setPendingChatImage(img);
                setActiveTab('assistant');
              }}
              onGeneratedSuccess={() => {
                void awardProgress(15, true);
              }}
            />
          )}

          {activeTab === 'contacts' && (
            <ContactsView
              contacts={contacts}
              onCreateContact={createContact}
              onUpdateContact={updateContact}
              onDeleteContact={deleteContact}
              onTransformText={transformText}
            />
          )}

          {activeTab === 'dictation' && (
            <DictationView
              notes={notes}
              onCreateNote={createNote}
              onUpdateNote={updateNote}
              onDeleteNote={deleteNote}
              onTransformText={transformText}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onCreateTask={createTask}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
            />
          )}

          {activeTab === 'study' && (
            <StudyView
              decks={decks}
              selectedDeckId={selectedDeckId}
              onSelectDeck={setSelectedDeckId}
              onGenerateDeck={generateStudyDeck}
              onUpdateMastered={updateDeckMastered}
              onDeleteDeck={deleteDeck}
              onAskTutor={askTutor}
            />
          )}

          {activeTab === 'brain' && !isProUser && (
            <p className="p-6 text-center text-sm text-[#526071] dark:text-[#94a3b8]">
              {isProUser === null
                ? 'A verificar o seu plano…'
                : 'Cérebro & Evolução está incluído no plano Pro.'}
            </p>
          )}
          {activeTab === 'brain' && isProUser && (
            <BrainEvolutionView
              profile={brainProfile}
              tasks={tasks}
              decks={decks}
              onSaveProfile={saveBrainProfile}
              onSelectSpecialistForChat={(specId) => {
                setSelectedSpecialistId(specId);
                setActiveTab('assistant');
              }}
              onOpenDeck={(deckId) => {
                setSelectedDeckId(deckId);
                setActiveTab('study');
              }}
              onNavigate={setActiveTab}
            />
          )}
        </main>

        {!isImmersiveFallback && (
          <nav
            aria-label="Navegação principal"
            className="lg:hidden shrink-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-t border-[#e5e8ef] dark:border-[#1f2937] pb-safe px-safe"
          >
            <div className="h-[60px] grid grid-cols-6 items-stretch">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-w-0 flex flex-col items-center justify-center gap-0.5 text-[10px] leading-tight font-medium transition-colors px-0.5 ${
                      active
                        ? 'text-[#0f766e] dark:text-[#2dd4bf]'
                        : 'text-[#526071] dark:text-[#94a3b8]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate max-w-full">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Workspace />
    </ErrorBoundary>
  );
}
