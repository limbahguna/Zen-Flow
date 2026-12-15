import { useLocation } from "wouter";
import { Lock } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

/** Shown to guests on account-based screens (cloud sync, AI, programs, profile). */
export function SignInRequired() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();

  return (
    <div className="safe-top flex min-h-screen items-center justify-center bg-background p-6" data-testid="sign-in-required">
      <div className="w-full max-w-md rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-6 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#8FA680]" aria-hidden="true" />
        <h1 className="mt-3 font-heading text-xl font-bold text-[#E8EDE3]">{t("guest.signin.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#A3B197]">{t("guest.signin.body")}</p>
        <button
          type="button"
          onClick={() => setLocation("/auth")}
          className="tap-44 mt-5 w-full rounded-xl bg-[#8FA680] px-4 py-3 text-sm font-semibold text-[#141814]"
          data-testid="sign-in-required-cta"
        >
          {t("guest.signin.cta")}
        </button>
        <button
          type="button"
          onClick={() => setLocation("/dashboard")}
          className="tap-44 mt-3 w-full rounded-xl border border-[#3D4D35] px-4 py-3 text-sm text-[#C8D5B9]"
          data-testid="sign-in-required-back"
        >
          {t("guest.signin.back")}
        </button>
      </div>
    </div>
  );
}
