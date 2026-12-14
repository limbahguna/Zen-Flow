import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/context/LanguageContext";
import { grantAiConsent } from "@/lib/aiConsent";

const sent = vi.hoisted(() => ({
  calls: [] as Array<{ message: string; history: Array<{ role: string; content: string }> }>,
  result: {
    reply: "Take a breath.",
    action: null as string | null,
    crisis: false,
    remaining: 5 as number | null,
    error: undefined as string | undefined,
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "talk-user" },
    session: { access_token: "token" },
    loading: false,
  }),
}));
vi.mock("@/hooks/useStressCheck", () => ({
  useStressCheck: () => ({ today: null }),
}));
vi.mock("@/lib/moodCheckins", () => ({
  listMoodCheckIns: async () => [],
}));
vi.mock("@/lib/curhat/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/curhat/client")>("@/lib/curhat/client");
  return {
    ...actual,
    sendCurhatMessage: async (input: { message: string; history: Array<{ role: string; content: string }> }) => {
      sent.calls.push({ message: input.message, history: input.history });
      return { ...sent.result };
    },
    createCurhatSession: async () => "session-1",
    fetchCurhatMemory: async () => "",
    endCurhatSession: async () => undefined,
    clearCurhatMemory: async () => undefined,
    deleteAllCurhatHistory: async () => undefined,
  };
});

import CurhatPage from "./curhat";
import { VOICE_NO_SPEECH_MS, VOICE_SILENCE_MS } from "@/lib/companionVoice";

class FakeRecognition {
  static current: FakeRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  text = "aku capek";
  static silent = false;

  constructor() {
    FakeRecognition.current = this;
  }

  start() {
    if (FakeRecognition.silent) return;
    this.onresult?.({ results: [[{ transcript: this.text }]] });
  }

  stop() {
    if (!FakeRecognition.silent) this.onresult?.({ results: [[{ transcript: this.text }]] });
    this.onend?.();
  }
}

const spoken: string[] = [];
let finishSpeech: (() => void) | null = null;

function installSpeech(options?: { hold?: boolean; voices?: Array<{ lang: string; name: string }> }) {
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    text: string;
    constructor(text = "") {
      this.text = text;
    }
    lang = "";
    rate = 1;
    pitch = 1;
    voice: unknown = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
  });
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => options?.voices ?? [{ lang: "en-US", name: "Samantha" }],
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    speak: (utterance: { text: string; onend: (() => void) | null }) => {
      spoken.push(utterance.text);
      if (options?.hold) finishSpeech = () => utterance.onend?.();
      else utterance.onend?.();
    },
  });
}

function renderTalk() {
  localStorage.setItem("mindful_language", "en");
  localStorage.setItem("kindease_curhat_onboarded", "1");
  return render(
    <LanguageProvider>
      <CurhatPage />
    </LanguageProvider>,
  );
}

beforeEach(() => {
  cleanup();
  HTMLElement.prototype.scrollTo = () => undefined;
  localStorage.clear();
  grantAiConsent("talk-user");
  sent.calls = [];
  sent.result = { reply: "Take a breath.", action: null, crisis: false, remaining: 5, error: undefined };
  spoken.length = 0;
  finishSpeech = null;
  FakeRecognition.current = null;
  FakeRecognition.silent = false;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Talk it out voice chat", () => {
  it("defaults to dictation and persists voice chat", async () => {
    installSpeech();
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    expect(screen.getByTestId("curhat-voice-mode-dictation").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    expect(localStorage.getItem("kindease_curhat_voice_mode")).toBe("conversation");
    expect(screen.getByTestId("curhat-speaker").getAttribute("aria-label")).toBe("Read replies aloud");
  });

  it("auto-sends after a pause, speaks, and listens again with fresh history", async () => {
    vi.useFakeTimers();
    installSpeech();
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-conv-listening")).toBeTruthy());
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(sent.calls).toHaveLength(1));
    expect(sent.calls[0]?.message).toBe("aku capek");
    expect(sent.calls[0]?.history).toEqual([]);
    expect(spoken).toEqual(["Take a breath."]);
    await vi.advanceTimersByTimeAsync(600);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-conv-listening")).toBeTruthy());
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(sent.calls).toHaveLength(2));
    expect(sent.calls[1]?.history.map((item) => item.role)).toEqual(["user", "assistant"]);
  });

  it("stops the loop when the mic is tapped while speaking", async () => {
    vi.useFakeTimers();
    installSpeech({ hold: true });
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-speaking")).toBeTruthy());
    fireEvent.click(screen.getByTestId("curhat-mic"));
    finishSpeech?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.calls).toHaveLength(1);
    expect(screen.getByTestId("curhat-voice-notice").textContent).toContain("Voice chat stopped");
    expect(screen.queryByTestId("curhat-voice-conv-listening")).toBeNull();
  });

  it("stops playback from the speaker icon and does not relisten", async () => {
    vi.useFakeTimers();
    installSpeech({ hold: true });
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-speaker").getAttribute("aria-label")).toBe("Stop speaking"));
    fireEvent.click(screen.getByTestId("curhat-speaker"));
    finishSpeech?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.calls).toHaveLength(1);
    expect(screen.queryByTestId("curhat-voice-conv-listening")).toBeNull();
  });

  it("does not speak a crisis reply or listen again", async () => {
    vi.useFakeTimers();
    installSpeech();
    sent.result = { reply: "You are not alone.", action: null, crisis: true, remaining: 4, error: undefined };
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-crisis")).toBeTruthy());
    expect(spoken).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(screen.queryByTestId("curhat-voice-conv-listening")).toBeNull();
    expect(screen.getByTestId("curhat-voice-notice").textContent).toContain("Voice chat paused");
  });

  it("ends the loop when the API returns an error", async () => {
    vi.useFakeTimers();
    installSpeech();
    sent.result = { reply: "", action: null, crisis: false, remaining: 0, error: "Daily limit" };
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Daily limit"));
    expect(spoken).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.calls).toHaveLength(1);
    expect(screen.queryByTestId("curhat-voice-conv-listening")).toBeNull();
  });

  it("pauses after two silent listens", async () => {
    vi.useFakeTimers();
    installSpeech();
    FakeRecognition.silent = true;
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-conv-listening")).toBeTruthy());
    await vi.advanceTimersByTimeAsync(VOICE_NO_SPEECH_MS * 2 + 500);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-notice").textContent).toContain("didn't hear anything"));
    expect(sent.calls).toHaveLength(0);
    FakeRecognition.silent = false;
  });

  it("speaks the last reply when none remain, then stops", async () => {
    vi.useFakeTimers();
    installSpeech();
    sent.result.remaining = 0;
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(spoken).toEqual(["Take a breath."]));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.calls).toHaveLength(1);
    expect(screen.queryByTestId("curhat-voice-conv-listening")).toBeNull();
  });

  it("stops after 20 voice-chat turns", async () => {
    vi.useFakeTimers();
    installSpeech();
    renderTalk();
    fireEvent.click(screen.getByRole("button", { name: "Talk it out settings" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    for (let turn = 0; turn < 20; turn += 1) {
      await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS + 700);
    }
    expect(sent.calls.length).toBe(20);
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS + 700);
    expect(sent.calls.length).toBe(20);
  });

  it("ends voice chat when this language cannot be spoken", async () => {
    vi.useFakeTimers();
    installSpeech({ voices: [{ lang: "en-US", name: "Samantha" }] });
    localStorage.setItem("mindful_language", "ar");
    localStorage.setItem("kindease_curhat_onboarded", "1");
    render(
      <LanguageProvider>
        <CurhatPage />
      </LanguageProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "إعدادات الفضفضة" }));
    fireEvent.click(screen.getByTestId("curhat-voice-mode-conversation"));
    fireEvent.click(screen.getByTestId("curhat-mic"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    await vi.waitFor(() => expect(screen.getByTestId("curhat-voice-notice").textContent).toContain("الردود المسموعة"));
    expect(spoken).toEqual([]);
  });

  it("does not speak a typed reply in dictation mode when read-aloud is off", async () => {
    installSpeech();
    renderTalk();
    fireEvent.change(screen.getByTestId("curhat-input"), { target: { value: "hello" } });
    fireEvent.click(screen.getByTestId("curhat-send"));
    await vi.waitFor(() => expect(sent.calls).toHaveLength(1));
    expect(spoken).toEqual([]);
  });
});
