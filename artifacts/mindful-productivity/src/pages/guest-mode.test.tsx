import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/context/LanguageContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SignInRequired } from "@/components/SignInRequired";
import { AiConsentProvider } from "@/components/AiConsentDialog";
import { AiConsentFirstRunPrompt, AiFeatureGate } from "@/components/AiFeatureGate";
import { hasAiConsent } from "@/lib/aiConsent";
import { loadGuestData } from "@/lib/guestStore";
import GuestHomePage from "./guest-home";
import AuthPage from "./auth";
import HomeRoute from "./home";

const state = vi.hoisted(() => ({
  userId: null as string | null,
  isGuest: false,
  location: "/dashboard",
  setLocation: vi.fn(),
  continueAsGuest: vi.fn(),
  leaveGuestMode: vi.fn(),
}));

vi.mock("wouter", () => ({
  useLocation: () => [state.location, state.setLocation],
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: state.userId ? { id: state.userId } : null,
    session: state.userId ? { access_token: "token" } : null,
    loading: false,
    isGuest: state.isGuest,
    continueAsGuest: state.continueAsGuest,
    leaveGuestMode: state.leaveGuestMode,
    signIn: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
  }),
}));
vi.mock("@/hooks/useProfile", () => ({
  useProfile: () => ({ isProfileComplete: true, profileLoading: false, profile: null, displayName: "" }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/apiRuntime", () => ({ appApiUrl: (path: string) => path }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: vi.fn() } }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } }));
vi.mock("@/lib/native", () => ({
  OAUTH_ERROR_EVENT: "mindful-oauth-error",
  OAUTH_FINISHED_EVENT: "mindful-oauth-finished",
  OAUTH_SUCCESS_EVENT: "mindful-oauth-success",
  isNativeApp: () => true,
  shouldOfferAppleSignIn: () => false,
  openGoogleSignIn: vi.fn(async () => ({ error: null })),
  openAppleSignIn: vi.fn(async () => ({ error: null })),
  requestPasswordReset: vi.fn(async () => ({ error: null })),
}));

const fetchMock = vi.fn(async (url: string) => {
  if (url === "/api/ai/provider") {
    return { ok: true, json: async () => ({ provider: "openai", configured: true }) };
  }
  throw new Error("unexpected request " + url);
});

function wrap(node: React.ReactNode) {
  return render(<LanguageProvider>{node}</LanguageProvider>);
}

function aiRequests() {
  return fetchMock.mock.calls.filter((call) => String(call[0]) !== "/api/ai/provider");
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  state.userId = null;
  state.isGuest = false;
  state.location = "/dashboard";
  state.setLocation.mockClear();
  state.continueAsGuest.mockClear();
  state.leaveGuestMode.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("guest mode (App Store 5.1.1(v))", () => {
  it("offers Continue without an account on the sign-in screen", () => {
    wrap(<AuthPage />);
    const button = screen.getByTestId("button-continue-guest");
    expect(button.textContent).toBe("Continue without an account");
    fireEvent.click(button);
    expect(state.continueAsGuest).toHaveBeenCalledTimes(1);
    expect(state.setLocation).toHaveBeenCalledWith("/dashboard");
  });

  it("sends guests from the start route to the guest home", () => {
    state.isGuest = true;
    wrap(<HomeRoute />);
    expect(state.setLocation).toHaveBeenCalledWith("/dashboard");
  });

  it("shows the guest home instead of the account dashboard", () => {
    state.isGuest = true;
    wrap(
      <ProtectedRoute guest={<div data-testid="guest-view" />}>
        <div data-testid="account-view" />
      </ProtectedRoute>,
    );
    expect(screen.getByTestId("guest-view")).toBeTruthy();
    expect(screen.queryByTestId("account-view")).toBeNull();
    expect(state.setLocation).not.toHaveBeenCalled();
  });

  it("shows Sign in to use this on account-only screens", () => {
    state.isGuest = true;
    wrap(
      <ProtectedRoute>
        <div data-testid="account-view" />
      </ProtectedRoute>,
    );
    expect(screen.getByTestId("sign-in-required").textContent).toContain("Sign in to use this");
    expect(screen.queryByTestId("account-view")).toBeNull();
    fireEvent.click(screen.getByTestId("sign-in-required-cta"));
    expect(state.setLocation).toHaveBeenCalledWith("/auth");
  });

  it("still sends signed-out visitors who did not choose guest mode to /auth", () => {
    wrap(
      <ProtectedRoute>
        <div data-testid="account-view" />
      </ProtectedRoute>,
    );
    expect(state.setLocation).toHaveBeenCalledWith("/auth");
    expect(screen.queryByTestId("account-view")).toBeNull();
  });

  it("lets a guest check in, journal and add tasks, stored only on the device", () => {
    state.isGuest = true;
    wrap(<GuestHomePage />);

    fireEvent.click(screen.getByTestId("guest-feeling-anxious"));
    fireEvent.change(screen.getByTestId("guest-intensity"), { target: { value: "8" } });
    fireEvent.click(screen.getByTestId("guest-checkin-save"));
    expect(screen.getByTestId("guest-checkin-list").textContent).toContain("Anxious · 8/10");

    fireEvent.change(screen.getByTestId("guest-journal-situation"), { target: { value: "Big meeting" } });
    fireEvent.change(screen.getByTestId("guest-journal-reframe"), { target: { value: "I can ask for help" } });
    fireEvent.click(screen.getByTestId("guest-journal-save"));
    expect(screen.getByTestId("guest-journal-list").textContent).toContain("Big meeting");

    fireEvent.change(screen.getByTestId("guest-task-input"), { target: { value: "Stretch 5 minutes" } });
    fireEvent.click(screen.getByTestId("guest-task-add"));
    expect(screen.getByTestId("guest-task-list").textContent).toContain("Stretch 5 minutes");

    const stored = loadGuestData();
    expect(stored.checkins).toHaveLength(1);
    expect(stored.journal).toHaveLength(1);
    expect(stored.tasks).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("links guests to the focus timer, crisis help and sign-in", () => {
    state.isGuest = true;
    wrap(<GuestHomePage />);
    fireEvent.click(screen.getByTestId("guest-focus"));
    expect(state.setLocation).toHaveBeenCalledWith("/focus");
    fireEvent.click(screen.getByTestId("guest-crisis"));
    expect(state.setLocation).toHaveBeenCalledWith("/crisis");
    fireEvent.click(screen.getByTestId("guest-locked-ai"));
    expect(state.setLocation).toHaveBeenCalledWith("/talk");
    fireEvent.click(screen.getByTestId("guest-sign-in"));
    expect(state.setLocation).toHaveBeenCalledWith("/auth");
  });

  it("SignInRequired returns guests to the guest home", () => {
    wrap(<SignInRequired />);
    fireEvent.click(screen.getByTestId("sign-in-required-back"));
    expect(state.setLocation).toHaveBeenCalledWith("/dashboard");
  });
});

describe("AI feature gate (App Store 5.1.1(i) / 5.1.2(i))", () => {
  it("asks guests to sign in instead of showing an AI feature", () => {
    state.isGuest = true;
    wrap(
      <AiFeatureGate>
        <div data-testid="ai-feature" />
      </AiFeatureGate>,
    );
    expect(screen.getByTestId("sign-in-required")).toBeTruthy();
    expect(screen.queryByTestId("ai-feature")).toBeNull();
  });

  it("replaces the AI screen with the full consent step until Allow is tapped", async () => {
    state.userId = "gate-user";
    wrap(
      <AiConsentProvider>
        <AiFeatureGate>
          <div data-testid="ai-feature" />
        </AiFeatureGate>
      </AiConsentProvider>,
    );
    expect(screen.queryByTestId("ai-feature")).toBeNull();
    expect(screen.getByTestId("ai-consent-inline")).toBeTruthy();
    expect(screen.getByTestId("ai-consent-provider-name").textContent).toBe("OpenAI, L.L.C.");

    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    expect(screen.getByTestId("ai-feature-off").textContent).toContain("AI features are off");
    expect(screen.queryByTestId("ai-feature")).toBeNull();
    expect(aiRequests()).toHaveLength(0);
    expect(hasAiConsent("gate-user")).toBe(false);

    fireEvent.click(screen.getByTestId("ai-feature-review"));
    fireEvent.click(screen.getByTestId("ai-consent-allow"));
    expect(await screen.findByTestId("ai-feature")).toBeTruthy();
    expect(hasAiConsent("gate-user")).toBe(true);
    expect(aiRequests()).toHaveLength(0);
  });

  it("shows the consent step again on the next visit if the user did not allow", () => {
    state.userId = "gate-user";
    const first = wrap(
      <AiFeatureGate>
        <div data-testid="ai-feature" />
      </AiFeatureGate>,
    );
    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    first.unmount();
    wrap(
      <AiFeatureGate>
        <div data-testid="ai-feature" />
      </AiFeatureGate>,
    );
    expect(screen.getByTestId("ai-consent-inline")).toBeTruthy();
  });

  it("shows the consent step once after sign-in, before any AI feature is used", async () => {
    state.userId = "first-run-user";
    const view = wrap(
      <AiConsentProvider>
        <AiConsentFirstRunPrompt />
      </AiConsentProvider>,
    );
    expect(await screen.findByTestId("ai-consent-overlay")).toBeTruthy();
    fireEvent.click(screen.getByTestId("ai-consent-deny"));
    expect(screen.queryByTestId("ai-consent-overlay")).toBeNull();
    view.unmount();

    wrap(
      <AiConsentProvider>
        <AiConsentFirstRunPrompt />
      </AiConsentProvider>,
    );
    expect(screen.queryByTestId("ai-consent-overlay")).toBeNull();
    expect(aiRequests()).toHaveLength(0);
  });

  it("does not show the first-run step on the sign-in screen", () => {
    state.userId = "first-run-user";
    state.location = "/auth";
    wrap(
      <AiConsentProvider>
        <AiConsentFirstRunPrompt />
      </AiConsentProvider>,
    );
    expect(screen.queryByTestId("ai-consent-overlay")).toBeNull();
  });
});
