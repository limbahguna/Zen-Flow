import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/context/LanguageContext";
import { loadSleepCheckIn, saveStressCheckIn } from "@/lib/stressCheckIn";
import type { Feeling } from "@/lib/anxietyChecks";
import type { MoodCheckInValue } from "@/lib/moodCheckins";
import { computeDailyStressEstimate, type StressDayInput, type StressEstimate } from "@/lib/stressEstimate";

const MOODS: Array<{ value: MoodCheckInValue; emoji: string; key: string }> = [
  { value: 2, emoji: "😞", key: "veryBad" },
  { value: 4, emoji: "😔", key: "bad" },
  { value: 6, emoji: "😐", key: "okay" },
  { value: 8, emoji: "🙂", key: "good" },
  { value: 10, emoji: "😄", key: "great" },
];

const FEELINGS: Feeling[] = ["anxious", "overwhelmed", "neutral", "calm"];

export function StressCheckInSheet({
  open,
  userId,
  localDate,
  alreadyCheckedIn,
  onClose,
  onNeedAuth,
  todayInput,
  onPreview,
}: {
  open: boolean;
  userId: string | null;
  localDate: string;
  alreadyCheckedIn: boolean;
  onClose: () => void;
  onNeedAuth: () => void;
  todayInput?: StressDayInput | null;
  onPreview?: (estimate: StressEstimate) => void;
}) {
  const { t } = useLanguage();
  const client = useQueryClient();
  const [tension, setTension] = useState<number | null>(null);
  const [mood, setMood] = useState<MoodCheckInValue | null>(null);
  const [sleep, setSleep] = useState<number | null>(null);
  const [sleepTouched, setSleepTouched] = useState(false);
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<{ score: number; level: string; confidence: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !userId) return;
    let cancelled = false;
    void loadSleepCheckIn(userId, localDate).then((row) => {
      if (cancelled || !row) return;
      setSleep((current) => current ?? row.sleep_quality);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, userId, localDate]);

  if (!open) return null;

  async function save() {
    if (!userId) {
      onNeedAuth();
      return;
    }
    if (tension == null || mood == null) return;
    setSaving(true);
    setError(false);
    try {
      await saveStressCheckIn(userId, localDate, {
        tension,
        mood,
        sleepQuality: sleepTouched ? sleep : null,
        feeling,
      });
      const estimate = computeDailyStressEstimate({
        ...(todayInput ?? {}),
        anxietyChecks: [
          ...(todayInput?.anxietyChecks ?? []),
          {
            intensity: tension,
            feeling: feeling ?? "neutral",
            breathingOffered: false,
            breathingCompleted: false,
          },
        ],
        quickMood: todayInput?.journalMoodAfter != null || todayInput?.journalMoodBefore != null
          ? todayInput?.quickMood
          : mood,
        sleep: sleepTouched && sleep != null
          ? { quality: sleep, energy: todayInput?.sleep?.energy ?? sleep, feeling: todayInput?.sleep?.feeling ?? "okay", routineCompleted: todayInput?.sleep?.routineCompleted ?? false }
          : todayInput?.sleep ?? null,
      });
      onPreview?.(estimate);
      if (estimate.score == null) {
        setError(true);
      } else {
        setResult({ score: estimate.score, level: estimate.level, confidence: estimate.confidence });
      }
      await client.invalidateQueries({ queryKey: ["anxiety_checks", userId] });
      await client.invalidateQueries({ queryKey: ["stress-sources", userId] });
      await client.invalidateQueries({ queryKey: ["/api/sleep"] });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-4 sm:items-center"
      data-testid="stress-checkin-sheet"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-[#2D3A2E] bg-[#222822] p-5 text-start"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("stress.checkin.title")}
      >
        <h2 className="font-heading text-lg text-[#E8EDE3]">{t("stress.checkin.title")}</h2>
        {result ? (
          <div data-testid="stress-checkin-result">
            <p className="font-heading text-3xl text-[#E8EDE3] ltr-nums tabular-nums" dir="ltr">{result.score}</p>
            <p className="mt-1 text-sm text-[#A3B197]">{t(`stress.level.${result.level}`)} · {t(`stress.card.confidence.${result.confidence}`)}</p>
            <p className="mt-2 text-xs text-[#7A8A72]">{t("stress.card.disclaimer")}</p>
            <button type="button" onClick={onClose} className="mt-4 h-11 w-full rounded-xl bg-[#C8D5B9] text-sm font-bold text-[#0F120F]">
              {t("stress.checkin.done")}
            </button>
          </div>
        ) : (
          <>
            <div>
              <p className="text-sm text-[#C8D5B9]">{t("stress.checkin.tension")}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                  <button
                    key={value}
                    type="button"
                    data-testid={`stress-tension-${value}`}
                    onClick={() => setTension(value)}
                    className="h-8 w-8 rounded-lg text-xs ltr-nums"
                    dir="ltr"
                    style={{
                      background: tension === value ? "#8FA680" : "#1E241E",
                      color: tension === value ? "#0F120F" : "#C8D5B9",
                    }}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm text-[#C8D5B9]">{t("stress.checkin.mood")}</p>
              <div className="mt-2 flex gap-2">
                {MOODS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    data-testid={`stress-mood-${item.value}`}
                    aria-pressed={mood === item.value}
                    onClick={() => setMood(item.value)}
                    className="flex-1 rounded-xl border py-2 text-xl"
                    style={{
                      borderColor: mood === item.value ? "#8FA680" : "#2D3A2E",
                      background: "#1E241E",
                    }}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm text-[#C8D5B9]">{t("stress.checkin.sleep")}</p>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    data-testid={`stress-sleep-${value}`}
                    onClick={() => {
                      setSleepTouched(true);
                      setSleep(sleep === value ? null : value);
                    }}
                    className="h-9 flex-1 rounded-lg text-sm ltr-nums"
                    dir="ltr"
                    style={{
                      background: sleep === value ? "#8FA680" : "#1E241E",
                      color: sleep === value ? "#0F120F" : "#C8D5B9",
                    }}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {FEELINGS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFeeling(feeling === item ? null : item)}
                  className="rounded-full border px-3 py-1 text-xs"
                  style={{
                    borderColor: feeling === item ? "#8FA680" : "#2D3A2E",
                    color: "#C8D5B9",
                  }}
                >
                  {t(`anxiety.feeling.${item}`)}
                </button>
              ))}
            </div>
            {error && <p className="text-sm text-[#D4806A]" role="alert">{t("stress.checkin.error")}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl border border-[#2D3A2E] text-sm text-[#7A8A72]">
                {t("stress.checkin.cancel")}
              </button>
              <button
                type="button"
                data-testid="stress-checkin-save"
                disabled={saving || tension == null || mood == null}
                onClick={() => void save()}
                className="h-11 flex-1 rounded-xl bg-[#C8D5B9] text-sm font-bold text-[#0F120F] disabled:opacity-40"
              >
                {saving ? t("stress.checkin.saving") : alreadyCheckedIn ? t("stress.checkin.update") : t("stress.checkin.save")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
