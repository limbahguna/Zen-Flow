import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Mic, MicOff, Settings, Volume2, VolumeX, X } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useCompanionVoice } from "@/hooks/useCompanionVoice";
import { formatVoiceElapsed } from "@/lib/companionVoice";
import { useStressCheck } from "@/hooks/useStressCheck";
import { listMoodCheckIns } from "@/lib/moodCheckins";
import { stressFactorKeys } from "@/lib/stressEstimate";
import { deviceTimeZone, localDateKey, shiftLocalDate } from "@/lib/wellness/localDate";
import {
  CURHAT_ACTION_PATH,
  isCurhatAction,
  prepareCurhatAction,
} from "@/lib/curhat/actions";
import { buildCurhatSnapshot, historyCap } from "@/lib/curhat/context";
import { CURHAT_HELPLINES } from "@/lib/curhat/helplines";
import {
  clearCurhatMemory,
  createCurhatSession,
  deleteAllCurhatHistory,
  endCurhatSession,
  fetchCurhatMemory,
  loadCurhatConsent,
  loadCurhatOnboarded,
  saveCurhatConsent,
  saveCurhatOnboarded,
  sendCurhatMessage,
  type CurhatChatMessage,
} from "@/lib/curhat/client";

function newId(): string {
  return crypto.randomUUID?.() ?? `local-${Date.now()}-${Math.random()}`;
}

export default function CurhatPage() {
  const { t, language } = useLanguage();
  const { user, session } = useAuth();
  const [, setLocation] = useLocation();
  const stress = useStressCheck();
  const voice = useCompanionVoice({ language, userId: user?.id ?? "", disabled: !user });

  const [onboarded, setOnboarded] = useState(() => loadCurhatOnboarded());
  const [consent, setConsent] = useState(() => loadCurhatConsent());
  const [messages, setMessages] = useState<CurhatChatMessage[]>([]);
  const [input, setInput] = useState("");
  const inputRef = useRef(input);
  inputRef.current = input;
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [moodBefore, setMoodBefore] = useState<number | null>(null);
  const [moodAfter, setMoodAfter] = useState<number | null>(null);
  const [ttsOn, setTtsOn] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [memoryText, setMemoryText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const snapshotPromise = useMemo(() => async () => {
    const zone = deviceTimeZone();
    const today = localDateKey(zone);
    const start = shiftLocalDate(today, -6);
    const moods = user?.id
      ? await listMoodCheckIns(user.id, start, today).catch(() => [])
      : [];
    const memory = consent ? await fetchCurhatMemory().catch(() => "") : "";
    return buildCurhatSnapshot({
      language,
      stressLevel: stress.today?.level ?? null,
      stressScore: stress.today?.score ?? null,
      stressFactors: stress.today ? stressFactorKeys(stress.today).map((key) => key.replace("stress.factor.", "")) : [],
      moods: moods.map((row) => ({ localDate: row.local_date, mood: row.mood })),
      journalTone: null,
      memory,
    });
  }, [consent, language, stress.today, user?.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    document.title = `${t("curhat.title")} · KindEase`;
    return () => {
      document.title = "KindEase";
    };
  }, [t]);

  async function ensureSession(): Promise<string | null> {
    if (!consent) return sessionId;
    if (sessionId) return sessionId;
    const id = await createCurhatSession(moodBefore);
    setSessionId(id);
    return id;
  }

  async function onSend(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || !session?.access_token) return;
    setSending(true);
    setError(null);
    const userMsg: CurhatChatMessage = { id: newId(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    try {
      const sid = await ensureSession();
      const snap = await snapshotPromise();
      const history = historyCap(
        messages.map((item) => ({ role: item.role, content: item.content })),
        12,
      );
      const result = await sendCurhatMessage({
        sessionId: sid,
        message: trimmed,
        language,
        persist: consent,
        snapshot: snap,
        history,
        accessToken: session.access_token,
      });
      if (result.error) {
        setError(result.error);
        setSending(false);
        return;
      }
      if (result.crisis) setCrisis(true);
      const assistant: CurhatChatMessage = {
        id: newId(),
        role: "assistant",
        content: result.reply,
        action: result.action,
        crisis: result.crisis,
      };
      setMessages((prev) => [...prev, assistant]);
      if (ttsOn && result.reply) void voice.speak(result.reply, assistant.id, false);
    } catch {
      setError(t("curhat.error"));
    } finally {
      setSending(false);
    }
  }

  async function finishOnboarding() {
    saveCurhatConsent(consent);
    saveCurhatOnboarded();
    setOnboarded(true);
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-24 text-start">
        <main className="mx-auto max-w-4xl px-4 pt-10">
          <p className="text-[#D4806A]">{t("progress.error.auth")}</p>
        </main>
        <BottomNav />
      </div>
    );
  }

  if (!onboarded) {
    return (
      <div className="min-h-screen bg-background pb-24 text-start" data-testid="curhat-onboarding">
        <main className="mx-auto max-w-lg space-y-4 px-4 pt-10">
          <h1 className="font-heading text-2xl text-[#E8EDE3]">{t("curhat.title")}</h1>
          <p className="text-sm text-[#A3B197]">{t("curhat.onboard.disclaimer")}</p>
          <label className="flex items-start gap-3 rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4 text-sm text-[#C8D5B9]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-1"
              data-testid="curhat-consent"
            />
            <span>{t("curhat.onboard.consent")}</span>
          </label>
          <div>
            <p className="mb-2 text-sm text-[#C8D5B9]">{t("curhat.mood.before")}</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  dir="ltr"
                  onClick={() => setMoodBefore(value)}
                  className="h-10 flex-1 rounded-xl border text-sm ltr-nums"
                  style={{
                    borderColor: moodBefore === value ? "#8FA680" : "#2D3A2E",
                    background: "#1E241E",
                    color: "#E8EDE3",
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            data-testid="curhat-onboard-continue"
            onClick={() => void finishOnboarding()}
            className="h-12 w-full rounded-xl bg-[#C8D5B9] text-sm font-bold text-[#0F120F]"
          >
            {t("curhat.onboard.continue")}
          </button>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background pb-24 text-start" data-testid="curhat-page">
      <header className="sticky top-0 z-10 border-b border-[#2D3A2E] bg-[#141814]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-2 px-3">
          <button type="button" aria-label={t("dailyPlan.back")} onClick={() => setLocation("/dashboard")} className="flex h-10 w-10 items-center justify-center text-[#A3B197]">
            <X className="h-5 w-5" />
          </button>
          <h1 className="flex-1 font-heading text-lg text-[#E8EDE3]">{t("curhat.title")}</h1>
          <button type="button" aria-label={ttsOn ? t("curhat.tts.off") : t("curhat.tts.on")} onClick={() => setTtsOn((value) => !value)} className="flex h-10 w-10 items-center justify-center text-[#C8D5B9]">
            {ttsOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button type="button" aria-label={t("curhat.settings")} onClick={() => {
            setSettingsOpen(true);
            void fetchCurhatMemory().then(setMemoryText);
          }} className="flex h-10 w-10 items-center justify-center text-[#C8D5B9]">
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 pt-4">
        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto pb-4" data-testid="curhat-messages">
          {messages.length === 0 && (
            <p className="rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4 text-sm text-[#A3B197]">
              {t("curhat.empty")}
            </p>
          )}
          {messages.map((item) => (
            <div
              key={item.id}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                item.role === "user"
                  ? "ms-auto bg-[#2D3A2E] text-[#E8EDE3]"
                  : "me-auto bg-[#222822] text-[#C8D5B9] border border-[#2D3A2E]"
              }`}
            >
              <p className="whitespace-pre-wrap">{item.content}</p>
              {item.action && isCurhatAction(item.action) && (
                <button
                  type="button"
                  className="mt-2 rounded-full border border-[#8FA680] px-3 py-1 text-xs text-[#C8D5B9]"
                  onClick={() => {
                    const action = item.action;
                    if (!action || !isCurhatAction(action)) return;
                    prepareCurhatAction(action);
                    setLocation(CURHAT_ACTION_PATH[action]);
                  }}
                >
                  {t(`curhat.action.${item.action}`)}
                </button>
              )}
            </div>
          ))}
          {sending && <p className="text-xs text-[#7A8A72]" data-testid="curhat-typing">{t("curhat.typing")}</p>}
          {error && <p className="text-sm text-[#D4806A]" role="alert">{error}</p>}
          {crisis && (
            <div className="rounded-2xl border border-[#4D3020] bg-[#2D2420] p-4" data-testid="curhat-crisis">
              <p className="text-sm text-[#E8EDE3]">{t("curhat.crisis.body")}</p>
              <div className="mt-3 space-y-2">
                {CURHAT_HELPLINES.filter((line) => line.phone).map((line) => (
                  <a
                    key={line.id}
                    href={`tel:${line.phone}`}
                    className="flex min-h-11 items-center justify-between rounded-xl bg-[#C8D5B9] px-3 text-sm font-bold text-[#0F120F]"
                  >
                    <span>{t(line.nameKey)}</span>
                    <span dir="ltr">{t("curhat.crisis.call")} {line.phone}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="sticky bottom-16 space-y-2 border-t border-[#2D3A2E] bg-background pt-3">
          {!voice.supported && (
            <p className="text-xs text-[#7A8A72]" data-testid="curhat-voice-unsupported">{t("curhat.voice.unsupported")}</p>
          )}
          {voice.permissionDenied && (
            <p className="text-xs text-[#D4806A]" data-testid="curhat-voice-permission">{t("curhat.voice.permission")}</p>
          )}
          {voice.failed && (
            <p className="text-xs text-[#D4806A]" data-testid="curhat-voice-failed">{t("curhat.voice.failed")}</p>
          )}
          {voice.recording && (
            <p className="text-xs text-[#C8D5B9]" data-testid="curhat-voice-listening">
              {t("curhat.voice.listening")}
              <span className="ms-2 ltr-nums tabular-nums" dir="ltr">{formatVoiceElapsed(voice.elapsed)}</span>
              <span className="ms-2">{t("curhat.voice.tapToStop")}</span>
            </p>
          )}
          <div className="flex items-center gap-2">
            <textarea
              value={input}
              onChange={(event) => {
                inputRef.current = event.target.value;
                setInput(event.target.value);
              }}
              rows={2}
              placeholder={t("curhat.placeholder")}
              className="min-h-11 flex-1 resize-none rounded-2xl border border-[#2D3A2E] bg-[#1E241E] px-3 py-2 text-sm text-[#E8EDE3]"
              data-testid="curhat-input"
            />
            {voice.supported && (
            <button
              type="button"
              data-testid="curhat-mic"
              aria-pressed={voice.recording}
              aria-label={voice.recording ? t("curhat.voice.tapToStop") : t("curhat.mic")}
              className={`flex h-11 w-11 items-center justify-center rounded-full border border-[#2D3A2E] text-[#E8EDE3] ${voice.recording ? "bg-[#D4806A] animate-pulse" : "text-[#C8D5B9]"}`}
              onClick={() => {
                void voice.toggleRecording({
                  read: () => inputRef.current,
                  write: (next) => {
                    inputRef.current = next;
                    setInput(next);
                  },
                });
              }}
            >
              {voice.recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            )}
            <button
              type="button"
              data-testid="curhat-send"
              disabled={sending || !input.trim()}
              onClick={() => void onSend(input)}
              className="h-11 rounded-xl bg-[#C8D5B9] px-4 text-sm font-bold text-[#0F120F] disabled:opacity-40"
            >
              {t("curhat.send")}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 pb-2 text-xs text-[#7A8A72]">
            <button
              type="button"
              onClick={() => {
                void (async () => {
                  if (sessionId) await endCurhatSession(sessionId, moodAfter).catch(() => undefined);
                  setLocation("/dashboard");
                })();
              }}
            >
              {t("curhat.end")}
            </button>
            <div className="flex items-center gap-1">
              <span>{t("curhat.mood.after")}</span>
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" dir="ltr" className="h-7 w-7 rounded-lg border border-[#2D3A2E] ltr-nums" onClick={() => setMoodAfter(value)}>
                  {value}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4" onClick={() => setSettingsOpen(false)}>
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-[#2D3A2E] bg-[#222822] p-5 text-start" onClick={(event) => event.stopPropagation()} data-testid="curhat-settings">
            <h2 className="font-heading text-lg text-[#E8EDE3]">{t("curhat.settings")}</h2>
            <p className="text-sm text-[#A3B197]">{t("curhat.memory.title")}</p>
            <p className="rounded-xl bg-[#1E241E] p-3 text-sm text-[#C8D5B9] whitespace-pre-wrap">{memoryText || t("curhat.memory.empty")}</p>
            <button type="button" className="h-11 w-full rounded-xl border border-[#2D3A2E] text-sm text-[#C8D5B9]" onClick={() => void clearCurhatMemory().then(() => setMemoryText(""))}>
              {t("curhat.memory.clear")}
            </button>
            <button
              type="button"
              className="h-11 w-full rounded-xl border border-[#4D3020] text-sm text-[#D4806A]"
              onClick={() => {
                if (!window.confirm(t("curhat.delete.confirm"))) return;
                void deleteAllCurhatHistory().then(() => {
                  setMessages([]);
                  setSessionId(null);
                  setMemoryText("");
                  setSettingsOpen(false);
                });
              }}
            >
              {t("curhat.delete")}
            </button>
          </div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}
