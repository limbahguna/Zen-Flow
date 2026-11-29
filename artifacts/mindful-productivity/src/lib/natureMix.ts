import {
  MAX_NATURE_LAYERS,
  NATURE_MIX_STORAGE_KEY,
  type NatureSoundId,
  type NatureTimerChoice,
  isNatureSoundId,
  natureSoundById,
} from "./natureSounds";

export type AmbientOwner = "focus" | "breathing" | "sleep";

export interface NatureLayer {
  id: NatureSoundId;
  volume: number;
}

export interface NatureMixState {
  layers: NatureLayer[];
  timers: Record<AmbientOwner, NatureTimerChoice>;
}

export const DEFAULT_NATURE_MIX: NatureMixState = {
  layers: [{ id: "forest", volume: 0.7 }],
  timers: { focus: "session", breathing: "session", sleep: 45 },
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function mixTimerDelayMs(choice: NatureTimerChoice): number | null {
  return choice === "session" ? null : choice * 60_000;
}

export function addNatureLayer(state: NatureMixState, id: NatureSoundId): { state: NatureMixState; added: boolean } {
  if (state.layers.some((layer) => layer.id === id)) return { state, added: false };
  if (state.layers.length >= MAX_NATURE_LAYERS) return { state, added: false };
  const sound = natureSoundById(id);
  return {
    state: {
      ...state,
      layers: [...state.layers, { id, volume: sound?.defaultVolume ?? 0.6 }],
    },
    added: true,
  };
}

export function removeNatureLayer(state: NatureMixState, id: NatureSoundId): NatureMixState {
  return { ...state, layers: state.layers.filter((layer) => layer.id !== id) };
}

export function setNatureLayerVolume(state: NatureMixState, id: NatureSoundId, volume: number): NatureMixState {
  return {
    ...state,
    layers: state.layers.map((layer) => (layer.id === id ? { ...layer, volume: clampVolume(volume) } : layer)),
  };
}

export function setNatureTimer(state: NatureMixState, owner: AmbientOwner, timer: NatureTimerChoice): NatureMixState {
  return { ...state, timers: { ...state.timers, [owner]: timer } };
}

export function loadNatureMix(): NatureMixState {
  try {
    const raw = localStorage.getItem(NATURE_MIX_STORAGE_KEY);
    if (!raw) return DEFAULT_NATURE_MIX;
    const parsed = JSON.parse(raw) as Partial<NatureMixState>;
    const layers = Array.isArray(parsed.layers)
      ? parsed.layers
          .filter((layer): layer is NatureLayer => Boolean(layer) && isNatureSoundId(String(layer.id)))
          .slice(0, MAX_NATURE_LAYERS)
          .map((layer) => ({ id: layer.id, volume: clampVolume(layer.volume) }))
      : DEFAULT_NATURE_MIX.layers;
    const timers = { ...DEFAULT_NATURE_MIX.timers };
    for (const owner of ["focus", "breathing", "sleep"] as const) {
      const value = parsed.timers?.[owner];
      if (value === "session" || value === 15 || value === 30 || value === 45 || value === 60 || value === 90) {
        timers[owner] = value;
      }
    }
    return { layers: layers.length > 0 ? layers : DEFAULT_NATURE_MIX.layers, timers };
  } catch {
    return DEFAULT_NATURE_MIX;
  }
}

export function saveNatureMix(state: NatureMixState): void {
  try {
    localStorage.setItem(NATURE_MIX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode can refuse storage. The mix still plays for this visit.
  }
}
