# KindEase nature audio credits

Do not invent a license. A row belongs here only when the file and its license have both been checked.

## Files in this repo

| Filename / id | Title | Author | Source URL | License | Retrieved | Changes |
|---|---|---|---|---|---|---|
| `public/audio/nature.mp3` (`forest`) | Existing KindEase nature bed | Not recorded in the repository | Not recorded in the repository | **Not documented. Do not label this CC0.** | File already in the tree (dated 2026-09-16). Checked again 2026-11-29. | None. It is still the original ~6.5 MB, 256 kbps MP3. ffmpeg was not available in this environment, so it was not trimmed or recompressed. |

No other nature beds were downloaded. Rain, ocean, campfire, and the lazy ids are catalog entries only until a licensed file is added.

## How to add a bed

1. On [Freesound](https://freesound.org), filter **CC0** only. Do not use CC-BY, CC Sampling+, or “attribution required” files unless you also add the attribution in the app and in this table.
2. Search ideas: `light rain loop`, `ocean waves loop`, `campfire crackle loop`, `river loop`, `waterfall loop`, `crickets night loop`, `wind loop`, `tropical rainforest ambience`, `rice field ambience nature` (no gamelan, no music, no voice).
3. Prefer a 60–120 second loop. Trim and fade the ends so the join is quiet.
4. Encode mono (rain, fire) or stereo (ocean, forest) as Ogg Opus or Ogg Vorbis, about 64–96 kbps.
5. Save as `artifacts/mindful-productivity/public/audio/nature/<id>.ogg`. Ids: `rain`, `heavy-rain`, `thunder`, `ocean`, `river`, `waterfall`, `forest`, `crickets`, `wind`, `campfire`, `rainforest`, `sawah`.
6. If the file should work with no network, set `bundled: true` for that id in `src/lib/natureSounds.ts`. Keep bundled audio around 2–3 MB total. Otherwise leave `bundled: false`; the app downloads it on first play and caches it.
7. Add a row to the table above with the real author, the file page URL, `CC0 1.0` and `https://creativecommons.org/publicdomain/zero/1.0/`, the date, and what you changed.
8. Pixabay’s license is not CC0. If you use it, copy the Pixabay License terms and the source URL exactly, and do not write CC0.
