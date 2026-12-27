import { Timestamp } from 'firebase/firestore';

export type ActiveTab =
  | 'assistant'
  | 'photo'
  | 'image_studio'
  | 'contacts'
  | 'dictation'
  | 'tasks'
  | 'study'
  | 'brain';

export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

export interface ImageModelTemplate {
  id: string;
  name: string;
  description: string;
  style: string;
  aspectRatio: ImageAspectRatio;
  palette: string;
  promptTemplate: string;
  isCustom?: boolean;
}

export interface GeneratedImageItem {
  id: string;
  title: string;
  prompt: string;
  style: string;
  aspectRatio: ImageAspectRatio;
  palette: string;
  svg: string;
  width: number;
  height: number;
  createdAt: number;
}

export type ResponseMode = 'fast' | 'balanced' | 'deep';
export type PreferredStyle = 'direto' | 'didatico' | 'tecnico' | 'executivo';

export interface CustomSpecialist {
  id: string;
  name: string;
  instruction: string;
}

export interface UserBrainProfile {
  ownerId: string;
  profileBio: string;
  goals: string;
  activeProjects: string;
  preferredStyle: PreferredStyle;
  memoryNotes: string[];
  customSpecialists: CustomSpecialist[];
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  totalSessions: number;
  weeklyGoal: number;
  updatedAt?: Timestamp;
}

export type TaskCategory = 'pessoal' | 'trabalho' | 'estudo' | 'comunicacao';
export type TaskPriority = 'baixa' | 'media' | 'alta';
export type NoteKind = 'ditado' | 'texto' | 'whatsapp' | 'email';

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ContactItem {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  relationship: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  kind: NoteKind;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface StudyDeckItem {
  id: string;
  ownerId: string;
  topic: string;
  subject: string;
  summary: string;
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  masteredCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AssistantAction {
  type: 'whatsapp' | 'call' | 'task' | 'note' | 'study' | 'memory' | 'image_template';
  title: string;
  contactName?: string;
  phone?: string;
  message?: string;
  reason?: string;
  notes?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  dueDate?: string;
  content?: string;
  kind?: NoteKind;
  topic?: string;
  subject?: string;
  fact?: string;
  prompt?: string;
  style?: string;
  aspectRatio?: ImageAspectRatio;
}

export interface WebSource {
  url: string;
  title?: string;
}

export interface ImageAttachment {
  data: string; // raw base64 without data: prefix
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  previewUrl: string;
  name: string;
}

export interface ChatMessageItem {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  actions: AssistantAction[];
  createdAt?: Timestamp;
}
