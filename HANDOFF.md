# Torpedo Run handoff

The current goal is a short, repeatable browser exercise for PC torpedo bomber controls. Keep the Chinese UI and the ability to open index.html directly. The owner wants core handling and the drop loop prioritized. The Yamato art pass is deferred.

## Reproduce a successful run

Open [the trainer](https://zhouxf53.github.io/wows-torpedo-sim/) or index.html. Use the stock TBF, Yamato at 27 knots, straight course, guidance and follow view enabled. Start the default 9 km approach and hold course and cruise speed. Click at about 38.8 s to descend and again at 45.9 s to release. The 5 km run uses 16.1 and 23.2 s. For the short drill, click at 1.3 and 8.4 s. Only the demo initiates the dive or release automatically. The two torpedoes should arm at 376 m of water travel and hit. Enter retries, Esc pauses, F returns to setup. Releasing around 10 seconds on the short pass should produce two duds. Try manual practice with guidance disabled after watching the demonstration.

## Code map

| File | Responsibility |
| --- | --- |
| index.html, style.css | Briefing, settings, HUD, responsive touch controls |
| world.js | The handling constants, aircraft and target parameters, WebGL setup, sky, terrain and water |
| models.js | Procedural aircraft, ships, paint and geometry |
| effects.js | Particles, audio, damage text |
| game.js | Pass state, timing, projected lanes, motion, weapons, collisions and score |
| flight.js | Controls, boost, demo, camera, HUD and fixed 60 Hz update loop |
| tests/ | Browser regression checks run against the actual game in a local iframe |

The browser loads classic scripts in dependency order. Keep that order when editing. The Three.js bundle and the CC0 sky are local in assets/. GitHub Pages serves the static project from main.

## Test before publishing

1. Serve the repository locally with `python3 -m http.server 8000 --bind 127.0.0.1`. Open http://127.0.0.1:8000/tests/ and check the PASS count. The test iframe requires a same-origin HTTP page. Playing the trainer itself works from disk.
2. Test a real mouse transition from Start to the reticle. There should be no unintended turn. Move right then stop, verify the formation rolls level and retains heading. Test brakes, boost depletion, cooling, right-drag free look and reset during a drop.
3. Verify the ship, aim cone and lead cue stay visible through the release at 27, 35 and 45 knots. Check a portrait and a landscape touchscreen. Test both assisted and unaided runs.
4. After publishing, check that the deployed HTML, game scripts and assets match the commit. Reload without cache if an old version is visible.

## Known limits and follow-up

- **TODO · Yamato art**. See the [README](README.md#todo). The first visual pass added plated steel, more bridge and deck fittings, exhaust and trails. The next pass should compare the hull sheer, pagoda bridge, gun housings and funnel against historical references. Static ship parts are merged for rendering. Keep animating elements out of the merged geometry. Check broadside, overhead and close follow views. Keep hit geometry and displayed waterline aligned.
- The default represents a single two-plane attack flight. Returning to setup replaces carrier deck operations. There is no full squadron economy, active AA damage, or multiplayer. The three-plane BT 1000 configuration deliberately preserves legacy practice settings.
- The PC controls and Lexington data are sourced in README. Handling curves, boost duration, timings and damage remain approximations. Calibrate against player-provided replay timings before claiming patch parity.
- Demo timing is calculated from the initial separation and target speed. The 9 km range is an exercise design choice. The speed-dependent turn rate, response and descent curves need replay calibration. Evasion is for manual practice. The lead cue assumes constant velocity. The aircraft use positive Z forward, so screen-right turns decrease heading.
- Verification used headless Chromium with software WebGL and touch emulation. Check performance and control feel on physical hardware, especially mobile Safari.
