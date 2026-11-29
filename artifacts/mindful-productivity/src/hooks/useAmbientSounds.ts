import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { natureSoundById } from "@/lib/natureSounds";
import {
  fadeMasterAmbient,
  fadeOutAmbient,
  getAmbientSnapshot,
  pauseAmbient,
  playAmbient,
  releaseAmbient,
  resumeAmbient,
  setAmbientMuted,
  setAmbientTimer,
  setAmbientVolume,
  stopAmbient,
  subscribeAmbient,
  toggleAmbientLayer,
  type AmbientSnapshot,
} from "@/lib/ambientAudio";
import type { AmbientOwner } from "@/lib/natureMix";
import type { NatureSoundId, NatureTimerChoice } from "@/lib/natureSounds";

export function useAmbientSounds(owner: AmbientOwner) {
  const { t } = useLanguage();
  const [snapshot, setSnapshot] = useState<AmbientSnapshot>(() => getAmbientSnapshot());

  useEffect(() => subscribeAmbient(setSnapshot), []);
  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !snapshot.playing || typeof MediaMetadata === "undefined") return;
    const title = snapshot.mix.layers
      .map((layer) => {
        const sound = natureSoundById(layer.id);
        return sound ? t(sound.nameKey) : layer.id;
      })
      .join(", ");
    try {
      session.metadata = new MediaMetadata({ title: title || "KindEase", artist: "KindEase" });
    } catch {
      // The WebView can expose mediaSession without a working MediaMetadata.
    }
  }, [snapshot.playing, snapshot.mix, t]);
  useEffect(() => () => releaseAmbient(owner), [owner]);

  const play = useCallback((options?: { master?: number; armTimer?: boolean }) => playAmbient(owner, options), [owner]);
  const setTimer = useCallback((timer: NatureTimerChoice) => setAmbientTimer(owner, timer), [owner]);

  return {
    ...snapshot,
    timer: snapshot.mix.timers[owner],
    play,
    pause: pauseAmbient,
    resume: resumeAmbient,
    stop: stopAmbient,
    fadeOut: fadeOutAmbient,
    fadeMasterTo: fadeMasterAmbient,
    setMuted: setAmbientMuted,
    toggleLayer: (id: NatureSoundId) => toggleAmbientLayer(id),
    setVolume: setAmbientVolume,
    setTimer,
  };
}
