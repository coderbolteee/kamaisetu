export function isTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakText(text: string, lang: "en" | "hi" | string = "hi"): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "hi" ? "hi-IN" : lang === "en" ? "en-IN" : lang;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis failures on unsupported devices
  }
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function startVoiceRecognition(
  lang: string,
  onTranscript: (text: string) => void,
  onError?: (err: string) => void,
  onEnd?: () => void
): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError?.("Voice input is not supported in this browser. Please use the tap buttons.");
    onEnd?.();
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = lang === "hi" ? "hi-IN" : lang === "en" ? "en-IN" : lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript.trim()) onTranscript(transcript.trim());
    };
    rec.onerror = (event) => {
      onError?.(event.error || "Voice recognition failed");
    };
    rec.onend = () => {
      onEnd?.();
    };
    rec.start();
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  } catch {
    onError?.("Could not start microphone.");
    onEnd?.();
    return null;
  }
}
