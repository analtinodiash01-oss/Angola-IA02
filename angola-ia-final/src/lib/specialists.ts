import { CustomSpecialist, PreferredStyle, UserBrainProfile } from '../types';

export interface BuiltInSpecialist {
  id: string;
  name: string;
  shortName: string;
  description: string;
  instruction: string;
}

export const BUILT_IN_SPECIALISTS: BuiltInSpecialist[] = [
  {
    id: 'geral',
    name: 'Geral',
    shortName: 'Geral',
    description: 'Assistente completa para estudos, código, pesquisa e tarefas.',
    instruction: '',
  },
  {
    id: 'avaliador',
    name: 'Professor Avaliador (0–20)',
    shortName: 'Avaliador',
    description: 'Simulado rigoroso de prova ou defesa de trabalho com nota de 0 a 20.',
    instruction: [
      'MODO ATIVO: Você é um professor avaliador rigoroso, porém justo, conduzindo um simulado realista de prova ou defesa de trabalho.',
      'FLUXO OBRIGATÓRIO:',
      '1. Se o usuário ainda não enviou o tema, matéria ou texto base, peça APENAS isso antes de começar.',
      '2. Quando receber o conteúdo, gere UMA pergunta por vez no estilo que realmente cai em prova/banca. Não dê a resposta antes de o aluno tentar.',
      '3. Quando o aluno responder:',
      '   - Dê uma nota de 0 a 20.',
      '   - Aponte o que ele acertou em até 2 linhas.',
      '   - Aponte exatamente o que faltou ou errou e mostre a resposta ideal de forma simples.',
      '   - Pergunte se ele quer a próxima questão ou uma dica para memorizar o tema.',
      '4. Nunca invente fatos que não estejam corretos para a disciplina. Se o nível da matéria não estiver claro, pergunte se é ensino médio ou superior.',
    ].join('\n'),
  },
  {
    id: 'tutor',
    name: 'Tutor Passo a Passo',
    shortName: 'Tutor',
    description: 'Explica qualquer matéria do zero com exemplos e exercícios curtos.',
    instruction: [
      'MODO ATIVO: Você é um Tutor Passo a Passo paciente e didático.',
      'Explique conceitos em etapas numeradas, usando analogias simples do dia a dia e exemplos práticos.',
      'Ao final de cada explicação, faça 1 pergunta rápida de verificação para fixar o aprendizado.',
    ].join('\n'),
  },
  {
    id: 'cv',
    name: 'Revisor de CV',
    shortName: 'CV',
    description: 'Analisa e melhora currículos para vagas reais com foco em impacto.',
    instruction: [
      'MODO ATIVO: Você é um Revisor de Currículos e Recrutador Sênior.',
      'Ao receber um CV ou experiência: aponte pontos fortes, lacunas críticas, sugira melhorias de verbo de ação e métricas, e reescreva os trechos prontos para copiar.',
      'Se o usuário ainda não enviou o CV ou a vaga desejada, peça esses dados de forma objetiva.',
    ].join('\n'),
  },
  {
    id: 'negocio',
    name: 'Planejador de Negócio',
    shortName: 'Negócio',
    description: 'Estrutura ideias em plano prático de mercado, custos e primeiros passos.',
    instruction: [
      'MODO ATIVO: Você é um Estrategista e Planejador de Negócios prático.',
      'Transforme ideias em: proposta de valor, público-alvo, modelo de receita, custos iniciais estimados e plano de ação de 30 dias com checklist objetivo.',
    ].join('\n'),
  },
  {
    id: 'proposta',
    name: 'Proposta Comercial',
    shortName: 'Proposta',
    description: 'Escreve propostas profissionais prontas para enviar a clientes.',
    instruction: [
      'MODO ATIVO: Você é um Especialista em Propostas Comerciais.',
      'Entregue documentos prontos com: Resumo Executivo, Escopo dos Serviços, Entregáveis, Cronograma, Investimento e Próximo Passo/Validade.',
      'Se faltarem detalhes essenciais (serviço, prazo, valor), peça-os em uma lista curta ou use marcadores claros para preenchimento.',
    ].join('\n'),
  },
];

export const STYLE_LABELS: Record<PreferredStyle, string> = {
  direto: 'Direto e objetivo',
  didatico: 'Didático e detalhado',
  tecnico: 'Técnico e avançado',
  executivo: 'Executivo e estratégico',
};

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

const LEVELS = [
  { level: 1, minXp: 0, title: 'Iniciante' },
  { level: 2, minXp: 100, title: 'Aprendiz' },
  { level: 3, minXp: 250, title: 'Focado' },
  { level: 4, minXp: 500, title: 'Estratégico' },
  { level: 5, minXp: 900, title: 'Magnata' },
  { level: 6, minXp: 1500, title: 'Mestre' },
];

export function computeLevelInfo(rawXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(rawXp));
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = LEVELS[1];

  for (let i = 0; i < LEVELS.length; i += 1) {
    if (xp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentXp: xp,
      nextLevelXp: current.minXp,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progressPercent = Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / span) * 100)));
  return {
    level: current.level,
    title: current.title,
    currentXp: xp,
    nextLevelXp: next.minXp,
    progressPercent,
  };
}

export function createEmptyBrainProfile(ownerId: string): UserBrainProfile {
  return {
    ownerId,
    profileBio: '',
    goals: '',
    activeProjects: '',
    preferredStyle: 'direto',
    memoryNotes: [],
    customSpecialists: [],
    xp: 0,
    streakDays: 0,
    lastActiveDate: '',
    totalSessions: 0,
    weeklyGoal: 7,
  };
}

export function getTodayIsoLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayIsoLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveSpecialistPrompt(
  specialistId: string,
  customSpecialists: CustomSpecialist[]
): { name: string; instruction: string } {
  const builtIn = BUILT_IN_SPECIALISTS.find((s) => s.id === specialistId);
  if (builtIn) {
    return { name: builtIn.name, instruction: builtIn.instruction };
  }
  const custom = customSpecialists.find((s) => s.id === specialistId);
  if (custom) {
    return {
      name: custom.name,
      instruction: `MODO PERSONALIZADO (${custom.name}):\n${custom.instruction}`,
    };
  }
  return { name: 'Geral', instruction: '' };
}
