import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/context/LanguageContext";
import { SoundControl } from "./SoundControl";
import type { ModeSoundApi } from "@/hooks/useModeSound";
import { DEFAULT_MODE_SOUND, DEFAULT_SOUND_PREFS } from "@/lib/soundPrefs";

function mockSound(overrides: Partial<ModeSoundApi> = {}): ModeSoundApi {
  return {
    mode: "sleep",
    pref: { ...DEFAULT_MODE_SOUND.sleep },
    prefs: { ...DEFAULT_SOUND_PREFS, sleep: { ...DEFAULT_MODE_SOUND.sleep } },
    playing: false,
    blocked: false,
    showInvite: true,
    enabled: false,
    setEnabled: vi.fn(),
    toggleEnabled: vi.fn(),
    setSoundId: vi.fn(),
    setVolume: vi.fn(),
    setTimer: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    fadeOut: vi.fn(),
    fadeMasterTo: vi.fn(),
    acceptInvite: vi.fn(),
    dismissInvite: vi.fn(),
    armGestureStart: vi.fn(() => () => undefined),
    ...overrides,
  };
}

describe("SoundControl", () => {
  it("shows the labeled pill and sleep invite", async () => {
    const user = userEvent.setup();
    localStorage.setItem("mindful_language", "id");
    const sound = mockSound();
    render(
      <LanguageProvider>
        <SoundControl sound={sound} showTimer />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("sound-invite").textContent).toContain("Putar suara alam");
    expect(screen.getByTestId("sound-pill").textContent).toContain("Suara mati");
    await user.click(screen.getByTestId("sound-sheet-open"));
    expect(screen.getByTestId("sound-sheet")).toBeTruthy();
    expect(screen.getByTestId("sound-volume")).toBeTruthy();
    expect(screen.getByTestId("sound-timer")).toBeTruthy();
  });
});
