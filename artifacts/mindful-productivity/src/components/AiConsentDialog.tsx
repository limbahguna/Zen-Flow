import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { useAiProvider } from "@/hooks/useAiProvider";
import {
  AI_CONSENT_EVENT,
  grantAiConsent,
  hasAiConsent,
  openPrivacyPolicy,
  recordAiConsentDeclined,
  withdrawAiConsent,
} from "@/lib/aiConsent";

interface AiConsentContextValue {
  /** True when the signed-in user has allowed sending data to the AI provider. */
  granted: boolean;
  /**
   * Resolves true when consent exists (or the user taps Allow now) and false when
   * the user taps "Don't allow". Call this before every AI request.
   */
  requestConsent: () => Promise<boolean>;
  withdraw: () => void;
}

const AiConsentContext = createContext<AiConsentContextValue | null>(null);

export function AiConsentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const resolversRef = useRef<Array<(value: boolean) => void>>([]);

  useEffect(() => {
    const refresh = () => setTick((value) => value + 1);
    window.addEventListener(AI_CONSENT_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(AI_CONSENT_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const settle = useCallback((value: boolean) => {
    const pending = resolversRef.current;
    resolversRef.current = [];
    setOpen(false);
    pending.forEach((resolve) => resolve(value));
  }, []);

  // Signing out (or switching user) must not leave a dialog or a pending request behind.
  useEffect(() => {
    return () => settle(false);
  }, [userId, settle]);

  const requestConsent = useCallback((): Promise<boolean> => {
    if (!userId) return Promise.resolve(false);
    if (hasAiConsent(userId)) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      resolversRef.current.push(resolve);
      setOpen(true);
    });
  }, [userId]);

  const withdraw = useCallback(() => {
    if (userId) withdrawAiConsent(userId);
  }, [userId]);

  const onAllow = useCallback(() => {
    if (userId) grantAiConsent(userId);
    settle(Boolean(userId));
  }, [settle, userId]);

  const onDeny = useCallback(() => {
    if (userId) recordAiConsentDeclined(userId);
    settle(false);
  }, [settle, userId]);

  // The tick state re-renders this provider on every consent change, so `granted` is current.
  const granted = hasAiConsent(userId);
  const value = useMemo<AiConsentContextValue>(
    () => ({ granted, requestConsent, withdraw }),
    [granted, requestConsent, withdraw],
  );

  return (
    <AiConsentContext.Provider value={value}>
      {children}
      {open ? <AiConsentDialog onAllow={onAllow} onDeny={onDeny} /> : null}
    </AiConsentContext.Provider>
  );
}

/**
 * Works with or without the provider: without it (for example in isolated tests)
 * it only reports the stored consent and never shows a dialog.
 */
export function useAiConsent(): AiConsentContextValue {
  const context = useContext(AiConsentContext);
  const { user } = useAuth();
  const userId = user?.id ?? null;
  if (context) return context;
  return {
    granted: hasAiConsent(userId),
    requestConsent: async () => hasAiConsent(userId),
    withdraw: () => {
      if (userId) withdrawAiConsent(userId);
    },
  };
}

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="mt-5" data-testid={testId}>
      <h3 className="text-sm font-semibold text-[#E8EDE3]">{title}</h3>
      <div className="mt-1.5 text-sm leading-relaxed text-[#A3B197]">{children}</div>
    </section>
  );
}

/**
 * The full disclosure: who receives the data (named company), what is sent per
 * feature, why, that it is not used for training, and the Allow / Don't allow choice.
 * Rendered full screen, both as a modal and inline by AiFeatureGate.
 */
export function AiConsentScreen({
  onAllow,
  onDeny,
  mode = "modal",
}: {
  onAllow: () => void;
  onDeny: () => void;
  mode?: "modal" | "inline";
}) {
  const { t } = useLanguage();
  const providerState = useAiProvider(true);
  const allowRef = useRef<HTMLButtonElement>(null);
  const provider = providerState.name;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus?.();
  }, []);

  return (
    <div
      className={
        mode === "modal"
          ? "fixed inset-0 z-[100] flex justify-center bg-[#141814]"
          : "flex min-h-screen justify-center bg-[#141814]"
      }
      data-testid={mode === "modal" ? "ai-consent-overlay" : "ai-consent-inline"}
    >
      <div
        role={mode === "modal" ? "dialog" : "region"}
        aria-modal={mode === "modal" ? "true" : undefined}
        aria-labelledby="ai-consent-title"
        className="safe-top flex h-full min-h-0 w-full max-w-2xl flex-col text-start"
        data-testid="ai-consent-dialog"
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-8 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8FA680]">
            {t("ai.consent.screen.kicker")}
          </p>
          <h2 id="ai-consent-title" className="mt-2 font-heading text-2xl font-bold text-[#E8EDE3]">
            {t("ai.consent.screen.title", { provider })}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#A3B197]">{t("ai.consent.screen.intro")}</p>

          <section
            className="mt-5 rounded-2xl border border-[#8FA680]/50 bg-[#2D3A2E] p-4"
            data-testid="ai-consent-provider"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8FA680]">
              {t("ai.consent.provider.label")}
            </h3>
            <p className="mt-1 text-lg font-semibold text-[#E8EDE3]" data-testid="ai-consent-provider-name">
              {provider}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#C8D5B9]">
              {providerState.provider === "openai"
                ? t("ai.consent.screen.who", { provider })
                : t("ai.consent.provider.line", { provider })}
            </p>
          </section>

          <Section title={t("ai.consent.screen.perfeature")} testId="ai-consent-sent">
            <div className="space-y-3">
              <div data-testid="ai-consent-feature-talk">
                <p className="font-medium text-[#C8D5B9]">{t("ai.consent.feature.talk")}</p>
                <ul className="mt-1 list-disc space-y-1 ps-5">
                  <li>{t("ai.consent.sent.messages")}</li>
                  <li>{t("ai.consent.sent.talk")}</li>
                </ul>
              </div>
              <div data-testid="ai-consent-feature-companion">
                <p className="font-medium text-[#C8D5B9]">{t("ai.consent.feature.companion")}</p>
                <ul className="mt-1 list-disc space-y-1 ps-5">
                  <li>{t("ai.consent.sent.messages")}</li>
                  <li>{t("ai.consent.sent.companion")}</li>
                </ul>
              </div>
              <div data-testid="ai-consent-feature-journal">
                <p className="font-medium text-[#C8D5B9]">{t("ai.consent.feature.journal")}</p>
                <ul className="mt-1 list-disc space-y-1 ps-5">
                  <li>{t("ai.consent.sent.journal")}</li>
                </ul>
              </div>
              <p>{t("ai.consent.sent.voice")}</p>
              <p className="font-medium text-[#C8D5B9]">{t("ai.consent.notsent")}</p>
            </div>
          </Section>

          <Section title={t("ai.consent.screen.purpose.title")}>
            <p>{t("ai.consent.screen.purpose")}</p>
          </Section>

          <Section title={t(providerState.provider === "openai" ? "ai.consent.screen.training.title" : "ai.consent.protect.title")}>
            <p data-testid="ai-consent-note">
              {providerState.provider === "openai"
                ? t("ai.consent.screen.training.openai")
                : t(`ai.consent.note.${providerState.provider}`)}
            </p>
          </Section>

          <p className="mt-5 text-sm leading-relaxed text-[#C8D5B9]" data-testid="ai-consent-choice">
            {t("ai.consent.screen.choice")}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#7A8A72]">{t("ai.consent.footer")}</p>
          <button
            type="button"
            onClick={() => void openPrivacyPolicy()}
            className="mt-2 text-sm text-[#8FA680] underline"
            data-testid="ai-consent-privacy-link"
          >
            {t("ai.consent.privacy")}
          </button>
        </div>

        <div className="safe-bottom flex gap-3 border-t border-[#2D3A2E] bg-[#141814] px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={onDeny}
            className="tap-44 flex-1 rounded-xl border border-[#3D4D35] px-4 py-3 text-sm font-medium text-[#C8D5B9]"
            data-testid="ai-consent-deny"
          >
            {t("ai.consent.deny")}
          </button>
          <button
            ref={allowRef}
            type="button"
            onClick={onAllow}
            className="tap-44 flex-1 rounded-xl bg-[#8FA680] px-4 py-3 text-sm font-semibold text-[#141814]"
            data-testid="ai-consent-allow"
          >
            {t("ai.consent.allow")}
          </button>
        </div>
      </div>
    </div>
  );
}

function AiConsentDialog({ onAllow, onDeny }: { onAllow: () => void; onDeny: () => void }) {
  return <AiConsentScreen mode="modal" onAllow={onAllow} onDeny={onDeny} />;
}
