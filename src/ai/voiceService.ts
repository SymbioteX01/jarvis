import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

export function speakAsJarvis(text: string): void {
  if (!text.trim()) return;
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 0.98;
      window.speechSynthesis.speak(utter);
    }
    return;
  }

  try {
    Speech.stop();
    Speech.speak(text, {
      language: 'en-US',
      rate: 1.0,
      pitch: 0.98,
    });
  } catch {
    // Ignore speech synthesis errors on unsupported simulators
  }
}

export interface WebVoiceSession {
  stop: () => void;
}

export function isVoiceRecognitionSupported(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(handlers: {
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): WebVoiceSession | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    handlers.onError('On mobile, use your keyboard microphone button for voice dictation.');
    handlers.onEnd();
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (event: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (event: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
  };

  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    handlers.onError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
    handlers.onEnd();
    return null;
  }

  const rec = new Ctor();
  rec.lang = 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript ?? '';
    if (transcript.trim()) {
      handlers.onResult(transcript.trim());
    }
  };
  rec.onerror = (event) => {
    handlers.onError(`Voice input error: ${event.error}`);
  };
  rec.onend = () => {
    handlers.onEnd();
  };

  rec.start();
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    },
  };
}
