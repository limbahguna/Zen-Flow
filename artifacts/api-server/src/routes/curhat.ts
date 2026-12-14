import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { logger } from "../lib/logger";
import { requireAiConsent } from "../lib/aiConsent";
import { crisisReply, isCrisisMessage } from "../lib/curhatCrisis";
import {
  CURHAT_MEMORY_PROMPT,
  CURHAT_SYSTEM_PROMPT,
  clampMemory,
  parseCurhatReply,
} from "../lib/curhatPrompt";

const router = Router();

const ALLOWED_PROVIDERS = ["deepseek", "openai"] as const;
type Provider = (typeof ALLOWED_PROVIDERS)[number];
const PROVIDER_URLS: Record<Provider, string> = {
  deepseek: "https://api.deepseek.com",
  openai: "https://api.openai.com/v1",
};
const DEFAULT_MODELS: Record<Provider, string> = {
  deepseek: "deepseek-chat",
  openai: "gpt-4o-mini",
};

const DAILY_MESSAGE_LIMIT = 60;
const MAX_USER_MSG = 2_000;
const MAX_HISTORY = 12;
const MAX_SNAPSHOT = 1_200;
const LANGUAGES = new Set(["en", "id", "ja", "ar"]);

interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

async function callAI(
  messages: ChatMessage[],
  cfg: { provider: Provider; apiKey: string; model?: string },
): Promise<string> {
  const model = cfg.model ?? DEFAULT_MODELS[cfg.provider];
  const res = await fetch(`${PROVIDER_URLS[cfg.provider]}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({ model, messages, max_tokens: 512, temperature: 0.7, stream: false }),
  });
  if (!res.ok) {
    logger.warn({ status: res.status, provider: cfg.provider }, "Curhat AI provider non-200");
    throw new Error("AI provider error");
  }
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string") throw new Error("Unexpected AI response shape");
  return text;
}

function startOfUtcDayIso(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Curhat tables are added by a manual SQL migration; generated types may not include them yet. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function table(client: ReturnType<typeof createClient>, name: string): any {
  return client.from(name);
}

router.post("/ai/curhat", requireAiConsent, async (req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY ?? "";
  const rawProvider = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const provider: Provider | null = (ALLOWED_PROVIDERS as readonly string[]).includes(rawProvider)
    ? (rawProvider as Provider)
    : null;
  const apiKey = process.env.AI_PROVIDER_API_KEY ?? "";
  const model = process.env.AI_MODEL || undefined;

  if (!provider || !apiKey) {
    res.status(503).json({ error: "Teman Curhat is not available" });
    return;
  }

  const authHeader = req.headers.authorization ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: "Missing authentication token" });
    return;
  }
  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(503).json({ error: "Server authentication not configured" });
    return;
  }

  let userSupabase: ReturnType<typeof createClient>;
  let userId = "";
  try {
    userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data, error } = await userSupabase.auth.getUser();
    if (error || !data.user?.id) {
      res.status(401).json({ error: "Invalid or expired token" });
      return;
    }
    userId = data.user.id;
  } catch {
    res.status(401).json({ error: "Authentication failed" });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const message = String(body.message ?? "").replace(/[\u0000-\u001F]/g, " ").trim().slice(0, MAX_USER_MSG);
  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }
  const language = LANGUAGES.has(String(body.language ?? "")) ? String(body.language) : "id";
  const persist = body.persist !== false;
  const sessionId = typeof body.session_id === "string" ? body.session_id : null;
  const snapshot = String(body.snapshot ?? "").slice(0, MAX_SNAPSHOT);
  const history = Array.isArray(body.history)
    ? (body.history as unknown[])
        .filter((item): item is { role: string; content: string } =>
          typeof item === "object" && item != null
          && ((item as { role?: string }).role === "user" || (item as { role?: string }).role === "assistant")
          && typeof (item as { content?: unknown }).content === "string")
        .slice(-MAX_HISTORY)
        .map((item) => ({
          role: item.role as "user" | "assistant",
          content: String(item.content).slice(0, MAX_USER_MSG),
        }))
    : [];

  // Crisis gate before any AI call.
  if (isCrisisMessage(message)) {
    if (persist && sessionId) {
      await table(userSupabase, "curhat_sessions").update({ crisis_flag: true } as never).eq("id", sessionId).eq("user_id", userId);
      await table(userSupabase, "curhat_messages").insert([
        { session_id: sessionId, user_id: userId, role: "user", content: message },
        { session_id: sessionId, user_id: userId, role: "assistant", content: crisisReply(language) },
      ] as never);
    }
    res.json({
      reply: crisisReply(language),
      action: null,
      crisis: true,
      remaining: null,
    });
    return;
  }

  // Rate limit: count today's assistant+user messages for this user.
  const { count, error: countError } = await table(userSupabase, "curhat_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", startOfUtcDayIso());
  if (countError) {
    // Table may not exist yet before migration — continue without hard fail on count only if persist is off.
    logger.warn({ message: countError.message }, "curhat rate-limit count failed");
  }
  if (typeof count === "number" && count >= DAILY_MESSAGE_LIMIT) {
    res.status(429).json({
      error: language === "en"
        ? "You've reached today's gentle limit for Teman Curhat. Rest a bit and come back tomorrow."
        : "Batas curhat hari ini sudah tercapai. Istirahat dulu ya, ketemu lagi besok.",
      remaining: 0,
    });
    return;
  }

  let memory = "";
  if (persist) {
    const { data: memRow } = await table(userSupabase, "curhat_memory")
      .select("memory")
      .eq("user_id", userId)
      .maybeSingle();
    memory = typeof (memRow as { memory?: string } | null)?.memory === "string"
      ? (memRow as { memory: string }).memory
      : "";
  }

  const system: ChatMessage = {
    role: "system",
    content: [
      CURHAT_SYSTEM_PROMPT,
      language === "en"
        ? "ABSOLUTE RULE: Prefer English unless the user writes in another language."
        : language === "ja"
          ? "ABSOLUTE RULE: Prefer Japanese unless the user writes in another language."
          : language === "ar"
            ? "ABSOLUTE RULE: Prefer Arabic unless the user writes in another language."
            : "ABSOLUTE RULE: Prefer casual Indonesian unless the user writes in another language.",
      snapshot ? `User snapshot (compact, not surveillance):\n${snapshot}` : "",
      memory ? `Rolling memory:\n${clampMemory(memory)}` : "",
    ].filter(Boolean).join("\n\n"),
  };

  try {
    const raw = await callAI(
      [system, ...history, { role: "user", content: message }],
      { provider, apiKey, model },
    );
    const parsed = parseCurhatReply(raw);
    const crisis = parsed.risk === "high" || isCrisisMessage(parsed.text);
    const reply = crisis ? crisisReply(language) : parsed.text;

    if (persist && sessionId) {
      if (crisis) {
        await table(userSupabase, "curhat_sessions").update({ crisis_flag: true } as never).eq("id", sessionId).eq("user_id", userId);
      }
      await table(userSupabase, "curhat_messages").insert([
        { session_id: sessionId, user_id: userId, role: "user", content: message },
        { session_id: sessionId, user_id: userId, role: "assistant", content: reply },
      ] as never);

      const totalInSession = history.length + 2;
      if (totalInSession % 10 === 0 || crisis) {
        try {
          const summaryRaw = await callAI(
            [
              { role: "system", content: CURHAT_MEMORY_PROMPT },
              {
                role: "user",
                content: [...history, { role: "user", content: message }, { role: "assistant", content: reply }]
                  .map((item) => `${item.role}: ${item.content}`)
                  .join("\n"),
              },
            ],
            { provider, apiKey, model },
          );
          const nextMemory = clampMemory(summaryRaw);
          await table(userSupabase, "curhat_memory").upsert({
            user_id: userId,
            memory: nextMemory,
            updated_at: new Date().toISOString(),
          } as never);
        } catch {
          // Memory update is best-effort.
        }
      }
    }

    res.json({
      reply,
      action: crisis ? null : parsed.action,
      crisis,
      remaining: typeof count === "number" ? Math.max(0, DAILY_MESSAGE_LIMIT - count - 1) : null,
    });
  } catch {
    res.status(502).json({ error: "Teman Curhat could not reply right now" });
  }
});

export default router;
