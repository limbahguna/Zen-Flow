import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useLanguage } from "@/context/LanguageContext";
import { useAiProvider } from "@/hooks/useAiProvider";
import { AiConsentScreen, useAiConsent } from "@/components/AiConsentDialog";
import { SignInRequired } from "@/components/SignInRequired";
import {
  AI_CONSENT_EVENT,
  grantAiConsent,
  hasAiConsent,
  hasAiConsentDecision,
  recordAiConsentDeclined,
} from "@/lib/aiConsent";

function AiFeatureOff({ onReview }: { onReview: () => void }) {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const provider = useAiProvider(true);
  return (
    <div className="safe-top flex min-h-screen items-center justify-center bg-background p-6" data-testid="ai-feature-off">
      <div className="w-full max-w-md rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-6 text-center">
        <h1 className="font-heading text-xl font-bold text-[#E8EDE3]">{t("ai.gate.off.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#A3B197]">
          {t("ai.gate.off.body", { provider: provider.name })}
        </p>
        <button
          type="button"
          onClick={onReview}
          className="tap-44 mt-5 w-full rounded-xl bg-[#8FA680] px-4 py-3 text-sm font-semibold text-[#141814]"
          data-testid="ai-feature-review"
        >
          {t("ai.gate.review")}
        </button>
        <button
          type="button"
          onClick={() => setLocation("/dashboard")}
          className="tap-44 mt-3 w-full rounded-xl border border-[#3D4D35] px-4 py-3 text-sm text-[#C8D5B9]"
          data-testid="ai-feature-back"
        >
          {t("ai.gate.back")}
        </button>
      </div>
    </div>
  );
}

/**
 * Wraps every AI screen (AI Companion, Talk it out). Until the user allows sharing
 * data with the AI provider, the screen itself is replaced by the full-screen
 * consent disclosure, so the feature cannot be used and no request can be sent.
 * The disclosure is shown again on every visit until the user taps Allow.
 */
export function AiFeatureGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { granted: contextGranted } = useAiConsent();
  const [declinedNow, setDeclinedNow] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const refresh = () => setTick((value) => value + 1);
    window.addEventListener(AI_CONSENT_EVENT, refresh);
    return () => window.removeEventListener(AI_CONSENT_EVENT, refresh);
  }, []);

  if (!userId) return <SignInRequired />;
  const granted = contextGranted || hasAiConsent(userId);
  if (granted) return <>{children}</>;
  if (declinedNow) return <AiFeatureOff onReview={() => setDeclinedNow(false)} />;

  return (
    <AiConsentScreen
      mode="inline"
      onAllow={() => grantAiConsent(userId)}
      onDeny={() => {
        recordAiConsentDeclined(userId);
        setDeclinedNow(true);
      }}
    />
  );
}

const FIRST_RUN_SKIP = ["/auth", "/setup", "/reset-password", "/privacy", "/terms", "/crisis", "/delete-account", "/coach", "/talk", "/curhat", "/"];

/**
 * Dedicated consent step right after sign-in / onboarding: the full-screen
 * disclosure is shown once to every signed-in user who has not answered it yet,
 * before any AI feature is opened.
 */
export function AiConsentFirstRunPrompt() {
  const { user } = useAuth();
  const { isProfileComplete } = useProfile();
  const { requestConsent } = useAiConsent();
  const [location] = useLocation();
  const askedFor = useRef<string | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId || !isProfileComplete) return;
    if (FIRST_RUN_SKIP.includes(location)) return;
    if (askedFor.current === userId) return;
    if (hasAiConsentDecision(userId)) return;
    askedFor.current = userId;
    void requestConsent();
  }, [userId, isProfileComplete, location, requestConsent]);

  return null;
}
