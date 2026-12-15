import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageProvider } from "@/context/LanguageContext";
import { AiConsentProvider, useAiConsent } from "@/components/AiConsentDialog";
import { AiConsentSettings } from "@/components/AiConsentSettings";
import { aiConsentStorageKey, hasAiConsent } from "@/lib/aiConsent";

const auth = vi.hoisted(() => ({ userId: "consent-user" as string | null }));
const openExternal = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: auth.userId ? { id: auth.userId } : null,
    session: auth.userId ? { access_token: "token" } : null,
    loading: false,
  }),
}));
vi.mock("@/lib/apiRuntime", () => ({ appApiUrl: (path: string) => path }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: openExternal } }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));

let providerResponse: { ok: boolean; body: unknown } = { ok: true, body: { provider: "openai", configured: true } };
const fetchMock = vi.fn(async (url: string) => {
  if (url === "/api/ai/provider") {
    return { ok: providerResponse.ok, json: async () => providerResponse.body };
  }
  throw new Error("unexpected request " + url);
});

let requested: Array<Promise<boolean>> = [];

function Trigger() {
  const { requestConsent, granted } = useAiConsent();
  return (
    <div>
      <button data-testid="trigger" onClick={() => requested.push(requestConsent())}>
        ask
      </button>
      <span data-testid="granted">{String(granted)}</span>
    </div>
  );
}

function renderApp(language = "en") {
  localStorage.setItem("mindful_language", language);
  return render(
    <LanguageProvider>
      <AiConsentProvider>
        <Trigger />
        <AiConsentSettings />
      </AiConsentProvider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  auth.userId = "consent-user";
  requested = [];
  openExternal.mockReset();
  providerResponse = { ok: true, body: { provider: "openai", configured: true } };
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AI consent screen", () => {
  it("discloses what is sent, names the provider and links the privacy policy before anything is sent", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByTestId("ai-consent-dialog");
    expect(dialog.getAttribute("role")).toBe("dialog");
    await waitFor(() => expect(screen.getByTestId("ai-consent-provider-name").textContent).toContain("OpenAI, L.L.C."));
    const sent = screen.getByTestId("ai-consent-sent").textContent ?? "";
    expect(sent).toContain("messages you type or dictate");
    expect(sent).toContain("mood ratings");
    expect(sent).toContain("journal");
    expect(sent).toContain("Apple's Speech framework");
    expect(dialog.textContent).toContain("Not sent: your name, email address, password or account ID.");
    expect(screen.getByTestId("ai-consent-note").textContent).toContain("does not use data sent through its API to train");
    expect(screen.getByTestId("ai-consent-privacy-link").textContent).toContain("kindease.app/privacy");
    expect(screen.getByTestId("ai-consent-allow").textContent).toBe("Allow");
    expect(screen.getByTestId("ai-consent-deny").textContent).toBe("Don't allow");
    // Only the provider lookup happened. No AI request, nothing stored yet.
    expect(fetchMock.mock.calls.every((call) => call[0] === "/api/ai/provider")).toBe(true);
    expect(hasAiConsent("consent-user")).toBe(false);
  });

  it("\"Don't allow\" resolves false, stores nothing and closes the dialog", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByTestId("ai-consent-dialog");
    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    await expect(requested[0]).resolves.toBe(false);
    expect(screen.queryByTestId("ai-consent-dialog")).toBeNull();
    expect(localStorage.getItem(aiConsentStorageKey("consent-user"))).toBeNull();
    expect(screen.getByTestId("granted").textContent).toBe("false");
  });

  it("\"Allow\" stores the consent for this user only and resolves true", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByTestId("ai-consent-dialog");
    await waitFor(() => expect((screen.getByTestId("ai-consent-allow") as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId("ai-consent-allow"));
    await expect(requested[0]).resolves.toBe(true);
    expect(hasAiConsent("consent-user")).toBe(true);
    expect(hasAiConsent("someone-else")).toBe(false);
    await waitFor(() => expect(screen.getByTestId("granted").textContent).toBe("true"));
    // Already granted: no dialog the next time.
    fireEvent.click(screen.getByTestId("trigger"));
    await expect(requested[1]).resolves.toBe(true);
    expect(screen.queryByTestId("ai-consent-dialog")).toBeNull();
  });

  it("still names OpenAI, L.L.C. when the provider lookup fails", async () => {
    providerResponse = { ok: false, body: {} };
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByTestId("ai-consent-dialog");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByTestId("ai-consent-provider-name").textContent).toBe("OpenAI, L.L.C.");
    expect(screen.getByTestId("ai-consent-dialog").textContent).toContain("San Francisco, USA");
    expect(screen.getByTestId("ai-consent-note").textContent).toContain("does not use data sent through its API to train");
    expect((screen.getByTestId("ai-consent-allow") as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    await expect(requested[0]).resolves.toBe(false);
  });

  it("is a full-screen step that lists the data per feature", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    const overlay = await screen.findByTestId("ai-consent-overlay");
    expect(overlay.className).toContain("inset-0");
    expect(screen.getByTestId("ai-consent-feature-talk").textContent).toContain("Talk it out");
    expect(screen.getByTestId("ai-consent-feature-companion").textContent).toContain("AI Companion");
    expect(screen.getByTestId("ai-consent-feature-journal").textContent).toContain("journal tone");
    expect(screen.getByTestId("ai-consent-choice").textContent).toContain("nothing is sent");
  });

  it("records a \"Don't allow\" decision so the first-run screen is not forced again", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    fireEvent.click(await screen.findByTestId("ai-consent-deny"));
    await expect(requested[0]).resolves.toBe(false);
    expect(localStorage.getItem("kindease_ai_consent_decision:consent-user")).toContain("declinedAt");
    expect(hasAiConsent("consent-user")).toBe(false);
  });

  it("names DeepSeek and its training and location notice when that is the configured provider", async () => {
    providerResponse = { ok: true, body: { provider: "deepseek", configured: true } };
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    await waitFor(() => expect(screen.getByTestId("ai-consent-provider-name").textContent).toContain("DeepSeek"));
    expect(screen.getByTestId("ai-consent-note").textContent).toContain("People's Republic of China");
  });

  it("never opens for a signed-out user and resolves false", async () => {
    auth.userId = null;
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    await expect(requested[0]).resolves.toBe(false);
    expect(screen.queryByTestId("ai-consent-dialog")).toBeNull();
  });

  it("opens the privacy policy in the in-app browser on a device", async () => {
    renderApp();
    fireEvent.click(screen.getByTestId("trigger"));
    fireEvent.click(await screen.findByTestId("ai-consent-privacy-link"));
    await waitFor(() => expect(openExternal).toHaveBeenCalledWith({ url: "https://kindease.app/privacy" }));
  });

  it("is available in Indonesian, Japanese and Arabic", async () => {
    for (const [language, allow] of [["id", "Izinkan"], ["ja", "許可する"], ["ar", "سماح"]] as const) {
      cleanup();
      renderApp(language);
      fireEvent.click(screen.getByTestId("trigger"));
      await screen.findByTestId("ai-consent-dialog");
      expect(screen.getByTestId("ai-consent-allow").textContent).toBe(allow);
      fireEvent.click(screen.getByTestId("ai-consent-deny"));
    }
  });
});

describe("Profile > AI & data sharing", () => {
  it("lets the user allow, then withdraw, the permission", async () => {
    renderApp();
    expect(screen.getByTestId("ai-consent-status").textContent).toContain("Not allowed");
    fireEvent.click(screen.getByTestId("ai-consent-review"));
    await screen.findByTestId("ai-consent-dialog");
    await waitFor(() => expect((screen.getByTestId("ai-consent-allow") as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId("ai-consent-allow"));
    await waitFor(() => expect(screen.getByTestId("ai-consent-status").textContent).toContain("Allowed"));
    expect(screen.getByTestId("ai-consent-settings-provider").textContent).toContain("OpenAI, L.L.C.");
    fireEvent.click(screen.getByTestId("ai-consent-withdraw"));
    await waitFor(() => expect(screen.getByTestId("ai-consent-status").textContent).toContain("Not allowed"));
    expect(hasAiConsent("consent-user")).toBe(false);
  });
});
