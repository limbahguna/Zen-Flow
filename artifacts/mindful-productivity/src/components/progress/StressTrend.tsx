import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useLanguage } from "@/context/LanguageContext";
import type { StressDayView } from "@/hooks/useStressCheck";
import { stressFactorKeys } from "@/lib/stressEstimate";

const ACTION_PATH: Record<string, string> = {
  "stress.recommend.breathing": "/focus",
  "stress.recommend.plan": "/daily-plan",
  "stress.recommend.intention": "/practice?tab=intentions",
  "stress.recommend.journal": "/practice?tab=journal",
  "stress.recommend.sleep": "/sleep",
  "stress.recommend.coach": "/coach",
};

const LEVEL_COLOR: Record<string, string> = {
  calm: "#8FA680",
  mild: "#C6A15B",
  elevated: "#D97706",
  high: "#D4806A",
};

export function StressTrend({
  days,
  isLoading,
  isError,
  onRetry,
  todayDate,
  onCheckIn,
}: {
  days: StressDayView[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  todayDate?: string;
  onCheckIn?: () => void;
}) {
  const { t, language } = useLanguage();
  const [, setLocation] = useLocation();
  const [range, setRange] = useState<7 | 30>(7);
  const [selected, setSelected] = useState<StressDayView | null>(null);
  useEffect(() => {
    if (!selected) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);
  const visible = days.slice(-range);
  const hasScore = visible.some((day) => day.score != null);

  return (
    <section className="rounded-2xl border border-[#2D3A2E] bg-[#1E241E] p-4 text-start" data-testid="stress-trend">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-base font-semibold text-[#E8EDE3]">{t("stress.progress.title")}</h2>
        <div className="flex rounded-xl border border-[#2D3A2E] p-1">
          {([7, 30] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRange(value)}
              className={`rounded-lg px-3 py-1 text-xs ${range === value ? "bg-[#2D3A2E] text-[#E8EDE3]" : "text-[#7A8A72]"}`}
              data-testid={`stress-range-${value}`}
              aria-pressed={range === value}
            >
              {t(value === 7 ? "stress.progress.range7" : "stress.progress.range30")}
            </button>
          ))}
        </div>
      </div>
      {isLoading && <div className="mt-4 h-24 animate-pulse rounded-xl bg-[#222822]" data-testid="stress-trend-loading" />}
      {isError && (
        <div className="mt-4" role="alert" data-testid="stress-trend-error">
          <p className="text-sm text-[#D4806A]">{t("stress.progress.error")}</p>
          <button type="button" onClick={onRetry} className="mt-2 text-sm text-[#C8D5B9]">{t("progress.error.retry")}</button>
        </div>
      )}
      {!isLoading && !isError && !hasScore && (
        <p className="mt-4 text-sm text-[#A3B197]" data-testid="stress-trend-empty">{t("stress.progress.empty")}</p>
      )}
      {!isLoading && !isError && hasScore && (
        <div className="mt-4 flex h-32 items-end gap-1" data-testid="stress-trend-chart">
          {visible.map((day) => {
            const scored = day.score != null;
            return (
              <button
                key={day.localDate}
                type="button"
                data-testid={`stress-bar-${day.localDate}`}
                aria-label={scored
                  ? `${day.localDate} ${day.score} ${t(`stress.level.${day.level}`)}`
                  : `${day.localDate} ${t("stress.bar.noEstimate")}`}
                onClick={() => setSelected(day)}
                className="flex h-full flex-1 items-end"
              >
                <span
                  className={scored ? "w-full rounded-md" : "mx-auto h-0.5 w-1 rounded-full"}
                  style={{
                    height: scored ? `${Math.max(day.score ?? 0, 6)}%` : undefined,
                    background: scored ? LEVEL_COLOR[day.level] ?? "#8FA680" : "#3A463C",
                  }}
                />
              </button>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-[#7A8A72]">{t("stress.card.disclaimer")}</p>
      {selected && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-4" data-testid="stress-day-sheet" onClick={() => setSelected(null)}>
          <div className="w-full max-w-md space-y-2 rounded-2xl border border-[#2D3A2E] bg-[#222822] p-5 text-start" role="dialog" onClick={(event) => event.stopPropagation()}>
            <p className="text-sm text-[#A3B197] ltr-nums" dir="ltr">
              {new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(new Date(`${selected.localDate}T12:00:00`))}
            </p>
            {selected.score == null ? (
              <>
                <p data-testid="stress-day-empty">{t("stress.day.noEstimate")}</p>
                {selected.localDate === todayDate && onCheckIn && (
                  <button type="button" onClick={onCheckIn} className="h-10 w-full rounded-xl bg-[#C8D5B9] text-sm font-bold text-[#0F120F]">
                    {t("stress.checkin.open")}
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="font-heading text-3xl ltr-nums tabular-nums" dir="ltr" data-testid="stress-day-score" style={{ color: LEVEL_COLOR[selected.level] }}>{selected.score}</p>
                <p className="text-sm text-[#A3B197]">{t(`stress.level.${selected.level}`)} · {t(`stress.card.confidence.${selected.confidence}`)}</p>
                {stressFactorKeys(selected).map((key) => (
                  <p key={key} className="text-sm text-[#C8D5B9]" data-testid="stress-day-factor">{t(key)}</p>
                ))}
                <div className="flex flex-wrap gap-2">
                  {selected.recommendationKeys.slice(0, 3).map((key) => (
                    <button key={key} type="button" onClick={() => setLocation(ACTION_PATH[key] ?? "/progress")} className="rounded-full border border-[#2D3A2E] px-3 py-1 text-sm text-[#C8D5B9]">
                      {t(key)}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="text-xs text-[#7A8A72]">{t("stress.card.disclaimer")}</p>
            <button type="button" onClick={() => setSelected(null)} className="text-sm text-[#7A8A72]">{t("stress.checkin.cancel")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
