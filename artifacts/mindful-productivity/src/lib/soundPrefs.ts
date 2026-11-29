import {
  NATURE_MIX_STORAGE_KEY,
  isNatureSoundId,
  type NatureSoundId,
  type NatureTimerChoice,
} from "./natureSounds";
import { clampVolume, type AmbientOwner } from "./natureMix";

export const SOUND_PREFS_KEY = "kindease_sound_prefs";
export const SOUND_INVITE_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export type SoundMode = AmbientOwner;

export interface ModeSoundPref {
  enabled: boolean;
  soundId: NatureSoundId;
  volume: number;
  timer: NatureTimerChoice;
}

export interface SoundPrefs {
  sleep: ModeSoundPref;
  focus: ModeSoundPref;
  breathing: ModeSoundPref;
  sleepInviteSnoozeUntil: number | null;
}

export const DEFAULT_MODE_SOUND: Record<SoundMode, ModeSoundPref> = {
  sleep: { enabled: false, soundId: "rain", volume: 0.55, timer: 45 },
  focus: { enabled: true, soundId: "forest", volume: 0.7, timer: "session" },
  breathing: { enabled: true, soundId: "forest", volume: 0.4, timer: "session" },
};

export const DEFAULT_SOUND_PREFS: SoundPrefs = {
  sleep: { ...DEFAULT_MODE_SOUND.sleep },
  focus: { ...DEFAULT_MODE_SOUND.focus },
  breathing: { ...DEFAULT_MODE_SOUND.breathing },
  sleepInviteSnoozeUntil: null,
};

function parseTimer(value: unknown, fallback: NatureTimerChoice): NatureTimerChoice {
  if (value === "session" || value === 15 || value === 30 || value === 45 || value === 60 || value === 90) {
    return value;
  }
  return fallback;
}

function parseMode(raw: Partial<ModeSoundPref> | undefined, fallback: ModeSoundPref): ModeSoundPref {
  const soundId = raw?.soundId && isNatureSoundId(raw.soundId) ? raw.soundId : fallback.soundId;
  return {
    enabled: typeof raw?.enabled === "boolean" ? raw.enabled : fallback.enabled,
    soundId,
    volume: clampVolume(typeof raw?.volume === "number" ? raw.volume : fallback.volume),
    timer: parseTimer(raw?.timer, fallback.timer),
  };
}

/** Prefer rain for sleep; if that bed is missing at play time the engine falls back to ocean then forest. */
export function resolveSleepSoundId(preferred: NatureSoundId): NatureSoundId {
  if (preferred === "rain" || preferred === "ocean" || preferred === "forest") return preferred;
  return "rain";
}

export function migrateFromNatureMix(): Partial<SoundPrefs> | null {
  try {
    const raw = localStorage.getItem(NATURE_MIX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      layers?: Array<{ id?: string; volume?: number }>;
      timers?: Partial<Record<SoundMode, NatureTimerChoice>>;
    };
    const layer = parsed.layers?.find((item) => item?.id && isNatureSoundId(item.id));
    const soundId = layer && isNatureSoundId(String(layer.id)) ? (layer.id as NatureSoundId) : undefined;
    const volume = typeof layer?.volume === "number" ? clampVolume(layer.volume) : undefined;
    const patch: Partial<SoundPrefs> = {};
    for (const mode of ["sleep", "focus", "breathing"] as const) {
      patch[mode] = {
        ...DEFAULT_MODE_SOUND[mode],
        ...(soundId ? { soundId: mode === "sleep" ? resolveSleepSoundId(soundId) : soundId } : {}),
        ...(volume != null ? { volume: mode === "breathing" ? Math.min(volume, 0.4) : volume } : {}),
        timer: parseTimer(parsed.timers?.[mode], DEFAULT_MODE_SOUND[mode].timer),
        enabled: mode === "sleep" ? false : true,
      };
    }
    return patch;
  } catch {
    return null;
  }
}

export function loadSoundPrefs(): SoundPrefs {
  try {
    const raw = localStorage.getItem(SOUND_PREFS_KEY);
    if (!raw) {
      const migrated = migrateFromNatureMix();
      if (!migrated) return { ...DEFAULT_SOUND_PREFS, sleep: { ...DEFAULT_MODE_SOUND.sleep }, focus: { ...DEFAULT_MODE_SOUND.focus }, breathing: { ...DEFAULT_MODE_SOUND.breathing } };
      const next: SoundPrefs = {
        sleep: parseMode(migrated.sleep, DEFAULT_MODE_SOUND.sleep),
        focus: parseMode(migrated.focus, DEFAULT_MODE_SOUND.focus),
        breathing: parseMode(migrated.breathing, DEFAULT_MODE_SOUND.breathing),
        sleepInviteSnoozeUntil: null,
      };
      saveSoundPrefs(next);
      return next;
    }
    const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
    return {
      sleep: parseMode(parsed.sleep, DEFAULT_MODE_SOUND.sleep),
      focus: parseMode(parsed.focus, DEFAULT_MODE_SOUND.focus),
      breathing: parseMode(parsed.breathing, DEFAULT_MODE_SOUND.breathing),
      sleepInviteSnoozeUntil: typeof parsed.sleepInviteSnoozeUntil === "number" ? parsed.sleepInviteSnoozeUntil : null,
    };
  } catch {
    return {
      sleep: { ...DEFAULT_MODE_SOUND.sleep },
      focus: { ...DEFAULT_MODE_SOUND.focus },
      breathing: { ...DEFAULT_MODE_SOUND.breathing },
      sleepInviteSnoozeUntil: null,
    };
  }
}

export function saveSoundPrefs(prefs: SoundPrefs): void {
  try {
    localStorage.setItem(SOUND_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode can refuse storage.
  }
}

export function updateModePref(prefs: SoundPrefs, mode: SoundMode, patch: Partial<ModeSoundPref>): SoundPrefs {
  const next = {
    ...prefs,
    [mode]: parseMode({ ...prefs[mode], ...patch }, DEFAULT_MODE_SOUND[mode]),
  };
  saveSoundPrefs(next);
  return next;
}

export function snoozeSleepInvite(prefs: SoundPrefs, now = Date.now()): SoundPrefs {
  const next = { ...prefs, sleepInviteSnoozeUntil: now + SOUND_INVITE_SNOOZE_MS };
  saveSoundPrefs(next);
  return next;
}

export function shouldShowSleepInvite(prefs: SoundPrefs, now = Date.now()): boolean {
  if (prefs.sleep.enabled) return false;
  if (prefs.sleepInviteSnoozeUntil != null && prefs.sleepInviteSnoozeUntil > now) return false;
  return true;
}

export function modeMasterVolume(mode: SoundMode, volume: number): number {
  if (mode === "breathing") return Math.min(0.4, volume);
  if (mode === "sleep") return Math.min(0.55, Math.max(0.12, volume));
  return Math.min(0.7, volume);
}
