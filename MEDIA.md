# Media and credits

Nightjar Salvage is an original game by nearbycoder. Its source code, tools and software documentation are available under the [MIT License](LICENSE).

## Reusing the media

To the extent rights apply, nearbycoder offers the original art, sound, story, captures, captions and trailer under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Credit nearbycoder, link to the license and identify changes. The license covers the original material in this repository. Third-party fonts retain their own licenses below.

One way to credit the game is

> [Nightjar Salvage](https://github.com/nearbycoder/nightjar-salvage) by nearbycoder, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Used without changes.

Please update the last sentence when making an adaptation.

## Art and motion

- The [original painting](art/cover-source.png) was created for this game with OpenAI ImageGen. See the [cover brief](art/cover-prompt.md). The [landscape cover](docs/media/cover.webp) is an optimized version of the full painting.
- The wordmark, Breaker Union badge, interface icons and spacecraft were drawn for Nightjar Salvage. The [shipyard](docs/play/paint.js) builds its own sprite atlas. The [orbital environments](tools/paint_space.py) and [broken ring](tools/paint_ring.py) were painted with code.
- The [five flight log stills](tools/stills.py) are uncropped in-game captures. The [42-second trailer](docs/media/trailer-720.mp4) cuts between real flights, the in-game module choice, an illustrated shortwave insert and the title. Its [English captions](docs/media/trailer.vtt) include the effects and dialogue.

## Music, radio and effects

OpenAI Sound generated original recordings from the [sound direction](art/sound-direction.md). Four distinct VoiceCaster presets perform fictional roles. The dialogue is synthetic. The recordings and game are self-contained. No speech service, generative model or account is required to play.

| Recording | Use |
| --- | --- |
| [Night Shift](docs/assets/sound/harbor.mp3) | Title, yard and 8.86 MHz |
| [Inside the Ring](docs/assets/sound/score.mp3) | First five sectors |
| [Carry the Light](docs/assets/sound/wake.mp3) | Blockade and Watchkeeper |
| One Last Job | Original score in the trailer |
| [Shortwave](docs/assets/sound/radio.mp3) | Fenn, Mara and Watchkeeper. The [cue sheet](docs/play/cues.js) lists all 30 lines |
| [Work sounds](docs/assets/sound/kit.mp3) | Fourteen edited effects, including the winch, thrusters and cable release |
| [Mara](docs/media/mara.mp3) | Clean excerpt for the arcade. “I can still fly. Give me a seat.” |

The trailer features a separate Breaker performance and an extract from Mara’s first call. No pre-existing songs or third-party sound libraries were used.

## Fonts

All fonts are self-hosted under the SIL Open Font License 1.1. Each directory entry below links to its original copyright notice and license.

- [Barlow](docs/assets/fonts/barlow-OFL.txt), Medium and Bold. Copyright 2017 The Barlow Project Authors. Subset and converted to WOFF2 from the [Google Fonts sources](https://github.com/google/fonts/tree/main/ofl/barlow).
- [Barlow Condensed](docs/assets/fonts/barlowcondensed-OFL.txt), ExtraBold. Copyright 2017 The Barlow Project Authors. Subset and converted to WOFF2 from the [Google Fonts sources](https://github.com/google/fonts/tree/main/ofl/barlowcondensed).
- [IBM Plex Mono](docs/assets/fonts/ibmplexmono-OFL.txt), Medium. Copyright © 2017 IBM Corp., with Reserved Font Name “Plex”. The unmodified WOFF2 is from [@ibm/plex-mono 2.5.0](https://www.npmjs.com/package/@ibm/plex-mono/v/2.5.0).

## Flight computer

[Blood 0.0.24](https://github.com/anomalyco/blood/releases/tag/v0.0.24) compiled the simulation to WebAssembly. The release includes the [Blood MIT license](docs/legal/blood/LICENSE), copyright 2026 Anomaly, and the distribution’s [third-party notices](docs/legal/blood/THIRD-PARTY-NOTICES.md) and [Unicode license](docs/legal/blood/UNICODE-LICENSE.txt). The notices include the sources of the Wasm math routines and cover the full upstream distribution. Only the compiled game module is shipped.

The compilers, media encoders, test libraries and generation services used during production are external tools.
