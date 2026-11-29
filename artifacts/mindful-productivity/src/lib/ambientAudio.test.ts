import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeParam {
  value = 0;
  cancelScheduledValues() {}
  setValueAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime(value: number) { this.value = value; }
}

class FakeNode {
  gain = new FakeParam();
  loop = false;
  started = false;
  stopped = false;
  connect() { return this; }
  disconnect() {}
  start() { this.started = true; }
  stop() { this.stopped = true; }
}

class FakeContext {
  state = "running";
  currentTime = 0;
  destination = {};
  createGain() { return new FakeNode(); }
  createBufferSource() { return new FakeNode(); }
  decodeAudioData() { return Promise.resolve({}); }
  resume() { return Promise.resolve(); }
  suspend() { this.state = "suspended"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
}

describe("ambient audio engine", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    localStorage.clear();
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8), clone: () => ({}) })));
    vi.stubGlobal("MediaMetadata", class { constructor(public data: unknown) { void data; } });
    vi.stubGlobal("navigator", { mediaSession: { metadata: null, setActionHandler: vi.fn() } });
    const engine = await import("./ambientAudio");
    engine.resetAmbientForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("plays, changes volume, rejects a fourth layer, and fades out on the timer", async () => {
    const engine = await import("./ambientAudio");
    await engine.playAmbient("focus", { master: 0.4 });
    expect(engine.getAmbientSnapshot().playing).toBe(true);
    await engine.toggleAmbientLayer("rain");
    await engine.toggleAmbientLayer("ocean");
    await engine.toggleAmbientLayer("wind");
    expect(engine.getAmbientSnapshot().layerLimit).toBe(true);
    expect(engine.getAmbientSnapshot().mix.layers).toHaveLength(3);
    engine.setAmbientVolume("rain", 0.2);
    expect(engine.getAmbientSnapshot().mix.layers.find((layer) => layer.id === "rain")?.volume).toBe(0.2);
    engine.setAmbientTimer("focus", 15);
    await vi.advanceTimersByTimeAsync(15 * 60_000 + 2_000);
    expect(engine.getAmbientSnapshot().playing).toBe(false);
    expect(engine.getAmbientSnapshot().owner).toBeNull();
  });

  it("releases the context when the owner unmounts", async () => {
    const engine = await import("./ambientAudio");
    await engine.playAmbient("breathing", { master: 0.4 });
    engine.releaseAmbient("breathing");
    expect(engine.getAmbientSnapshot().playing).toBe(false);
  });
});
