import { useCallback, useEffect, useState } from "react";
import {
  AI_PROVIDER_NAMES,
  DEFAULT_AI_PROVIDER,
  fetchAiProvider,
  type AiProviderId,
} from "@/lib/aiConsent";

export interface AiProviderState {
  /** "loading" while the server is asked; the name is already the default provider. */
  status: "loading" | "ready" | "error";
  provider: AiProviderId;
  name: string;
  /** True once the server confirmed which provider it calls. */
  confirmed: boolean;
}

function fallback(status: AiProviderState["status"]): AiProviderState {
  return {
    status,
    provider: DEFAULT_AI_PROVIDER,
    name: AI_PROVIDER_NAMES[DEFAULT_AI_PROVIDER],
    confirmed: false,
  };
}

/**
 * Names the third-party AI provider in the consent screen, settings and privacy
 * policy. It starts with the production provider (OpenAI, L.L.C.) so the name is
 * always visible, and switches only if the server reports a different provider.
 */
export function useAiProvider(enabled = true): AiProviderState & { retry: () => void } {
  const [state, setState] = useState<AiProviderState>(() => fallback(enabled ? "loading" : "ready"));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchAiProvider()
      .then((provider) => {
        if (cancelled) return;
        if (!provider) {
          setState(fallback("ready"));
          return;
        }
        setState({ status: "ready", provider, name: AI_PROVIDER_NAMES[provider], confirmed: true });
      })
      .catch(() => {
        if (!cancelled) setState(fallback("error"));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
