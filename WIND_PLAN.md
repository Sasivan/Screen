# Wind Interaction Element Registry & Detailed Plan

Master inventory of **every scene element** and how it interacts with the centralized `WindController` (`src/foundation/windController.js`).  
Per [RULES.md](RULES.md), **every new element added to the scene must be checked and added to this table and the Wind UI section.**

## 1. Current Element Matrix

| # | Element | Source File | Mode | Status | Wind Weight | Strategy | Low-Quality Fallback |
|---|---------|-------------|------|--------|-------------|----------|----------------------|
| 1 | **Tree Canopy Foliage (Classic)** (`SwirlingMapleSprigs_v1/v2/v3` + `EdgeLeaves`) | `src/elements/_swirlingCanopy.js` | Reactive | ✅ Live (Phase 2A) | `1.00×` (edge `1.18×`) | GPU `ShaderMaterial` + branch-coupled sway + per-group phase (`0, 1.42, 2.84, 4.25`) | Drops turbulence noise term |
| 2 | **Tree Canopy Foliage (GLB)** (`EXT_mesh_gpu_instancing`, 6,600 instances) | `src/foundation/windController.js` | Reactive | ✅ Live (Phase 2A) | `0.86–1.14×` per group | GPU `onBeforeCompile` preserving PNG maps, shadows & `instanceColor` | Drops turbulence noise term |
| 3 | **Main Branches & Twigs (Classic)** | `src/elements/01_trunkAndBranches.js` | Reactive | ✅ Live (Phase 2A) | `0.00` base → `1.00` outer tips | GPU vertex-weighted bend (`GLSL_BRANCH_WIND_FN`) | Drops turbulence noise term |
| 4 | **Main Branches & Twigs (GLB)** (`TrunkAndMainBranches`, `Twig_1..4`) | `src/foundation/windController.js` | Reactive | ✅ Live (Phase 2A) | `0.00` base → `1.00` outer tips | GPU `onBeforeCompile` sharing identical bend field (no twig gapping) | Drops turbulence noise term |
| 5 | **Lower Trunk & Buried Roots** | `01_trunkAndBranches.js` / GLB mesh 0 | Anchor | ✅ Stable (`y <= 0.75`) | `0.00` | Masked out via `smoothstep(0.75, 2.95, y)` & radial mask | Same (`0` cost) |
| 6 | **Short Dry Grass** (1,600 blades) | `src/elements/08_dryGrassShort.js` | Reactive | ✅ Live (Phase 2A) | `1.00×` | GPU `onBeforeCompile` (`uGrassTime`, `uGrassStrength`, `uGrassDir`) | Already single-wave cheap |
| 7 | **Tall Dry Grass** (560 blades) | `src/elements/09_dryGrassTall.js` | Reactive | ✅ Live (Phase 2A) | `1.15×` | Shared `createGrassMaterial` with slight phase offset (`+0.8`) | Already single-wave cheap |
| 8 | **Sky Cumulus Clouds & Cirrus Wisps** | `src/elements/13_skyboxAndClouds.js` | Reactive | ⏳ Planned (Next) | `0.20–0.45×` (altitude-scaled) | GPU sky-dome shader: replace fixed `t * 0.0085` drift with `uWindDir` + `uWindTime` + soft morph | Keeps drift, skips extra FBM warp |
| 9 | **Airborne Multi-Shape Leaves** (`512px` veined maple/oval/willow, **0 fixed**) | `src/elements/11_floatingLeafParticles.js` | Reactive (CPU instanced) | ✅ Live (reworked) | Shape/size mass & drag + `9.81 m/s²` | Pendulum side-slip flutter, terrain landing, wind-slide & fade duration, upwind respawn, zero fixed sky leaves | Same (42 instances) |
| 9b | **Falling Autumn Leaf Pool** (`LeafParticleSystem`, 20–400 bounded) | `src/foundation/leafParticleSystem.js` | Reactive (CPU instanced pool) | ✅ Live (Phase 2B) | User `0–2.0×` + `9.81 m/s²` drag | Single `InstancedMesh`, deterministic PRNG, `getTerrainHeight` collision & dwell recycling, wind-coupled trajectory | Auto-scales pool to `40%` on `Low` |
| 10 | **Fallen Ground Leaves** (10,000 leaves) | `src/elements/10_fallenLeafPatches.js` | Reactive (subtle) | ⏳ Planned (Later) | `0.05–0.18×` (strong gusts only) | GPU `onBeforeCompile` tiny flutter/edge-lift on exposed ridge leaves during `Moderate`/`Strong` wind | Disabled (`0.00`) on `Low` |
| 11 | **Hillside Boulders** (4 slabs) | `src/elements/06_hillsideBoulders.js` | Static | ✅ Anchor | `0.00` | None (embedded stone) | N/A |
| 12 | **Ground Pebbles** (32 pebbles) | `src/elements/07_groundPebbles.js` | Static | ✅ Anchor | `0.00` | None (embedded stone) | N/A |
| 13 | **Hillside Terrain** | `src/elements/12_hillTerrain.js` / GLB mesh 9 | Static | ✅ Anchor | `0.00` | None (ground surface) | N/A |
| 14 | **Rain Streaks, Snowflakes & Spring Blossoms** (`900`/`620`/`140` GPU-wrapped pools) | `src/elements/16_weatherParticles.js` | Reactive (GPU shader) | ✅ Live (Phase 2D) | Slant/drift scaled by `uWindDir` + `uWindStrength` | Single `InstancedMesh` per particle type, GPU `mod()` wrap, day/night lit | Auto-scales pools to `40%` on `Low` |
| 15 | **Component 01: Cloud Ocean Sky & Lower Sea** (`260` puffs + volumetric horizon sea) | `src/elements/17_cloudOceanSky.js` (+ `cloudOceanTSL.js`) | Reactive (GPU + instanced drift) | ✅ Live (Comp 01) | Accumulated `uCloudDrift` from `WindController` | 360° volumetric sunset cloud sea + instanced puff sea, NO visible sun disc, TSL WebGPU companion | Low: single-pass shader + `90` puffs |
| 16 | **Section 01: Bare Floating Island** (`AutumnMaple_Section01_Island`) | `src/elements/18_floatingIslandBase.js` | Static | ✅ Anchor | `0.00` | Geological rock/soil base seated beneath tree; couples snow/rain shaders only | Same (`0` cost) |
| 17 | **Section 02: Central Autumn Maple** (`AutumnMaple_Section02_Tree`) | `src/elements/19_autumnMapleSec02.js` | Reactive (GPU + 68-leaf pool) | ✅ Live (Sec 02) | `0.00` roots/base → `1.15×` outer edge leaves | GPU wind sway/flutter, deciduous Winter shedding, backlit golden-to-crimson crown, optional WindController-coupled drifting leaf pool | Drops turbulence noise term |
| 18 | **Section 03: Island Dressing Kit** (`AutumnMaple_Section03_ItemsOnIsland`) | `src/elements/20_itemsOnIslandSec03.js` | Reactive (GPU + dynamic ground leaves + mist drift) | ✅ Live (Sec 03) | `0.00` pavers/boulders/roots → `0.22–0.48×` grass/ferns/vines/mist; dry ground leaves scatter along `uWindDir` | Instanced pavers, 3 cleaved boulder variants, 760 pebbles, interactive multi-style grass (`Wild`/`Fine`/`Tall`/`Clump`, 4 textures, range/area), **6,400 lifecycle dynamic ground leaves** (age/fade/disappear/respawn/rain-pin/wind-scatter), 2 surging/freezing streams & waterfalls + 3-tier mist (`ferns`/`moss`/`ivy` retained hidden) | Single-wave GPU wind shader + 4-slice ground leaf lifecycle |

---

## 2. Detailed Plan for Upcoming Wind Elements

### A. Sky Cumulus Clouds & Cirrus Wisps (`13_skyboxAndClouds.js`)
- **Current state:** Clouds drift continuously at a fixed hardcoded rate (`rotY(dir, -t * 0.0085)` and `drift = vec3(t * 0.007, 0.0, 0.0)`), ignoring `WindController` direction, speed, intensity, and `Wind Off`.
- **Target behavior:**
  - Add `setWind(sharedUniforms)` to `createSkyboxAndClouds()` accepting `uWindDir`, `uWindStrength`, `uWindTurbulence`, and `uWindTime`.
  - **Cumulus bank (lower altitude):** Drift smoothly along `uWindDir` scaled by `uWindStrength` (keeping a subtle optional ambient drift floor or full stop when `Clouds` wind toggle is `Off` / `Wind Off`).
  - **High-altitude cirrus wisps:** Drift faster (`~1.6×`) with subtle shear distortion driven by `uWindTurbulence`.
  - **Smooth direction changes:** Accumulate a `vec2 cloudOffset` on CPU each frame (`cloudOffset += windDir * speed * strength * dt`) rather than multiplying `uWindDir * uTime`, so rotating wind direction **never snaps/teleports the sky!**
- **Performance:** Zero extra geometry; reuses existing shader uniforms. On `Low` quality, keep drift and skip turbulence shear.

### B. Floating / Falling Sky Leaves (`11_floatingLeafParticles.js`)
- **Current state:** Uses hardcoded `speedX = 0.42..0.56` and `gust = 0.78 + 0.42 * Math.sin(elapsed * 0.65)` independently of `WindController`.
- **Target behavior:**
  - Pass `windState` (`direction`, `effectiveStrength`, `turbulence`, `enabled`) into `fallingLeaves.update(elapsed, dt, wind)`.
  - Drive horizontal velocity directly along `(cos(dir), sin(dir)) * strength`, scale tumble/spin frequency by `speed` + `turbulence`, and add brief upward gust lift on strong bursts (`strength > 1.0`).
  - **Respawn windward:** Recycle exited leaves along the **upwind** edge (opposite `uWindDir`) instead of always respawning on `-X`, so rotating wind direction looks physically continuous from every orbit angle!
  - **Wind Off:** Leave airborne particles gently settling downward under light drag (or optionally pause horizontal drift).

### C. Short & Tall Dry Grass Refinement (`08_dryGrassShort.js`, `09_dryGrassTall.js`)
- **Current state:** Already coupled to `uWindTime`, `uWindStrength`, and `uWindDir`!
- **Planned polish:**
  - Add **rolling gust waves** across the hillside (`dot(instancePos.xz, uWindDir)`) synchronized with the canopy gust wave so wind visibly sweeps **across the grass → up the tree → through the sky leaves**.
  - Add `uGrassTurbulence` high-frequency blade shiver when `turbulence > 0.5`.
  - Slightly lean blades in the wind direction during `Moderate`/`Strong` presets instead of only oscillating symmetrically.
  - Keep **Low** quality single-wave fallback (zero extra noise).

### D. Fallen Ground Leaves (`10_fallenLeafPatches.js`) — Optional Gust Detail
- **Current state:** Static `InstancedMesh` (10,000 leaves).
- **Planned behavior:**
  - Only activate when `uWindStrength > 0.85` (`Moderate`/`Strong` presets) using lightweight `onBeforeCompile` vertex lift so exposed ridge leaves occasionally rustle/tremble in place without floating wildly off the hill.
  - Automatically disabled on **`Low`** quality for maximum integrated-GPU FPS.

### E. Wind Control Dock Section — Per-Element Toggle List (`index.html`, `script.js`)
Add a compact **Element Interactions** toggle grid inside `#wind-panel` so users can independently enable/disable or tune wind on each element group:
- **Tree & Leaves** (`w-el-tree`, default `On`, multiplier slider `0.0–1.5×`)
- **Branches & Twigs** (`w-el-branches`, default `On`, multiplier slider `0.0–1.5×`)
- **Grass** (`w-el-grass`, default `On`, multiplier slider `0.0–1.5×`)
- **Sky Clouds** (`w-el-clouds`, default `On`, multiplier slider `0.0–1.5×`)
- **Falling Leaves** (`w-el-particles`, default `On`, multiplier slider `0.0–1.5×`)
- **Ground Leaves** (`w-el-ground`, default `Off` or subtle `0.3×`, GPU-only on `Med`/`High`)
- Subtle read-only badge note inside `#wind-panel` or future docs reminding that boulders/pebbles/terrain/trunk base are anchored (`0.00`).

---

## 3. Recommended Implementation Order

1. **Step 1 — Per-element weights inside `windController.js`** (`elements: { tree, branches, grass, clouds, particles, groundLeaves }` with `enabled` + `weight`).
2. **Step 2 — Sky Clouds & Cirrus** (`13_skyboxAndClouds.js` accumulated wind-vector drift so direction changes never jump).
3. **Step 3 — Floating Sky Leaves** (`11_floatingLeafParticles.js` wind-coupled vector + windward respawning).
4. **Step 4 — Rolling Gust Synchronization** (`08_dryGrassShort.js` + `09_dryGrassTall.js` traveling wave matched to canopy gusts + turbulence).
5. **Step 5 — Ground Leaves Gust Rustle** (`10_fallenLeafPatches.js`, GPU `onBeforeCompile`, off on `Low`).
6. **Step 6 — Wind UI Element Toggle Matrix** inside `#wind-panel` + automated Playwright diff verification per element (toggle each off individually and verify only that element stops!).
