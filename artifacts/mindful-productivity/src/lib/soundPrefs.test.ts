import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MODE_SOUND,
  SOUND_INVITE_SNOOZE_MS,
  SOUND_PREFS_KEY,
  loadSoundPrefs,
  shouldShowSleepInvite,
  snoozeSleepInvite,
  updateModePref,
} from "./soundPrefs";
import { NATURE_MIX_STORAGE_KEY } from "./natureSounds";

describe("sound prefs", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("loads per-mode defaults", () => {
    const prefs = loadSoundPrefs();
    expect(prefs.focus.soundId).toBe("forest");
    expect(prefs.focus.enabled).toBe(true);
    expect(prefs.breathing.volume).toBe(0.4);
    expect(prefs.sleep.soundId).toBe("rain");
    expect(prefs.sleep.enabled).toBe(false);
  });

  it("persists per-mode changes", () => {
    const first = loadSoundPrefs();
    updateModePref(first, "focus", { enabled: false, soundId: "ocean", volume: 0.3 });
    const next = loadSoundPrefs();
    expect(next.focus.enabled).toBe(false);
    expect(next.focus.soundId).toBe("ocean");
    expect(next.focus.volume).toBe(0.3);
    expect(next.sleep).toEqual(DEFAULT_MODE_SOUND.sleep);
  });

  it("snoozes the sleep invite for seven days", () => {
    const now = 1_700_000_000_000;
    const prefs = snoozeSleepInvite(loadSoundPrefs(), now);
    expect(shouldShowSleepInvite(prefs, now)).toBe(false);
    expect(shouldShowSleepInvite(prefs, now + SOUND_INVITE_SNOOZE_MS - 1)).toBe(false);
    expect(shouldShowSleepInvite(prefs, now + SOUND_INVITE_SNOOZE_MS + 1)).toBe(true);
  });

  it("migrates a previous nature mix into sound prefs", () => {
    localStorage.setItem(
      NATURE_MIX_STORAGE_KEY,
      JSON.stringify({
        layers: [{ id: "campfire", volume: 0.5 }],
        timers: { sleep: 30, focus: "session", breathing: "session" },
      }),
    );
    const prefs = loadSoundPrefs();
    expect(localStorage.getItem(SOUND_PREFS_KEY)).toBeTruthy();
    expect(prefs.focus.soundId).toBe("campfire");
    expect(prefs.sleep.timer).toBe(30);
    expect(prefs.sleep.enabled).toBe(false);
  });
});
