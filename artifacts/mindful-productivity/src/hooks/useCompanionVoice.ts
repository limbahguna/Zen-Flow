import { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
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

export function useCompanionVoice(options: {
  language: string;
  userId: string;
  disabled: boolean;
}) {
  const { language, userId, disabled } = options;
  const [supported, setSupported] = useState(webVoiceInputSupported);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [readAloud, setReadAloudState] = useState(() => readAloudEnabled(userId));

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
  const draftRef = useRef<VoiceDraft | null>(null);
  const settlingRef = useRef(false);
  const silenceRef = useRef<number | null>(null);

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
    const heard = session.latest.trim();
    let text = heard;
    try {
      const ended = (await endListening()).trim();
      if (ended) text = ended;
    } catch {
      text = heard;
    }
    sessionRef.current = null;
    setRecording(false);
    if (reason === "denied") {
      setPermissionDenied(true);
    } else if (text && draft) {
      draft.write(composeVoiceDraft(session.prefix, text));
    } else {
      setFailed(true);
    }
    settlingRef.current = false;
  }, [clearSilence]);

  const armSilence = useCallback(() => {
    clearSilence();
    silenceRef.current = window.setTimeout(() => {
      silenceRef.current = null;
      void finalizeListen("end");
    }, VOICE_SILENCE_MS);
  }, [clearSilence, finalizeListen]);

  const onPartial = useCallback((text: string) => {
    const session = sessionRef.current;
    const draft = draftRef.current;
    if (!session || !draft || settlingRef.current) return;
    session.latest = text;
    draft.write(composeVoiceDraft(session.prefix, text));
    if (text.trim()) armSilence();
  }, [armSilence]);

  const onEngineEnd = useCallback((reason: ListenEndReason) => {
    void finalizeListen(reason);
  }, [finalizeListen]);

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
      if (!isActive) stopSpeaking();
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

  const toggleRecording = useCallback(async (draft: VoiceDraft) => {
    if (disabled) return;
    draftRef.current = draft;
    setFailed(false);
    if (recording || sessionRef.current) {
      await finalizeListen("stop");
      return;
    }
    stopSpeaking();
    sessionRef.current = { prefix: draft.read(), latest: "" };
    const result = await beginListening(language, onPartial, onEngineEnd);
    if (!sessionRef.current) return;
    if (result === "denied") {
      sessionRef.current = null;
      setPermissionDenied(true);
      return;
    }
    if (result !== "ok") {
      sessionRef.current = null;
      setFailed(true);
      return;
    }
    setPermissionDenied(false);
    setRecording(true);
    if (!sessionRef.current.latest.trim()) armSilence();
  }, [armSilence, disabled, finalizeListen, language, onEngineEnd, onPartial, recording, stopSpeaking]);

  const speak = useCallback(async (text: string, messageId: string, crisisOpen: boolean) => {
    if (!shouldSpeakReply({ readAloud, crisisOpen, text })) return;
    setSpeakingId(messageId);
    const spoke = await speakCompanionText(text, language);
    setSpeakingId((current) => (current === messageId || !spoke ? null : current));
  }, [language, readAloud]);

  return {
    supported,
    recording,
    elapsed,
    permissionDenied,
    failed,
    speakingId,
    readAloud,
    setReadAloud,
    toggleRecording,
    speak,
    stopSpeaking,
  };
}
