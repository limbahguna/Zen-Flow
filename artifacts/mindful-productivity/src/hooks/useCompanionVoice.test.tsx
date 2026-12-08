import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { VOICE_NO_SPEECH_MS, VOICE_SILENCE_MS, resetNativeVoiceSession } from "@/lib/companionVoice";
import { useCompanionVoice } from "./useCompanionVoice";

const native = vi.hoisted(() => ({ on: false }));
const speechPlugin = vi.hoisted(() => {
  const listeners: Record<string, (data: { matches?: string[]; status?: string; code?: number }) => void> = {};
  return {
    listeners,
    SpeechRecognition: {
      available: async () => ({ available: true }),
      checkPermissions: async () => ({ speechRecognition: "granted" as const }),
      requestPermissions: async () => ({ speechRecognition: "granted" as const }),
      getSupportedLanguages: async () => ({ languages: ["en-US"] }),
      removeAllListeners: async () => undefined,
      addListener: async (name: string, cb: (data: { matches?: string[] }) => void) => {
        listeners[name] = cb;
        return { remove: async () => undefined };
      },
      start: async () => {
        listeners.partialResults?.({ matches: ["hello phone"] });
      },
      stop: () => new Promise<void>(() => undefined),
    },
  };
});

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native.on },
}));
vi.mock("@capacitor/app", () => ({
  App: { addListener: async () => ({ remove: async () => undefined }) },
}));
vi.mock("@capacitor-community/speech-recognition", () => ({
  SpeechRecognition: speechPlugin.SpeechRecognition,
}));

class FakeRecognition {
  static latest: FakeRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  finalText = "a calm note";

  constructor() {
    FakeRecognition.latest = this;
  }

  start() {
    this.onresult?.({ results: [[{ transcript: "a calm" }]] });
  }

  push(transcript: string) {
    this.onresult?.({ results: [[{ transcript }]] });
  }

  stop() {
    this.onresult?.({ results: [[{ transcript: this.finalText }]] });
    this.onend?.();
  }
}

function Probe({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const valueRef = useRef(initial);
  const voice = useCompanionVoice({ language: "en", userId: "voice-user", disabled: false });
  return (
    <>
      <button
        type="button"
        data-testid="mic"
        onClick={() => void voice.toggleRecording({
          read: () => valueRef.current,
          write: (next) => {
            valueRef.current = next;
            setValue(next);
          },
        })}
      >
        {voice.recording ? "stop" : "start"}
      </button>
      <textarea data-testid="field" value={value} readOnly />
      {voice.failed && <p data-testid="failed">failed</p>}
      {voice.unavailable && <p data-testid="unavailable">unavailable</p>}
      <button type="button" data-testid="cancel" onClick={() => void voice.cancel()}>cancel</button>
    </>
  );
}

describe("useCompanionVoice", () => {
  afterEach(() => {
    cleanup();
    native.on = false;
    resetNativeVoiceSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows live text after one tap and finalizes without duplicating it", async () => {
    const cancel = vi.fn();
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    vi.stubGlobal("speechSynthesis", {
      cancel,
      getVoices: () => [],
      speak: vi.fn(),
    });
    const view = render(<Probe initial="note" />);
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("note a calm"));
    expect(screen.getByTestId("mic").textContent).toBe("stop");

    FakeRecognition.latest?.push("a calm note");
    await waitFor(() => expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("note a calm note"));

    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("start"));
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("note a calm note");
    view.unmount();
    expect(cancel).toHaveBeenCalled();
  });

  it("finalizes when the engine ends, without a second tap", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("a calm"));
    FakeRecognition.latest?.onend?.();
    await waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("start"));
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("a calm note");
  });

  it("stops after silence and keeps a single copy of the sentence", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await vi.waitFor(() => expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("a calm"));
    await vi.advanceTimersByTimeAsync(VOICE_SILENCE_MS);
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("a calm note");
    expect(screen.getByTestId("mic").textContent).toBe("start");
  });

  it("marks the listen as failed when stopping with an empty transcript", async () => {
    class SilentRecognition extends FakeRecognition {
      start() {}
      stop() {
        this.onend?.();
      }
    }
    vi.stubGlobal("SpeechRecognition", SilentRecognition);
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("stop"));
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect(screen.getByTestId("failed")).toBeTruthy());
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("");
  });

  it("shows a fallback when recognition fails", async () => {
    class BrokenRecognition extends FakeRecognition {
      start() {
        throw new Error("no-speech");
      }
    }
    vi.stubGlobal("SpeechRecognition", BrokenRecognition);
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect(screen.getByTestId("unavailable")).toBeTruthy());
    expect(screen.queryByTestId("failed")).toBeNull();
  });

  it("keeps recording past 1.8s when nothing has been heard, then fails at 7s", async () => {
    class SilentRecognition extends FakeRecognition {
      start() {}
      stop() {
        this.onend?.();
      }
    }
    vi.useFakeTimers();
    vi.stubGlobal("SpeechRecognition", SilentRecognition);
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await vi.waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("stop"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen.getByTestId("mic").textContent).toBe("stop");
    expect(screen.queryByTestId("failed")).toBeNull();
    await vi.advanceTimersByTimeAsync(VOICE_NO_SPEECH_MS - 5000);
    expect(screen.getByTestId("failed")).toBeTruthy();
    expect(screen.getByTestId("mic").textContent).toBe("start");
  });

  it("does not write or flag a failure when listening is cancelled", async () => {
    class SilentRecognition extends FakeRecognition {
      start() {}
      stop() {
        this.onend?.();
      }
    }
    vi.stubGlobal("SpeechRecognition", SilentRecognition);
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    fireEvent.click(screen.getByTestId("mic"));
    await waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("stop"));
    fireEvent.click(screen.getByTestId("cancel"));
    await waitFor(() => expect(screen.getByTestId("mic").textContent).toBe("start"));
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("");
    expect(screen.queryByTestId("failed")).toBeNull();
  });

  it("writes the draft when native stop() never resolves", async () => {
    native.on = true;
    vi.useFakeTimers();
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [], speak: vi.fn() });
    render(<Probe />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("mic"));
      await vi.advanceTimersByTimeAsync(20);
    });
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("hello phone");
    await act(async () => {
      fireEvent.click(screen.getByTestId("mic"));
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.getByTestId("mic").textContent).toBe("start");
    expect((screen.getByTestId("field") as HTMLTextAreaElement).value).toBe("hello phone");
  });
});
