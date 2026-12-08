import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => {
  const listeners: Record<string, (data: { matches?: string[]; status?: string; code?: number; message?: string }) => void> = {};
  const calls = { languages: 0, remove: 0, start: 0 };
  return {
    listeners,
    calls,
    SpeechRecognition: {
      available: async () => ({ available: true }),
      checkPermissions: async () => ({ speechRecognition: "granted" as const }),
      requestPermissions: async () => ({ speechRecognition: "granted" as const }),
      getSupportedLanguages: () => {
        calls.languages += 1;
        return new Promise<{ languages: string[] }>(() => undefined);
      },
      removeAllListeners: async () => {
        calls.remove += 1;
      },
      addListener: async (name: string, cb: (data: { matches?: string[] }) => void) => {
        listeners[name] = cb;
        return { remove: async () => undefined };
      },
      start: async () => {
        calls.start += 1;
      },
      stop: () => new Promise<void>(() => undefined),
    },
  };
});

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
}));

vi.mock("@capacitor-community/speech-recognition", () => ({
  SpeechRecognition: plugin.SpeechRecognition,
}));

import { beginListening, endListening, resetNativeVoiceSession } from "./companionVoice";

describe("native speech recognition", () => {
  beforeEach(() => {
    plugin.calls.languages = 0;
    plugin.calls.remove = 0;
    plugin.calls.start = 0;
    resetNativeVoiceSession();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the last partial when stop() never resolves", async () => {
    const pending = beginListening("en", () => undefined);
    await vi.advanceTimersByTimeAsync(1500);
    await pending;
    plugin.listeners.partialResults?.({ matches: ["kept"] });
    const done = endListening();
    plugin.listeners.partialResults?.({ matches: ["kept words"] });
    await vi.advanceTimersByTimeAsync(1200);
    await expect(done).resolves.toBe("kept words");
    expect(plugin.calls.remove).toBeGreaterThan(0);
  });

  it("falls back when language lookup hangs and caches that result", async () => {
    const first = beginListening("id", () => undefined);
    await vi.advanceTimersByTimeAsync(1500);
    await first;
    expect(plugin.calls.languages).toBe(1);
    const second = beginListening("id", () => undefined);
    await second;
    expect(plugin.calls.languages).toBe(1);
  });

  it("maps recognizer errors, including one busy retry", async () => {
    const reasons: string[] = [];
    const started = beginListening("en", () => undefined, (reason) => reasons.push(reason));
    await vi.advanceTimersByTimeAsync(1500);
    await started;

    plugin.listeners.error?.({ code: 7, message: "No match" });
    await vi.advanceTimersByTimeAsync(400);
    expect(reasons).toEqual(["no-speech"]);

    reasons.length = 0;
    const again = beginListening("en", () => undefined, (reason) => reasons.push(reason));
    await again;
    plugin.listeners.error?.({ code: 6 });
    await vi.advanceTimersByTimeAsync(400);
    expect(reasons).toEqual(["no-speech"]);

    reasons.length = 0;
    const denied = beginListening("en", () => undefined, (reason) => reasons.push(reason));
    await denied;
    plugin.listeners.error?.({ code: 9 });
    await vi.advanceTimersByTimeAsync(400);
    expect(reasons).toEqual(["denied"]);

    reasons.length = 0;
    plugin.calls.start = 0;
    const busy = beginListening("en", () => undefined, (reason) => reasons.push(reason));
    await busy;
    expect(plugin.calls.start).toBe(1);
    plugin.listeners.error?.({ code: 8 });
    await vi.advanceTimersByTimeAsync(300);
    expect(plugin.calls.start).toBe(2);
    plugin.listeners.error?.({ code: 8 });
    await vi.advanceTimersByTimeAsync(400);
    expect(reasons).toEqual(["error"]);
  });
});
