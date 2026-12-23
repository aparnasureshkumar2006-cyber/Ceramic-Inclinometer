# G1570: Ceramic Inclinometer

A hard, balance-driven **2D action-puzzle** game built with pure HTML5 Canvas, CSS, and vanilla ES Modules. Navigate smoky pottery kiln chambers by balancing **brass plumb-bobs** across **kiln-glaze inclinometer assemblies** to grade steep switchbacks without tipping your fragile ceramic amphora.

**Live Game:** [https://aparnasureshkumar2006-cyber.github.io/Ceramic-Inclinometer/](https://aparnasureshkumar2006-cyber.github.io/Ceramic-Inclinometer/)

---

## Levels

| Level | Name | Focus |
| --- | --- | --- |
| **Level 1** | **Two-Node Chamber** | Single-screen introductory layout with **2 coupled inclinometer nodes**, full kiln illumination, and **no active thermal crack lines**. |
| **Level 2** | **Pyrometer Vault** | Advanced **4-node switchback** stage with visibility restricted to a **rotating spotlight cone** and active **thermal crack lines** that telegraph, rupture, scorch, and build chamber pressure. |

## Core Mechanics

- **Plumb-Bob Pendulum Physics:** Each glazed stoneware beam carries a damped brass teardrop plumb-bob driven by beam rotation and gravity, paired with a translucent amber **glaze meniscus bubble** inside its spirit-level glass tube.
- **Steep Switchback Grading:** Tilt beams carefully to align exit chevrons and guide the strapped celadon amphora down curved terracotta rebound chutes into the next tier — slam a beam too steeply and the vessel tips and shatters!
- **Rotating Spotlight Cone (Level 2):** An overhead brass pyrometer lantern sweeps a volumetric cone through the darkened kiln vault, while faint ember glow from the vessel, goal cradle, and erupting fissures keeps every hazard fair and readable.
- **Thermal Crack Lines (Level 2):** Jagged glowing fissures cycle through *dormant → telegraph → active → cooling*. Lingering over an active crack drains integrity and spikes wobble; clearing switchbacks vents thermal pressure.
- **Stabilizer Brake:** Hold `Space` to damp velocity and tip wobble at the cost of a regenerating brake reserve.
- **Procedural Kiln Audio:** Web Audio synthesizer generates ceramic grading ticks, balance chimes, transfer clinks, bumper impacts, fissure snaps, shatter bursts, and victory kiln bells.

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Tilt active inclinometer node |
| `Q` / `E` | Fine micro-grade trim |
| `W` / `S`, `↑` / `↓`, `Tab`, or `1–4` | Switch active inclinometer node |
| **Mouse Click / Drag** | Select any node and drag directly to grade its tilt |
| `Space` | Hold stabilizer brake |
| `R` | Instant restart current chamber |
| `P` / `Esc` | Pause / Resume |
| `M` | Mute / Unmute audio |

## Architecture

```text
ceramic-inclinometer/
├── index.html              # Single-screen canvas shell, HUD, and modal overlays
├── styles.css              # Warm refractory kiln UI, meters, node pills, and modals
├── src/
│   ├── config.js           # Virtual canvas size, physics constants, palette, storage keys
│   ├── math.js             # Angle, damping, coordinate, and segment-distance helpers
│   ├── state.js            # Custom game state schema, scoring, and localStorage persistence
│   ├── levels.js           # Level 1 (2-node calm) & Level 2 (4-node spotlight + cracks)
│   ├── physics.js          # Fixed-timestep plumb-bob, beam coupling, vessel tip & chute physics
│   ├── cracks.js           # Level 2 thermal crack generation, lifecycle, and hazard checks
│   ├── spotlight.js        # Offscreen rotating volumetric spotlight cone mask
│   ├── particles.js        # Embers, glaze sparks, clay dust, and shatter shard system
│   ├── sprites.js          # Procedural kiln brick backdrop, amphora, and plumb-bob renderers
│   ├── renderer.js         # Full 2D scene compositor with alignment chevrons and guides
│   ├── audio.js            # Procedural Web Audio kiln & ceramic foley engine
│   ├── input.js            # Unified keyboard + pointer drag controller
│   ├── hud.js              # Live HUD synchronization, node pills, and result screens
│   └── main.js             # Fixed-timestep loop, hooks, and window.__GAME_STATE__ telemetry
├── tests/
│   └── physics-check.mjs   # Automated Node physics & solvability verification script
└── .github/workflows/
    └── pages.yml           # GitHub Actions CI + GitHub Pages deployment
```

## Run Locally & Verify

No build step or external dependencies required — serve the root directory with any static HTTP server:

```bash
# Run automated physics verification
node tests/physics-check.mjs

# Serve locally (example using Python)
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Deployment

Pushing to `main` runs `.github/workflows/pages.yml`, which executes the physics verification suite and publishes the static site directly to **GitHub Pages**.

## License

Released under the [MIT License](./LICENSE).
