import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
  VOICE_NO_SPEECH_MS,
  VOICE_SILENCE_MS,
  beginListening,
  composeVoiceDraft,
  detectVoiceInput,
  endListening,
  readAloudEnabled,
  shouldSpeakReply,
  speakCompanionText,
  stopCompanionSpeech,
  webVoiceInputSupported,
  writeReadAloudEnabled,
  type ListenEndReason,
} from "@/lib/companionVoice";

export type VoiceDraft = {
  read: () => string;
  write: (value: string) => void;
};

export type ListenStartResult = "ok" | "denied" | "unavailable" | "stopped";

export function useCompanionVoice(options: {
  language: string;
  userId: string;
  disabled: boolean;
  onAppBackground?: () => void;
}) {
  const { language, userId, disabled } = options;
  const [supported, setSupported] = useState(webVoiceInputSupported);
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [readAloud, setReadAloudState] = useState(() => readAloudEnabled(userId));
  const onBackgroundRef = useRef(options.onAppBackground);
  onBackgroundRef.current = options.onAppBackground;

  const stopSpeaking = useCallback(() => {
    setSpeakingId(null);
    void stopCompanionSpeech();
  }, []);

  useEffect(() => {
    setReadAloudState(readAloudEnabled(userId));
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    void detectVoiceInput().then((available) => {
      if (!cancelled) setSupported(available);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const sessionRef = useRef<{ prefix: string; latest: string } | null>(null);
  const recordingRef = useRef(false);
  const draftRef = useRef<VoiceDraft | null>(null);
  const onFinalRef = useRef<((text: string) => void) | undefined>(undefined);
  const settlingRef = useRef(false);
  const silenceRef = useRef<number | null>(null);
  const heardSpeechRef = useRef(false);
  const cancelRef = useRef<() => Promise<void>>(async () => undefined);

  const clearSilence = useCallback(() => {
    if (silenceRef.current === null) return;
    window.clearTimeout(silenceRef.current);
    silenceRef.current = null;
  }, []);

  const finalizeListen = useCallback(async (reason: ListenEndReason | "stop" = "stop") => {
    if (settlingRef.current || !sessionRef.current) return;
    settlingRef.current = true;
    clearSilence();
    const session = sessionRef.current;
    const draft = draftRef.current;
    const onFinal = onFinalRef.current;
    let text = session.latest.trim();
    let notify: (() => void) | null = null;
    try {
      const ended = (await endListening()).trim();
      if (ended) text = ended;
      if (reason === "denied") {
        setPermissionDenied(true);
      } else if ((reason === "no-speech" || reason === "error") && !text) {
        if (onFinal) notify = () => onFinal("");
        else setFailed(true);
      } else if (text && draft) {
        draft.write(composeVoiceDraft(session.prefix, text));
        if (onFinal) notify = () => onFinal(text);
      } else if (onFinal) {
        notify = () => onFinal("");
      } else {
        setFailed(true);
      }
    } catch {
      if (onFinal) notify = () => onFinal("");
      else setFailed(true);
    } finally {
      sessionRef.current = null;
      recordingRef.current = false;
      setRecording(false);
      setStarting(false);
      settlingRef.current = false;
    }
    notify?.();
  }, [clearSilence]);

  const armTimer = useCallback((ms: number, reason: ListenEndReason) => {
    clearSilence();
    silenceRef.current = window.setTimeout(() => {
      silenceRef.current = null;
      void finalizeListen(reason);
    }, ms);
  }, [clearSilence, finalizeListen]);

  const onPartial = useCallback((text: string) => {
    const session = sessionRef.current;
    const draft = draftRef.current;
    if (!session || !draft || settlingRef.current) return;
    session.latest = text;
    draft.write(composeVoiceDraft(session.prefix, text));
    if (text.trim()) {
      heardSpeechRef.current = true;
      armTimer(VOICE_SILENCE_MS, "end");
    }
  }, [armTimer]);

  const onEngineEnd = useCallback((reason: ListenEndReason) => {
    if (reason === "denied") {
      void finalizeListen("denied");
      return;
    }
    if (reason === "no-speech" || reason === "error") {
      void finalizeListen(reason);
      return;
    }
    void finalizeListen("end");
  }, [finalizeListen]);

  const cancel = useCallback(async () => {
    clearSilence();
    onFinalRef.current = undefined;
    sessionRef.current = null;
    recordingRef.current = false;
    draftRef.current = null;
    setRecording(false);
    setStarting(false);
    settlingRef.current = true;
    try {
      await endListening();
    } finally {
      settlingRef.current = false;
    }
  }, [clearSilence]);
  cancelRef.current = cancel;

  useEffect(() => () => {
    clearSilence();
    sessionRef.current = null;
    void stopCompanionSpeech();
    void endListening();
  }, [clearSilence]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    void App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) {
        stopSpeaking();
        void cancelRef.current();
        onBackgroundRef.current?.();
      }
    }).then((handle) => {
      remove = () => {
        void handle.remove();
      };
    });
    return () => remove?.();
  }, [stopSpeaking]);

  useEffect(() => {
    if (!recording) return;
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const setReadAloud = useCallback((enabled: boolean) => {
    setReadAloudState(enabled);
    writeReadAloudEnabled(userId, enabled);
    if (!enabled) stopSpeaking();
  }, [stopSpeaking, userId]);

  const toggleRecording = useCallback(async (
    draft: VoiceDraft,
    onFinal?: (text: string) => void,
  ): Promise<ListenStartResult> => {
    if (disabled) return "stopped";
    draftRef.current = draft;
    onFinalRef.current = onFinal;
    setFailed(false);
    setUnavailable(false);
    if (recordingRef.current || sessionRef.current) {
      await finalizeListen("stop");
      return "stopped";
    }
    stopSpeaking();
    heardSpeechRef.current = false;
    sessionRef.current = { prefix: draft.read(), latest: "" };
    setStarting(true);
    const result = await beginListening(language, onPartial, onEngineEnd);
    setStarting(false);
    if (!sessionRef.current) return "stopped";
    if (result === "denied") {
      sessionRef.current = null;
      setPermissionDenied(true);
      return "denied";
    }
    if (result !== "ok") {
      sessionRef.current = null;
      setUnavailable(true);
      return "unavailable";
    }
    setPermissionDenied(false);
    recordingRef.current = true;
    setRecording(true);
    if (!sessionRef.current.latest.trim()) armTimer(VOICE_NO_SPEECH_MS, "no-speech");
    return "ok";
  }, [armTimer, disabled, finalizeListen, language, onEngineEnd, onPartial, stopSpeaking]);

  const speak = useCallback(async (
    text: string,
    messageId: string,
    crisisOpen: boolean,
    options?: { force?: boolean },
  ): Promise<boolean> => {
    if (!shouldSpeakReply({ readAloud, crisisOpen, text, force: options?.force })) return false;
    setSpeakingId(messageId);
    const spoke = await speakCompanionText(text, language);
    setSpeakingId((current) => (current === messageId || !spoke ? null : current));
    return spoke;
  }, [language, readAloud]);

  return {
    supported,
    recording,
    starting,
    elapsed,
    permissionDenied,
    failed,
    unavailable,
    speakingId,
    readAloud,
    setReadAloud,
    toggleRecording,
    speak,
    stopSpeaking,
    cancel,
  };
}
