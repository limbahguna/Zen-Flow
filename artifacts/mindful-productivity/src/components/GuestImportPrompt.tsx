import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { countGuestEntries, migrateGuestDataToAccount } from "@/lib/guestStore";

const DISMISS_PREFIX = "kindease_guest_import_dismissed";

/** After signing in, offers to copy entries made in guest mode into the account. */
export function GuestImportPrompt() {
  const { user } = useAuth();
  const { isProfileComplete } = useProfile();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId || !isProfileComplete) {
      setCount(0);
      return;
    }
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(`${DISMISS_PREFIX}:${userId}`) === "1";
    } catch {
      dismissed = false;
    }
    setCount(dismissed ? 0 : countGuestEntries());
  }, [userId, isProfileComplete]);

  if (!userId || count === 0) return null;

  const keep = () => {
    try {
      localStorage.setItem(`${DISMISS_PREFIX}:${userId}`, "1");
    } catch {
      // ignore
    }
    setCount(0);
  };

  const importNow = async () => {
    setBusy(true);
    try {
      const result = await migrateGuestDataToAccount(userId);
      await queryClient.invalidateQueries();
      toast({ description: result.failed > 0 ? t("guest.import.error") : t("guest.import.done") });
      setCount(result.failed);
      if (result.failed > 0) keep();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[90] p-4" data-testid="guest-import-prompt">
      <div className="mx-auto max-w-md rounded-2xl border border-[#3D4D35] bg-[#1A201A] p-4 shadow-xl">
        <h2 className="text-base font-semibold text-[#E8EDE3]">{t("guest.import.title")}</h2>
        <p className="mt-1 text-sm text-[#A3B197]">{t("guest.import.body", { count })}</p>
        <div className="mt-3 flex gap-3">
          <button type="button" onClick={keep} disabled={busy} className="tap-44 flex-1 rounded-xl border border-[#3D4D35] px-3 py-2 text-sm text-[#C8D5B9]" data-testid="guest-import-keep">
            {t("guest.import.keep")}
          </button>
          <button type="button" onClick={() => void importNow()} disabled={busy} className="tap-44 flex-1 rounded-xl bg-[#8FA680] px-3 py-2 text-sm font-semibold text-[#141814]" data-testid="guest-import-confirm">
            {t("guest.import.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
