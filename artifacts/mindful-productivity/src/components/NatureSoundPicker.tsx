import { useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { NATURE_SOUNDS, NATURE_TIMER_CHOICES, type NatureSoundId, type NatureTimerChoice } from "@/lib/natureSounds";
import type { NatureLayer } from "@/lib/natureMix";

export function NatureSoundPicker({
  open,
  onClose,
  layers,
  timer,
  playing,
  showTransport,
  layerLimit,
  error,
  cached,
  onToggle,
  onVolume,
  onTimer,
  onPlay,
  onPause,
}: {
  open: boolean;
  onClose: () => void;
  layers: NatureLayer[];
  timer: NatureTimerChoice;
  playing: boolean;
  showTransport?: boolean;
  layerLimit: boolean;
  error: string | null;
  cached: NatureSoundId[];
  onToggle: (id: NatureSoundId) => void;
  onVolume: (id: NatureSoundId, volume: number) => void;
  onTimer: (timer: NatureTimerChoice) => void;
  onPlay: () => void;
  onPause: () => void;
}) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const ordered = [...NATURE_SOUNDS].sort((a, b) => Number(b.bundled) - Number(a.bundled));

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-4 sm:items-center" data-testid="nature-picker" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("nature.picker.title")}
        className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-[#2D3A2E] bg-[#222822] p-5 text-start"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="font-heading text-lg text-[#E8EDE3]">{t("nature.picker.title")}</h2>
        <div className="space-y-2">
          {ordered.map((sound) => {
            const active = layers.some((layer) => layer.id === sound.id);
            const offline = sound.bundled || cached.includes(sound.id);
            return (
              <button
                key={sound.id}
                type="button"
                data-testid={`nature-sound-${sound.id}`}
                aria-pressed={active}
                onClick={() => onToggle(sound.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-start"
                style={{ borderColor: active ? "#8FA680" : "#2D3A2E", background: "#1E241E", color: "#E8EDE3" }}
              >
                <span>{t(sound.nameKey)}</span>
                <span className="text-xs text-[#7A8A72]">{offline ? t("nature.picker.offline") : t("nature.picker.download")}</span>
              </button>
            );
          })}
        </div>
        {layerLimit && <p className="text-sm text-[#C6A15B]">{t("nature.picker.max")}</p>}
        {error && <p className="text-sm text-[#D4806A]" role="alert">{t("nature.picker.error")}</p>}
        <div className="space-y-3">
          {layers.map((layer) => {
            const sound = NATURE_SOUNDS.find((item) => item.id === layer.id);
            return (
              <label key={layer.id} className="block text-sm text-[#C8D5B9]" data-testid={`nature-volume-${layer.id}`}>
                {sound ? t(sound.nameKey) : layer.id}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  dir="ltr"
                  value={layer.volume}
                  aria-label={sound ? t(sound.nameKey) : layer.id}
                  className="mt-1 w-full"
                  onChange={(event) => onVolume(layer.id, Number(event.target.value))}
                />
              </label>
            );
          })}
        </div>
        <div>
          <p className="text-sm text-[#C8D5B9]">{t("nature.picker.timer")}</p>
          <div className="mt-2 flex flex-wrap gap-2" data-testid="nature-timer">
            <button type="button" onClick={() => onTimer("session")} className="rounded-full border px-3 py-1 text-xs" style={{ borderColor: timer === "session" ? "#8FA680" : "#2D3A2E", color: "#C8D5B9" }}>
              {t("nature.picker.timer.session")}
            </button>
            {NATURE_TIMER_CHOICES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                dir="ltr"
                className="rounded-full border px-3 py-1 text-xs ltr-nums"
                style={{ borderColor: timer === minutes ? "#8FA680" : "#2D3A2E", color: "#C8D5B9" }}
                onClick={() => onTimer(minutes)}
              >
                {minutes}
              </button>
            ))}
          </div>
        </div>
        {showTransport !== false && (
          <button
            type="button"
            data-testid="nature-transport"
            onClick={playing ? onPause : onPlay}
            className="h-11 w-full rounded-xl bg-[#C8D5B9] text-sm font-bold text-[#0F120F]"
          >
            {playing ? t("nature.picker.pause") : t("nature.picker.play")}
          </button>
        )}
      </div>
    </div>
  );
}
