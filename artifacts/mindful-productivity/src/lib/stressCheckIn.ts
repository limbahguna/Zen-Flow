import supabase from "./supabase";
import { createAnxietyCheck, type Feeling } from "./anxietyChecks";
import { upsertMoodCheckIn, type MoodCheckInValue } from "./moodCheckins";

export type SleepFeeling = "rested" | "okay" | "tired" | "restless";

export interface ExistingSleepRow {
  sleep_quality: number;
  energy_level: number;
  feeling: SleepFeeling;
  notes: string | null;
}

export interface StressCheckInInput {
  tension: number;
  mood: MoodCheckInValue;
  sleepQuality?: number | null;
  feeling?: Feeling | null;
  sleepFeeling?: SleepFeeling | null;
}

export async function loadSleepCheckIn(
  userId: string,
  localDate: string,
): Promise<ExistingSleepRow | null> {
  const { data, error } = await supabase
    .from("sleep_check_ins")
    .select("sleep_quality, energy_level, feeling, notes")
    .eq("user_id", userId)
    .eq("sleep_date", localDate)
    .maybeSingle();
  if (error) throw error;
  return (data as ExistingSleepRow | null) ?? null;
}

/**
 * Write only the fields the user set.
 * An existing sleep row keeps energy, notes, and feeling unless the user chose a new feeling.
 */
export async function saveStressSleepQuality(
  userId: string,
  localDate: string,
  quality: number,
  sleepFeeling: SleepFeeling | null,
  existing: ExistingSleepRow | null,
): Promise<void> {
  const feeling = sleepFeeling ?? existing?.feeling ?? "okay";
  if (existing) {
    const patch: Record<string, unknown> = {
      sleep_quality: quality,
      updated_at: new Date().toISOString(),
    };
    if (sleepFeeling) patch.feeling = sleepFeeling;
    const { error } = await supabase
      .from("sleep_check_ins")
      .update(patch)
      .eq("user_id", userId)
      .eq("sleep_date", localDate);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("sleep_check_ins").insert({
    user_id: userId,
    sleep_date: localDate,
    sleep_quality: quality,
    energy_level: quality,
    feeling,
    notes: null,
  });
  if (error) throw error;
}

export async function saveStressCheckIn(
  userId: string,
  localDate: string,
  input: StressCheckInInput,
): Promise<void> {
  if (!Number.isFinite(input.tension) || !input.mood) {
    throw new Error("Tension and mood are required");
  }
  await createAnxietyCheck(userId, {
    taskId: null,
    feeling: input.feeling ?? "neutral",
    intensity: Math.min(10, Math.max(1, Math.round(input.tension))),
    breathingOffered: false,
    breathingCompleted: false,
  });
  await upsertMoodCheckIn(userId, localDate, input.mood, "stress_checkin");
  if (input.sleepQuality != null) {
    const existing = await loadSleepCheckIn(userId, localDate);
    await saveStressSleepQuality(
      userId,
      localDate,
      input.sleepQuality,
      input.sleepFeeling ?? null,
      existing,
    );
  }
}
