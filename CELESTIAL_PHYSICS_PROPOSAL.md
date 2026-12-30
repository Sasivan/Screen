# Proposal: Real-Physics Celestial System (Sun, Moon & Unified Relative World Physics)

> **Status:** Proposal & architecture specification (no scene code modified yet).  
> **Companion files:** [RULES.md](RULES.md) · [WIND_PLAN.md](WIND_PLAN.md)

## 1. Objective

Turn **Sun** and **Moon** into first-class **visible 3D scene elements** (with accurate lunar phase lighting and a real **opposite/rear-hemisphere Moon** orbit) and introduce a single **`WorldPhysics`** simulation kernel so **every element — existing and future** (Sky, Clouds, Wind, Lighting, Shadows, Tree, Grass, Airborne Leaves, Ground Leaves, Fog, Rain, Water, etc.) reacts **relatively and consistently** using real-world astronomical ratios and physical laws.

---

## 2. Core Real-World Physical Constants & Ratios

All angular positions, orbital rates, and light directions use **true astronomical values** in simulation space:

| Quantity | Real-World Value | Relative Ratio | Display Mapping (Scene) |
|----------|------------------|----------------|-------------------------|
| **Earth radius (`R_E`)** | `6,371 km` | `1.0` | Hillside sits on surface frame (`lat`, `lon`) |
| **Earth–Moon mean distance (`d_EM`)** | `384,400 km` | `60.34 R_E` | Mapped to sky dome `r = 116` (behind clouds `r = 120` layer sorting) |
| **Earth–Sun mean distance (`1 AU`)** | `149,597,870 km` | `389.17 × d_EM` (`23,481 R_E`) | Mapped to directional sky infinity `r = 118` |
| **Apparent angular diameter (Sun)** | `0.53°` (mean) | `1.02×` Moon | Visible sun disc `~0.55°`–`1.1°` (+ Mie corona glow) |
| **Apparent angular diameter (Moon)** | `0.52°` (mean) | `0.98×` Sun | Visible moon disc `~0.6°`–`1.4°` (with real sunlit terminator) |
| **Solar day (Earth rotation)** | `24.000 h` (`86,400 s`) | **`1.0000 day`** | `15.0°/hour` solar hour angle |
| **Sidereal day** | `23.9345 h` (`86,164 s`) | `0.99727 day` | Starfield drift relative to solar day |
| **Lunar sidereal month** | `27.3217 days` | `27.3217×` solar day | Moon orbits stars at `13.176°/day` |
| **Lunar synodic month (phase cycle)** | `29.5306 days` | `29.5306×` solar day | Moon lags Sun by `12.191°/day` (New → Full → New) |
| **Tropical year (Earth revolution)** | `365.2422 days` | `365.2422×` solar day | Sun declination `δ` cycles over `±23.44°` |
| **Earth axial tilt (obliquity)** | `23.439°` | — | Controls seasonal day length & solar noon height |
| **Moon orbital inclination** | `5.145°` to ecliptic | — | Realistic vertical offset from Sun (rear Full Moon clears shadow except near nodes) |
| **Surface gravity (`g`)** | `9.807 m/s²` | `1.0` | Drives falling-leaf terminal velocity & pendulum sway |
| **Noon sunlight vs. Full Moon** | `~100,000 lux` vs `~0.25 lux` | `~400,000 : 1` | Perceptually compressed under ACES Filmic: Day `1.0` → Full Moon `0.10–0.18` (readable twilight/night) |

> **Why compress only distance & night lux (and NEVER ratios/angles)?**  
> True distances (`389×` farther Sun) and true illuminance (`400,000×` dimmer Moon) cannot fit literally on a `r = 120` sky dome or an 8-bit sRGB display. We keep **every angle, relative orbital speed, lunar phase angle, seasonal tilt, and physical coupling 100% real**, while explicitly documenting the visual-radius and perceptual-exposure mapping.

---

## 3. Sun & Moon (Including Rear Moon) as First-Class 3D Elements

### A. Visible Sky Bodies (`src/elements/15_celestialBodies.js`)
- **Sun Element:**
  - Crisp solar photosphere disc (`~0.53°` scaled for visibility), radial Mie scattering corona, soft golden horizon flattening/reddening near elevation `0°–12°` (atmospheric refraction/extinction).
  - Rendered **behind clouds** (`renderOrder: -9`, occluded dynamically by cloud density in the sky shader!).
- **Moon Element (Front & Rear Hemisphere Visibility):**
  - Rendered as a **true 3D sphere/shader-billboard** placed strictly along the computed **`moonDir`** unit vector — visible from **any 360° orbit angle** (front, rear/back, side, top-down, look-up).
  - **Physically accurate "Rear Moon" / Full-Moon Opposition:** When `moonDir ≈ -sunDir` (rear side of the hillside relative to the Sun), the Moon rises as the Sun sets in **Full Moon** phase (`100%` sunlit!).
  - **Real Phase Terminator:** Fragment shader computes `dot(moonSurfaceNormal, sunDir)` directly from the live Sun vector:
    - Exact New / Waxing Crescent / First Quarter / Waxing Gibbous / Full / Waning Gibbous / Last Quarter / Waning Crescent shapes.
    - Subtle **subtle crater/maria albedo** procedurally generated (no external texture needed).
    - Faint cool blue-gray **Earthshine** (`~2–5%`) illuminating the unlit "dark/rear side" of the Moon when near Crescent/New phase, matching real reflected sunlight from Earth!
    - Optional faint atmospheric **lunar halo** when high humidity/cirrus clouds pass in front of a bright Full/Gibbous Moon.

### B. Dual-Source Celestial Lighting (`lightingAndMaterials.js`)
- **Daytime (`sunElev > 0°`):** Primary `DirectionalLight` = Sun; color shifts continuously via atmospheric optical mass (`airmass ≈ 1 / (sin(el) + 0.15·(el+3.885)^-1.253)`): crisp white-cream midday → warm gold → amber/crimson horizon.
- **Twilight (`-12° < sunElev <= 0°`):** Smooth crossfade across Civil (`0°` to `-6°`) and Nautical (`-6°` to `-12°`) twilight; sky deepens to indigo while warm horizon glow tracks `sunDir`.
- **Nighttime (`sunElev <= -6°`):** `DirectionalLight` seamlessly switches/blends to **Moonlight** aligned strictly to `moonDir`, with cool silvery-blue hue (`#A9C6F5`) and intensity scaled by real **lunar phase fraction**:
  ```js
  const elongation = Math.acos(clamp(sunDir.dot(moonDir), -1, 1));
  const moonPhaseFraction = (1 - Math.cos(elongation)) * 0.5; // 0 = New, 1 = Full
  // Opposition surge makes Full Moon noticeably brighter than Quarter Moon
  const moonLuxFactor = Math.pow(moonPhaseFraction, 1.35);
  ```
- **Shadows:** Active primary celestial body casts crisp directional shadows (Sun by day; Moon at night when `moonPhaseFraction > 0.25` and `moonElev > 5°`).

---

## 4. Relative Physics Coupling Matrix (Single Source of Truth)

```mermaid
flowchart LR
  Clock["Universal Sim Clock<br/>(Real-Time / 1m/s / 1h/s / 1d/s)"] --> Astro["Orbital Solver<br/>(Sun, Moon, Axial Tilt 23.44°,<br/>Lunar Inclination 5.145°)"]
  Astro --> Sky["Sky & Atmosphere<br/>(Rayleigh/Mie, Twilight, Stars)"]
  Astro --> Light["Dual Light Rig<br/>(Sun & Phase-Scaled Moon,<br/>Shadows, Exposure)"]
  Astro --> Thermal["Diurnal Thermal Model<br/>(Solar Heating → Air Buoyancy)"]
  Thermal --> Wind["WindController<br/>(Base Pressure Gradient +<br/>Thermal Gust Envelope)"]
  Sky --> Clouds["Clouds & Cirrus<br/>(Lit by Active Body,<br/>Drifts Along Wind Vector)"]
  Wind --> Clouds
  Wind --> Tree["Tree Branches & Foliage<br/>(Vertex-Weighted Sway +<br/>Per-Group Flutter)"]
  Wind --> Grass["Short & Tall Grass<br/>(Synced Rolling Gust Waves)"]
  Wind --> Leaves["Airborne & Ground Leaves<br/>(Gravity 9.81 m/s² + Drag +<br/>Windward Respawn)"]
  Light --> Tree
  Light --> Grass
  Light --> Leaves
  Light --> Terrain["Terrain, Boulders & Pebbles<br/>(Albedo, Shadows, Moon Tint)"]
```

### Real Relative Effects Between Elements
| Driver | Affected Element | Real Physical Coupling |
|--------|------------------|------------------------|
| **Earth Rotation (`24h`)** | Sun & Moon sky arcs, day/night | Exact `15°/h` solar rotation; Moon rises `~50.5 min` later each day |
| **Earth Revolution (`365.24d`)** | Sun declination (`±23.44°`), seasonal daylight | Higher noon arcs & longer days in summer; lower golden arcs in autumn/winter |
| **Moon Orbit (`27.32d` / `29.53d`)** | Moon position, phase, moonlight, rear moon | Exact `sunDir ↔ moonDir` phase angle; opposition Full Moon rises at sunset |
| **Sun Elevation & Airmass** | Sky color, horizon glow, stars, exposure | Rayleigh blue scatter + warm Mie horizon; stars fade in smoothly below `-4°` |
| **Sun & Moon Vectors** | Clouds & cirrus lighting | Cloud tops glow warm gold (day), coral-rose (sunset), silver-blue (Full Moon night); undersides reflect sky ambient |
| **Solar Heating Curve** | Wind thermal component | Diurnal breeze gently peaks ~2–3h after solar noon and calms pre-dawn (subtle modifier layered onto user's base wind preset!) |
| **Moon Tidal Effect** | Wind baseline | Real atmospheric lunar tide (`M2`) is tiny (`~0.1 hPa`) — keep subtle/negligible rather than exaggerating fake gusts |
| **Wind Vector & Turbulence** | Clouds, cirrus, branches, foliage, grass, falling/ground leaves | Single shared `uWindDir`, `uWindStrength`, `uWindTurbulence`; accumulated cloud/particle drift so changing direction never jumps |
| **Gravity (`9.81 m/s²`) + Drag** | Floating leaves (and future rain/snow) | Physical terminal fall speed modulated by upward wind gusts & air turbulence |

---

## 5. Time-Scale & Auto-Motion Controls (Real Ratios, Usable Speeds)

Because real rotation (`24h`), lunar month (`29.53d`), and revolution (`365.24d`) are too slow to watch at `1×`, provide **exact-ratio time-lapse multipliers** so every body stays **strictly synchronized**:

| Time Scale Button | Effective Speed | 1 Full Day (`24h`) | 1 Lunar Month (`29.53d`) | 1 Year (`365.24d`) |
|-------------------|-----------------|--------------------|--------------------------|--------------------|
| **`Real (1×)`** | `1 s / s` | 24 hours | 29.53 days | 365.24 days |
| **`1m / s`** | `60×` | 24 min | ~11.8 hr | ~6.1 days |
| **`1h / s`** | `3,600×` | 24 sec | ~11.8 min | ~2.4 hr |
| **`1d / s`** | `86,400×` | 1 sec | ~29.5 sec | ~6.1 min |
| **`Manual`** | Scrub date/time/angle | Direct user control | Direct phase control | Direct season control |

- **Auto-Rotate** advances **sidereal Earth rotation** (turning both Sun & Moon coherently across the sky at true relative lag: Moon shifts `~12.19°/day` eastward relative to Sun!).
- **Auto-Revolve** advances **orbital epoch (days)** — moving Earth around the Sun (`±23.44°` declination) AND advancing the Moon along its `27.3217d` inclined orbit (`5.145°`) simultaneously in true ratio!
- Users can still **override/drag** the Sun or Moon on the interactive orbital plane directly for instant art-direction (automatically switching to `Manual` override badge, matching our `Quality` panel UX!).

---

## 6. Proposed Modular Architecture (Future Implementation)

1. **`src/foundation/worldPhysics.js` (new):**
   - Pure JS astronomical + physics solver (no Three.js rendering bloat): Julian/sim epoch `simSeconds`, `latitude` (default `35.68°N` — classic Kyoto/Tokyo autumn maple latitude!), `earthAxialTilt = 23.439°`, `lunarInclination = 5.145°`, solar & lunar direction vectors, phase angle & illumination fraction, airmass, twilight factor, diurnal thermal wind multiplier, gravity `9.81 m/s²`.
2. **`src/elements/15_celestialBodies.js` (new):**
   - Visible Sun disc + Mie corona and visible 3D phased **Moon** (front & rear hemisphere, earthshine, procedural lunar maria, cloud-occluded `renderOrder`).
3. **Upgraded `src/foundation/lightingAndMaterials.js`:**
   - Smooth Sun ↔ Twilight ↔ Phase-Scaled Moonlight transition; moonlit clouds & canopy/bark bounce at night.
4. **Upgraded `src/elements/13_skyboxAndClouds.js`:**
   - Day/twilight/night sky scatter, subtle starfield fading in below `-4°`, accumulated wind-vector cloud/cirrus drift, active primary light cloud shading.
5. **Upgraded `src/foundation/windController.js`:**
   - Accepts `thermalFactor` from `worldPhysics`, adds per-element weights/toggles from [WIND_PLAN.md](WIND_PLAN.md) (`Tree`, `Branches`, `Grass`, `Clouds`, `Falling Leaves`, `Ground Leaves`).
6. **Upgraded Control Dock UI (`index.html`, `styles.css`, `script.js`):**
   - Interactive **Orbital Plane Canvas** showing **Hillside/Earth center + Sun + Moon (live phase disc!) + inclined lunar orbit track + twilight horizon terminator**.
   - Time-scale bar (`Real | 1m/s | 1h/s | 1d/s | Manual`), **Auto-Rotate** (real `24h` ratio), **Auto-Revolve** (real `27.32d` / `365.24d` ratios), **Moon Phase** readout (e.g. `Waxing Gibbous · 82%`), **Latitude** slider, and **Physical Coupling** toggles (keep `Ref Sun` one-click preset intact!).

---

## 7. Phased Rollout Plan

1. **Step 1:** Implement `src/foundation/worldPhysics.js` (unit-tested astronomical solver confirming `24h`, `27.3217d`, `29.5306d`, `365.2422d` ratios & opposition Full Moon = `100%` phase).
2. **Step 2:** Create `src/elements/15_celestialBodies.js` (visible Sun + phased Rear/Front Moon with earthshine) & verify 360° orbit visibility.
3. **Step 3:** Upgrade `13_skyboxAndClouds.js` + `lightingAndMaterials.js` (twilight/night scattering, stars, moonlight clouds, phase-scaled moon shadows).
4. **Step 4:** Wire `thermalFactor` + accumulated wind vector into `windController.js`, `11_floatingLeafParticles.js`, `08_dryGrassShort.js`, `09_dryGrassTall.js`, and `10_fallenLeafPatches.js`.
5. **Step 5:** Upgrade the interactive **Sun & Moon Orbit Plane** UI + time-scale selector + `Moon` readout & run Playwright verification (noon, sunset, full rear moon night, quarter moon, `Low`/`Medium`/`High` quality, zero GLSL errors, zero scroll).

---

## 8. Open Decisions to Confirm Before Implementation

- **Default opening view:** Keep the exact current **`Classic (Ref)` daytime `Ref Sun`** view on page load (with the rear/dim daytime Moon accurately positioned on the far side of the sky dome) — yes/no?
- **Auto-motion at startup:** Start paused at `Ref Sun` (user toggles `Rotation`/`Revolution`), or start gently ticking in `Real (1×)`? (Recommend: `Real (1×)` subtly ticking or paused at `Ref Sun` so the scene stays faithful to the screenshot at load.)
- **Thermal wind coupling:** Should `Solar Heating` modulate the user's chosen Wind preset automatically (default `On`, subtle `±25%`), with a toggle to lock manual wind constant?
