import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { LanguageProvider } from "@/context/LanguageContext";
import { getTranslationKeys, type LanguageCode } from "@/lib/translations";
import PrivacyPage from "./privacy";

vi.mock("wouter", () => ({ useLocation: () => ["/privacy", vi.fn()] }));
vi.mock("@/lib/apiRuntime", () => ({ appApiUrl: (path: string) => path }));

function renderPrivacy(language: string) {
  localStorage.setItem("mindful_language", language);
  return render(
    <LanguageProvider>
      <PrivacyPage />
    </LanguageProvider>,
  );
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ provider: "openai", configured: true }) })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Privacy policy AI section (App Store 5.1.1(i) / 5.1.2(i))", () => {
  it("names the provider, lists what is sent, the uses, protection, retention, withdrawal and Apple Speech", async () => {
    renderPrivacy("en");
    await waitFor(() => expect(screen.getByTestId("privacy-ai-provider").textContent).toContain("OpenAI, L.L.C."));
    const text = document.body.textContent ?? "";
    expect(text).toContain("AI Features and Data Sharing");
    expect(screen.getByTestId("privacy-ai-data").textContent).toContain("messages you type or dictate");
    expect(screen.getByTestId("privacy-ai-data").textContent).toContain("mood ratings");
    expect(text).toContain("How we collect it");
    expect(text).toContain("not used to train");
    expect(text).toContain("up to 30 days");
    expect(text).toContain("Withdrawing permission");
    expect(screen.getByTestId("privacy-ai-voice").textContent).toContain("Apple's Speech framework");
    expect(text).toContain("OpenAI, L.L.C. (AI language model provider");
    expect(text).toContain("Last Updated: December 14, 2026");
  });

  it("renders in the other launch languages", async () => {
    for (const language of ["id", "ja", "ar"]) {
      cleanup();
      renderPrivacy(language);
      await waitFor(() => expect(screen.getByTestId("privacy-ai-provider").textContent).toContain("OpenAI, L.L.C."));
    }
  });
});

describe("AI consent strings exist in every launch language", () => {
  const languages: LanguageCode[] = ["en", "id", "ja", "ar"];
  const en = getTranslationKeys("en").filter((key) => key.startsWith("ai.") || key.startsWith("privacy.ai."));

  it("has the same ai.* and privacy.ai.* keys as English", () => {
    expect(en.length).toBeGreaterThan(40);
    for (const language of languages) {
      const keys = new Set(getTranslationKeys(language));
      const missing = en.filter((key) => !keys.has(key));
      expect(missing, language).toEqual([]);
    }
  });
});
