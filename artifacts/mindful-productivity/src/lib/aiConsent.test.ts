import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_CONSENT_EVENT,
  AI_CONSENT_VERSION,
  aiConsentHeaders,
  aiConsentStorageKey,
  fetchAiProvider,
  grantAiConsent,
  hasAiConsent,
  withdrawAiConsent,
} from "./aiConsent";

vi.mock("@/lib/apiRuntime", () => ({ appApiUrl: (path: string) => path }));

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("AI consent storage", () => {
  it("is off by default and for signed-out users", () => {
    expect(hasAiConsent("user-1")).toBe(false);
    expect(hasAiConsent(null)).toBe(false);
    expect(hasAiConsent(undefined)).toBe(false);
  });

  it("is stored per user with a version number", () => {
    grantAiConsent("user-1");
    expect(hasAiConsent("user-1")).toBe(true);
    expect(hasAiConsent("user-2")).toBe(false);
    const stored = JSON.parse(localStorage.getItem(aiConsentStorageKey("user-1")) ?? "{}");
    expect(stored.version).toBe(AI_CONSENT_VERSION);
    expect(typeof stored.grantedAt).toBe("string");
  });

  it("ignores consent saved under an older version, garbage or an unversioned flag", () => {
    localStorage.setItem(aiConsentStorageKey("user-1"), JSON.stringify({ version: AI_CONSENT_VERSION - 1 }));
    expect(hasAiConsent("user-1")).toBe(false);
    localStorage.setItem(aiConsentStorageKey("user-1"), "not json");
    expect(hasAiConsent("user-1")).toBe(false);
    localStorage.setItem(aiConsentStorageKey("user-1"), "1");
    expect(hasAiConsent("user-1")).toBe(false);
  });

  it("can be withdrawn, and announces every change", () => {
    const listener = vi.fn();
    window.addEventListener(AI_CONSENT_EVENT, listener);
    grantAiConsent("user-1");
    withdrawAiConsent("user-1");
    window.removeEventListener(AI_CONSENT_EVENT, listener);
    expect(hasAiConsent("user-1")).toBe(false);
    expect(localStorage.getItem(aiConsentStorageKey("user-1"))).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("sends the version in the X-AI-Consent header", () => {
    expect(aiConsentHeaders()).toEqual({ "X-AI-Consent": String(AI_CONSENT_VERSION) });
  });
});

describe("fetchAiProvider", () => {
  it("returns the configured provider", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ provider: "openai", configured: true }) })));
    await expect(fetchAiProvider()).resolves.toBe("openai");
  });

  it("returns null when the server has no usable provider", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ provider: null, configured: false }) })));
    await expect(fetchAiProvider()).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ provider: "mystery", configured: true }) })));
    await expect(fetchAiProvider()).resolves.toBeNull();
  });

  it("throws when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({}) })));
    await expect(fetchAiProvider()).rejects.toThrow();
  });
});
