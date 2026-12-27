# Torpedo Run handoff

The trainer covers three distinct PC attack workflows. Keep the Chinese UI, manual initiation and release, and the ability to open index.html directly. See [the dive training notes](docs/dive-bombers.md) and [the full parameter audit & replay calibration checklist](docs/calibration-audit.md) for verified `GameParams` vs. estimated values.

## Reproduce a successful run

Open [the trainer](https://zhouxf53.github.io/wows-torpedo-sim/) or index.html. Use the stock TBF, Yamato at 27 knots, straight course, guidance and follow view enabled. Start the default 9 km approach and hold course and cruise speed. Click at about 9.0 s to descend and again at 16.1 s to release. The 5 km run uses 0.8 and 7.9 s. For the short drill, click at 1.3 and 8.4 s. Only the demo initiates the dive or release automatically. The two torpedoes should arm at 376 m of water travel and hit. Enter retries, Esc pauses, F returns to setup. Releasing around 9.0 seconds on the short pass should produce two duds. Try manual practice with guidance disabled after watching the demonstration.

For a dive, choose the dive tab, Midway, bow-on Yamato, and short range. First click at 1.5 s, second at 7.15 s. The aircraft climb, enter a dive, then release six HE bombs from three planes. Repeat with Richthofen to check the direct dive and AP scoring. Impact positions vary, so use release offset, weapon count and HP conservation for regression checks.

## Code map

| File | Responsibility |
| --- | --- |
| index.html, style.css | Briefing, settings, HUD, responsive touch controls |
| world.js | The handling constants, aircraft and target parameters, WebGL setup, sky, terrain and water |
| models.js | Procedural aircraft, ships, paint and geometry |
| effects.js | Particles, audio, damage text |
| dive.js | Dive profiles, flight path, sight and camera, trajectory, armor and strike map |
| rocket.js | Attack aircraft profiles (Tier X HE/AP rockets), Update 0.10.5 machine-gun strafe delay, sight lock, rocket ballistics and belt armor |
| game.js | Pass state, timing, projected lanes, motion, weapons, collisions and score |
| flight.js | Controls, boost, demo, camera, HUD and fixed 60 Hz update loop |
| tests/ | Browser regression checks run against the actual game in a local iframe |

The browser loads classic scripts in dependency order. Keep that order when editing. The Three.js bundle, CC0 sky and embedded ship GLB meshes (`yamato.js`, `salem.js`, `shimakaze.js`) are local in assets/. GitHub Pages serves the static project from main.

## Test before publishing

1. Serve the repository locally with `python3 -m http.server 8000 --bind 127.0.0.1`. Open http://127.0.0.1:8000/tests/ and check the PASS count. Append `?full=1` for the full 1,458-scenario sweep (torpedo, dive bomber and attack aircraft). The test iframe requires a same-origin HTTP page. Playing the trainer itself works from disk.
2. Test a real mouse transition from Start to the reticle. There should be no unintended turn. Move right then stop, verify the formation rolls level and retains heading. Test brakes, boost depletion, cooling, right-drag free look and reset during a drop.
3. Verify the ship, aim cone and lead cue stay visible through the release at 27, 35 and 45 knots. Check a portrait and a landscape touchscreen. Test both assisted and unaided runs.
4. After publishing, check that the deployed HTML, game scripts and assets match the commit. Reload without cache if an old version is visible.

## Known limits and follow-up

- **Target ship 3D models**. `assets/yamato.js`, `assets/salem.js` and `assets/shimakaze.js` embed static historical-proportion glTF 2.0 (GLB) meshes using the same 2× scale as the hit geometry (`526 × 77.8`, `436.8 × 46.0` and `259.6 × 22.4` simulation meters) with waterline and funnel smoke aligned. `models.js` keeps procedural hulls as an immediate/offline fallback. Static GLB turrets do not independently rotate. Check broadside, overhead and close follow views after any ship visual change.
- The default represents a single two-plane torpedo flight. Dive configurations count planes and bombs separately. The Tier X torpedo selector currently draws one plane for each torpedo, even for multi-torpedo payloads. Returning to setup replaces carrier deck operations. There is no full squadron economy or multiplayer. Optional AA flak (`防空黑云`, off by default and disabled in demo mode) mimics WG's *Ship AA Defenses* DevBlog & community analysis: 3.5–5.8 km trigger gate firing every 2.0 s, Gaussian hit-chance burst counts (Salem 5@90% / 1,680 HP, Yamato 6@75% / 1,610 HP, Shimakaze 2@100% / 1,610 HP), non-overlapping 2D Zone A (80%, speed-scaled width & depth) + flank Zone B (20%) at cruise altitude so diving passes underneath, overlapping continuous auras on the trailing plane, green-phase 30% AA reduction, and 2× reserve flights that replace shootdowns. The three-plane BT 1000 configuration deliberately preserves legacy practice settings.
- The PC controls and Lexington data are sourced in README. Handling curves, boost duration, timings and damage remain approximations. Calibrate against player-provided replay timings before claiming patch parity.
- Demo timing is calculated from the initial separation and target speed. The 9 km range is an exercise design choice. The current simulation uses 4.0 distance units per aircraft knot per second and 2.5722 for ships and torpedoes. The speed-dependent turn rate, response and descent curves need replay calibration. Dive bombers support spiral bombing (higher climb/braked turn authority plus low-bloom continuous mouse tracking vs. `A`/`D` hard-turn bloom). Evasion is for manual practice: once detected, targets actively turn broadside and juke speed against dive bombers, or turn bow/stern to comb against torpedo bombers. The lead cue assumes current constant velocity. The aircraft use positive Z forward, so screen-right turns decrease heading.
- Verification used headless Chromium with software WebGL and touch emulation. Check performance and control feel on physical hardware, especially mobile Safari.
