import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/context/LanguageContext";
import { AiConsentProvider } from "@/components/AiConsentDialog";
import { aiConsentStorageKey, hasAiConsent } from "@/lib/aiConsent";

const curhatCalls = vi.hoisted(() => ({ list: [] as Array<{ message: string }> }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: vi.fn(() => ({
    user: { id: "gated-user" },
    session: { access_token: "test-access-token" },
    loading: false,
  })),
}));
vi.mock("@/hooks/useTasks", () => ({ useTasks: vi.fn(() => ({ data: [] })) }));
vi.mock("@/hooks/useAnxietyChecks", () => ({ useAnxietyChecks: vi.fn(() => ({ data: [] })) }));
vi.mock("@/hooks/useJournal", () => ({ useJournal: vi.fn(() => ({ data: [] })) }));
vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: vi.fn(() => ({ data: { remainingThisMonth: 7, monthlyLimit: 10 } })),
}));
vi.mock("@/context/CoachContext", () => ({
  useCoachContext: vi.fn(() => ({ messages: [], setMessages: vi.fn() })),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: vi.fn(() => ({ toast: vi.fn() })) }));
vi.mock("@/lib/apiRuntime", () => ({ appApiUrl: (path: string) => path }));
vi.mock("@/hooks/useStressCheck", () => ({ useStressCheck: () => ({ today: null }) }));
vi.mock("@/lib/moodCheckins", () => ({ listMoodCheckIns: async () => [] }));
vi.mock("@/lib/curhat/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/curhat/client")>("@/lib/curhat/client");
  return {
    ...actual,
    sendCurhatMessage: async (input: { message: string }) => {
      curhatCalls.list.push({ message: input.message });
      return { reply: "I am here.", action: null, crisis: false, remaining: 5 };
    },
    createCurhatSession: async () => "session-1",
    fetchCurhatMemory: async () => "",
    endCurhatSession: async () => undefined,
    clearCurhatMemory: async () => undefined,
    deleteAllCurhatHistory: async () => undefined,
  };
});

const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  if (url === "/api/ai/provider") {
    return { ok: true, status: 200, json: async () => ({ provider: "openai", configured: true }) };
  }
  if (url === "/api/ai/coach") {
    return {
      ok: true,
      status: 200,
      json: async () => ({ reply: "Take one slow breath.", remaining: 6, dailyLimit: 10, plan: "free" }),
    };
  }
  throw new Error("unexpected request " + url);
});

function coachRequests() {
  return fetchMock.mock.calls.filter((call) => call[0] === "/api/ai/coach");
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  localStorage.setItem("mindful_language", "en");
  localStorage.setItem("kindease_curhat_onboarded", "1");
  curhatCalls.list = [];
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  Element.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AI Companion consent gate", () => {
  async function renderCoach() {
    const { default: CoachPage } = await import("./coach");
    return render(
      <LanguageProvider>
        <AiConsentProvider>
          <CoachPage />
        </AiConsentProvider>
      </LanguageProvider>,
    );
  }

  it("asks first and sends nothing when the user taps Don't allow", async () => {
    const user = userEvent.setup();
    await renderCoach();
    await user.type(await screen.findByTestId("coach-input"), "I feel stuck today");
    await user.click(screen.getByTestId("coach-send"));
    await screen.findByTestId("ai-consent-dialog");
    expect(coachRequests()).toHaveLength(0);
    await user.click(screen.getByTestId("ai-consent-deny"));
    await waitFor(() => expect(screen.getByTestId("coach-error").textContent).toContain("need your permission"));
    expect(coachRequests()).toHaveLength(0);
    expect(localStorage.getItem(aiConsentStorageKey("gated-user"))).toBeNull();
    expect((screen.getByTestId("coach-input") as HTMLTextAreaElement).value).toBe("I feel stuck today");
  });

  it("sends the request with the consent header only after the user taps Allow", async () => {
    const user = userEvent.setup();
    await renderCoach();
    await user.type(await screen.findByTestId("coach-input"), "I feel stuck today");
    await user.click(screen.getByTestId("coach-send"));
    await screen.findByTestId("ai-consent-dialog");
    expect(coachRequests()).toHaveLength(0);
    await waitFor(() => expect((screen.getByTestId("ai-consent-allow") as HTMLButtonElement).disabled).toBe(false));
    await user.click(screen.getByTestId("ai-consent-allow"));
    await waitFor(() => expect(coachRequests()).toHaveLength(1));
    const init = coachRequests()[0]?.[1] as unknown as { headers: Record<string, string> };
    expect(init.headers["X-AI-Consent"]).toBe("1");
    expect(hasAiConsent("gated-user")).toBe(true);
  });

  it("does not ask again once allowed", async () => {
    localStorage.setItem(aiConsentStorageKey("gated-user"), JSON.stringify({ version: 1 }));
    const user = userEvent.setup();
    await renderCoach();
    await user.type(await screen.findByTestId("coach-input"), "hello there");
    await user.click(screen.getByTestId("coach-send"));
    await waitFor(() => expect(coachRequests()).toHaveLength(1));
    expect(screen.queryByTestId("ai-consent-dialog")).toBeNull();
  });
});

describe("Talk it out consent gate", () => {
  async function renderTalk() {
    const { default: CurhatPage } = await import("./curhat");
    return render(
      <LanguageProvider>
        <AiConsentProvider>
          <CurhatPage />
        </AiConsentProvider>
      </LanguageProvider>,
    );
  }

  it("sends nothing when the user taps Don't allow", async () => {
    await renderTalk();
    fireEvent.change(screen.getByTestId("curhat-input"), { target: { value: "aku capek hari ini" } });
    fireEvent.click(screen.getByTestId("curhat-send"));
    await screen.findByTestId("ai-consent-dialog");
    expect(curhatCalls.list).toHaveLength(0);
    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("need your permission"));
    expect(curhatCalls.list).toHaveLength(0);
    expect(hasAiConsent("gated-user")).toBe(false);
  });

  it("sends the message after the user taps Allow", async () => {
    await renderTalk();
    fireEvent.change(screen.getByTestId("curhat-input"), { target: { value: "aku capek hari ini" } });
    fireEvent.click(screen.getByTestId("curhat-send"));
    await screen.findByTestId("ai-consent-dialog");
    await waitFor(() => expect((screen.getByTestId("ai-consent-allow") as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId("ai-consent-allow"));
    await waitFor(() => expect(curhatCalls.list).toHaveLength(1));
    expect(curhatCalls.list[0]?.message).toBe("aku capek hari ini");
  });

  it("shows the helplines for a crisis message without asking for AI consent and without sending it", async () => {
    await renderTalk();
    fireEvent.change(screen.getByTestId("curhat-input"), { target: { value: "I want to die" } });
    fireEvent.click(screen.getByTestId("curhat-send"));
    await screen.findByTestId("curhat-crisis");
    expect(screen.queryByTestId("ai-consent-dialog")).toBeNull();
    expect(curhatCalls.list).toHaveLength(0);
  });
});
