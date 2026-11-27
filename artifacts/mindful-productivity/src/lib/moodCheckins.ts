import supabase from "./supabase";

export const MOOD_CHECKIN_VALUES = [2, 4, 6, 8, 10] as const;
export type MoodCheckInValue = (typeof MOOD_CHECKIN_VALUES)[number];
export type MoodCheckInSource = "stress_checkin" | "dashboard_pill" | "daily_plan";

export interface MoodCheckInRow {
  user_id: string;
  local_date: string;
  mood: MoodCheckInValue;
  source: MoodCheckInSource;
}

export function isMoodCheckInValue(value: number): value is MoodCheckInValue {
  return (MOOD_CHECKIN_VALUES as readonly number[]).includes(value);
}

export async function getMoodCheckIn(
  userId: string,
  localDate: string,
): Promise<MoodCheckInRow | null> {
  const { data, error } = await supabase
    .from("user_mood_checkins")
    .select("user_id, local_date, mood, source")
    .eq("user_id", userId)
    .eq("local_date", localDate)
    .maybeSingle();
  if (error) throw error;
  if (!data || !isMoodCheckInValue(data.mood)) return null;
  return data as MoodCheckInRow;
}

export async function listMoodCheckIns(
  userId: string,
  start: string,
  end: string,
): Promise<MoodCheckInRow[]> {
  const { data, error } = await supabase
    .from("user_mood_checkins")
    .select("user_id, local_date, mood, source")
    .eq("user_id", userId)
    .gte("local_date", start)
    .lte("local_date", end);
  if (error) throw error;
  return ((data ?? []) as MoodCheckInRow[]).filter((row) => isMoodCheckInValue(row.mood));
}

export async function upsertMoodCheckIn(
  userId: string,
  localDate: string,
  mood: MoodCheckInValue,
  source: MoodCheckInSource,
): Promise<void> {
  const { error } = await supabase
    .from("user_mood_checkins")
    .upsert(
      { user_id: userId, local_date: localDate, mood, source },
      { onConflict: "user_id,local_date" },
    );
  if (error) throw error;
}
