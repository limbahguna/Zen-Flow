import { useCallback, useEffect, useState } from "react";
import { AI_PROVIDER_NAMES, fetchAiProvider, type AiProviderId } from "@/lib/aiConsent";

export type AiProviderState =
  | { status: "loading"; provider: null; name: null }
  | { status: "error"; provider: null; name: null }
  | { status: "ready"; provider: AiProviderId | null; name: string | null };

/**
 * Loads which third-party AI provider the server actually calls, so the consent
 * screen and the privacy policy name the real provider.
 */
export function useAiProvider(enabled = true): AiProviderState & { retry: () => void } {
  const [state, setState] = useState<AiProviderState>({ status: "loading", provider: null, name: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState({ status: "loading", provider: null, name: null });
    fetchAiProvider()
      .then((provider) => {
        if (cancelled) return;
        setState({ status: "ready", provider, name: provider ? AI_PROVIDER_NAMES[provider] : null });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error", provider: null, name: null });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
