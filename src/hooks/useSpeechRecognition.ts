import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface UseSpeechOptions {
  lang?: string;
  continuous?: boolean;
  onFinalTranscript: (transcript: string) => void;
}

export function useSpeechRecognition({
  lang = 'pt-BR',
  continuous = true,
  onFinalTranscript,
}: UseSpeechOptions) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const supported = getSpeechConstructor() !== null;

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore already stopped
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const start = useCallback(() => {
    const SpeechCtor = getSpeechConstructor();
    if (!SpeechCtor) {
      setError('Ditado por voz indisponível neste navegador. Experimente usar o Chrome ou Edge.');
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stale instance
      }
      recognitionRef.current = null;
    }

    setError(null);
    const recognition = new SpeechCtor();
    recognition.lang = lang;
    recognition.continuous = continuous;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim.trim());
      if (finalChunk.trim()) {
        onFinalRef.current(finalChunk.trim());
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Permita o acesso ao microfone no navegador para usar o ditado.');
      } else if (event.error === 'no-speech') {
        setError('Nenhuma fala detectada. Tente novamente mais perto do microfone.');
      } else if (event.error !== 'aborted') {
        setError('Não foi possível capturar o áudio agora.');
      }
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setError('Não foi possível iniciar o microfone.');
      setIsListening(false);
    }
  }, [continuous, lang]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup
      }
      recognitionRef.current = null;
    };
  }, []);

  return {
    supported,
    isListening,
    interimText,
    error,
    clearError: () => setError(null),
    start,
    stop,
    toggle: () => (isListening ? stop() : start()),
  };
}
