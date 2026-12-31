# Release checks

The release under test is the [web build at 8fed8d2](https://github.com/nearbycoder/nightjar-salvage/tree/8fed8d2/docs). The runtime has no test hooks or level-skip commands. The following measurements are from local testing under the same project prefix as GitHub Pages.

## Timed campaigns

Each browser pilot started with a fresh origin in Chromium, played the 15 jobs, reached **All clear** and banked a first endless contract. These runs used the shipping files and the browser's normal clock. The pilots read HUD text, accessible controls and the displayed winch state. The mouse pilot also located the targeting brackets in screenshots. None injected a save, changed the clock, called the simulation or jumped levels.

| Input | Viewport, CSS pixels | Wall time to ending | Flight clock | Score | First contract paid at |
| --- | --- | ---: | ---: | ---: | ---: |
| Keyboard, paced | 1280 × 720 | 8m 26.4s | 4m 59s | 159,456 | 9m 15.0s |
| Mouse only | 1280 × 720 | 5m 18.4s | 4m 23s | 159,506 | 5m 45.0s |
| Emulated touch | 390 × 844, 2× density | 4m 41.1s | 3m 40s | 166,525 | 5m 08.2s |
| Simulated standard gamepad | 1280 × 720 | 4m 44.3s | 3m 44s | 179,350 | 5m 10.6s |

All four finished with 15 rescued pilots, 14 recovered cores and zero hull losses. The faster routes left about half a second at most decisions. The paced route allowed 5.6 seconds per briefing or core choice, sampled objectives at roughly 154 ms intervals, queued an Atlas, visited the shipyard and radio log, and paused and reloaded on job five. The flight clock excludes menus and reflects winch time dilation. These are repeatable automated playthroughs. A person's time depends on aiming, reading, optional pickups, retries and time spent at berth.

A fifth keyboard run followed the first contract into the shipyard, printed Daybreak and accepted Redline contract two. The pilot released three throws on DRIVE while following recovery and tow courses. One broke the governor. The receipt confirmed double alloy. The pilot then checked the career record, replayed Fenn’s opening call, flew the first story job again with Daybreak and returned to contracts. The Blood test checks the exact payout arithmetic separately.

## Reproduce the checks

The [build instructions](README.md#rebuild-the-simulation) use Blood 0.0.28, Python 3.12 and Node.js 22. For the extended Wasm suite, run

```sh
node tests/flight.mjs --matrix --endurance
```

The current Blood 0.0.28 build produced a 165,805-byte module. A second build matched it byte for byte. Both native test modes and the extended Wasm suite passed.

```text
aa321d6b6991aee7c455d98880d228f08c846dcfca063eb9f1f04b690f8a54e0  docs/play/game.wasm
```

For the original release, a clean source export with a fresh Blood database passed all 16 native tests in both development and release modes with verdict caching disabled. The compiled 149,284-byte module matched the checked-in binary byte for byte. To repeat the native release tests, run `blood test --release` inside `nightjar/`. Set `BLOOD_NO_VERDICT_CACHE=1` to require execution.

The combined Node suite passed 42 fresh-start scenarios. Four exercise different assistance and fitting choices. Another 36 combine 12 field shapes with all three assistance settings. Two extended runs cover 60 standard and 60 Redline contracts, the full cycle of five fields, six obstacle patterns and four patrol modifiers. Both reached 12 workboats, all fitting ranks, all 19 shipyard purchases and a return to story job three. The tests also check finite state, checkpoint round-trips, corruption rejection, duplicate purchase prevention and the separate four-part practice winch.

### Browser and media tools

Install the optional dependencies in a virtual environment. The game and site do not load these libraries. For example, with a Python environment active, run

```sh
python -m pip install -r requirements-dev.txt
python -m playwright install chromium firefox webkit
npm install --prefix .private/tools --no-save axe-core@4.14.1
```

FFmpeg and ffprobe must be on the path for `tests/media.py`. Run `python tools/serve.py 48173` in a separate terminal. From the repository root, run any of the following checks.

```sh
python tests/release.py --ranges
python tests/media.py
python tests/controls.py
python tests/navigation.py
python tests/accessibility.py
python tests/site.py
python tests/engines.py
python tests/browser.py campaign
python tests/voyage.py mouse
python tests/voyage.py touch
python tests/voyage.py pad
python tests/contracts.py
```

- Set `NIGHTJAR_PACED=1` for the longer keyboard run. The other pilots test shorter decision times.
- `NIGHTJAR_URL` can override the default `http://127.0.0.1:48173/nightjar-salvage/`. Include the trailing slash. The distribution test only reads files. Omit `--ranges` for hosts without single-range support.
- `NIGHTJAR_CHROME` can point to a local Chromium or Chrome executable. The trailer test requires H.264 and AAC support. `NIGHTJAR_AXE` can point to an existing `axe.min.js`.
- Screenshots are written to `.private/checks/`. Browser tests use separate disposable profiles. Only the storage fault tests deliberately damage test data.

## Device and access checks

- Chromium covered steering, manual aim, target switching, a one-finger drag, two simultaneous CDP touch points, orientation change, analog sticks, trigger release, controller disconnect, pause, retry, equipment choices, menu scrolling, blur and a natural hull loss.
- The game layout sweep covered 320 × 568, 360 × 780, 390 × 844, 568 × 320, 667 × 375, 844 × 390, 768 × 1024 and 1024 × 768. The manifest sweep covered 18 sizes from 320 × 568 to 2560 × 1080. Additional captures show the ending in portrait, short landscape, tablet and desktop arrangements.
- The directional navigation check found a path to every distinct action in 12 menus at four sizes. The axe-core 4.14.1 pass reported zero violations in 21 sampled states, including the joystick at launch on a 390 × 844 touch display, the same control with a wreck on the line, the workshop, the flight log and the enlarged gallery.
- Firefox 162 and Playwright WebKit 27.2 passed the manifest exercise, radio, trailer start and caption loading, flight guide, first job, skiff upgrade, pause and a reload into job two. The Windows WebKit build had no Web Audio API and used the native playback path, which omits the continuous engine and reel sounds.
- Additional cases covered a blocked storage API, a malformed primary checkpoint, fallback to a prior checkpoint, a fresh start after unusable data, initial failures of three audio requests, a browser with Web Audio disabled, muted play, reduced motion, tap-to-latch and an interrupted touch.

## Release media

The local distribution test compared all 55 served files with the checked-in web directory, checked content types for runtime media and code, and loaded the site and game directory URLs. It also verified single-range responses for the trailer and radio.

The trailer is 19,077,779 bytes, with a fast-start index, 1,260 frames, 19 WebVTT cues and 42 seconds of 720p H.264/AAC. FFmpeg decoded it without errors. A real-time Chromium viewing reached all cues and reported zero dropped frames. The encoded mix measured approximately −14.8 LUFS integrated and −1.4 dBTP. The asset test also checks 30 character clips, 14 effects, three music files, cover and still dimensions and the standalone voice excerpt.

Offline speech recognition reproduced the exact words of the [Mara excerpt](docs/media/mara.mp3). In the longer material it transcribed one occurrence of “clear” as the homophone “Claire” and rendered the title phonetically. The English captions use the intended spelling.

### Comparing a deployment

Run the read-only check from the release checkout after a host has deployed it. In a POSIX shell, use

```sh
NIGHTJAR_URL=https://nearbycoder.github.io/nightjar-salvage/ python tests/release.py
```

The test fetches the full release, including the movie. These SHA-256 checksums identify the game and editorial assets at `8fed8d2`.

```text
17b19ad22ac0f49fa34f1daddae3ba08eb4484df4cac812a4e7bf76ef1311d13  docs/play/game.wasm
f7548584f01eb12dde1db50ec93ad769ba4786f0dc58e5983a11522c3a65fe4c  docs/media/cover.webp
4280d1c129b9228d4c0ba4039f6349c7fa6ac15cf09e011b1a324840a83f43ff  docs/media/trailer-720.mp4
6a6b67e004c77e7710d2e1c97b5a19bd0a3f57a06a7356f80f325e230c5ead2d  docs/media/trailer.vtt
f9a711d155a324ebb112516d511998d6a7cffda2280d83311a3a8eaaf62deb43  docs/media/mara.mp3
```

## Limits

Browser automation verifies input, state transitions and rendering on the tested engines. It does not measure physical controller latency, phone thermals, actual iOS audio policy or first-time human difficulty. The accessibility scan is a sample. Audio verification used decoding, signal measurements, playback events and offline transcription. Subjective listening and tests on physical phones and gamepads remain unverified.
