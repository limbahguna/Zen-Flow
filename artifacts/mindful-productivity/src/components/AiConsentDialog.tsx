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

  // The tick state re-renders this provider on every consent change, so `granted` is current.
  const granted = hasAiConsent(userId);
  const value = useMemo<AiConsentContextValue>(
    () => ({ granted, requestConsent, withdraw }),
    [granted, requestConsent, withdraw],
  );

  return (
    <AiConsentContext.Provider value={value}>
      {children}
      {open ? <AiConsentDialog onAllow={onAllow} onDeny={() => settle(false)} /> : null}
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

function AiConsentDialog({ onAllow, onDeny }: { onAllow: () => void; onDeny: () => void }) {
  const { t } = useLanguage();
  const providerState = useAiProvider(true);
  const ready = providerState.status === "ready" && providerState.name !== null;
  const allowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => previous?.focus?.();
  }, []);

  const providerLine = ready
    ? t("ai.consent.provider.line", { provider: providerState.name ?? "" })
    : null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      data-testid="ai-consent-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-consent-title"
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl border border-[#2D3A2E] bg-[#1A201A] text-start shadow-xl sm:rounded-3xl"
        data-testid="ai-consent-dialog"
      >
        <div className="overflow-y-auto px-5 pb-3 pt-6">
          <h2 id="ai-consent-title" className="font-heading text-lg font-bold text-[#E8EDE3]">
            {t("ai.consent.title")}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#A3B197]">{t("ai.consent.intro")}</p>

          <section className="mt-4 rounded-2xl border border-[#3D4D35] bg-[#2D3A2E] p-3" data-testid="ai-consent-provider">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8FA680]">
              {t("ai.consent.provider.label")}
            </h3>
            {providerState.status === "loading" ? (
              <p className="mt-1 text-sm text-[#E8EDE3]">{t("ai.consent.provider.loading")}</p>
            ) : null}
            {providerState.status === "error" || (ready === false && providerState.status === "ready") ? (
              <div className="mt-1 space-y-2">
                <p className="text-sm text-[#E8EDE3]" role="alert">{t("ai.consent.provider.error")}</p>
                <button
                  type="button"
                  onClick={providerState.retry}
                  className="tap-44 rounded-lg border border-[#3D4D35] px-3 py-1.5 text-sm text-[#C8D5B9]"
                  data-testid="ai-consent-retry"
                >
                  {t("ai.consent.provider.retry")}
                </button>
              </div>
            ) : null}
            {providerLine ? (
              <p className="mt-1 text-sm font-medium text-[#E8EDE3]" data-testid="ai-consent-provider-name">
                {providerLine}
              </p>
            ) : null}
          </section>

          <section className="mt-4">
            <h3 className="text-sm font-semibold text-[#E8EDE3]">{t("ai.consent.sent.title")}</h3>
            <ul className="mt-1 list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-[#A3B197]" data-testid="ai-consent-sent">
              <li>{t("ai.consent.sent.messages")}</li>
              <li>{t("ai.consent.sent.talk")}</li>
              <li>{t("ai.consent.sent.companion")}</li>
              <li>{t("ai.consent.sent.journal")}</li>
              <li>{t("ai.consent.sent.voice")}</li>
            </ul>
            <p className="mt-2 text-sm font-medium text-[#C8D5B9]">{t("ai.consent.notsent")}</p>
          </section>

          <section className="mt-4">
            <h3 className="text-sm font-semibold text-[#E8EDE3]">{t("ai.consent.why.title")}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#A3B197]">{t("ai.consent.why.body")}</p>
          </section>

          {providerState.provider ? (
            <section className="mt-4">
              <h3 className="text-sm font-semibold text-[#E8EDE3]">{t("ai.consent.protect.title")}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#A3B197]" data-testid="ai-consent-note">
                {t(`ai.consent.note.${providerState.provider}`)}
              </p>
            </section>
          ) : null}

          <p className="mt-4 text-xs leading-relaxed text-[#7A8A72]">{t("ai.consent.footer")}</p>
          <button
            type="button"
            onClick={() => void openPrivacyPolicy()}
            className="mt-2 text-sm text-[#8FA680] underline"
            data-testid="ai-consent-privacy-link"
          >
            {t("ai.consent.privacy")}
          </button>
        </div>

        <div className="flex gap-3 border-t border-[#2D3A2E] px-5 py-4">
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
            disabled={!ready}
            className="tap-44 flex-1 rounded-xl bg-[#8FA680] px-4 py-3 text-sm font-semibold text-[#141814] disabled:opacity-40"
            data-testid="ai-consent-allow"
          >
            {t("ai.consent.allow")}
          </button>
        </div>
      </div>
    </div>
  );
}
