import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/context/LanguageContext";
import { useAiConsent } from "@/components/AiConsentDialog";
import { useAiProvider } from "@/hooks/useAiProvider";
import { openPrivacyPolicy } from "@/lib/aiConsent";

/** Profile > AI & data sharing: review, allow or withdraw the AI data-sharing permission. */
export function AiConsentSettings() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { granted, requestConsent, withdraw } = useAiConsent();
  const provider = useAiProvider(true);

  return (
    <section
      className="block rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4 text-start"
      data-testid="ai-consent-settings"
    >
      <h3 className="text-sm font-medium text-[#E8EDE3]">{t("ai.settings.title")}</h3>
      <p className="mt-1 text-xs text-[#7A8A72]">{t("ai.settings.hint")}</p>
      <p className="mt-2 text-xs text-[#A3B197]" data-testid="ai-consent-status">
        {granted ? t("ai.settings.status.on") : t("ai.settings.status.off")}
      </p>
      {provider.name ? (
        <p className="mt-1 text-xs text-[#A3B197]" data-testid="ai-consent-settings-provider">
          {t("ai.settings.provider", { provider: provider.name })}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {granted ? (
          <button
            type="button"
            onClick={withdraw}
            className="tap-44 rounded-lg border border-[#3D4D35] px-3 py-2 text-sm text-[#C8D5B9]"
            data-testid="ai-consent-withdraw"
          >
            {t("ai.settings.withdraw")}
          </button>
        ) : (
          <button
            type="button"
            disabled={!user}
            onClick={() => void requestConsent()}
            className="tap-44 rounded-lg bg-[#8FA680] px-3 py-2 text-sm font-medium text-[#141814] disabled:opacity-40"
            data-testid="ai-consent-review"
          >
            {t("ai.settings.allow")}
          </button>
        )}
        <button
          type="button"
          onClick={() => void openPrivacyPolicy()}
          className="text-sm text-[#8FA680] underline"
        >
          kindease.app/privacy
        </button>
      </div>
    </section>
  );
}
