import { useCallback, useEffect, useRef, useState } from "react";
import {
  fadeMasterAmbient,
  fadeOutAmbient,
  getAmbientSnapshot,
  pauseAmbient,
  playAmbient,
  releaseAmbient,
  resumeAmbient,
  setAmbientSolo,
  setAmbientTimer,
  stopAmbient,
  subscribeAmbient,
} from "@/lib/ambientAudio";
import { natureSoundById, type NatureSoundId, type NatureTimerChoice } from "@/lib/natureSounds";
import {
  loadSoundPrefs,
  modeMasterVolume,
  shouldShowSleepInvite,
  snoozeSleepInvite,
  updateModePref,
  type ModeSoundPref,
  type SoundMode,
  type SoundPrefs,
} from "@/lib/soundPrefs";

export interface ModeSoundApi {
  mode: SoundMode;
  pref: ModeSoundPref;
  prefs: SoundPrefs;
  playing: boolean;
  blocked: boolean;
  showInvite: boolean;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  setSoundId: (id: NatureSoundId) => void;
  setVolume: (volume: number) => void;
  setTimer: (timer: NatureTimerChoice) => void;
  play: (options?: { master?: number; armTimer?: boolean }) => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  stop: () => void;
  fadeOut: (ms?: number) => void;
  fadeMasterTo: (value: number, ms?: number) => void;
  acceptInvite: () => void;
  dismissInvite: () => void;
  /** Start sound on the first user gesture if this mode was previously enabled. */
  armGestureStart: (root?: HTMLElement | null) => () => void;
}

async function ensureSolo(pref: ModeSoundPref): Promise<NatureSoundId> {
  let id = pref.soundId;
  if (!natureSoundById(id)) id = "forest";
  if (pref.soundId === "rain" && !natureSoundById("rain")?.bundled) {
    // Prefer rain; ocean then forest if the lazy file is missing at decode time.
    id = "rain";
  }
  await setAmbientSolo(id, pref.volume);
  return id;
}

export function useModeSound(mode: SoundMode): ModeSoundApi {
  const [prefs, setPrefs] = useState<SoundPrefs>(() => loadSoundPrefs());
  const [playing, setPlaying] = useState(() => getAmbientSnapshot().playing && getAmbientSnapshot().owner === mode);
  const [blocked, setBlocked] = useState(() => getAmbientSnapshot().blocked);
  const pref = prefs[mode];
  const prefRef = useRef(pref);
  prefRef.current = pref;

  useEffect(() => subscribeAmbient((snapshot) => {
    setPlaying(snapshot.playing && snapshot.owner === mode);
    setBlocked(snapshot.blocked);
  }), [mode]);

  useEffect(() => () => releaseAmbient(mode), [mode]);

  const play = useCallback(async (options?: { master?: number; armTimer?: boolean }) => {
    const current = prefRef.current;
    if (!current.enabled && options?.master !== 0) return;
    setAmbientTimer(mode, current.timer);
    await ensureSolo(current);
    const master = options?.master ?? modeMasterVolume(mode, current.volume);
    await playAmbient(mode, { master, armTimer: options?.armTimer });
  }, [mode]);

  const setEnabled = useCallback((enabled: boolean) => {
    setPrefs((current) => updateModePref(current, mode, { enabled }));
    if (!enabled) {
      fadeOutAmbient(600);
    }
  }, [mode]);

  const toggleEnabled = useCallback(() => {
    setPrefs((current) => {
      const nextEnabled = !current[mode].enabled;
      const next = updateModePref(current, mode, { enabled: nextEnabled });
      if (!nextEnabled) fadeOutAmbient(600);
      else void (async () => {
        prefRef.current = next[mode];
        setAmbientTimer(mode, next[mode].timer);
        await ensureSolo(next[mode]);
        await playAmbient(mode, { master: modeMasterVolume(mode, next[mode].volume) });
      })();
      return next;
    });
  }, [mode]);

  const setSoundId = useCallback((soundId: NatureSoundId) => {
    setPrefs((current) => {
      const next = updateModePref(current, mode, { soundId });
      prefRef.current = next[mode];
      void setAmbientSolo(soundId, next[mode].volume);
      return next;
    });
  }, [mode]);

  const setVolume = useCallback((volume: number) => {
    setPrefs((current) => {
      const next = updateModePref(current, mode, { volume });
      prefRef.current = next[mode];
      void setAmbientSolo(next[mode].soundId, volume);
      fadeMasterAmbient(modeMasterVolume(mode, volume), 200);
      return next;
    });
  }, [mode]);

  const setTimer = useCallback((timer: NatureTimerChoice) => {
    setPrefs((current) => {
      const next = updateModePref(current, mode, { timer });
      setAmbientTimer(mode, timer);
      return next;
    });
  }, [mode]);

  const acceptInvite = useCallback(() => {
    setPrefs((current) => {
      const next = updateModePref(current, mode, { enabled: true });
      prefRef.current = next[mode];
      void (async () => {
        setAmbientTimer(mode, next[mode].timer);
        await ensureSolo(next[mode]);
        await playAmbient(mode, { master: modeMasterVolume(mode, next[mode].volume) });
      })();
      return next;
    });
  }, [mode]);

  const dismissInvite = useCallback(() => {
    setPrefs((current) => snoozeSleepInvite(current));
  }, []);

  const armGestureStart = useCallback((root?: HTMLElement | null) => {
    if (!prefRef.current.enabled) return () => undefined;
    let started = false;
    const target = root ?? document;
    const onGesture = () => {
      if (started) return;
      started = true;
      void play();
      target.removeEventListener("pointerdown", onGesture);
      target.removeEventListener("keydown", onGesture);
      target.removeEventListener("focusin", onGesture);
    };
    target.addEventListener("pointerdown", onGesture);
    target.addEventListener("keydown", onGesture);
    target.addEventListener("focusin", onGesture);
    return () => {
      target.removeEventListener("pointerdown", onGesture);
      target.removeEventListener("keydown", onGesture);
      target.removeEventListener("focusin", onGesture);
    };
  }, [play]);

  return {
    mode,
    pref,
    prefs,
    playing,
    blocked,
    showInvite: mode === "sleep" && shouldShowSleepInvite(prefs),
    enabled: pref.enabled,
    setEnabled,
    toggleEnabled,
    setSoundId,
    setVolume,
    setTimer,
    play,
    pause: pauseAmbient,
    resume: resumeAmbient,
    stop: stopAmbient,
    fadeOut: fadeOutAmbient,
    fadeMasterTo: fadeMasterAmbient,
    acceptInvite,
    dismissInvite,
    armGestureStart,
  };
}
