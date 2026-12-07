import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Redirect, Route, Router, Switch } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/context/LanguageContext";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "talk-user" },
    session: { access_token: "token" },
    loading: false,
  }),
}));

vi.mock("@/hooks/useStressCheck", () => ({
  useStressCheck: () => ({ today: null }),
}));

import CurhatPage from "./curhat";

const appSource = fs.readFileSync(path.resolve(import.meta.dirname, "../App.tsx"), "utf8");

describe("talk route", () => {
  afterEach(() => {
    cleanup();
    document.title = "KindEase";
  });

  it("keeps /talk as the page and replaces /curhat", async () => {
    expect(appSource).toMatch(/path="\/talk"[\s\S]*?<CurhatPage/);
    expect(appSource).toContain('<Redirect to="/talk" replace />');
    expect(appSource).not.toMatch(/path="\/curhat"[\s\S]{0,160}<CurhatPage/);

    const location = memoryLocation({ path: "/curhat", record: true });
    render(
      <Router hook={location.hook}>
        <Switch>
          <Route path="/talk">
            <p data-testid="talk-page">Talk it out</p>
          </Route>
          <Route path="/curhat">
            <Redirect to="/talk" replace />
          </Route>
        </Switch>
      </Router>,
    );
    expect(await screen.findByTestId("talk-page")).toBeTruthy();
    expect(location.history).toEqual(["/talk"]);
  });

  it("sets the document title from the localized talk heading", async () => {
    localStorage.setItem("mindful_language", "en");
    render(
      <LanguageProvider>
        <CurhatPage />
      </LanguageProvider>,
    );
    await waitFor(() => expect(document.title).toBe("Talk it out · KindEase"));
  });
});
