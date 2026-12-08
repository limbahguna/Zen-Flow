/**
 * KindEase Companion voice. Default speech stays on the device:
 * the Web Speech API in a browser, and the Capacitor community
 * speech-recognition / text-to-speech plugins on Android.
 * Audio is not uploaded and is not stored.
 */

import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { pauseAmbientForSpeech, resumeAmbientAfterSpeech } from "./ambientAudio";

export const TTS_RATE = 0.9;
export const TTS_PITCH = 0.9;

const SPEECH_LOCALES = {
  en: { primary: "en-US", fallback: "en" },
  id: { primary: "id-ID", fallback: "id" },
  ja: { primary: "ja-JP", fallback: "ja" },
  ar: { primary: "ar-SA", fallback: "ar" },
} as const;

export type CompanionSpeechLanguage = keyof typeof SPEECH_LOCALES;

export function speechLocaleFor(language: string): { primary: string; fallback: string } {
  if (language in SPEECH_LOCALES) return SPEECH_LOCALES[language as CompanionSpeechLanguage];
  return SPEECH_LOCALES.en;
}

export function chooseSpeechLocale(language: string, available?: string[] | null): string {
  const { primary, fallback } = speechLocaleFor(language);
  if (!available?.length) return primary;
  const tags = available.map((tag) => tag.toLowerCase().replaceAll("_", "-"));
  if (tags.includes(primary.toLowerCase())) return primary;
  if (tags.some((tag) => tag === fallback || tag.startsWith(`${fallback}-`))) return fallback;
  return primary;
}

export interface SpeechVoiceOption {
  lang: string;
  name?: string;
  voiceURI?: string;
}

export function pickSpeechVoice(voices: SpeechVoiceOption[], language: string): SpeechVoiceOption | null {
  const { primary, fallback } = speechLocaleFor(language);
  const norm = (lang: string) => lang.toLowerCase().replaceAll("_", "-");
  const exact = voices.find((voice) => norm(voice.lang) === primary.toLowerCase());
  if (exact) return exact;
  return voices.find((voice) => {
    const lang = norm(voice.lang);
    return lang === fallback || lang.startsWith(`${fallback}-`);
  }) ?? null;
}

/** Arabic with no matching voice is left as text. Other languages may use the engine default. */
export function canSpeakLanguage(language: string, voices: SpeechVoiceOption[]): boolean {
  if (language !== "ar") return true;
  return pickSpeechVoice(voices, "ar") != null;
}

export function readAloudStorageKey(userId: string): string {
  return `kindease_coach_read_aloud_${userId || "local"}`;
}

export function readAloudEnabled(userId: string): boolean {
  try {
    return localStorage.getItem(readAloudStorageKey(userId)) === "1";
  } catch {
    return false;
  }
}

export function writeReadAloudEnabled(userId: string, enabled: boolean): void {
  try {
    localStorage.setItem(readAloudStorageKey(userId), enabled ? "1" : "0");
  } catch {
    // Private mode can block storage. The toggle still works for this visit.
  }
}

export function shouldSpeakReply(input: {
  readAloud: boolean;
  crisisOpen: boolean;
  text: string;
  force?: boolean;
}): boolean {
  if (input.crisisOpen || input.text.trim().length === 0) return false;
  return input.force === true || input.readAloud;
}

/** Nothing heard yet: the recognizer needs time to start before this fires. */
export const VOICE_NO_SPEECH_MS = 7000;
/** Quiet after the last non-empty partial. */
export const VOICE_SILENCE_MS = 1800;
/** Let the final partial arrive after the engine says it stopped. */
export const VOICE_FINAL_GRACE_MS = 400;

export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: T) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = setTimeout(() => finish(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        finish(value);
      },
      () => {
        clearTimeout(timer);
        finish(fallback);
      },
    );
  });
}

function voiceDebug(event: string, detail?: unknown): void {
  try {
    if (typeof localStorage === "undefined" || localStorage.getItem("kindease_voice_debug") !== "1") return;
  } catch {
    return;
  }
  console.debug("[kindease-voice]", event, detail ?? "");
}

/** Replace the in-progress utterance instead of appending each partial onto the last one. */
export function composeVoiceDraft(prefix: string, spoken: string): string {
  const next = spoken.trim();
  if (!next) return prefix;
  const base = prefix.replace(/\s+$/, "");
  if (!base) return next;
  return `${base} ${next}`;
}

export function formatVoiceElapsed(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

type RecognitionEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type WebRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

type RecognitionCtor = new () => WebRecognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function webVoiceInputSupported(): boolean {
  return recognitionCtor() != null;
}

let activeRecognition: WebRecognition | null = null;
let latestTranscript = "";

export type ListenEndReason = "end" | "no-speech" | "denied" | "error";

export function startWebRecognition(
  locale: string,
  onPartial: (text: string) => void,
  onEnded?: (reason: ListenEndReason) => void,
): Promise<void> {
  const Ctor = recognitionCtor();
  if (!Ctor) return Promise.reject(new Error("unsupported"));
  stopWebRecognition();
  const recognition = new Ctor();
  recognition.lang = locale;
  recognition.continuous = true;
  recognition.interimResults = true;
  latestTranscript = "";
  let started = false;
  let ended = false;
  const finish = (reason: ListenEndReason) => {
    if (ended) return;
    ended = true;
    onEnded?.(reason);
  };
  recognition.onresult = (event) => {
    let text = "";
    for (let index = 0; index < event.results.length; index += 1) {
      text += event.results[index]?.[0]?.transcript ?? "";
    }
    latestTranscript = text.trim();
    onPartial(latestTranscript);
  };
  recognition.onend = () => {
    if (started) finish("end");
  };
  activeRecognition = recognition;
  return new Promise((resolve, reject) => {
    recognition.onerror = (event) => {
      const code = event.error ?? "";
      const denied = code === "not-allowed" || code === "service-not-allowed";
      if (denied) {
        if (!started) reject(new Error("denied"));
        else finish("denied");
        return;
      }
      if (code === "no-speech" || code === "audio-capture") finish("no-speech");
    };
    try {
      recognition.start();
      started = true;
      resolve();
    } catch (error) {
      activeRecognition = null;
      reject(error);
    }
  });
}

export function stopWebRecognition(): string {
  const recognition = activeRecognition;
  activeRecognition = null;
  if (!recognition) return latestTranscript;
  try {
    recognition.stop();
  } catch {
    recognition.abort?.();
  }
  return latestTranscript;
}

export function abortWebRecognition(): void {
  latestTranscript = "";
  const recognition = activeRecognition;
  activeRecognition = null;
  try {
    recognition?.abort?.();
    recognition?.stop();
  } catch {
    // Already stopped.
  }
}

async function webVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  if (!synth) return [];
  const existing = synth.getVoices();
  if (existing.length > 0) return existing;
  return new Promise((resolve) => {
    const finish = () => resolve(synth.getVoices());
    synth.addEventListener?.("voiceschanged", finish, { once: true });
    window.setTimeout(finish, 300);
  });
}

export async function speakWithWebSpeech(text: string, language: string): Promise<boolean> {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") return false;
  const voices = await webVoices();
  if (!canSpeakLanguage(language, voices)) return false;
  const match = pickSpeechVoice(voices, language);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = TTS_RATE;
  utterance.pitch = TTS_PITCH;
  utterance.lang = match?.lang ?? chooseSpeechLocale(language);
  const nativeVoice = match
    ? voices.find((voice) => voice.lang === match.lang && voice.name === match.name)
    : undefined;
  if (nativeVoice) utterance.voice = nativeVoice;
  synth.cancel();
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    window.setTimeout(finish, 60_000);
    synth.speak(utterance);
  });
  return true;
}

export function stopWebSpeech(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // Synthesis can be missing in a WebView.
  }
}

let cachedNativeLocales: string[] | null = null;
let nativePartial = "";
let nativeEnded = false;
let nativeStopGrace: number | null = null;
let nativeOnEnded: ((reason: ListenEndReason) => void) | null = null;
let nativeRetryUsed = false;
let nativeStartOptions: { language: string; maxResults: number; partialResults: boolean; popup: boolean } | null = null;

export let lastNativeError: { code: number; message: string } | null = null;

export function resetNativeVoiceSession(): void {
  cachedNativeLocales = null;
  nativePartial = "";
  nativeEnded = false;
  nativeRetryUsed = false;
  lastNativeError = null;
  nativeOnEnded = null;
  nativeStartOptions = null;
  if (nativeStopGrace != null) {
    clearTimeout(nativeStopGrace);
    nativeStopGrace = null;
  }
}

function scheduleNativeEnd(reason: ListenEndReason): void {
  if (nativeEnded) return;
  if (nativeStopGrace != null) clearTimeout(nativeStopGrace);
  nativeStopGrace = window.setTimeout(() => {
    nativeStopGrace = null;
    if (nativeEnded) return;
    nativeEnded = true;
    voiceDebug("ended", reason);
    nativeOnEnded?.(reason);
  }, VOICE_FINAL_GRACE_MS);
}

function mapNativeError(code: number): ListenEndReason | "retry" {
  if (code === 6 || code === 7) return "no-speech";
  if (code === 9) return "denied";
  if (code === 8) return "retry";
  return "error";
}

async function nativeLocale(language: string): Promise<string> {
  if (cachedNativeLocales) return chooseSpeechLocale(language, cachedNativeLocales);
  try {
    const result = await withTimeout(
      SpeechRecognition.getSupportedLanguages(),
      1500,
      { languages: [] as string[] },
    );
    const languages = (result.languages ?? []).map((item) => String(item));
    cachedNativeLocales = languages;
    return chooseSpeechLocale(language, languages);
  } catch {
    cachedNativeLocales = [];
    return chooseSpeechLocale(language);
  }
}

export async function beginListening(
  language: string,
  onPartial: (text: string) => void,
  onEnded?: (reason: ListenEndReason) => void,
): Promise<"ok" | "denied" | "unavailable"> {
  if (Capacitor.isNativePlatform()) {
    try {
      const available = await SpeechRecognition.available();
      if (!available.available) return "unavailable";
      const current = await SpeechRecognition.checkPermissions();
      if (current.speechRecognition !== "granted") {
        if (current.speechRecognition === "denied") return "denied";
        const next = await SpeechRecognition.requestPermissions();
        if (next.speechRecognition !== "granted") return "denied";
      }
      nativePartial = "";
      nativeEnded = false;
      nativeRetryUsed = false;
      lastNativeError = null;
      nativeOnEnded = onEnded ?? null;
      if (nativeStopGrace != null) {
        clearTimeout(nativeStopGrace);
        nativeStopGrace = null;
      }
      const locale = await nativeLocale(language);
      nativeStartOptions = { language: locale, maxResults: 1, partialResults: true, popup: false };
      await SpeechRecognition.removeAllListeners();
      await SpeechRecognition.addListener("partialResults", (data) => {
        const text = (data.matches ?? []).join(" ").trim();
        voiceDebug("partial", text);
        if (!text) return;
        nativePartial = text;
        onPartial(text);
      });
      await SpeechRecognition.addListener("listeningState", (data: { status?: string }) => {
        voiceDebug("listeningState", data?.status);
        if (data?.status === "stopped") scheduleNativeEnd("end");
      });
      const events = SpeechRecognition as typeof SpeechRecognition & {
        addListener(
          eventName: "error",
          listenerFunc: (data: { code?: number; message?: string }) => void,
        ): Promise<unknown>;
      };
      await events.addListener("error", (data) => {
        const code = Number(data?.code);
        lastNativeError = { code, message: String(data?.message ?? "") };
        voiceDebug("error", lastNativeError);
        const mapped = mapNativeError(code);
        if (mapped === "retry" && !nativeRetryUsed) {
          nativeRetryUsed = true;
          window.setTimeout(() => {
            const options = nativeStartOptions;
            if (!options || nativeEnded) {
              scheduleNativeEnd("error");
              return;
            }
            void SpeechRecognition.start(options).catch(() => scheduleNativeEnd("error"));
          }, 300);
          return;
        }
        scheduleNativeEnd(mapped === "retry" ? "error" : mapped);
      });
      voiceDebug("start", locale);
      await SpeechRecognition.start(nativeStartOptions);
      return "ok";
    } catch {
      return "unavailable";
    }
  }

  if (!webVoiceInputSupported()) return "unavailable";
  try {
    await startWebRecognition(chooseSpeechLocale(language), onPartial, onEnded);
    return "ok";
  } catch (error) {
    return error instanceof Error && error.message === "denied" ? "denied" : "unavailable";
  }
}

export async function endListening(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    voiceDebug("stop");
    nativeEnded = true;
    if (nativeStopGrace != null) {
      clearTimeout(nativeStopGrace);
      nativeStopGrace = null;
    }
    try {
      await withTimeout(SpeechRecognition.stop(), 600, undefined);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, VOICE_FINAL_GRACE_MS);
      });
      await withTimeout(SpeechRecognition.removeAllListeners(), 600, undefined);
    } catch {
      // The transcript captured so far is still usable.
    }
    return nativePartial.trim();
  }
  return stopWebRecognition();
}

export async function speakCompanionText(text: string, language: string): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed) return false;
  pauseAmbientForSpeech();
  try {
    if (Capacitor.isNativePlatform()) {
      try {
        const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
        const { voices } = await TextToSpeech.getSupportedVoices();
        if (!canSpeakLanguage(language, voices)) return false;
        const match = pickSpeechVoice(voices, language);
        const index = match ? voices.findIndex((voice) => voice.lang === match.lang && voice.name === match.name) : -1;
        await TextToSpeech.speak({
          text: trimmed,
          lang: match?.lang ?? chooseSpeechLocale(language),
          rate: TTS_RATE,
          pitch: TTS_PITCH,
          voice: index >= 0 ? index : undefined,
        });
        return true;
      } catch {
        return false;
      }
    }
    return speakWithWebSpeech(trimmed, language);
  } finally {
    resumeAmbientAfterSpeech();
  }
}

export async function stopCompanionSpeech(): Promise<void> {
  stopWebSpeech();
  resumeAmbientAfterSpeech();
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
    await TextToSpeech.stop();
  } catch {
    // Leaving the page should stay quiet even if the engine is already idle.
  }
}

export async function detectVoiceInput(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return webVoiceInputSupported();
  try {
    const result = await SpeechRecognition.available();
    return result.available;
  } catch {
    return false;
  }
}
