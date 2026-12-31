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

| Element | Peak Spring (Mar–Apr, 61d) | Peak Summer (Jun–Jul, 61d) | Peak Autumn (Sep–Oct, 61d, Ref) | Peak Winter (Dec–Jan, 62d) | 1-Month Gradual Transitions (Feb, May, Aug, Nov) |
|---------|----------------------------|----------------------------|----------------------------------|----------------------------|--------------------------------------------------|
| **Canopy Foliage** (`Sec 02` & Legacy) | Fresh lime-emerald + soft blush-rose tips (never clipped white) | Dense deep emerald (`100%`) | Exact original gold/vermilion/crimson | **Gradual whole-winter `winterShed`: Nov `0→34%`, Dec–Jan 18 `34→92%`, brief bare peak ONLY Jan 19–25 (~6 days), Feb buds `78→0%`** | **Per-leaf `aInstSeed` mixing!** Zero unprompted white leaves in Nov/Feb/May; **Snow attaches & Rain beads droplets in ANY season** |
| **Trunk, Branches, Twigs & Hanging Cliff Roots** | Damp olive-emerald moss on lower roots & upper forks + pale lichen patches | Weathered grey-brown bark with cool shaded crevice moss & lichen | **Default approved warm grey-brown bark (100% untouched in clear Autumn)** | Cool slate bark + rime frost ridges + clumped snow pillows on forks/roots + ice glaze | **Wet rain darkens deep bark furrows faster than ridges (`roughness 0.90 → 0.38`)**; coupled wind sway & shadow pass |
| **Circular Stone Pathway (`Sec03_CobblestonePathway`)** | Damp emerald moss along grass edges & stream banks | Sunlit buff/slate/sandstone mix + wet bank moss | Warm ochre dust & leaf-stain along grass borders; damp stream-side stones | Crisp frost rim in Clear Winter; **icy glaze on water-bordering stones (`uFreeze`)**; snow banks along grass edges | **4 distinct sculpted 3D stone variants (`InstancedMesh` per variant)**, organic irregular layout, `aWaterProx` + `aGrassProx` + glossy wet rain (`roughness 0.86 → 0.34`) |
| **Floating Island Cliffs, Corner Slabs, Pavers, Boulders & Pebbles** | Clean warm grey-brown | Sunlit warm stone | Exact sedimentary strata & granite ochre | Crisp frost in Clear Winter; full snow caps in Snow + cliff-lip `icicleFactor` | **Fastest wetting** (`roughness 0.90 → 0.44`); glossy dark stone in rain |
| **Top Soil & Feathered Splat Turf** | Fresh spring green turf | Deep summer emerald turf | Rich warm brown soil + golden thatch | Smooth white snow blanket (thaws to `snowMeltSlush` in Winter + Rain!) | **Slowest drying** (`roughness 0.93 → 0.52`); dark damp mud tint in rain |
| **Interactive Grass System** (`Wild` / `Fine` / `Tall` / `Clump`, `Autumn` / `Straw` / `Russet` / `Meadow`) | Fresh green tint (`#96C85A`), preserves user style/range/area | Lush emerald tint (`#5E9836`) | Preserves user texture & palette (`#FFFFFF` mul) | **~62% sheltered frosted tufts peek through snow (`seasonH = 0.54`) with clumped snow tips** | **Snow pearls attach to blades & Rain beads glossy wet droplets in ANY season**; morning fog dew & wind sway |
| **Scattered Ground Leaves** | Hidden *(removed per user request)* | Hidden *(removed)* | Hidden *(removed — no glitching leaves)* | Hidden *(removed)* | Disabled cleanly so only falling airborne leaves animate |
| **Falling Airborne Leaves** | Pink blossoms (`#FFB8D2`) | Reduced green leaves (`#56A430`) | Full blazing orange/red/gold | Hidden (`0` leaves; snowflakes fall) | Matches live tree canopy via **`Match Tree`** toggle; heavier faster drop in rain; wind-coupled |
| **Streams, Waterfalls & Mist** (`2` hero channels) | Clear brisk runoff (`Water` reflections) | Warm sunlit teal + live sky reflection | Clear reflective Three.js `Water` + 3D volumetric plunging waterfalls & droplets | **Frozen crystalline glacial ice streams & icicle waterfalls** (`uFreeze`, cracks, snow edges, `flow → 0.02×`, mist/droplets damped) | **Freezes whenever Snow / Heavy Snow occurs in ANY season** (thaws partway in rain); rain surges flow up to `2.15×` + turbidity |
| **Moss, Ferns & Ivy Vines** *(code retained, hidden pending rework)* | Lush damp emerald | Dense green | Subtle muted green | Dormant / snow-capped | Thrives in rain & fog dew; frosted in winter |
| **Weather Particles & Sky Clouds** | Optional blossoms | Clear / rain / storm | Clear / fog / rain / windstorm | Snow / heavy snow / fog | Bounded GPU pools (`40%` on Low); overcast dims sky/stars/rays |

**Real Coupled Calendar Rule (No 1-Night Season Flips!):**
- `Rotation` and `Revolution` share ONE strict `epochDays` clock: **24h solar rotation (`15°/h`) = EXACTLY `+1.0` calendar day**.
- Seasons never snap overnight: 4 peak **2-month** seasons alternate with 4 gradual **1-month** transition zones (`Feb`, `May`, `Aug`, `Nov`).
- Use the **`Year Date`** slider inside the top `Start Live Cycle` card or the **`1w/s`** scale button to inspect full multi-month transitions.

**Unified Permutation Matrix & Automated Verification:**
- All **4 Seasons × 7 Weathers × 4 Times of Day = 112 environmental permutations** are computed centrally by [`src/foundation/environmentMatrix.js`](src/foundation/environmentMatrix.js) and verified by [`scripts/verify_environment_matrix.mjs`](scripts/verify_environment_matrix.mjs).
- Clicking **`Start Live Cycle`** at the top of the right panel engages **`1h/s` day/night rotation + real 365-day seasonal revolution + Auto Weather + Wind On + Leaves On + dynamic disappearing ground leaves** in one click.

**Checklist for every new element:**
- [ ] Define its **Spring, Summer, Autumn, and Winter** visual/behavioral state in `environmentMatrix.js` (keep `Autumn` matching the approved `Classic (Ref)` default).
- [ ] Implement **non-destructive, reversible transitions** (shader uniforms, `WeakMap` backups, visibility/alpha masks — never delete original GLB buffers or geometries).
- [ ] Support **`uSnowCover`**, **`uRainWetness`**, and **`Fog`** where physically appropriate (upward normals catch snow; rain darkens & adds specular sheen).
- [ ] **Independent surface physics (no forced overlap across Season × Weather permutations):** Give each surface its own inertia/response (`soilWetness` dries slowest, `rockWetness` wets fastest with glossy roughness drop, `barkWetness` darkens gradually, `grassMoisture` catches fog dew & droops in rain, `frostBase` in Clear Winter vs deep `snowPack` in Snow/Heavy Snow, and **rain-on-snow thaw** melting snowpack during Winter + Rain).
- [ ] Follow **`worldPhysics.epochDays` → Month → Season** when **`Revolution`** / **`Start Live Cycle`** is enabled.
- [ ] Run `node scripts/verify_environment_matrix.mjs` after modifying interaction logic.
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

## 5. Locked Defaults & Persistence Rules

- **Default Startup State:** **Noon** (`azimuth: -28°`, `elevation: 64°`, `Cloud Ocean` sky, `Autumn` season, `Clear` weather, NO visible sun disc, `Full Scene` active), with **ALL dynamic toggles starting OFF** (`Start Live Cycle Off`, `Wind Off`, `Leaves Off`, `Rotation Off`, `Revolution Off`, `Auto Cycle Off`, `Auto Weather Off`).
- **Remember Settings (`localStorage`):** Persist user toggle states (`autumn-maple-settings-v1`) across reloads so users never have to re-toggle controls between sections.
- **Universal Coupling:** Every future element (floating island geometry, waterfalls, roots, rocks, vegetation, props) MUST connect cleanly to `WindController`, `SeasonController`, `WeatherController`, `DayNightController`, and `QualityManager` (never hardcode isolated colors, timers, or static lighting).

## 7. Dual-Source Sun & Moon Shadow Physics Rules

Every shadow-casting or shadow-receiving element follows unified physical rules driven by `lightingAndMaterials.js` (`sunLight.shadow.intensity`, `sunLight.shadow.radius`) and `customDepthMaterial` cutouts:

| Element | `castShadow` | `receiveShadow` | Effective Density | Notes |
|---------|--------------|-----------------|-------------------|-------|
| **Tree Trunk, Roots & Branches** | Yes | Yes | `1.0` (solid) | Continuous skeletal silhouette; persists through bare Jan 19–25 winter trough |
| **Canopy Foliage (`Sec02_MapleSprigs` & `EdgeLeaves`)** | Yes *(cutout)* | No | `~0.80–0.92` peak → `0.0` bare | Custom `RGBADepthPacking` depth shader shares live `uWinterShed` & GPU wind sway so dappled shadows match visible leaves pixel-for-pixel |
| **Drifting / Falling Leaves (`Sec02_DriftingMapleLeaves` & `LeafParticleSystem`)** | Yes *(cutout)* | No | `~0.75` per leaf | Individual moving leaf-shaped shadows glide across soil, stones, grass & boulders |
| **Circular Stone Pathway (4 variants)** | Yes | Yes | `1.0` (solid) | Low crisp bevel shadows anchoring hand-laid masonry |
| **Boulders, Pebbles & Island Cliffs** | Yes | Yes | `1.0` (solid) | Scaled `normalBias` prevents shadow acne on steep sedimentary cliff faces |
| **Interactive Grass Tufts** | No | Yes | Receiver only | Receives dappled canopy, falling-leaf, trunk & boulder shadows without blade aliasing |
| **Streams / Frozen Ice / Cloud Ocean** | No | Recessed bed | — | Ice/water sit inside carved shadow-receiving channels |

- **Sun Shadows (Daytime — 0.53° disc):** Crisp warmer-contrast shadows (`radius: 1.65` at Noon → `2.37` at Sunrise/Sunset; `intensity: 0.94` Clear Noon → `0.28` Heavy Rain/Snow/Fog overcast diffusion).
- **Moon Shadows (Nighttime — phase-scaled):** Softer cool silver-blue shadows scaled directly by `moonLuxFactor * moonUp` (`New Moon / below horizon` = **`0.0`**, `Quarter Moon` ≈ **`0.35–0.48`**, `Full Moon` ≈ **`0.72`**, `radius: 4.2 → 2.55`).

## 8. Verification Before Finishing

- Run `npm run build` with zero errors.
- Verify zero console/page/GLSL errors (including both `Classic (Ref)` and `GLB Mesh` modes if shaders changed).
- Test `Wind On` vs `Wind Off` and confirm new wind-reactive elements respond to `Intensity`, `Direction`, `Speed`, and `Turbulence`.
- Update the registry table in [WIND_PLAN.md](WIND_PLAN.md) with the element's status and exact source file.
