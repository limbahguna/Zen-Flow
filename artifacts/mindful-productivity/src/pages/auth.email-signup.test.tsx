import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/context/LanguageContext";
import { t } from "@/lib/translations";
import AuthPage from "./auth";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  toast: vi.fn(),
  signIn: vi.fn(),
  signUp: vi.fn(),
  trackEvent: vi.fn(),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/auth", mocks.setLocation],
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    signIn: mocks.signIn,
    signUp: mocks.signUp,
    user: null,
    loading: false,
  }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/lib/native", () => ({
  OAUTH_ERROR_EVENT: "mindful-oauth-error",
  OAUTH_FINISHED_EVENT: "mindful-oauth-finished",
  OAUTH_SUCCESS_EVENT: "mindful-oauth-success",
  isNativeApp: () => false,
  shouldOfferAppleSignIn: () => false,
  openGoogleSignIn: vi.fn(async () => ({ error: null })),
  openAppleSignIn: vi.fn(async () => ({ error: null })),
  requestPasswordReset: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: (...args: unknown[]) => mocks.trackEvent(...args),
}));

function renderAuth() {
  return render(
    <LanguageProvider>
      <AuthPage />
    </LanguageProvider>,
  );
}

async function submitSignUp(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByTestId("tab-signup"));
  await user.type(screen.getByTestId("input-email-signup"), "ada@example.com");
  await user.type(screen.getByTestId("input-password-signup"), "secret-pass");
  await user.click(screen.getByTestId("checkbox-age-gate"));
  await user.click(screen.getByTestId("button-submit-signup"));
}

describe("email sign-up and sign-in copy", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.toast.mockClear();
    mocks.signIn.mockReset();
    mocks.signUp.mockReset();
    mocks.trackEvent.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it("asks the user to confirm email and does not claim the account is ready to use", async () => {
    const user = userEvent.setup();
    mocks.signUp.mockResolvedValue({ error: null, outcome: "confirmation_required" });
    renderAuth();
    await submitSignUp(user);

    expect(mocks.toast).toHaveBeenCalledWith({
      title: t("en", "auth.signup.confirmEmail.title"),
      description: t("en", "auth.signup.confirmEmail.desc"),
    });
    expect(mocks.trackEvent).not.toHaveBeenCalledWith("auth_sign_up_success", expect.anything());
  });

  it("sends an existing email back to sign in without a success event", async () => {
    const user = userEvent.setup();
    mocks.signUp.mockResolvedValue({ error: null, outcome: "already_registered" });
    renderAuth();
    await submitSignUp(user);

    expect(mocks.toast).toHaveBeenCalledWith({
      title: t("en", "auth.signup.alreadyRegistered.title"),
      description: t("en", "auth.signup.alreadyRegistered.desc"),
    });
    expect(mocks.trackEvent).not.toHaveBeenCalled();
    expect(screen.getByTestId("tab-signin").getAttribute("data-state")).toBe("active");
  });

  it("explains invalid credentials and an unconfirmed email instead of the raw message", async () => {
    const user = userEvent.setup();
    mocks.signIn.mockResolvedValueOnce({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    renderAuth();
    await user.type(screen.getByTestId("input-email-signin"), "ada@example.com");
    await user.type(screen.getByTestId("input-password-signin"), "wrong-pass");
    await user.click(screen.getByTestId("button-submit-signin"));

    expect(mocks.toast).toHaveBeenCalledWith({
      title: t("en", "auth.signin.error"),
      description: t("en", "auth.signin.invalidCredentials.desc"),
      variant: "destructive",
    });

    mocks.signIn.mockResolvedValueOnce({
      error: { code: "email_not_confirmed", message: "Email not confirmed" },
    });
    await user.click(screen.getByTestId("button-submit-signin"));
    expect(mocks.toast).toHaveBeenCalledWith({
      title: t("en", "auth.signin.emailNotConfirmed.title"),
      description: t("en", "auth.signin.emailNotConfirmed.desc"),
      variant: "destructive",
    });
  });
});
