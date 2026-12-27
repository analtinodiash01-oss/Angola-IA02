import { useEffect, useMemo, useState } from 'react';

export const SPECIAL_MESSAGES = {
  morning:
    'Bom dia magnata, um novo dia começou, levante a cabeça e visualiza a meta, você vai conseguir alcançar seus objetivos hoje.',
  noon:
    'O teu dia está no meio, a tua jornada até ao meio dia chegou mais ainda não é o fim do dia, aproveita as tua últimas 6 horas do dia de hoje.',
  night:
    'Boa noite magnata, o seu dia chegou ao fim continua acreditando no seu potêncial e descansa bem, pois amanhã é um novo dia e prontos a continuar onde você parou ou recomeçar.',
} as const;

export const RANDOM_PHRASES = [
  'Cada pergunta bem feita abre uma porta nova.',
  'Constância vence pressa. Um passo focado de cada vez.',
  'Grandes resultados nascem do que você pratica hoje.',
  'Aprender rápido é bom; entender de verdade é imparável.',
  'Mantenha o foco no objetivo e simplifique o caminho.',
  'Disciplina hoje, liberdade amanhã.',
  'Pequenos avanços diários constróem resultados gigantes.',
  'Transforme ideias em código, estudo e ação.',
  'Sua próxima conquista começa com o esforço desta hora.',
  'Pense grande, comece simples, avance sempre.',
];

export interface GreetingResult {
  headline: string;
  subtitle: string;
  isTimedMessage: boolean;
}

export function getGreetingForTime(
  hour: number,
  isAuthenticated: boolean,
  userName: string,
  randomPhrase: string
): GreetingResult {
  if (hour === 6) {
    return {
      headline: SPECIAL_MESSAGES.morning,
      subtitle: isAuthenticated ? `Bom foco, ${userName}.` : 'Entre com sua conta Google para começar.',
      isTimedMessage: true,
    };
  }

  if (hour === 12) {
    return {
      headline: SPECIAL_MESSAGES.noon,
      subtitle: isAuthenticated ? `Seguimos juntos, ${userName}.` : 'Entre com sua conta Google para continuar.',
      isTimedMessage: true,
    };
  }

  if (hour === 22) {
    return {
      headline: SPECIAL_MESSAGES.night,
      subtitle: isAuthenticated ? `Até amanhã, ${userName}.` : 'Descanse bem e volte amanhã.',
      isTimedMessage: true,
    };
  }

  return {
    headline: isAuthenticated ? `Bem vindo ${userName}` : 'Seja bem vindo NPC aleatório!',
    subtitle: randomPhrase,
    isTimedMessage: false,
  };
}

export function useDynamicGreeting(isAuthenticated: boolean, userName: string): GreetingResult {
  const [hour, setHour] = useState<number>(() => new Date().getHours());
  const randomPhrase = useMemo(() => {
    const idx = Math.floor(Math.random() * RANDOM_PHRASES.length);
    return RANDOM_PHRASES[idx] ?? RANDOM_PHRASES[0];
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHour(new Date().getHours());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return getGreetingForTime(hour, isAuthenticated, userName, randomPhrase);
}
