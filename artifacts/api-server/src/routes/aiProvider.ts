import { Router } from "express";

const router = Router();

const KNOWN_PROVIDERS = ["openai", "deepseek"] as const;
type KnownProvider = (typeof KNOWN_PROVIDERS)[number];

/**
 * GET /api/ai/provider
 * Public, read-only. Tells the app which third-party AI provider this server
 * actually calls, so the consent screen and privacy policy can name it.
 * Never returns keys, models or any other configuration.
 */
router.get("/ai/provider", (_req, res) => {
  const raw = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const provider: KnownProvider | null = (KNOWN_PROVIDERS as readonly string[]).includes(raw)
    ? (raw as KnownProvider)
    : null;
  const configured = provider !== null && Boolean(process.env.AI_PROVIDER_API_KEY);
  res.set("Cache-Control", "no-store");
  res.json({ provider, configured });
});

export default router;
