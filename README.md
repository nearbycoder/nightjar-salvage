# Nightjar Salvage

**You get paid to break dead ships. Then one calls for help.**

[Play free](https://nearbycoder.github.io/nightjar-salvage/play/) · [Salvage manifest](https://nearbycoder.github.io/nightjar-salvage/) · [Watch the trailer](https://nearbycoder.github.io/nightjar-salvage/media/trailer-720.mp4) · [English captions](docs/media/trailer.vtt)

[![A ceramic tug swings a torn engine past a ruined orbital ring](docs/media/cover.webp)](https://nearbycoder.github.io/nightjar-salvage/play/)

A single-player orbital physics shooter and rescue-fleet roguelite by [nearbycoder](https://github.com/nearbycoder). Fly a little tug with a big winch. Catch a spinning engine, use its weight to swing across incoming fire and sling it through the cutters. A core survives the first break. Reach it before it drifts away.

The full game is free and runs locally in a modern browser with WebAssembly. You can play without an account or installation.

## First shift

1. **Hook.** Hold Space, hold the right trigger or press on a wreck. A loose engine swings into orbit around the tug.
2. **Aim.** The brackets show your target. Cycle with Q or drag toward a red cutter. The dots forecast the path, including the pull of nearby wells.
3. **Cast.** Release when the line turns green. A hot cast pierces armor and can start a chain reaction. Thrust into the shot and release on **DRIVE** for a harder impact.
4. **Recover.** Head for the green core or use the recovery control to plot a course. Bank at the end of the job. Fit a magnetic scoop or send the coil to your caravan for a skiff that collects future salvage.

The first mastery patch pays three extra alloy. Clear the two cutters in at most two throws with at least one hot kill. Check your progress from the pause screen.

## Controls

| Action | Keyboard | Mouse | Touch | Standard gamepad |
| --- | --- | --- | --- | --- |
| Thrust or set course | WASD or arrows | Click empty space or right-click | Left pad or tap empty space | Left stick |
| Hook and cast | Hold Space, release | Hold on a machine or drag from a wreck, release | Hold Winch or drag from a wreck, lift | Hold RT or A, release |
| Aim | IJKL | Move pointer | Drag from Winch or on the field | Right stick |
| Cycle target | Q or Tab | Reticle or middle button | Reticle | Y or LB |
| Brake | Shift | Set a course near the tug | Tap near the tug | B or LT |
| Collect, tow or approach the next gate | E | Click the goal or recovery button | Tap the goal or recovery button | X |
| Bank | F or Enter | Bank | Bank | RB |
| Pause | Esc or P | Pause | Pause | Menu |
| Navigate menus | Arrows or Tab, Enter, Esc | Click | Tap | D-pad or left stick, A, B |
| Scroll long menus | Page Up or Page Down | Wheel | Swipe | Right stick |

In flight, **X** on the keyboard drops a held load, **H** opens the guide and **M** toggles sound. The **Tap twice to cast** option changes hold-and-release to two presses. Use **Harbor** for slower threats, stronger aim assistance and automatic charging. **Pilot** is the default. **Drift** runs at full speed with a smaller lock radius.

The game pauses when its window loses focus. Settings include a reduced-motion mode, a lower-detail renderer, captions and independent volume controls. The flight log lets you replay calls you have received. Some browsers require a key press or tap before allowing gamepad-initiated audio.

## Beyond the yard

Fifteen jobs cross seven sectors. Break chains of fuel cans, ground pressure fronts with a loaded winch, tow ferries through gates and read the sweep of the cutting arms. You start with the Nightjar and can print three more hulls. There are four engineering lines with four ranks each and four types of core. Each core offers three ranks on the tug and three in the caravan. Up to twelve workboats can take the field together.

Queue a hull in the shipyard and the yard prints it when a payout covers the order. A lost tug costs the current job's unbanked haul. Recovered pilots, paid upgrades and cleared jobs stay with you.

After the final rescue, replay any job for missing patches, start a new voyage with the same fleet or take endless contracts. **Redline** pays double for a contract with a speed governor. Give yourself room to accelerate and break the governor with a drive cast.

[![The tug, a ferry and the caravan cross the blockade](docs/media/caravan.webp)](https://nearbycoder.github.io/nightjar-salvage/#log)

The [salvage manifest](https://nearbycoder.github.io/nightjar-salvage/#manifest) has its own playable winch. Recover and assign all four parts for a clue to a missing radio station. The exercise has separate cargo. What you find on shortwave can follow you into the game.

## Run locally

The checked-in [docs](docs/) directory is the complete static release. From the repository root, run

```sh
python tools/serve.py 48173
```

Open [the local site](http://127.0.0.1:48173/nightjar-salvage/) or [the game](http://127.0.0.1:48173/nightjar-salvage/play/). The server exposes only the web directory. Use HTTP so the browser can load ES modules and Wasm.

Progress lives in local storage on the current browser and origin. The game writes `nearbycoder.nightjar-salvage.v1` and retains a known good checkpoint under the same name with `.previous` appended. The manifest's pennant uses `nearbycoder.nightjar-salvage.manifest.v1`. Closing or reloading the tab loses unsaved progress when storage is blocked. A private window starts with its own storage.

## Rebuild the simulation

Install [Blood](https://blood-lang.org/) **0.0.24** with the WebAssembly target. Use Python 3.12 and Node.js 22 for the layout check and integration tests. From the repository root, run

```sh
cd nightjar
blood check --all-errors
blood test
blood build nightjar --emit cdylib --target wasm32-unknown-unknown --release -o ../docs/play/game.wasm
cd ..
python tools/layout.py --check
node tests/flight.mjs
```

Run `python tools/layout.py` after editing the C-layout records in [world.blood](nightjar/world.blood). Update checkpoint migration and tests when changing the saved layout. The web host has no package installation or bundling step. The [QA guide](QA.md) covers the browser tests, controller and touch harnesses, extended contract runs and media validation.

## Source map

| Files | Purpose |
| --- | --- |
| [World](nightjar/world.blood), [ticks](nightjar/sim.blood), [flight](nightjar/flight.blood) | Fixed-step motion, winch constraints, recoil, gravity, aiming and trajectory prediction |
| [Routes](nightjar/routes.blood), [assignments](nightjar/assignments.blood), [pulse](nightjar/pulse.blood), [combat](nightjar/combat.blood) | Sector design, patrols, hazards, hits and the last rescue |
| [Cargo](nightjar/cargo.blood), [fleet](nightjar/fleet.blood), [yard](nightjar/yard.blood) | Recovery routes, automated boats, mastery, printing and campaign decisions |
| [Practice winch](nightjar/bench.blood), [manifest](docs/bench.js), [shortwave](docs/receiver.js) | The separate site activity and its secret |
| [Wasm bridge](docs/play/engine.js), [game](docs/play/game.js), [input](docs/play/input.js), [menus](docs/play/menus.js) | Browser integration, checkpoints, UI and controls |
| [Renderer](docs/play/renderer.js), [ship art](docs/play/paint.js), [effects](docs/play/effects.js), [audio](docs/play/sound.js) | Presentation, event feedback and sound |
| [Production](PRODUCTION.md), [tools](tools/) | Art direction, generation notes, media layout and trailer editing |

For GitHub Pages, select the `/docs` folder on `main` as the publishing source. The runtime uses relative paths and includes `.nojekyll`. A standard static host can also serve the directory under a project prefix.

## Credits and reuse

Code and software documentation are under the [MIT License](LICENSE). Original media is offered under [CC BY 4.0](MEDIA.md) to the extent rights apply. [Credits and licenses](MEDIA.md) include the typefaces and the OpenAI tools used to create the cover and recordings.

[Buy nearbycoder a coffee](https://buymeacoffee.com/nearbycoder)
