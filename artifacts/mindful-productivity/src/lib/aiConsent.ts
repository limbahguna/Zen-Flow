import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { appApiUrl } from "@/lib/apiRuntime";

/**
 * In-app consent for sending personal data to a third-party AI service
 * (App Store guidelines 5.1.1(i) and 5.1.2(i)).
 *
 * - Stored per user, with a version number. Bump AI_CONSENT_VERSION (and the
 *   server's AI_CONSENT_VERSION in api-server/src/lib/aiConsent.ts) whenever
 *   what is sent, or to whom, changes in a way that needs a fresh permission.
 * - Until consent is stored, no AI request is sent (client gate), and the server
 *   rejects AI requests that do not carry the X-AI-Consent header (server gate).
 */
export const AI_CONSENT_VERSION = 1;
export const AI_CONSENT_HEADER = "X-AI-Consent";
export const AI_CONSENT_EVENT = "kindease-ai-consent-changed";
export const PRIVACY_POLICY_URL = "https://kindease.app/privacy";

const KEY_PREFIX = "kindease_ai_consent";

export function aiConsentStorageKey(userId: string): string {
  return `${KEY_PREFIX}:${userId}`;
}

export function hasAiConsent(userId: string | null | undefined): boolean {
  if (!userId) return false;
  try {
    const raw = localStorage.getItem(aiConsentStorageKey(userId));
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { version?: unknown };
    return typeof parsed.version === "number" && parsed.version >= AI_CONSENT_VERSION;
  } catch {
    return false;
  }
}

function notifyChanged(): void {
  try {
    window.dispatchEvent(new Event(AI_CONSENT_EVENT));
  } catch {
    // Non-browser environments have nothing to notify.
  }
}

export function grantAiConsent(userId: string): void {
  try {
    localStorage.setItem(
      aiConsentStorageKey(userId),
      JSON.stringify({ version: AI_CONSENT_VERSION, grantedAt: new Date().toISOString() }),
    );
  } catch {
    // If storage is unavailable the consent cannot persist, so hasAiConsent stays false.
  }
  notifyChanged();
}

export function withdrawAiConsent(userId: string): void {
  try {
    localStorage.removeItem(aiConsentStorageKey(userId));
  } catch {
    // ignore
  }
  notifyChanged();
}

/** Header sent with every AI request. Only call this after consent was confirmed. */
export function aiConsentHeaders(): Record<string, string> {
  return { [AI_CONSENT_HEADER]: String(AI_CONSENT_VERSION) };
}

// ── Provider (named in the consent screen and the privacy policy) ─────────────
export type AiProviderId = "openai" | "deepseek";

export const AI_PROVIDER_NAMES: Record<AiProviderId, string> = {
  openai: "OpenAI, L.L.C.",
  deepseek: "DeepSeek (Hangzhou DeepSeek Artificial Intelligence Co., Ltd., China)",
};

export async function fetchAiProvider(): Promise<AiProviderId | null> {
  const res = await fetch(appApiUrl("/api/ai/provider"), { cache: "no-store" });
  if (!res.ok) throw new Error("provider-info");
  const body = (await res.json()) as { provider?: unknown; configured?: unknown };
  if (body.configured !== true) return null;
  return body.provider === "openai" || body.provider === "deepseek" ? body.provider : null;
}

export async function openPrivacyPolicy(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Browser.open({ url: PRIVACY_POLICY_URL });
      return;
    }
  } catch {
    // fall through to window.open
  }
  window.open(PRIVACY_POLICY_URL, "_blank", "noopener,noreferrer");
}
