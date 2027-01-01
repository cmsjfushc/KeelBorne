# KEELBORNE

An original open-world armored-flight game for the browser. Three.js, React, TypeScript, WebGL 2. Armor, landmarks, sound and music are generated in code.

## Third-party assets

- Trees: [High Detail Elm Tree Collection](https://sketchfab.com/3d-models/high-detail-elm-tree-collection-0fee36ee370244688c91ab430f87b039) by [Jagobo](https://sketchfab.com/Jagobo), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: four of the seven trees, reduced in detail, foliage enlarged, and baked to flat cards for distance.
- Buildings by [OmegaRedZA](https://sketchfab.com/OmegaRedZA), CC BY 4.0: [Warehouse Building](https://sketchfab.com/3d-models/0c37b0f92cb54e07a1e1c6c3df9f8439)
- Buildings by [aitortilla01](https://sketchfab.com/aitortilla01), CC BY 4.0: [New York styled hi rise apartment building](https://sketchfab.com/3d-models/14e3d5743f7546d5bb7f3befc72c9057), [Modern Low Rise Condo 1](https://sketchfab.com/3d-models/168f378f03f24f1280e76c824b3cf7fc), [Low rise wall to wall office building](https://sketchfab.com/3d-models/1f341f8261af4fb6a0dc910c2aae37a6), [Chicago style condominium](https://sketchfab.com/3d-models/28941f0197eb46bfb4f8a64146b9e9d4), [Low Rise Modern Condo 2](https://sketchfab.com/3d-models/2aaa4c5fb7c24e829973ea4576db41ba), [Low rise wall to wall office building](https://sketchfab.com/3d-models/2dd3bdd5e0724eb1b1025a922fa754cf), [Low rise wall to wall office building](https://sketchfab.com/3d-models/3461ee8c13184a6bb3942ee552059235), [Low rise wall to wall office building](https://sketchfab.com/3d-models/38dbab09788c4121bee3837e442d7d0f), [Mid rise wall to wall office building](https://sketchfab.com/3d-models/4d2c3f3450ef4e849056b88b49873ce2), [Low rise wall to wall office building](https://sketchfab.com/3d-models/6488ad5edd1d454884b3fe030f5f04b1), [New York style condominium](https://sketchfab.com/3d-models/9359c41541814b968360fc4f3823892c), [Low Rise Modern Condo 3](https://sketchfab.com/3d-models/9e891744efb04f359c88aaed25c0b53f), [Miami style condominium](https://sketchfab.com/3d-models/b3e16399830045a7b67ec8e02447fd27), [Low rise wall to wall office building](https://sketchfab.com/3d-models/be7583ca46f5411d8921ac85d8c33f3f), [Low rise wall to wall office building](https://sketchfab.com/3d-models/dcf171dca9174000a0fa8d44660253d0), [Hi rise apartment building](https://sketchfab.com/3d-models/f8c0a550cd1e441f85b46caeba6632f3)
- Buildings by [Orzechu](https://sketchfab.com/Orzechu), CC BY 4.0: [Low-poly Old American brick building with shop.](https://sketchfab.com/3d-models/3170993b67ee4e58b27d69d5877f71bd)
- Buildings by [B0rn2D13](https://sketchfab.com/B0rn2D13), CC BY 4.0: [Brooklyn Street Row Buildings Low Poly](https://sketchfab.com/3d-models/370ca970f4cd4c638f95fe17617d0bc1), [Brooklyn Street Twin Buildings Low Poly](https://sketchfab.com/3d-models/4038dd25616d420989b11c65a57fd35b)
- Buildings by [darwin.art](https://sketchfab.com/darwin.art), CC BY 4.0: [LowPoly Suburban House](https://sketchfab.com/3d-models/76b36c015ac3400d8539fc6f7f22d1bd)
- Buildings by [spicybamer](https://sketchfab.com/spicybamer), CC BY 4.0: [industrial building](https://sketchfab.com/3d-models/770acf6b0da74af397f748d95141f8be)
  Changed: resized, reduced versions added for distance, textures recompressed, windows light up at night.
- Vehicles, people and street furniture: original, built in code (`src/world/cars.ts`, `src/world/street.ts`).
- Pilot and trooper bodies: [MakeHuman](http://www.makehumancommunity.org) base mesh and faces, CC0, converted by `tools/human/build.py`.
- Asphalt, paving, concrete and rock textures: [Poly Haven](https://polyhaven.com), CC0.


    npm install
    npm run dev                       # play at http://localhost:5173
    npm run build                     # dist/
    npx vite build --mode single      # dist-single/index.html, one self-contained file

Tests need Playwright and a running dev server: `npm test` (menus, workshop, saving), `node tests/bot.mjs m1 m2` (plays missions), `node tests/gates.mjs` (gate and cache placement), `node tests/phone.mjs` (phones get a "use a computer" note).

- `src/engine` renderer, flight, camera, audio, workshop scene
- `src/world` city and terrain
- `src/armor` procedural armor and rig
- `src/combat` weapons, projectiles, enemy AI
- `src/missions` mission runner, `src/data` frames, weapons, research, missions
- `src/ui` HUD, menus, touch controls, `src/core` saving, input, onboard AI voice


### Graphics techniques
Refined armor surfaces with rounded edges; reflections traced through a height grid of the whole city (`src/world/mirror.ts`); mountains shaped by simulated rain; snow that keeps prints (`src/world/snow.ts`); spring-driven body and car motion; HDR northern lights on clear nights.

## Suit-up system

`src/armor/suitup.ts` is one sequencer shared by the workshop and the city. It cuts a suit's own geometry back into its plates, flies each one in, slides it home and locks it, then swaps the optimized meshes back. Per-frame styles, stage timings and slot order are data in `src/data/suitup.ts`; sounds are the `su_*` cases in `src/engine/audio.ts`.

- `suitup.start(suit, options)` returns false if a sequence is already running. `skip()` jumps to the finished suit. `cancel()` abandons a launch.
- `game.mission(id)` plays the launch version unless that exact armor is already on in the city. `lab.change(cb)` plays the switch. `lab.replay(cb)` plays the launch version in the garage.
- Checks: `node tests/suitup.mjs deploy` and `node tests/suitup.mjs switch`. Stills: `node tests/suitshots.mjs deploy kestrel fledgling 1 4 8`.

## Playtest

`node tests/playtest.mjs keys|hud|hits|stuck` plays with real key presses and mouse input: a full keyboard session, HUD overlap at five screen sizes, hit feedback, and a softlock hunt through every menu, death and retry.

## Movement

`src/engine/player.ts` holds one state per way of moving: on foot, jump, hover, cruise, combat, high speed and ground slam. Poses live in `src/armor/suit.ts` and are blended from the suit's real velocity.

| Action | Default key |
| --- | --- |
| Jump (tap) / launch (hold) | Space |
| Dash in the direction you steer | Q |
| Hover hold | H |
| Target focus | V |
| Ground slam | G |
| Charged palm blast (hold, release) | B or middle mouse |

All of these can be changed in Settings. Tests: `node tests/moves.mjs [frame ...]` for the mechanics, `node tests/newkeys.mjs` for real key presses, `node tests/moveshots.mjs <frame> <hour>` for stills. Restart the dev server after editing files and before running `tests/bot.mjs`: hot reload can leave two copies of the save module, and the bot then flies the wrong suit.

`src/data/flight.ts` gives each suit its own thrust build-up, turn-in, flame, trail, engine note and wake. `tests/feel.mjs` checks those differences, the HUD's link to real values, rooftop landings and a minute at speed downtown; `tests/feelshots.mjs <frame> <hour>` takes stills.

## Voices

WREN and Magpie are recorded ahead of time with Kokoro-82M (Apache 2.0) and stored in `src/data/voice.json`. After changing a spoken line, start the dev server and run `node tools/voice/lines.mjs > tools/voice/lines.json`, then `python tools/voice/record.py tools/voice/lines.json model.onnx voices.bin src/data/voice.json`. Only new lines are recorded. `node tests/voice.mjs` (dev server) checks them.
