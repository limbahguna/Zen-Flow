export const NATURE_SOUND_IDS = [
  "rain",
  "heavy-rain",
  "thunder",
  "ocean",
  "river",
  "waterfall",
  "forest",
  "crickets",
  "wind",
  "campfire",
  "rainforest",
  "sawah",
] as const;

export type NatureSoundId = (typeof NATURE_SOUND_IDS)[number];

/** Starter beds we are willing to ship inside the app. Only files that exist are marked bundled. */
export const BUNDLED_SOUND_BUDGET = ["rain", "ocean", "forest", "campfire"] as const;

export interface NatureSound {
  id: NatureSoundId;
  nameKey: string;
  src: string;
  defaultVolume: number;
  bundled: boolean;
  creditId: string;
}

/**
 * Forest is the only real file in the repo today (recompressed from the old nature bed).
 * The other ids are lazy paths under /audio/nature/. They download on first play.
 */
export const NATURE_SOUNDS: readonly NatureSound[] = [
  { id: "forest", nameKey: "nature.sound.forest", src: "/audio/nature/forest.ogg", defaultVolume: 0.7, bundled: true, creditId: "forest" },
  { id: "rain", nameKey: "nature.sound.rain", src: "/audio/nature/rain.ogg", defaultVolume: 0.65, bundled: false, creditId: "rain" },
  { id: "ocean", nameKey: "nature.sound.ocean", src: "/audio/nature/ocean.ogg", defaultVolume: 0.65, bundled: false, creditId: "ocean" },
  { id: "campfire", nameKey: "nature.sound.campfire", src: "/audio/nature/campfire.ogg", defaultVolume: 0.55, bundled: false, creditId: "campfire" },
  { id: "heavy-rain", nameKey: "nature.sound.heavyRain", src: "/audio/nature/heavy-rain.ogg", defaultVolume: 0.6, bundled: false, creditId: "heavy-rain" },
  { id: "thunder", nameKey: "nature.sound.thunder", src: "/audio/nature/thunder.ogg", defaultVolume: 0.45, bundled: false, creditId: "thunder" },
  { id: "river", nameKey: "nature.sound.river", src: "/audio/nature/river.ogg", defaultVolume: 0.6, bundled: false, creditId: "river" },
  { id: "waterfall", nameKey: "nature.sound.waterfall", src: "/audio/nature/waterfall.ogg", defaultVolume: 0.55, bundled: false, creditId: "waterfall" },
  { id: "crickets", nameKey: "nature.sound.crickets", src: "/audio/nature/crickets.ogg", defaultVolume: 0.45, bundled: false, creditId: "crickets" },
  { id: "wind", nameKey: "nature.sound.wind", src: "/audio/nature/wind.ogg", defaultVolume: 0.5, bundled: false, creditId: "wind" },
  { id: "rainforest", nameKey: "nature.sound.rainforest", src: "/audio/nature/rainforest.ogg", defaultVolume: 0.55, bundled: false, creditId: "rainforest" },
  { id: "sawah", nameKey: "nature.sound.sawah", src: "/audio/nature/sawah.ogg", defaultVolume: 0.5, bundled: false, creditId: "sawah" },
];

export const MAX_NATURE_LAYERS = 3;
export const NATURE_MIX_STORAGE_KEY = "kindease_nature_mix";
export const NATURE_CACHE_NAME = "kindease-nature-v1";
export const NATURE_TIMER_CHOICES = [15, 30, 45, 60, 90] as const;
export type NatureTimerChoice = (typeof NATURE_TIMER_CHOICES)[number] | "session";

export function natureSoundById(id: string): NatureSound | undefined {
  return NATURE_SOUNDS.find((sound) => sound.id === id);
}

export function isNatureSoundId(id: string): id is NatureSoundId {
  return (NATURE_SOUND_IDS as readonly string[]).includes(id);
}
