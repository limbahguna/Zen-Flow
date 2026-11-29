import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/context/LanguageContext";
import { NatureSoundPicker } from "./NatureSoundPicker";

describe("NatureSoundPicker", () => {
  it("lists sounds, shows a volume control per active layer, and offers a timer", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    localStorage.setItem("mindful_language", "en");
    render(
      <LanguageProvider>
        <NatureSoundPicker
          open
          onClose={vi.fn()}
          layers={[{ id: "forest", volume: 0.7 }, { id: "rain", volume: 0.4 }]}
          timer="session"
          playing={false}
          layerLimit={false}
          error={null}
          cached={[]}
          onToggle={onToggle}
          onVolume={vi.fn()}
          onTimer={vi.fn()}
          onPlay={vi.fn()}
          onPause={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("nature-sound-forest")).toBeTruthy();
    expect(screen.getByTestId("nature-sound-ocean")).toBeTruthy();
    expect(screen.getByTestId("nature-volume-forest")).toBeTruthy();
    expect(screen.getByTestId("nature-volume-rain")).toBeTruthy();
    expect(screen.getByTestId("nature-timer")).toBeTruthy();
    await user.click(screen.getByTestId("nature-sound-ocean"));
    expect(onToggle).toHaveBeenCalledWith("ocean");
  });
});
