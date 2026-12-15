import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { KindEaseMark } from "@/components/KindEaseMark";
import { useLanguage } from "@/context/LanguageContext";
import {
  OAUTH_ERROR_EVENT,
  OAUTH_FINISHED_EVENT,
  OAUTH_SUCCESS_EVENT,
  isNativeApp,
  openAppleSignIn,
  openGoogleSignIn,
  requestPasswordReset,
  shouldOfferAppleSignIn,
} from "@/lib/native";
import LanguageSelector from "@/components/LanguageSelector";
import { authErrorCopy } from "@/lib/authMessages";
import { trackEvent } from "@/lib/analytics";
import { isLandingLanguage, storeLandingLanguage } from "@/lib/landingCopy";
import { isRTL } from "@/lib/translations";
import { webAuthText, type WebAuthLanguage } from "@/lib/webAuthCopy";

export default function AuthPage() {
  const { signIn, signUp, user, loading: authLoading, continueAsGuest } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { language, setLanguage, t: translate } = useLanguage();
  const native = isNativeApp();
  const t = (key: string) => webAuthText(language, key, translate);
  const rtl = isRTL(language);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [authTab, setAuthTab] = useState("signin");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const offerAppleSignIn = shouldOfferAppleSignIn();

  useEffect(() => {
    if (!authLoading && user) {
      setLocation("/dashboard");
    }
  }, [authLoading, setLocation, user]);

  useEffect(() => {
    const handleOAuthError = (event: Event) => {
      setGoogleLoading(false);
      const message =
        event instanceof CustomEvent && typeof event.detail?.message === "string"
          ? event.detail.message
          : t("auth.google.failed");
      toast({
        title: t("auth.google.failed"),
        description: message,
        variant: "destructive",
      });
    };
    const handleOAuthFinished = () => setGoogleLoading(false);
    const handleOAuthSuccess = () => {
      setGoogleLoading(false);
      trackEvent("auth_sign_in_success", { method: "google" });
      setLocation("/dashboard");
    };
    window.addEventListener(OAUTH_ERROR_EVENT, handleOAuthError);
    window.addEventListener(OAUTH_FINISHED_EVENT, handleOAuthFinished);
    window.addEventListener(OAUTH_SUCCESS_EVENT, handleOAuthSuccess);
    return () => {
      window.removeEventListener(OAUTH_ERROR_EVENT, handleOAuthError);
      window.removeEventListener(OAUTH_FINISHED_EVENT, handleOAuthFinished);
      window.removeEventListener(OAUTH_SUCCESS_EVENT, handleOAuthSuccess);
    };
  }, [setLocation, t, toast]);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await openGoogleSignIn();
      if (error) {
        toast({
          title: t("auth.google.failed"),
          description: error.message,
          variant: "destructive",
        });
        setGoogleLoading(false);
      }
    } catch (error) {
      toast({
        title: t("auth.google.failed"),
        description: error instanceof Error ? error.message : t("auth.google.failed"),
        variant: "destructive",
      });
      setGoogleLoading(false);
    }
    // On web the page redirects; on native the callback finishes the flow.
  };

  const handleAppleLogin = async () => {
    setAppleLoading(true);
    try {
      const { error } = await openAppleSignIn();
      if (error) {
        toast({
          title: t("auth.apple.failed"),
          description: error.message,
          variant: "destructive",
        });
        setAppleLoading(false);
        return;
      }
      trackEvent("auth_sign_in_success", { method: "apple" });
      setLocation("/dashboard");
    } catch (error) {
      toast({
        title: t("auth.apple.failed"),
        description:
          error instanceof Error ? error.message : t("auth.apple.failed"),
        variant: "destructive",
      });
    } finally {
      setAppleLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      const copy = authErrorCopy(error, "signin");
      toast({
        title: t(copy.titleKey),
        description: copy.descKey ? t(copy.descKey) : error.message,
        variant: "destructive",
      });
    } else {
      trackEvent("auth_sign_in_success", { method: "password" });
      setLocation("/dashboard");
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error, outcome } = await signUp(email, password);
    setLoading(false);
    if (error) {
      const copy = authErrorCopy(error, "signup");
      toast({
        title: t(copy.titleKey),
        description: copy.descKey ? t(copy.descKey) : error.message,
        variant: "destructive",
      });
    } else if (outcome === "already_registered") {
      toast({
        title: t("auth.signup.alreadyRegistered.title"),
        description: t("auth.signup.alreadyRegistered.desc"),
      });
      setAuthTab("signin");
    } else if (outcome === "confirmation_required") {
      toast({
        title: t("auth.signup.confirmEmail.title"),
        description: t("auth.signup.confirmEmail.desc"),
      });
    } else {
      trackEvent("auth_sign_up_success", { method: "password" });
      toast({ title: t("auth.signup.success.title"), description: t("auth.signup.success.desc") });
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      toast({
        title: t("auth.reset.emailRequired.title"),
        description: t("auth.reset.emailRequired.desc"),
        variant: "destructive",
      });
      return;
    }
    setResetLoading(true);
    const { error } = await requestPasswordReset(email.trim());
    setResetLoading(false);
    if (error) {
      toast({
        title: t("auth.reset.request.error"),
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: t("auth.reset.request.success.title"),
        description: t("auth.reset.request.success.desc"),
      });
    }
  };

  function onWebLanguageChange(next: WebAuthLanguage) {
    if (!native && isLandingLanguage(next)) storeLandingLanguage(next);
    setLanguage(next);
  }

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center safe-top p-4 bg-background"
      dir={rtl ? "rtl" : "ltr"}
      lang={language}
      data-testid="auth-page"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-end">
          <LanguageSelector
            value={language}
            onLanguageChange={onWebLanguageChange}
          />
        </div>

        {/* Logo + heading */}
        <div className="flex flex-col items-center justify-center text-center">
          <KindEaseMark size={88} variant="tile" title="KindEase" />
          <h1 className="mt-4 text-3xl font-heading font-bold text-[#E8EDE3]">KindEase</h1>
          <p className="mt-3 text-[#7A8A72]">{t("auth.tagline")}</p>
        </div>

        <div className="bg-[#222822] border border-[#2D3A2E] rounded-2xl overflow-hidden">
          <Tabs value={authTab} onValueChange={setAuthTab} className="w-full">
            <div className="px-6 pt-5 pb-0">

              {/* Google OAuth button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading || appleLoading}
                data-testid="button-google-login"
                dir="ltr"
                className="w-full h-12 rounded-xl flex flex-row items-center justify-center gap-3 transition-opacity duration-200 disabled:opacity-60"
                style={{
                  backgroundColor: "#E8EDE3",
                  color: "#1A1E1A",
                  border: "0.5px solid #2D3A2E",
                  fontFamily: "DM Sans, sans-serif",
                  fontSize: "15px",
                  fontWeight: 500,
                }}
              >
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                {googleLoading ? t("auth.google.redirecting") : t("auth.google.cta")}
              </button>

              {offerAppleSignIn ? (
                <button
                  type="button"
                  onClick={handleAppleLogin}
                  disabled={appleLoading || googleLoading}
                  data-testid="button-apple-login"
                  dir="ltr"
                  className="mt-3 w-full h-12 rounded-xl flex flex-row items-center justify-center gap-3 transition-opacity duration-200 disabled:opacity-60"
                  style={{
                    backgroundColor: "#000000",
                    color: "#FFFFFF",
                    border: "0.5px solid #2D3A2E",
                    fontFamily: "DM Sans, sans-serif",
                    fontSize: "15px",
                    fontWeight: 500,
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
                    <path d="M16.365 1.43c0 1.14-.46 2.22-1.2 3.02-.78.86-2.06 1.52-3.14 1.43-.14-1.1.42-2.26 1.14-3.05.78-.88 2.14-1.52 3.2-1.4zM20.5 17.2c-.56 1.28-.83 1.85-1.55 2.98-1 1.56-2.4 3.5-4.15 3.52-1.56.02-1.96-1.02-4.08-1-2.12.02-2.56 1.03-4.12 1.01-1.74-.02-3.07-1.78-4.07-3.34C.7 17.64-.4 13.2 1.3 10.2c1.1-1.95 2.84-3.1 4.5-3.1 1.7 0 2.77 1.05 4.18 1.05 1.37 0 2.2-1.06 4.18-1.06 1.5 0 3.08.82 4.18 2.24-3.67 2.01-3.08 7.24.16 7.87z" />
                  </svg>
                  {appleLoading ? t("auth.apple.redirecting") : t("auth.apple.cta")}
                </button>
              ) : null}

              {/* Divider */}
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-[#2D3A2E]" />
                <span style={{ color: "#7A8A72", fontSize: "12px", fontFamily: "DM Sans, sans-serif" }}>
                  {t("auth.divider")}
                </span>
                <div className="flex-1 h-px bg-[#2D3A2E]" />
              </div>

              {/* Sign In / Sign Up tabs */}
              <TabsList
                className="flex h-11 w-full rounded-xl bg-[#1E241E] p-1"
              >
                <TabsTrigger
                  value="signin"
                  data-testid="tab-signin"
                  className="flex-1 rounded-lg data-[state=active]:bg-[#2D3A2E] data-[state=active]:text-[#E8EDE3] text-[#7A8A72]"
                >
                  {t("auth.tab.signin")}
                </TabsTrigger>
                <TabsTrigger
                  value="signup"
                  data-testid="tab-signup"
                  className="flex-1 rounded-lg data-[state=active]:bg-[#2D3A2E] data-[state=active]:text-[#E8EDE3] text-[#7A8A72]"
                >
                  {t("auth.tab.signup")}
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="p-6">
              <TabsContent value="signin" className="mt-0">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email" className="text-[#C8D5B9]">{t("auth.label.email")}</Label>
                    <Input
                      id="signin-email"
                      type="email"
                      autoComplete="username"
                      placeholder={t("auth.placeholder.email")}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      data-testid="input-email-signin"
                      required
                      className="h-11 rounded-xl bg-[#1A1E1A] border-[#2D3A2E] text-[#C8D5B9] placeholder:text-[#7A8A72]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password" className="text-[#C8D5B9]">{t("auth.label.password")}</Label>
                    <Input
                      id="signin-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      data-testid="input-password-signin"
                      required
                      className="h-11 rounded-xl bg-[#1A1E1A] border-[#2D3A2E] text-[#C8D5B9]"
                    />
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={resetLoading}
                      data-testid="button-forgot-password"
                      className="ms-auto block text-xs text-[#8FA680] hover:underline disabled:opacity-60"
                    >
                      {resetLoading
                        ? t("auth.reset.request.loading")
                        : t("auth.reset.forgot")}
                    </button>
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 rounded-xl text-sm bg-[#4A5D3E] hover:bg-[#6B8C5A] text-[#E8EDE3] border-0 transition-colors duration-300"
                    disabled={loading}
                    data-testid="button-submit-signin"
                  >
                    {loading ? t("auth.signin.loading") : t("auth.signin.submit")}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-0">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-email" className="text-[#C8D5B9]">{t("auth.label.email")}</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      autoComplete="username"
                      placeholder={t("auth.placeholder.email")}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      data-testid="input-email-signup"
                      required
                      className="h-11 rounded-xl bg-[#1A1E1A] border-[#2D3A2E] text-[#C8D5B9] placeholder:text-[#7A8A72]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password" className="text-[#C8D5B9]">{t("auth.label.password")}</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      data-testid="input-password-signup"
                      required
                      className="h-11 rounded-xl bg-[#1A1E1A] border-[#2D3A2E] text-[#C8D5B9]"
                      minLength={6}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer" data-testid="label-age-gate">
                    <input
                      type="checkbox"
                      checked={ageConfirmed}
                      onChange={(e) => setAgeConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#2D3A2E] accent-[#8FA680] cursor-pointer shrink-0"
                      data-testid="checkbox-age-gate"
                    />
                    <span className="text-xs text-[#7A8A72] leading-snug">
                      {t("auth.signup.age")}
                    </span>
                  </label>

                  <Button
                    type="submit"
                    className="w-full h-11 rounded-xl text-sm bg-[#4A5D3E] hover:bg-[#6B8C5A] text-[#E8EDE3] border-0 transition-colors duration-300"
                    disabled={loading || !ageConfirmed}
                    data-testid="button-submit-signup"
                  >
                    {loading ? t("auth.signup.loading") : t("auth.signup.submit")}
                  </Button>

                  <p className="text-center text-xs text-[#7A8A72] pt-1">
                    {t("auth.signup.terms.prefix")}{" "}
                    <button
                      type="button"
                      onClick={() => setLocation("/privacy")}
                      className="text-[#8FA680] hover:underline"
                      data-testid="link-privacy-signup"
                    >
                      {t("auth.signup.terms.privacy")}
                    </button>
                    {" "}{t("auth.signup.terms.and")}{" "}
                    <button
                      type="button"
                      onClick={() => setLocation("/terms")}
                      className="text-[#8FA680] hover:underline"
                      data-testid="link-terms-signup"
                    >
                      {t("auth.signup.terms.terms")}
                    </button>
                  </p>
                </form>
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Guest mode (App Store 5.1.1(v)): non-account features work without registering. */}
        <div className="text-center" data-testid="guest-entry">
          <button
            type="button"
            onClick={() => {
              continueAsGuest();
              setLocation("/dashboard");
            }}
            className="tap-44 w-full rounded-xl border border-[#3D4D35] px-4 py-3 text-sm font-medium text-[#C8D5B9] hover:bg-[#1E241E]"
            data-testid="button-continue-guest"
          >
            {translate("auth.guest.button")}
          </button>
          <p className="mt-2 text-xs leading-relaxed text-[#7A8A72]">{translate("auth.guest.hint")}</p>
        </div>
      </div>
    </div>
  );
}
