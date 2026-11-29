import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { ModeSoundApi } from "@/hooks/useModeSound";
import { NATURE_SOUNDS, NATURE_TIMER_CHOICES, type NatureSoundId } from "@/lib/natureSounds";

function PlayingWaves({ active }: { active: boolean }) {
  const reduce = typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!active || reduce) return null;
  return (
    <span className="ms-1 inline-flex h-4 items-end gap-0.5" aria-hidden="true" data-testid="sound-waves">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="sound-wave-bar w-0.5 rounded-full bg-[#C8D5B9]"
          style={{
            animationDelay: `${index * 0.15}s`,
            height: "100%",
          }}
        />
      ))}
      <style>{`
        @keyframes sound-wave {
          0%, 100% { transform: scaleY(0.35); }
          50% { transform: scaleY(1); }
        }
        .sound-wave-bar {
          transform-origin: bottom;
          animation: sound-wave 0.9s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .sound-wave-bar { animation: none; }
        }
      `}</style>
    </span>
  );
}

export function SoundControl({
  sound,
  showTimer = false,
  className = "",
  invitePlacement = "inline",
  showPill = true,
}: {
  sound: ModeSoundApi;
  showTimer?: boolean;
  className?: string;
  invitePlacement?: "inline" | "none";
  showPill?: boolean;
}) {
  const { t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);
  const longPressRef = useRef<number | null>(null);

  useEffect(() => {
    if (!sheetOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSheetOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const label = sound.enabled ? t("sound.control.on") : t("sound.control.off");

  function clearLongPress() {
    if (longPressRef.current != null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  }

  return (
    <div className={`text-start ${className}`} data-testid="sound-control">
      {invitePlacement === "inline" && sound.showInvite && (
        <div
          className="mb-3 rounded-2xl border border-[#2D3A2E] bg-[#1E241E]/95 px-3 py-3 text-start shadow-lg"
          data-testid="sound-invite"
        >
          <p className="text-sm text-[#E8EDE3]">{t("sound.invite.body")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="sound-invite-play"
              onClick={sound.acceptInvite}
              className="min-h-11 rounded-xl bg-[#C8D5B9] px-4 text-sm font-bold text-[#0F120F]"
            >
              {t("sound.invite.play")}
            </button>
            <button
              type="button"
              data-testid="sound-invite-later"
              onClick={sound.dismissInvite}
              className="min-h-11 rounded-xl border border-[#2D3A2E] px-4 text-sm text-[#C8D5B9]"
            >
              {t("sound.invite.later")}
            </button>
          </div>
        </div>
      )}

      {showPill && (
        <div className="inline-flex items-stretch overflow-hidden rounded-full border border-[#2D3A2E] bg-[#1E241E]/95 shadow-md">
          <button
            type="button"
            data-testid="sound-pill"
            aria-pressed={sound.enabled}
            aria-label={label}
            onClick={sound.toggleEnabled}
            onPointerDown={() => {
              clearLongPress();
              longPressRef.current = window.setTimeout(() => {
                setSheetOpen(true);
                longPressRef.current = null;
              }, 450);
            }}
            onPointerUp={clearLongPress}
            onPointerLeave={clearLongPress}
            onPointerCancel={clearLongPress}
            className="inline-flex min-h-11 min-w-[44px] items-center gap-1 px-3 text-sm font-medium text-[#E8EDE3]"
          >
            <span aria-hidden="true">{sound.enabled ? "🔊" : "🔇"}</span>
            <span>{label}</span>
            <PlayingWaves active={sound.playing && sound.enabled} />
          </button>
          <button
            type="button"
            data-testid="sound-sheet-open"
            aria-label={t("sound.control.options")}
            onClick={() => setSheetOpen(true)}
            className="inline-flex min-h-11 min-w-[44px] items-center justify-center border-s border-[#2D3A2E] px-2 text-[#A3B197]"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}

      {sheetOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-4 sm:items-center"
          data-testid="sound-sheet"
          onClick={() => setSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("sound.sheet.title")}
            className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-[#2D3A2E] bg-[#222822] p-5 text-start"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="font-heading text-lg text-[#E8EDE3]">{t("sound.sheet.title")}</h2>
            <div className="space-y-2">
              {NATURE_SOUNDS.map((item) => {
                const active = sound.pref.soundId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`sound-choice-${item.id}`}
                    aria-pressed={active}
                    onClick={() => sound.setSoundId(item.id as NatureSoundId)}
                    className="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-start text-sm"
                    style={{
                      borderColor: active ? "#8FA680" : "#2D3A2E",
                      background: "#1E241E",
                      color: "#E8EDE3",
                    }}
                  >
                    <span>{t(item.nameKey)}</span>
                    <span className="text-xs text-[#7A8A72]">
                      {item.bundled ? t("nature.picker.offline") : t("nature.picker.download")}
                    </span>
                  </button>
                );
              })}
            </div>
            <label className="block text-sm text-[#C8D5B9]">
              {t("sound.sheet.volume")}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                dir="ltr"
                value={sound.pref.volume}
                aria-label={t("sound.sheet.volume")}
                data-testid="sound-volume"
                className="mt-1 w-full"
                onChange={(event) => sound.setVolume(Number(event.target.value))}
              />
            </label>
            {showTimer && (
              <div>
                <p className="text-sm text-[#C8D5B9]">{t("nature.picker.timer")}</p>
                <div className="mt-2 flex flex-wrap gap-2" data-testid="sound-timer">
                  <button
                    type="button"
                    onClick={() => sound.setTimer("session")}
                    className="rounded-full border px-3 py-1 text-xs"
                    style={{ borderColor: sound.pref.timer === "session" ? "#8FA680" : "#2D3A2E", color: "#C8D5B9" }}
                  >
                    {t("nature.picker.timer.session")}
                  </button>
                  {NATURE_TIMER_CHOICES.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      dir="ltr"
                      className="rounded-full border px-3 py-1 text-xs ltr-nums"
                      style={{ borderColor: sound.pref.timer === minutes ? "#8FA680" : "#2D3A2E", color: "#C8D5B9" }}
                      onClick={() => sound.setTimer(minutes)}
                    >
                      {minutes}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="h-11 w-full rounded-xl border border-[#2D3A2E] text-sm text-[#7A8A72]"
            >
              {t("sound.sheet.close")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
