import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { VOICE_SILENCE_MS } from "@/lib/companionVoice";
import { useCompanionVoice } from "./useCompanionVoice";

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
    </>
  );
}

describe("useCompanionVoice", () => {
  afterEach(() => {
    cleanup();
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
    await waitFor(() => expect(screen.getByTestId("failed")).toBeTruthy());
  });
});
