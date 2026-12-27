# Making Nightjar Salvage

## Flight computer

The game separates simulation from presentation. [Blood 0.0.24](https://blood-lang.org/) builds [nightjar](nightjar/package.blood) into the shipped [WebAssembly module](docs/play/game.wasm). The module has no imports. It owns the world, encounter and economy rules. JavaScript supplies normalized controls and a 120 Hz tick. A presentation frame can execute several ticks. Pauses, impact stops and assist settings affect how time advances.

The [simulation](nightjar/sim.blood) moves the tug, applies the winch, moves loose wreckage, resolves hazards, runs the caravan, gathers cargo and advances the job. [Flight](nightjar/flight.blood) applies opposing impulses to the tug and the load. Wreck mass affects wind-up, and the velocity along the proposed shot affects its power. Releasing transfers recoil back to the tug. A ferry has a second, tension-only bridle. Course steering can follow the rim of a strong gravity well for a short arc. A pilot applying manual thrust always takes over.

The dotted prediction uses the same gravity field as a released wreck. It estimates the free path for up to 40 samples at 30 Hz. A machine can change direction and another object can intercept the throw. Timing, inertia and shot angle still matter after the sight locks on.

[World and Bench](nightjar/world.blood) are C-layout records made of doubles, including fixed-capacity arrays. [The layout generator](tools/layout.py) derives the nested field map for [the web bridge](docs/play/engine.js). The host allocates the records through Blood and reads them through getters. An event ring passes transient effects to the renderer and mixer. The practice winch on the manifest has a separate record.

- `nj_begin`, `nj_resize` and `nj_aid` initialize a route, reframe the field and adjust assistance.
- `nj_action`, `nj_tick` and `nj_plot` consume flight commands, advance the simulation and forecast a release.
- `nj_choose` and `nj_cost` check job transitions, retries, fabrication and prices.
- `nj_bench` handles winding, the catch window, recovery, allocation and reset for the manifest.

The game saves its last good checkpoint and checks the version, layout, numeric ranges and checksum before restoring. A checksum protects against accidental corruption. Scores are local and players can inspect their own saves.

## The look

The starting point was [this original OpenAI ImageGen painting](art/cover-source.png) from [a wordless key-art brief](art/cover-prompt.md). The cover reserves dark space for the wordmark. Its ivory tug, asymmetric orange claws and luminous cable establish the shapes and colors of the game. The website, title and trailer use the optimized landscape version. To export the same 1672 × 941 cover with Pillow, run

```sh
python -c "from PIL import Image; Image.open('art/cover-source.png').save('docs/media/cover.webp',quality=91,method=6)"
```

The flight scene is drawn independently. [The ship painter](docs/play/paint.js) constructs armored hulls, panel edges, jets, windows and tools on transparent surfaces. The renderer moves both arms, flames, fittings, the signal pennant, the load and the cable in their own frames of reference. Active workboats fly formation, then break away on their own jobs. Cabins on the ark light up in the [ending](docs/play/arrival.js).

[The environment painter](tools/paint_space.py) makes the copper gas giant, star field and cratered moon from seeded noise, flow fields and lighting. [A second painter](tools/paint_ring.py) assembles the damaged orbital structure from 116 bays. Each sector composes these layers at different depths. [The field painter](docs/play/field.js) distinguishes a warning beam from a live one, and uses shapes, labels and sight brackets alongside color.

To repaint those four WebP layers, run the scripts in their default order from the repository root. The default environment pass shares a seeded random sequence between layers.

```sh
python tools/paint_space.py
python tools/paint_ring.py
```

## Original sound

[The sound direction](art/sound-direction.md) records the creative prompts and dialogue. OpenAI Sound generated three looping instrumental beds, a separate trailer score, two effects reels and six speech takes. Four VoiceCaster presets perform Fenn, Mara, Watchkeeper and the Breaker. The speech takes used preset selection and audio extension with scripted lines. [The released cue sheet](docs/play/cues.js) lists the final words, speakers, starts and lengths.

The source WAV takes and their private generation records are kept outside the public repository. All runtime encodes are included. No service calls or keys are involved during play. A clean checkout can build and test the complete game and serve the finished trailer.

[The mixer](tools/mix.py) cuts the dry takes at 48 kHz, filters speech and effects, normalizes active phrases, protects transients with a soft knee and crossfades the ends of the instrumental loops. It writes the compressed music and two indexed sound banks in [assets/sound](docs/assets/sound/). Radio calls duck music and effects. A separate [native playback path](docs/play/media.js) handles browsers without Web Audio using the same local files. That path uses a smaller effects pool and omits the continuous engine and reel layers.

The [arcade sound bite](docs/media/mara.mp3) is a clean 3.54-second excerpt from Mara’s take, before the ship-radio filter. The transcript is “I can still fly. Give me a seat.”

## Filming the game

[The recorder](tools/capture.py) starts the shipping game in an empty Chromium profile and makes flight and upgrade decisions with keyboard input. It reads the visible objectives and control state. It advances the browser presentation clock one frame at a time for 30 fps capture. The normal Wasm steps, winch slowdown, impact stops and collisions all run. The [real-time acceptance pilot](tests/browser.py) separately tests the ordinary browser clock.

The selected run included all 15 jobs, 9,257 frames and no losses. A second pass pictured the same field at higher resolution for close-ups. The editor verifies that the two timecode logs agree. A separate take captures a manual thrust reversal and drive cast for the opening. The five [gallery stills](tools/stills.py) use complete game frames reduced from 1920 × 1080 to 1600 × 900. The release footage was captured with [this game build](https://github.com/nearbycoder/nightjar-salvage/tree/4a228847d492406e621793b5259fbf6ec4509257/docs/play) before the last input, navigation and accessibility adjustments.

[The editor](tools/trailer.py) specifies shot ranges and camera framing. Full-field shots alternate with tracked close-ups, the actual module selection, an illustrated shortwave insert and the title. The insert uses the in-game lifeboat sprite and a trace from the mix. [The audio edit](tools/trailer_mix.py) aligns individual effects to picture, places the Breaker narration and Mara’s distress call, and makes space for speech in the original 42-second score.

### Optional production commands

Use the [development dependencies](requirements-dev.txt), Playwright Chromium and FFmpeg with libx264, AAC and libmp3lame. Keep the [local site](README.md#run-locally) running. Allow at least 8 GiB of free space for a fresh capture. These commands write intermediate material under the ignored `.private/` directory and replace gallery stills in `docs/media/`.

```sh
python tools/capture.py
python tools/capture.py --details
python tools/capture.py --opening
python tools/plates.py
python tools/stills.py
```

The remaining commands are production recipes for use with the dry masters. To use your own recordings, place WAV files in `.private/sound/` and edit the cue boundaries and levels to fit them. The stems used here were `harbor`, `score`, `wake`, `trailer`, `foley`, `jets`, `fenn`, `dispatch`, `mara`, `relay`, `beacon` and `reel`. The last two commands use the stereo `program.wav` produced by the trailer mixer. Review the shot positions after changing physics, UI or recordings.

```sh
python tools/mix.py
python tools/trailer_mix.py
python tools/trailer.py --sample 60 400 610 820 1180
python tools/trailer.py
```

The self-hosted [trailer](docs/media/trailer-720.mp4) uses H.264 High Level 3.1, 1280 × 720, 30 fps, BT.709, 4:2:0 and stereo AAC-LC at 48 kHz. The MP4 index precedes the media for progressive playback. [English WebVTT](docs/media/trailer.vtt) describes the dialogue, music and significant sound cues. The trailer viewer also has a text transcript.

See [media credits](MEDIA.md) for licenses and [QA](QA.md) for the checks.
