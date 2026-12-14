import type { NextFunction, Request, Response } from "express";

/**
 * Server-side half of the in-app AI data-sharing consent (App Store guidelines
 * 5.1.1(i) / 5.1.2(i)). The app only sends this header after the user tapped
 * "Allow" on the consent screen. A request without it never reaches the AI provider.
 *
 * Bump AI_CONSENT_VERSION (here and in the app's src/lib/aiConsent.ts) whenever
 * what is sent, or to whom, changes in a way that needs a fresh consent.
 */
export const AI_CONSENT_VERSION = 1;
export const AI_CONSENT_HEADER = "x-ai-consent";

export function hasAiConsentHeader(req: Request): boolean {
  const raw = req.headers[AI_CONSENT_HEADER];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return false;
  const version = Number.parseInt(value, 10);
  return Number.isFinite(version) && version >= AI_CONSENT_VERSION;
}

export function requireAiConsent(req: Request, res: Response, next: NextFunction): void {
  if (!hasAiConsentHeader(req)) {
    res.status(403).json({
      error: "AI data-sharing consent is required before this feature can be used",
      code: "ai_consent_required",
    });
    return;
  }
  next();
}
