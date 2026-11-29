import {
  NATURE_CACHE_NAME,
  natureSoundById,
  type NatureSound,
  type NatureSoundId,
  type NatureTimerChoice,
} from "./natureSounds";
import {
  addNatureLayer,
  loadNatureMix,
  mixTimerDelayMs,
  removeNatureLayer,
  saveNatureMix,
  setNatureLayerVolume,
  setNatureTimer,
  type AmbientOwner,
  type NatureMixState,
} from "./natureMix";

type Listener = (snapshot: AmbientSnapshot) => void;

export interface AmbientSnapshot {
  owner: AmbientOwner | null;
  mix: NatureMixState;
  playing: boolean;
  muted: boolean;
  master: number;
  blocked: boolean;
  error: string | null;
  layerLimit: boolean;
  cached: NatureSoundId[];
}

interface LiveLayer {
  id: NatureSoundId;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const listeners = new Set<Listener>();

let mix: NatureMixState = loadNatureMix();
let owner: AmbientOwner | null = null;
let playing = false;
let muted = false;
let masterTarget = 0.4;
let blocked = false;
let error: string | null = null;
let layerLimit = false;
let cached: NatureSoundId[] = [];
let context: AudioContext | null = null;
let master: GainNode | null = null;
let live: LiveLayer[] = [];
let timerId: number | null = null;
let fadeTimer: number | null = null;
let speechHeld = false;
let wasPlayingBeforeSpeech = false;

function snapshot(): AmbientSnapshot {
  return { owner, mix, playing, muted, master: masterTarget, blocked, error, layerLimit, cached };
}

function emit(): void {
  const next = snapshot();
  listeners.forEach((listener) => listener(next));
}

export function subscribeAmbient(listener: Listener): () => void {
  listeners.add(listener);
  listener(snapshot());
  return () => listeners.delete(listener);
}

export function getAmbientSnapshot(): AmbientSnapshot {
  return snapshot();
}

function audioContext(): AudioContext | null {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!context || context.state === "closed") {
    context = new Ctx();
    master = context.createGain();
    master.gain.value = muted ? 0 : masterTarget;
    master.connect(context.destination);
    live = [];
  }
  return context;
}

async function readBytes(sound: NatureSound): Promise<ArrayBuffer> {
  if (!sound.bundled && typeof caches !== "undefined") {
    const cache = await caches.open(NATURE_CACHE_NAME);
    const hit = await cache.match(sound.src);
    if (hit) {
      cached = [...new Set([...cached, sound.id])];
      return hit.arrayBuffer();
    }
    const response = await fetch(sound.src);
    if (!response.ok) throw new Error("download");
    await cache.put(sound.src, response.clone());
    cached = [...new Set([...cached, sound.id])];
    return response.arrayBuffer();
  }
  const response = await fetch(sound.src);
  if (!response.ok) throw new Error("download");
  if (sound.bundled) cached = [...new Set([...cached, sound.id])];
  return response.arrayBuffer();
}

async function decode(sound: NatureSound): Promise<AudioBuffer> {
  const ctx = audioContext();
  if (!ctx) throw new Error("unsupported");
  try {
    const bytes = await readBytes(sound);
    return await ctx.decodeAudioData(bytes.slice(0));
  } catch (cause) {
    if (sound.id === "forest") throw cause;
    error = "download";
    const fallback = natureSoundById("forest");
    if (!fallback) throw cause;
    const bytes = await readBytes(fallback);
    return ctx.decodeAudioData(bytes.slice(0));
  }
}

function stopLive(id?: NatureSoundId): void {
  live = live.filter((layer) => {
    if (id && layer.id !== id) return true;
    try {
      layer.source.stop();
      layer.source.disconnect();
      layer.gain.disconnect();
    } catch {
      // Already stopped.
    }
    return false;
  });
}

async function startLayer(id: NatureSoundId): Promise<void> {
  const sound = natureSoundById(id);
  const ctx = audioContext();
  if (!sound || !ctx || !master) return;
  if (live.some((layer) => layer.id === id)) return;
  const buffer = await decode(sound);
  if (!playing || !master || !context) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = context.createGain();
  const layer = mix.layers.find((item) => item.id === id);
  gain.gain.value = layer?.volume ?? sound.defaultVolume;
  source.connect(gain);
  gain.connect(master);
  source.start();
  live.push({ id, source, gain });
}

function applyMaster(value: number, fadeMs = 0): void {
  masterTarget = value;
  if (!master || !context) return;
  const gain = master.gain;
  const now = context.currentTime;
  gain.cancelScheduledValues(now);
  if (muted) {
    gain.setValueAtTime(0, now);
    return;
  }
  if (fadeMs <= 0) {
    gain.setValueAtTime(value, now);
    return;
  }
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(value, now + fadeMs / 1000);
}

function clearTimer(): void {
  if (timerId != null) window.clearTimeout(timerId);
  timerId = null;
}

function armTimer(surface: AmbientOwner): void {
  clearTimer();
  const delay = mixTimerDelayMs(mix.timers[surface]);
  if (delay == null || !playing) return;
  timerId = window.setTimeout(() => {
    fadeOutAmbient(1400);
  }, delay);
}

function updateMediaSession(): void {
  const session = navigator.mediaSession;
  if (!session) return;
  const names = mix.layers.map((layer) => natureSoundById(layer.id)?.id ?? layer.id).join(", ");
  try {
    session.metadata = new MediaMetadata({ title: names || "KindEase", artist: "KindEase" });
    session.setActionHandler("play", () => {
      void resumeAmbient();
    });
    session.setActionHandler("pause", () => {
      pauseAmbient();
    });
  } catch {
    // Some WebViews expose mediaSession without MediaMetadata.
  }
}

export async function playAmbient(surface: AmbientOwner, options?: { master?: number; armTimer?: boolean }): Promise<void> {
  if (owner && owner !== surface) stopAmbient();
  owner = surface;
  playing = true;
  blocked = false;
  error = null;
  speechHeld = false;
  const ctx = audioContext();
  if (!ctx) {
    blocked = true;
    playing = false;
    emit();
    return;
  }
  applyMaster(options?.master ?? masterTarget, 700);
  try {
    await ctx.resume();
    if (mix.layers.length === 0) {
      const next = addNatureLayer(mix, "forest");
      mix = next.state;
    }
    await Promise.all(mix.layers.map((layer) => startLayer(layer.id)));
    if (options?.armTimer !== false) armTimer(surface);
    updateMediaSession();
  } catch {
    blocked = true;
    error = error ?? "play";
  }
  saveNatureMix(mix);
  emit();
}

export function pauseAmbient(): void {
  playing = false;
  clearTimer();
  void context?.suspend().catch(() => undefined);
  emit();
}

export async function resumeAmbient(): Promise<void> {
  if (!context) {
    if (owner) await playAmbient(owner, { master: masterTarget });
    return;
  }
  playing = true;
  blocked = false;
  try {
    await context.resume();
    if (owner && mixTimerDelayMs(mix.timers[owner]) != null) armTimer(owner);
  } catch {
    blocked = true;
  }
  emit();
}

export function fadeMasterAmbient(value: number, fadeMs = 800): void {
  applyMaster(value, fadeMs);
  emit();
}

export function fadeOutAmbient(fadeMs = 800): void {
  applyMaster(0, fadeMs);
  if (fadeTimer != null) window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => stopAmbient(), fadeMs + 40);
}

export function stopAmbient(): void {
  clearTimer();
  if (fadeTimer != null) window.clearTimeout(fadeTimer);
  fadeTimer = null;
  stopLive();
  playing = false;
  speechHeld = false;
  wasPlayingBeforeSpeech = false;
  try {
    void context?.close();
  } catch {
    // Closing a closed context is fine.
  }
  context = null;
  master = null;
  owner = null;
  try {
    navigator.mediaSession?.setActionHandler?.("play", null);
    navigator.mediaSession?.setActionHandler?.("pause", null);
  } catch {
    // Ignore WebViews that reject null handlers.
  }
  emit();
}

export function releaseAmbient(surface: AmbientOwner): void {
  if (owner === surface || owner == null) stopAmbient();
}

export function setAmbientMuted(next: boolean): void {
  muted = next;
  applyMaster(masterTarget, 0);
  emit();
}

/** Replace the mix with one bed at a given volume. Used by the unified SoundControl. */
export async function setAmbientSolo(id: NatureSoundId, volume: number): Promise<void> {
  const previous = mix.layers.map((layer) => layer.id);
  mix = { ...mix, layers: [{ id, volume: Math.min(1, Math.max(0, volume)) }] };
  for (const oldId of previous) {
    if (oldId !== id) stopLive(oldId);
  }
  const existing = live.find((layer) => layer.id === id);
  if (existing) existing.gain.gain.value = mix.layers[0]!.volume;
  else if (playing) await startLayer(id);
  saveNatureMix(mix);
  updateMediaSession();
  emit();
}

export async function toggleAmbientLayer(id: NatureSoundId): Promise<void> {
  layerLimit = false;
  if (mix.layers.some((layer) => layer.id === id)) {
    mix = removeNatureLayer(mix, id);
    stopLive(id);
  } else {
    const result = addNatureLayer(mix, id);
    if (!result.added && !mix.layers.some((layer) => layer.id === id)) {
      layerLimit = true;
      emit();
      return;
    }
    mix = result.state;
    if (playing) {
      try {
        await startLayer(id);
      } catch {
        error = "download";
      }
    }
  }
  saveNatureMix(mix);
  updateMediaSession();
  emit();
}

export function setAmbientVolume(id: NatureSoundId, volume: number): void {
  mix = setNatureLayerVolume(mix, id, volume);
  const layer = live.find((item) => item.id === id);
  if (layer) layer.gain.gain.value = mix.layers.find((item) => item.id === id)?.volume ?? volume;
  saveNatureMix(mix);
  emit();
}

export function setAmbientTimer(surface: AmbientOwner, timer: NatureTimerChoice): void {
  mix = setNatureTimer(mix, surface, timer);
  saveNatureMix(mix);
  if (playing && owner === surface) armTimer(surface);
  emit();
}

export function pauseAmbientForSpeech(): void {
  if (!playing || speechHeld) return;
  wasPlayingBeforeSpeech = true;
  speechHeld = true;
  pauseAmbient();
}

export function resumeAmbientAfterSpeech(): void {
  if (!wasPlayingBeforeSpeech) return;
  wasPlayingBeforeSpeech = false;
  speechHeld = false;
  void resumeAmbient();
}

export function resetAmbientForTests(): void {
  stopAmbient();
  mix = loadNatureMix();
  muted = false;
  blocked = false;
  error = null;
  layerLimit = false;
  cached = [];
  masterTarget = 0.4;
  emit();
}
