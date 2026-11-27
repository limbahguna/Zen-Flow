import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Router } from "wouter";
import { LanguageProvider } from "@/context/LanguageContext";
import { StressCheckCard } from "./StressCheckCard";
import { StressTrend } from "./StressTrend";

afterEach(() => cleanup());

function renderCard(ui: ReactNode) {
  localStorage.setItem("mindful_language", "en");
  return render(<LanguageProvider><Router>{ui}</Router></LanguageProvider>);
}

describe("Stress Check surfaces", () => {
  it("shows a loading state, then an empty estimate", () => {
    const { rerender } = renderCard(
      <StressCheckCard isLoading isError={false} today={null} threeDayElevated={false} onRetry={vi.fn()} />,
    );
    expect(screen.getByTestId("dashboard-stress-loading")).toBeTruthy();
    rerender(
      <LanguageProvider>
        <Router>
          <StressCheckCard isLoading={false} isError={false} today={null} threeDayElevated={false} onRetry={vi.fn()} />
        </Router>
      </LanguageProvider>,
    );
    expect(screen.getByTestId("dashboard-stress-empty").textContent).toContain("Not enough data yet");
    expect(screen.getByTestId("dashboard-stress-card").textContent).toContain("not a medical assessment");
    expect(screen.getByTestId("dashboard-stress-checkin").textContent).toContain("Check stress now");
  });

  it("names missing inputs and keeps Find help on a high score", () => {
    const { rerender } = renderCard(
      <StressCheckCard
        isLoading={false}
        isError={false}
        today={null}
        threeDayElevated={false}
        onRetry={vi.fn()}
        missingSources={["sleep", "journal", "plan"]}
      />,
    );
    expect(screen.getByText("Log sleep")).toBeTruthy();
    expect(screen.getByText("Write in your journal")).toBeTruthy();
    expect(screen.getByText("Open daily plan")).toBeTruthy();
    rerender(
      <LanguageProvider>
        <Router>
          <StressCheckCard
            isLoading={false}
            isError={false}
            threeDayElevated={false}
            onRetry={vi.fn()}
            today={{
              localDate: "2026-03-03",
              score: 90,
              level: "high",
              confidence: "high",
              recommendationKeys: ["stress.recommend.coach"],
              components: {},
            }}
          />
        </Router>
      </LanguageProvider>,
    );
    expect(screen.getByTestId("dashboard-stress-help").textContent?.length).toBeGreaterThan(0);
    expect(screen.getByTestId("dashboard-stress-action")).toBeTruthy();
  });

  it("shows the score and a link to an existing practice", async () => {
    const user = userEvent.setup();
    renderCard(
      <StressCheckCard
        isLoading={false}
        isError={false}
        threeDayElevated={false}
        onRetry={vi.fn()}
        today={{
          localDate: "2026-03-03",
          score: 62,
          level: "elevated",
          confidence: "medium",
          recommendationKeys: ["stress.recommend.breathing"],
          components: {},
        }}
      />,
    );
    expect(screen.getByTestId("dashboard-stress-score").textContent).toContain("62");
    await user.click(screen.getByTestId("dashboard-stress-action"));
    expect(window.location.pathname).toBe("/focus");
  });

  it("toggles the progress chart between 7 and 30 days", async () => {
    const user = userEvent.setup();
    const days = Array.from({ length: 30 }, (_, index) => ({
      localDate: `2026-03-${String(index + 1).padStart(2, "0")}`,
      score: index % 2 === 0 ? 40 : null,
      level: "mild" as const,
      confidence: "low" as const,
      recommendationKeys: [],
      components: {},
    }));
    renderCard(<StressTrend days={days} isLoading={false} isError={false} onRetry={vi.fn()} />);
    expect(screen.getByTestId("stress-trend-chart").children).toHaveLength(7);
    await user.click(screen.getByTestId("stress-range-30"));
    expect(screen.getByTestId("stress-trend-chart").children).toHaveLength(30);
    const nullBar = screen.getByTestId("stress-bar-2026-03-30").querySelector("span");
    expect(nullBar?.className).not.toContain("w-full");
    const scored = days.find((day) => day.score != null)!;
    scored.components = { anxiety: { value: 70, weight: 0.3 } };
    await user.click(screen.getByTestId(`stress-bar-${scored.localDate}`));
    expect(screen.getByTestId("stress-day-score").textContent).toContain("40");
    expect(screen.getByTestId("stress-day-factor")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("stress-day-sheet")).toBeNull();
    await user.click(screen.getByTestId("stress-bar-2026-03-30"));
    expect(screen.getByTestId("stress-day-empty")).toBeTruthy();
    expect(screen.queryByTestId("stress-day-score")).toBeNull();
  });

  it("keeps scores left-to-right in Arabic", () => {
    localStorage.setItem("mindful_language", "ar");
    renderCard(
      <StressCheckCard
        isLoading={false}
        isError={false}
        threeDayElevated={false}
        onRetry={vi.fn()}
        today={{
          localDate: "2026-03-03",
          score: 12,
          level: "calm",
          confidence: "low",
          recommendationKeys: [],
          components: {},
        }}
      />,
    );
    expect(screen.getByTestId("dashboard-stress-card").className).toContain("text-start");
    expect(screen.getByTestId("dashboard-stress-score").getAttribute("dir")).toBe("ltr");
    expect(screen.getByTestId("dashboard-stress-progress").querySelector("svg")?.getAttribute("class")).toContain("rtl:rotate-180");
  });
});
