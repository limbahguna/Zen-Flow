import { describe, expect, it } from "vitest";
import { BUNDLED_SOUND_BUDGET, NATURE_SOUNDS } from "./natureSounds";
import { addNatureLayer, mixTimerDelayMs, setNatureLayerVolume, DEFAULT_NATURE_MIX } from "./natureMix";

describe("nature sound catalog", () => {
  it("uses unique ids and only budgets the starter beds as bundled", () => {
    const ids = NATURE_SOUNDS.map((sound) => sound.id);
    expect(new Set(ids).size).toBe(ids.length);
    const bundled = NATURE_SOUNDS.filter((sound) => sound.bundled).map((sound) => sound.id);
    expect(bundled.every((id) => (BUNDLED_SOUND_BUDGET as readonly string[]).includes(id))).toBe(true);
    expect(bundled).toContain("forest");
    for (const sound of NATURE_SOUNDS) {
      if (sound.bundled) expect(sound.src.startsWith("/audio/")).toBe(true);
      else expect(sound.src.startsWith("/audio/nature/")).toBe(true);
    }
  });

  it("rejects a fourth layer, applies volume, and fades only when a timer is set", () => {
    let state = DEFAULT_NATURE_MIX;
    state = addNatureLayer(state, "rain").state;
    state = addNatureLayer(state, "ocean").state;
    const blocked = addNatureLayer(state, "wind");
    expect(blocked.added).toBe(false);
    expect(blocked.state.layers).toHaveLength(3);
    state = setNatureLayerVolume(state, "rain", 0.25);
    expect(state.layers.find((layer) => layer.id === "rain")?.volume).toBe(0.25);
    expect(mixTimerDelayMs("session")).toBeNull();
    expect(mixTimerDelayMs(15)).toBe(15 * 60_000);
  });
});
