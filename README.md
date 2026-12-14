# Cuckoo Stroboscope

A 2D browser game built with pure **HTML5**, **CSS3**, **Vanilla JavaScript**, and the **HTML5 2D Canvas API** (no frontend frameworks).

## Project Structure

```text
cuckoo/
├── index.html        # HTML5 entry point, HUD, modals, and responsive 16:9 game container
├── style.css         # CSS3 steampunk styling, responsive 16:9 layout, and UI animations
├── script.js         # Complete Vanilla JS engine, 5-level campaign, physics, audio, and 2D renderer
└── README.md         # Project documentation & local run instructions
```

## Visual Theme & Architecture

- **Responsive 16:9 Game Container**: Scales smoothly to fit any viewport while locking a 16:9 aspect ratio (`1280×720` logical coordinate space) and supporting high-DPI (`devicePixelRatio`) displays.
- **2D Steampunk Clockmaker Attic Theme (`SteampunkArt`)**:
  - `drawAtticBackground`: Dark timber planking, sloped attic rafters, leaded dormer window light beams, brass/copper pipework, and pressure gauges.
  - `SteampunkArt.drawGear` & `Gear` / `GearSystem`: Parameterized brass, copper, bronze, and iron gears with detailed mechanical centers, directional movement markers, connected tooth-ratio gear trains, level-configured positions, and timed `freeze`/`unfreeze`/`restart` support.
  - `StroboscopeSystem`: Pendulum-chime timing window (`CHIME SYNC`), flash-driven shutter disc, directional gear aiming, localized non-blinding flash beams, and extended freeze bonus when triggered on the chime beat.
  - `EnergySystem` & `SteampunkArt.drawSafeRechargeZone`: Dual-battery energy management (`I·DASH` and `II·STROBE`) with per-level `batteryConfig` drain/cost/recharge settings, safe-zone Charge Pads, action gating on low energy, and HUD warning indicators.
  - `Platform` & `PlatformSystem`: Per-level configurable static platforms, gear-driven moving bridges (`drivenByGearId` locking when frozen by the stroboscope), boarding gaps, safe boarding checkpoints, and gap tracking.
  - `CollisionSystem` & Failure/Retry Flow: Centralized 4-way solid AABB platform resolution (`resolveHorizontalPlatforms`, `resolveVerticalPlatforms` preventing passing horizontally or upward through solid platforms), level boundary clamping (`clampToLevelBounds`, `clampToLevelTop`), moving obstacle separation & collision (`detectMovingObstacles`), gear resonance interaction zones and spinning hazard checks (`evaluateGearInteractionZones`), safe landing & Charge Pad detection (`detectSafeLanding`), fall detection (`detectFall`), exit area detection (`detectExitArea`), and a Clockwork Halted failure/retry overlay (`#failure-overlay`) offering Safe Deck checkpoint retry, full level restart, and Main Menu return across all 5 levels.
  - **Level 1 (`Attic Threshold` Tutorial)**: Single-screen beginner layout featuring step-by-step tutorial prompts & visual canvas hints, two targetable stroboscope gear nodes (`NODE 1` / `NODE 2`), green-trimmed safe boarding decks, no active unsynchronized cuckoo weights (`showCuckooWeights: false`), an arched brass `EXIT` doorway (`SteampunkArt.drawLevelExit`), and a **Level Complete** overlay with progression unlock.
  - **Level 2 (`Brass Gearworks`)**: Multi-node stage (`NODE 1`–`NODE 4`) with compound counter-rotating gear trains (`LEVEL2_GEARS`), 4 staggered static safe decks paired with 4 moving horizontal shuttles and vertical gear lifts across 3 attic boarding gaps, dual-battery management with `ambientRechargePerSec: 0` (requiring Charge Pads `pad-2a`/`pad-2b`/`pad-2c`), route guidance plaque, and a sealed Tower `EXIT` that unlocks after all 4 gear nodes are attuned (`requireProgressForExit: true`).
  - **Level 3 (`Pendulum Loft`)**: Serpentine S-curve attic strategy stage (`LEVEL3_GEARS`, `NODE 1`–`NODE 5`) featuring cascading parent-to-child freezes (`isFrozenByParent` stasis visualization across 3-gear trains), mandatory energy-consuming `Shift` dash chasms (`dashMarkers`), tight dual-battery rationing across upper rafters (`ambientRechargePerSec: 1.1`, `strobeFlashCost: 26`, `dashCost: 34`) with 3 safe Charge Pads (`pad-3a`/`pad-3b`/`pad-3c`), shorter standard freezes (`2.8s` vs `4.5s` Chime Sync) encouraging well-timed strobe activation, and a sealed Northwest Belfry `EXIT`.
  - **Level 4 (`Lantern Rafters` — `CuckooWeightSystem`)**: Moonlit slate attic theme (`envTheme: "moonlitVault"`), 6 fast gear nodes (`LEVEL4_GEARS`, `NODE 1`–`NODE 6`), demanding Chime Sync timing windows (`2.3s` standard vs `4.1s` chime), dual-battery rationing (`pad-4a`/`pad-4b`/`pad-4c`), and 5 unsynchronized moving cuckoo counterweight obstacles (`SteampunkArt.drawCuckooWeight`, `CuckooWeight`) using 4 distinct predictable movement patterns (`vertical` dwell drops, `patrol` overhead rail sweeps, `pendulum` arcs, and `elliptical` pulley orbits) with inset fair collision boxes and knockback (`applyKnockback`).
  - **Level 5 (`Grand Cuckoo Bell` — Final Challenge & Finale Sequence)**: Cathedral royal-burgundy Master Clock Attic (`envTheme: "grandBellAttic"`, `_drawGrandBellCathedralBackdrop`), uniting all 8 fast-spinning gear nodes (`LEVEL5_GEARS`, `NODE 1`–`NODE 8`), tight Chime Sync timing (`1.95s` standard vs `3.95s` chime), tight dual-battery management across 4 Charge Pads (`pad-5a`–`pad-5d`), 2 high-speed `Shift` dash chasms, and 5 unsynchronized cuckoo counterweights climbing into the central Grand Cuckoo Bell Sanctuary (`lv5-bell-sanctuary`). Reaching the unlocked `BELL EXIT` triggers a 3.2-second Grand Finale sequence (`startFinaleSequence`, `_drawFinaleSequenceOverlay`, `playGrandFinaleChime`) with bell chimes, golden spark showers, and resonance pulse waves leading into the Master Clockmaker victory overlay.
  - `SteampunkArt.drawClockmakerPlayer` & `Player`: Reusable clockmaker character with smooth acceleration, gravity, coyote time, jump buffering, platform landing, ground detection, screen boundary clamping, and standing/walking/jumping animations.
  - `drawAntiqueClock`: Antique wall clocks and the centerpiece cuckoo stroboscope master clock.
  - `drawPendulum`: Layered brass/copper swinging pendulums with strobe rim highlights.
  - `drawWoodenPlatform` & `drawBoardingGap`: Weathered multi-plank platforms, splintered gap edges, iron brackets, and exposed sub-floor joists.
  - `drawLantern` & `drawAtmosphere`: Hanging brass filament lanterns, warm golden lighting, floating dust motes, and edge vignette.
- **Modular Vanilla JS Engine**:
  - `CONFIG` & `ATTIC_SCENE`: Centralized constants for logical resolution, timing, palette, dual-battery tuning, and attic prop layout.
  - `SteampunkArt` & `Renderer`: Offscreen-cached 2D Canvas rendering pipeline (`_staticBgCache`, `_gearSpriteCache`, `_vignetteCache`) combining steampunk attic themes, strobe pulse rings, pointer reticle, `ResizeObserver` HiDPI scaling, and dirty-checked HUD updates.
  - `InputManager`: Keyboard and pointer input mapped cleanly to logical `1280×720` canvas coordinates.
  - `Game`: `requestAnimationFrame` loop with `MENU` / `PLAYING` screen states, modal navigation, `localStorage` settings persistence, campaign progression & save persistence (`PROGRESS_STORAGE_KEY` restoring unlocked levels, completed stages, current level, and best times across refreshes), Reset Progress with in-UI confirmation, delta-time clamping, and resize handling.
  - **Progression & Level Selection (`#modal-levels`)**: Five total stages (Level 1 unlocked initially; subsequent stages unlock sequentially upon completion), distinct **Locked**, **Unlocked**, **Completed** (with best time badge), and **Current** card states, main menu **Play / Continue** tracking, and **Reset Progress** confirmation in both Level Selection and Workshop Settings.
  - **Tutorial, Beginner Instructions & Player Feedback System**: Complete 8-topic **How to Play** Clockmaker's Guide (`#modal-howto` covering movement, jumping, stroboscope aiming, gear freezing, dual-battery management, safe boarding gaps, cuckoo weights, and level completion), toggleable non-blocking contextual hints (`#tutorial-hint-bar`, `#setting-hints`) that adapt to nearby hazards, low energy, Chime Sync, and Charge Pads without interrupting gameplay, timed non-blocking success toasts (`#feedback-toast`), low-battery alerts (`#energy-warning-banner`), helpful pause/retry guidance (`#pause-tip`, `#failure-retry-tip`), and progression unlock notifications (`#complete-unlock-notice`).
  - `SoundEngine`: Multi-bus Web Audio synthesizer featuring background clockwork escapement ticking (`playClockTick`), pendulum swing resonance (`playPendulumSwing`), gear ratchet rotation (`playGearRotation`), stroboscope flashes (`playStrobe`), crystalline gear freezing (`playGearFreeze`), low-battery klaxon alerts (`playBatteryWarning`), player jump/land/dash cues, level completion fanfare & Grand Bell chimes, plus a procedural D-minor steampunk waltz background soundtrack (`updateMusic`) with independent SFX and Music toggles/volume sliders in Settings.
  - **Animations**: Smooth gear acceleration inertia (`spinFactor`), swinging pendulum arc trails, shutter-iris level transition curtains (`_drawLevelTransitionCurtain`), scarf & wind-up key player motion, pulsing low-battery bezel alerts, animated door unsealing (`exitUnlockAnim`) with rising sanctuary embers, and the Level 5 Grand Finale celebration sequence.

## Running Locally

Because the project uses pure **HTML5**, **CSS3**, and **Vanilla JavaScript** with procedural 2D Canvas visuals and Web Audio synthesis (no frameworks, bundlers, or external assets required):

1. **Direct Browser Open**
   - Double-click `index.html` or open `index.html` in Chrome, Edge, Firefox, or Safari.
2. **Local HTTP Server (Recommended for persistent origin-scoped `localStorage`)**
   - Using Python (if installed):
     ```bash
     python -m http.server 8080
     ```
   - Or using Node.js (`npx`):
     ```bash
     npx serve . -p 8080
     ```
   - Or right-click `index.html` with the **Live Server** extension in VS Code.
   - Then open `http://localhost:8080` in your browser.

## Controls

- **Main Menu**: Click **Play Game** to launch Level 1, or open **Level Selection**, **How to Play**, **Settings**, and **Sound On/Off**.
- **A / Left Arrow & D / Right Arrow**: Move the clockmaker character left and right.
- **Space**: Jump across platforms and boarding gaps.
- **Shift**: High-speed dash (consumes Cell I Dash battery energy).
- **E** (or **Aim** button): Activate / deactivate the pendulum-chime stroboscope aiming beam (consumes Cell II Strobe energy).
- **Q / Up / Down Arrows** (or **Mouse Hover**): Aim the stroboscope flash toward a gear node.
- **F** or **Click / Tap Canvas** (or **Strobe** button): Trigger a timed stroboscope flash to freeze the targeted fast-spinning gear temporarily (consumes Cell II Strobe energy; recharge both batteries at green-gold safe Charge Pads).
- **P** (or **Pause / Resume** button): Pause or resume gameplay while preserving exact game state.
- **R** (or **Restart** button): Restart the current level with cleanly reset level state.
- **M** (or **Sound** button): Toggle sound effects on/off.
- **Esc** (or **Home** button): Close an open modal or return to the Main Menu.
