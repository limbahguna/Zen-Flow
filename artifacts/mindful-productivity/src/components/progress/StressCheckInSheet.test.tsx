import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LanguageProvider } from "@/context/LanguageContext";
import { StressCheckInSheet } from "./StressCheckInSheet";

vi.mock("@/lib/stressCheckIn", () => ({
  saveStressCheckIn: vi.fn().mockResolvedValue(undefined),
  loadSleepCheckIn: vi.fn().mockResolvedValue(null),
}));

describe("StressCheckInSheet", () => {
  it("shows today's score after a tension and mood save", async () => {
    const user = userEvent.setup();
    localStorage.setItem("mindful_language", "en");
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider>
          <StressCheckInSheet
            open
            userId="user-1"
            localDate="2026-03-20"
            alreadyCheckedIn={false}
            onClose={vi.fn()}
            onNeedAuth={vi.fn()}
          />
        </LanguageProvider>
      </QueryClientProvider>,
    );
    await user.click(screen.getByTestId("stress-tension-8"));
    await user.click(screen.getByTestId("stress-mood-4"));
    await user.click(screen.getByTestId("stress-checkin-save"));
    expect((await screen.findByTestId("stress-checkin-result")).textContent).toMatch(/\d/);
  });
});
