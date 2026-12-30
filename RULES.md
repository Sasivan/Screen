# Project Rules — Autumn Maple 3D Scene

Mandatory conventions for every change and **every new 3D element** added to this repository.

## 1. Wind Interaction Check (Required for Every New Element)

Before marking any new scene element complete, **check whether it should react to wind** and register it in [WIND_PLAN.md](WIND_PLAN.md) **and** in the **Wind** control dock section (when wind-reactive):

- [ ] **Classify the element** in `WIND_PLAN.md` under one of:
  - **Reactive (GPU shader)** — preferred for instanced/dense geometry (leaves, grass, clouds, ground litter).
  - **Reactive (CPU instanced)** — only for low-count dynamic particles (e.g., `< 100` airborne leaves).
  - **Static anchor** — explicitly document why it does not move (e.g., boulders, pebbles, terrain, lower trunk/roots).
- [ ] **Connect to the single `WindController`** (`src/foundation/windController.js`) instead of hardcoding independent timers or oscillation speeds.
  - Respect `uWindTime`, `uWindDir`, `uWindStrength` (`0.0` when disabled), `uWindTurbulence`, and `uWindLowQuality`.
- [ ] **Add a per-element toggle / weight** to the **Wind** section (`#wind-panel`) when the element introduces a distinct motion group (e.g., `Tree`, `Grass`, `Sky Clouds`, `Falling Leaves`, `Ground Leaves`).
- [ ] **Check `Wind Off` behavior:** Setting `enabled: false` must cleanly stop (or smoothly decay to zero) all wind-driven displacement on the element.
- [ ] **Check both `Classic (Ref)` and `GLB Mesh` modes** if the element replaces or touches tree/foliage/branch geometry.
- [ ] **Provide a Low-quality fallback** (`uWindLowQuality > 0.5`) — skip multi-octave turbulence/extra noise taps on integrated GPUs.

## 2. Relative Real-World Physics Rule (Mandatory for All Future Elements)

Every new or updated element (celestial bodies, sky, clouds, weather, water, fog, foliage, grass, particles, lighting, shadows) MUST derive its behavior from the **unified relative world physics model** specified in [CELESTIAL_PHYSICS_PROPOSAL.md](CELESTIAL_PHYSICS_PROPOSAL.md):

- [ ] **No isolated fake timers or arbitrary speeds:** Drive motion, lighting, phase, and drift from the single shared simulation clock and physical ratios (`24h` solar day, `27.3217d` lunar sidereal orbit, `29.5306d` synodic month, `365.2422d` tropical year, `23.44°` axial tilt, `5.145°` lunar inclination, `9.81 m/s²` gravity).
- [ ] **Relative lighting & phase:** All emissive, diffuse, shadow, and atmospheric elements must react to the live **active celestial light vectors** (`sunDir` and `moonDir`, with lunar phase brightness derived from `sunDir · moonDir` and realistic twilight/night crossfade).
- [ ] **Relative motion & direction:** Weather, clouds, airborne particles, foliage, grass, and future physical elements must derive direction and drag from the shared wind vector and gravity; accumulate offsets per frame (`pos += vel * dt`) rather than multiplying `dir * time` so direction changes never teleport/snap.
- [ ] **Explicit display-mapping transparency:** Whenever true physical scale must be compressed for screen rendering (e.g., `r = 120` sky dome vs. `389×` Sun distance, or perceptible moonlight under ACES Filmic), keep **angles, phases, and relative speed ratios exact** and document the display mapping in code comments and the proposal.
- [ ] **Register dependencies:** Record what drives the new element and what it affects inside [CELESTIAL_PHYSICS_PROPOSAL.md](CELESTIAL_PHYSICS_PROPOSAL.md) (and [WIND_PLAN.md](WIND_PLAN.md) if wind-reactive).

## 3. Mandatory Environmental Coupling Rules (Seasons, Weather & Sun Revolution)

Every existing and **every future 3D element** must define how it responds across the unified **Revolution → Month → Season → Weather** pipeline (`worldPhysics.js` + `seasonController.js` + `weatherController.js`):

| Element | Spring (Mar–May) | Summer (Jun–Aug) | Autumn (Sep–Nov, Ref) | Winter (Dec–Feb) | Rain / Snow / Fog / Windstorm |
|---------|------------------|------------------|-----------------------|------------------|-------------------------------|
| **Canopy Foliage** | Fresh lime-emerald + blossom tips | Dense deep emerald (`100%`) | Exact original gold/vermilion/crimson | **Deciduous shedding (~90% dropped via `aInstSeed`, zero deletion)** | Top snow caps; wet sheen on rain; strong wind sway |
| **Trunk, Branches & Twigs** | Fresh damp bark + green bounce | Rich warm bark + green bounce | Exact original warm bark + orange bounce | Frosted cool bark + silver-blue bounce | **Upward snow caps**; darkened glossy wet bark in rain |
| **Boulders & Pebbles** | Subtle green moss on top facets | Subtle moss | Exact sandstone ochre | Crisp top snow caps | Darkened wet stone + lower roughness in rain |
| **Short & Tall Grass** | Fresh bright green | Lush emerald | Golden-amber dry grass | Frosted white tips, drooping lower | Wet darkening & downward droop in heavy rain/snow |
| **Terrain** | Green spring meadow | Deep summer meadow | Exact burnt-sienna earth texture | Smooth white snow blanket | Darker damp ground in rain; dynamic snow build/melt |
| **Fallen Leaf Carpet** | Hidden (clean meadow) | Hidden (clean meadow) | Full copper-crimson carpet | Buried under snow | N/A |
| **Falling Leaves** | Pink blossoms (`#FFB8D2`) | Reduced green leaves (`#56A430`) | Full blazing orange/red/gold | Hidden (`0` leaves; snowflakes fall) | Boosted in windstorm; wind-coupled trajectories |
| **Weather Particles** | Optional blossoms | Clear / rain / storm | Clear / fog / rain / windstorm | Snow / heavy snow / fog | Bounded GPU pools (`40%` on Low); day/night lit |

**Checklist for every new element:**
- [ ] Define its **Spring, Summer, Autumn, and Winter** visual/behavioral state (keep `Autumn` matching the approved `Classic (Ref)` default).
- [ ] Implement **non-destructive, reversible transitions** (shader uniforms, `WeakMap` backups, visibility/alpha masks — never delete original GLB buffers or geometries).
- [ ] Support **`uSnowCover`**, **`uRainWetness`**, and **`Fog`** where physically appropriate (upward normals catch snow; rain darkens & adds specular sheen).
- [ ] **Independent surface physics (no forced overlap across Season × Weather permutations):** Give each surface its own inertia/response (`soilWetness` dries slowest, `rockWetness` wets fastest with glossy roughness drop, `barkWetness` darkens gradually, `grassMoisture` catches fog dew & droops in rain, `frostBase` in Clear Winter vs deep `snowPack` in Snow/Heavy Snow, and **rain-on-snow thaw** melting snowpack during Winter + Rain).
- [ ] Follow **`worldPhysics.epochDays` → Month → Season** when **`Revolution`** is enabled (clicking `Revolution` automatically enables `Auto Weather`, which remains individually toggleable).
- [ ] Update this table whenever a new environmental element is introduced.

## 4. Asset & Rendering Rules

- Preserve **`EXT_mesh_gpu_instancing`** and embedded textures/`_COLOR_0` whenever loading or patching `public/models/autumn-maple.glb` (do not flatten `InstancedMesh` nodes into individual meshes).
- Avoid per-frame CPU loops updating matrices across thousands of instances; use GPU shaders (`ShaderMaterial` or `onBeforeCompile`) whenever possible.
- Do not modify the default `Classic (Ref)` visual appearance (`01_trunkAndBranches.js`, `_swirlingCanopy.js`, `12_hillTerrain.js`) unless explicitly requested.
- Properly dispose newly allocated geometries, materials, textures, and render targets.
- Only add free, open-source dependencies when genuinely necessary (prefer built-in `three` addons).

## 4. Control Dock & UI Rules

- Every new control module slots cleanly inside `#dock-body` as a collapsible `.panel-module` (matching `Sun`, `Camera`, `Quality`, `Wind`, `Export`) under the master `^` toggle (`#dock-toggle`).
- Keep zero page scroll (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`) across desktop (`1280×720`), tablet (`768×1024`), and mobile (`390×844`).
- Start secondary modules collapsed by default so the hero viewport stays unobstructed.

## 5. Verification Before Finishing

- Run `npm run build` with zero errors.
- Verify zero console/page/GLSL errors (including both `Classic (Ref)` and `GLB Mesh` modes if shaders changed).
- Test `Wind On` vs `Wind Off` and confirm new wind-reactive elements respond to `Intensity`, `Direction`, `Speed`, and `Turbulence`.
- Update the registry table in [WIND_PLAN.md](WIND_PLAN.md) with the element's status and exact source file.
