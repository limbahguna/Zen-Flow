import { clampMemory } from "./memory";

export interface CurhatMoodDay {
  localDate: string;
  mood: number;
}

export interface CurhatSnapshot {
  language: string;
  stressLevel?: string | null;
  stressScore?: number | null;
  stressFactors?: string[];
  moods?: CurhatMoodDay[];
  journalTone?: number | null;
  memory?: string;
}

const MAX_FACTORS = 3;
const MAX_MOOD_DAYS = 7;
const MAX_SNAPSHOT_CHARS = 1_200;

export function buildCurhatSnapshot(input: CurhatSnapshot): string {
  const lines: string[] = [];
  lines.push(`language=${input.language || "id"}`);
  if (input.stressLevel || input.stressScore != null) {
    lines.push(
      `stress=${input.stressLevel ?? "unknown"}${input.stressScore != null ? ` score=${input.stressScore}` : ""}`,
    );
  }
  if (input.stressFactors?.length) {
    lines.push(`factors=${input.stressFactors.slice(0, MAX_FACTORS).join(",")}`);
  }
  if (input.moods?.length) {
    const recent = input.moods.slice(-MAX_MOOD_DAYS).map((day) => `${day.localDate}:${day.mood}`);
    lines.push(`moods_7d=${recent.join("|")}`);
  }
  if (input.journalTone != null && Number.isFinite(input.journalTone)) {
    lines.push(`journal_tone=${Math.round(input.journalTone)}`);
  }
  if (input.memory?.trim()) {
    lines.push(`memory=${clampMemory(input.memory)}`);
  }
  let out = lines.join("\n");
  if (out.length > MAX_SNAPSHOT_CHARS) out = out.slice(0, MAX_SNAPSHOT_CHARS);
  // Never include secrets-looking material.
  out = out.replace(/(api[_-]?key|bearer|password|token)\s*[:=]\s*\S+/gi, "[redacted]");
  return out;
}

export function historyCap<T>(items: T[], limit = 12): T[] {
  return items.slice(-limit);
}
