import supabase from "@/lib/supabase";
import { appApiUrl } from "@/lib/apiRuntime";
import { aiConsentHeaders } from "@/lib/aiConsent";
import { clampMemory } from "./memory";

export interface CurhatChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  action?: string | null;
  crisis?: boolean;
}

const CONSENT_KEY = "kindease_curhat_consent";
const ONBOARD_KEY = "kindease_curhat_onboarded";

export function loadCurhatConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return true;
  }
}

export function saveCurhatConsent(value: boolean): void {
  try {
    localStorage.setItem(CONSENT_KEY, value ? "1" : "0");
  } catch {
    // ignore
  }
}

export function loadCurhatOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARD_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveCurhatOnboarded(): void {
  try {
    localStorage.setItem(ONBOARD_KEY, "1");
  } catch {
    // ignore
  }
}

export async function createCurhatSession(moodBefore?: number | null): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("auth");
  const { data, error } = await supabase
    .from("curhat_sessions")
    .insert({
      user_id: user.id,
      mood_before: moodBefore ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function endCurhatSession(sessionId: string, moodAfter?: number | null): Promise<void> {
  const { error } = await supabase
    .from("curhat_sessions")
    .update({
      ended_at: new Date().toISOString(),
      mood_after: moodAfter ?? null,
    })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function fetchCurhatMemory(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "";
  const { data } = await supabase.from("curhat_memory").select("memory").eq("user_id", user.id).maybeSingle();
  return typeof data?.memory === "string" ? data.memory : "";
}

export async function clearCurhatMemory(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("curhat_memory").delete().eq("user_id", user.id);
}

export async function deleteAllCurhatHistory(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("curhat_messages").delete().eq("user_id", user.id);
  await supabase.from("curhat_sessions").delete().eq("user_id", user.id);
  await supabase.from("curhat_memory").delete().eq("user_id", user.id);
}

export async function sendCurhatMessage(input: {
  sessionId: string | null;
  message: string;
  language: string;
  persist: boolean;
  snapshot: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  accessToken: string;
}): Promise<{ reply: string; action: string | null; crisis: boolean; remaining: number | null; error?: string }> {
  const res = await fetch(appApiUrl("/api/ai/curhat"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.accessToken}`,
      ...aiConsentHeaders(),
    },
    body: JSON.stringify({
      session_id: input.sessionId,
      message: input.message,
      language: input.language,
      persist: input.persist,
      snapshot: input.snapshot,
      history: input.history,
    }),
  });
  const body = await res.json().catch(() => ({})) as {
    reply?: string;
    action?: string | null;
    crisis?: boolean;
    remaining?: number | null;
    error?: string;
  };
  if (!res.ok) {
    return {
      reply: "",
      action: null,
      crisis: false,
      remaining: body.remaining ?? null,
      error: body.error || "error",
    };
  }
  return {
    reply: body.reply || "",
    action: body.action ?? null,
    crisis: Boolean(body.crisis),
    remaining: body.remaining ?? null,
  };
}

export { clampMemory };
