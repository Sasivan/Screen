import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { SCENE_CONFIG } from "./src/elements/14_paletteAndConfig.js";
import { createTrunkAndBranches } from "./src/elements/01_trunkAndBranches.js";
import { createSwirlingMapleCanopy } from "./src/elements/_swirlingCanopy.js";
import { createHillTerrain, getTerrainHeight } from "./src/elements/12_hillTerrain.js";
import { createHillsideBoulders } from "./src/elements/06_hillsideBoulders.js";
import { createGroundPebbles } from "./src/elements/07_groundPebbles.js";
import { createDryGrassShort, updateGrassWind } from "./src/elements/08_dryGrassShort.js";
import { createDryGrassTall } from "./src/elements/09_dryGrassTall.js";
import { createFallenLeafPatches } from "./src/elements/10_fallenLeafPatches.js";
import { createFloatingLeafParticles } from "./src/elements/11_floatingLeafParticles.js";
import { createSkyboxAndClouds } from "./src/elements/13_skyboxAndClouds.js";
import {
  DEFAULT_PRESET,
  loadScenePreset,
  loadAutumnMapleGLB,
  disposeObjectResources,
} from "./src/foundation/assetLoader.js";
import { createCameraController, CAMERA_PRESETS } from "./src/foundation/cameraController.js";
import { createLightingRig, enhanceGLBMaterials } from "./src/foundation/lightingAndMaterials.js";
import { createQualityManager, detectRecommendedQuality } from "./src/foundation/qualityManager.js";
import { createLoadingOverlay } from "./src/foundation/loadingOverlay.js";
import { createWindController } from "./src/foundation/windController.js";
import { createWorldPhysics } from "./src/foundation/worldPhysics.js";
import { createDayNightController, DAY_NIGHT_PRESETS } from "./src/foundation/dayNightController.js";
import { createSeasonController } from "./src/foundation/seasonController.js";
import { createWeatherController } from "./src/foundation/weatherController.js";
import { createWeatherParticles } from "./src/elements/16_weatherParticles.js";
import { createCelestialBodies } from "./src/elements/15_celestialBodies.js";
import { createLeafParticleSystem } from "./src/foundation/leafParticleSystem.js";

const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "default",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = DEFAULT_PRESET.sun.exposure;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 160);

const cameraCtrl = createCameraController({
  camera,
  domElement: canvas,
  presetConfig: DEFAULT_PRESET.camera,
});

const lighting = createLightingRig({ scene, renderer });
const loaderUI = createLoadingOverlay("scene-loader");
const windCtrl = createWindController({ preset: "breeze", direction: 18 });
const worldPhysics = createWorldPhysics({ sunAzimuth: -56, sunElevation: 34, lunarElongationDeg: 162 });
const dayNightCtrl = createDayNightController({ timeOfDay: DAY_NIGHT_PRESETS.morning.hour });
const seasonCtrl = createSeasonController("autumn");
const weatherCtrl = createWeatherController("clear");
const weatherParticles = createWeatherParticles({ maxRain: 900, maxSnow: 620, maxBlossoms: 140 });
const celestial = createCelestialBodies();

// Atmospheric environment & ground details complementing the loaded GLB scene
const sky = createSkyboxAndClouds();
const boulders = createHillsideBoulders();
const pebbles = createGroundPebbles({ count: 32 });
const shortGrass = createDryGrassShort({ count: 1600 });
const tallGrass = createDryGrassTall({ count: 560 });
const fallenLeaves = createFallenLeafPatches({ count: 10000 });
const fallingLeaves = createFloatingLeafParticles({ count: 36 });
const leafSystem = createLeafParticleSystem({ maxPool: 400, initialPreset: "breeze" });
scene.add(sky, celestial.mesh, boulders, pebbles, shortGrass, tallGrass, fallenLeaves, fallingLeaves.mesh, leafSystem.mesh, weatherParticles.mesh);

// Classic exact reference tree, scaly bark, wind-animated swirling leaves & terrain (commit 3ab3a09 default!)
const classicGroup = new THREE.Group();
classicGroup.name = "ClassicAutumnMapleScene";
const classicTerrain = createHillTerrain({ size: 136, depth: 136, centerZ: 0, segments: 128 });
const classicTree = new THREE.Group();
classicTree.name = "ClassicSwirlingMaple";
const [treeX, , treeZ] = SCENE_CONFIG.treePosition;
classicTree.position.set(treeX, getTerrainHeight(treeX, treeZ) - 0.14, treeZ);
const classicTrunk = createTrunkAndBranches();
const classicCanopy = createSwirlingMapleCanopy({ sprigCount: 3400, edgeLeafCount: 3200 });
classicTree.add(classicTrunk, classicCanopy);
classicGroup.add(classicTerrain, classicTree);
scene.add(classicGroup);

let activeSource = "classic"; // 'classic' = exact commit 3ab3a09 look (default), 'glb' = loaded autumn-maple.glb
let loadedRoot = null;
let loadedInfo = null;
let enhancedMats = null;
let loadedPreset = structuredClone(DEFAULT_PRESET);
let lastLoadWarning = null;
let loadError = null;
let isReady = false;

function setSceneSource(src) {
  activeSource = src === "glb" && loadedRoot ? "glb" : "classic";
  classicGroup.visible = activeSource === "classic";
  if (loadedRoot) loadedRoot.visible = activeSource === "glb";
  sourceBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.source === activeSource));
}

const qualityMgr = createQualityManager({
  renderer,
  scene,
  camera,
  sunLight: lighting.sunLight,
  lighting,
  getMaterials: () => enhancedMats?.materials || [],
});

// --- Modular Control Dock State ---
const sunState = {
  ...DEFAULT_PRESET.sun,
  revPhase: 0.35,
  trail: [],
};

// DOM references
const dockToggle = document.querySelector("#dock-toggle");
const dockBody = document.querySelector("#dock-body");
const statusDot = document.querySelector("#sun-status-dot");

const sunToggle = document.querySelector("#celestial-toggle");
const sunPanel = document.querySelector("#celestial-panel");
const sunPhase = document.querySelector("#sun-phase");
const sunReadout = document.querySelector("#sun-readout");
const moonReadout = document.querySelector("#moon-readout");
const moonPhaseBadge = document.querySelector("#moon-phase-badge");
const moonLinkBtn = document.querySelector("#moon-link");
const tsBtns = Array.from(document.querySelectorAll(".ts-btn"));
const orbitCanvas = document.querySelector("#sun-orbit-canvas");
const orbitCtx = orbitCanvas?.getContext("2d");

const cloudDriftVec = new THREE.Vector2(0, 0);

const azInput = document.querySelector("#sun-azimuth");
const elInput = document.querySelector("#sun-elevation");
const intensityInput = document.querySelector("#sun-intensity");
const warmthInput = document.querySelector("#sun-warmth");
const exposureInput = document.querySelector("#sun-exposure");
const speedInput = document.querySelector("#sun-speed");

const azVal = document.querySelector("#az-val");
const elVal = document.querySelector("#el-val");
const intensityVal = document.querySelector("#intensity-val");
const warmthVal = document.querySelector("#warmth-val");
const exposureVal = document.querySelector("#exposure-val");
const speedVal = document.querySelector("#speed-val");

const rotationBtn = document.querySelector("#sun-rotation");
const revolutionBtn = document.querySelector("#sun-revolution");
const shadowsBtn = document.querySelector("#sun-shadows");
const resetSunBtn = document.querySelector("#sun-reset");
const sunPresetBtns = Array.from(document.querySelectorAll(".sun-preset"));

const timeToggle = document.querySelector("#time-toggle");
const timePanel = document.querySelector("#time-panel");
const timeBadge = document.querySelector("#time-badge");
const timeVal = document.querySelector("#time-val");
const timeSlider = document.querySelector("#time-slider");
const timePresetBtns = Array.from(document.querySelectorAll(".time-preset"));
const timeAutoBtn = document.querySelector("#time-auto");
const timeRaysBtn = document.querySelector("#time-rays");
const timeFogBtn = document.querySelector("#time-fog");
const timeSpeedInput = document.querySelector("#time-speed");
const timeSpeedVal = document.querySelector("#time-speed-val");
const timeStatusEl = document.querySelector("#time-status");

const cameraToggle = document.querySelector("#camera-toggle");
const cameraPanel = document.querySelector("#camera-panel");
const cameraBadge = document.querySelector("#camera-badge");
const cameraPresetBtns = Array.from(document.querySelectorAll(".camera-preset"));
const cameraResetBtn = document.querySelector("#camera-reset");

const qualityToggle = document.querySelector("#quality-toggle");
const qualityPanel = document.querySelector("#quality-panel");
const qualityBadge = document.querySelector("#quality-badge");
const qualityNote = document.querySelector("#quality-note");
const qualityBtns = Array.from(document.querySelectorAll(".quality-btn"));
const qDprInput = document.querySelector("#q-dpr");
const qDprVal = document.querySelector("#q-dpr-val");
const qShadowsBtn = document.querySelector("#q-shadows");
const qShadowSizeBtns = Array.from(document.querySelectorAll("[data-shadow-size]"));
const qShadowFilterBtns = Array.from(document.querySelectorAll("[data-shadow-filter]"));
const qAnisoBtns = Array.from(document.querySelectorAll("[data-aniso]"));
const qIblBtn = document.querySelector("#q-ibl");
const qBloomBtn = document.querySelector("#q-bloom");
const qBloomInput = document.querySelector("#q-bloom-strength");
const qBloomVal = document.querySelector("#q-bloom-val");
const sourceBtns = Array.from(document.querySelectorAll("[data-source]"));

const windToggle = document.querySelector("#wind-toggle");
const windPanel = document.querySelector("#wind-panel");
const windBadge = document.querySelector("#wind-badge");
const windEnabledBtn = document.querySelector("#wind-enabled");
const windRotateBtn = document.querySelector("#wind-rotate");
const windPresetBtns = Array.from(document.querySelectorAll(".wind-preset"));
const wIntensityInput = document.querySelector("#w-intensity");
const wDirInput = document.querySelector("#w-dir");
const wSpeedInput = document.querySelector("#w-speed");
const wTurbInput = document.querySelector("#w-turb");
const wIntensityVal = document.querySelector("#w-intensity-val");
const wDirVal = document.querySelector("#w-dir-val");
const wSpeedVal = document.querySelector("#w-speed-val");
const wTurbVal = document.querySelector("#w-turb-val");

const leavesToggle = document.querySelector("#leaves-toggle");
const leavesPanel = document.querySelector("#leaves-panel");
const leavesBadge = document.querySelector("#leaves-badge");
const leavesEnabledBtn = document.querySelector("#leaves-enabled");
const leavesResetBtn = document.querySelector("#leaves-reset");
const leafPresetBtns = Array.from(document.querySelectorAll(".leaf-preset"));
const lDensityInput = document.querySelector("#l-density");
const lSpeedInput = document.querySelector("#l-speed");
const lSpawnInput = document.querySelector("#l-spawn");
const lSizeInput = document.querySelector("#l-size");
const lWindInput = document.querySelector("#l-wind");
const lDensityVal = document.querySelector("#l-density-val");
const lSpeedVal = document.querySelector("#l-speed-val");
const lSpawnVal = document.querySelector("#l-spawn-val");
const lSizeVal = document.querySelector("#l-size-val");
const lWindVal = document.querySelector("#l-wind-val");
const leavesStatsEl = document.querySelector("#leaves-stats");

const exportToggle = document.querySelector("#export-toggle");
const exportPanel = document.querySelector("#export-panel");

const seasonToggle = document.querySelector("#season-toggle");
const seasonPanel = document.querySelector("#season-panel");
const seasonBadge = document.querySelector("#season-badge");
const seasonStatusEl = document.querySelector("#season-status");
const seasonResetBtn = document.querySelector("#season-reset");
const weatherToggle = document.querySelector("#weather-toggle");
const weatherPanel = document.querySelector("#weather-panel");
const weatherBadge = document.querySelector("#weather-badge");
const seasonBtns = Array.from(document.querySelectorAll(".season-btn"));
const weatherBtns = Array.from(document.querySelectorAll(".weather-btn"));
const wxIntensityInput = document.querySelector("#wx-intensity");
const wxDensityInput = document.querySelector("#wx-density");
const wxSpeedInput = document.querySelector("#wx-speed");
const wxIntensityVal = document.querySelector("#wx-intensity-val");
const wxDensityVal = document.querySelector("#wx-density-val");
const wxSpeedVal = document.querySelector("#wx-speed-val");
const wxAutoBtn = document.querySelector("#wx-auto");
const envResetBtn = document.querySelector("#env-reset");
const envStatusEl = document.querySelector("#env-status");

const originalGlbFoliageColors = new WeakMap();
const originalGlbTerrainColor = new WeakMap();
const tmpEnvFogColor = new THREE.Color();
const tmpSpringGreen = new THREE.Color("#7FB350");
const tmpSummerGreen = new THREE.Color("#4B8B32");
const tmpWinterFrost = new THREE.Color("#DCE7F5");
const tmpWhite = new THREE.Color("#FFFFFF");
const exportPngBtn = document.querySelector("#export-png");
const exportGlbBtn = document.querySelector("#export-glb");
const exportJsonBtn = document.querySelector("#export-json");
const copyJsonBtn = document.querySelector("#copy-json");
const exportStatus = document.querySelector("#export-status");

function fmtDeg(v) {
  const r = Math.round(v);
  return `${r < 0 ? "−" : ""}${Math.abs(r)}°`;
}

function getSkyBadgeLabel(physics, dn) {
  if (dn?.periodLabel) return dn.periodLabel;
  if (physics.sunElevation <= -6) return physics.phaseName === "New Moon" ? "Starlight" : "Night";
  if (physics.sunElevation <= 12) return physics.sunAzimuth < 0 ? "Sunrise" : "Sunset";
  if (Math.abs(physics.sunAzimuth) > 125) return "Backlit";
  if (physics.sunElevation >= 58) return "Noon";
  if (physics.sunAzimuth < -20) return "Morning";
  if (physics.sunAzimuth > 20) return "Afternoon";
  return "Midday";
}

function applySunState(next = {}, syncInputs = true) {
  Object.assign(sunState, next);
  sunState.elevation = THREE.MathUtils.clamp(sunState.elevation, -38, 88);
  sunState.azimuth = ((sunState.azimuth + 540) % 360) - 180;
  sunState.intensity = THREE.MathUtils.clamp(sunState.intensity, 0.4, 2.2);
  sunState.warmth = THREE.MathUtils.clamp(sunState.warmth, -100, 100);
  sunState.exposure = THREE.MathUtils.clamp(sunState.exposure, 0.75, 1.45);
  sunState.speed = THREE.MathUtils.clamp(sunState.speed, 0.2, 3.0);

  if (next.azimuth !== undefined || next.elevation !== undefined) {
    worldPhysics.setSun(sunState.azimuth, sunState.elevation);
  }
  if (next.rotation !== undefined || next.revolution !== undefined) {
    worldPhysics.setOptions({ autoRotate: sunState.rotation, autoRevolve: sunState.revolution });
  }
  const physics = worldPhysics.getState();
  sunState.azimuth = physics.sunAzimuth;
  sunState.elevation = physics.sunElevation;

  const dn = dayNightCtrl.getState({ azimuth: sunState.azimuth, elevation: sunState.elevation });
  const season = seasonCtrl.getState();
  const wx = weatherCtrl.getState();
  const effectiveWarmth = THREE.MathUtils.clamp(
    sunState.warmth + (dn.manualSunOverride ? 0 : dn.warmthBoost) + season.warmthOffset - wx.coolTint * 28,
    -100,
    100,
  );
  const effectiveIntensity = THREE.MathUtils.clamp(
    sunState.intensity * season.intensityMul * wx.lightDim,
    0.28,
    2.4,
  );
  tmpEnvFogColor.copy(dn.fogColor);
  if (season.fogTintMix > 0.005) tmpEnvFogColor.lerp(season.fogTintColor, season.fogTintMix * (1 - physics.nightFactor * 0.7));
  if (wx.overcast > 0.005) tmpEnvFogColor.lerp(wx.fogColor, wx.overcast * (1 - physics.nightFactor * 0.65));
  const combinedFogDensity = dn.fogEnabled ? dn.fogDensity + wx.fogAdd : wx.fogAdd;

  const { sunDirVec, sunColorObj, activeDirVec, elevNorm } = lighting.applySun({
    ...sunState,
    intensity: effectiveIntensity,
    warmth: effectiveWarmth,
    physics,
    fogColor: tmpEnvFogColor,
    fogDensity: combinedFogDensity,
  });
  if (Object.prototype.hasOwnProperty.call(next, "shadows")) {
    qualityMgr.setShadowsAllowed(sunState.shadows);
  }
  enhancedMats?.updateFoliageWarmth(elevNorm);
  const sunTint = physics.nightFactor > 0.5
    ? lighting.sunLight.color.clone().lerp(new THREE.Color("#9EC0F5"), 0.65)
    : lighting.sunLight.color;
  classicTrunk.userData.setSun?.(activeDirVec, sunTint, physics.nightFactor, physics.moonLuxFactor);
  classicCanopy.userData.setSun?.(activeDirVec, sunTint, elevNorm, physics.nightFactor, physics.moonLuxFactor);
  sky.userData.setCelestial?.(physics, sunColorObj, dn.rayStrength * (1 - wx.overcast * 0.85));
  sky.userData.setOvercast?.(wx.overcast);
  celestial.update(camera, physics, sunColorObj);
  fallingLeaves.setSun?.(activeDirVec, physics.nightFactor, physics.moonLuxFactor);
  leafSystem.setLighting(activeDirVec, physics.nightFactor, physics.moonLuxFactor);

  if (timeBadge) timeBadge.textContent = dn.timeLabel;
  if (timeVal) timeVal.textContent = `${dn.timeLabel} · ${dn.periodLabel}`;
  if (syncInputs && timeSlider) timeSlider.value = String(dn.timeOfDay);
  if (timeAutoBtn) timeAutoBtn.setAttribute("aria-pressed", String(dn.autoCycle));
  if (timeRaysBtn) timeRaysBtn.setAttribute("aria-pressed", String(dn.lightRaysEnabled));
  if (timeFogBtn) timeFogBtn.setAttribute("aria-pressed", String(dn.fogEnabled));
  if (timeSpeedInput && syncInputs) timeSpeedInput.value = String(dn.cycleSpeed);
  if (timeSpeedVal) timeSpeedVal.textContent = `${dn.cycleSpeed.toFixed(2)} h/s`;
  if (timeStatusEl) {
    timeStatusEl.textContent = `${dn.fogEnabled ? `Fog ${dn.fogColorHex}` : "Fog Off"} · Rays ${Math.round(dn.rayStrength * 100)}%`;
  }
  timePresetBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.timePreset === dn.periodId || btn.dataset.timePreset === dn.preset);
  });

  if (syncInputs) {
    if (azInput) azInput.value = String(Math.round(sunState.azimuth));
    if (elInput) elInput.value = String(Math.round(sunState.elevation));
    if (intensityInput) intensityInput.value = sunState.intensity.toFixed(2);
    if (warmthInput) warmthInput.value = String(Math.round(sunState.warmth));
    if (exposureInput) exposureInput.value = sunState.exposure.toFixed(2);
    if (speedInput) speedInput.value = sunState.speed.toFixed(1);
  }
  if (azVal) azVal.textContent = fmtDeg(sunState.azimuth);
  if (elVal) elVal.textContent = fmtDeg(sunState.elevation);
  if (intensityVal) intensityVal.textContent = `${sunState.intensity.toFixed(2)}×`;
  if (warmthVal) warmthVal.textContent = `${sunState.warmth > 0 ? "+" : ""}${Math.round(sunState.warmth)}`;
  if (exposureVal) exposureVal.textContent = sunState.exposure.toFixed(2);
  if (speedVal) speedVal.textContent = `${sunState.speed.toFixed(1)}×`;
  if (sunReadout) sunReadout.textContent = `☀ ${fmtDeg(physics.sunAzimuth)} · ${fmtDeg(physics.sunElevation)}`;
  if (moonReadout) moonReadout.textContent = `☾ ${fmtDeg(physics.lunarAzimuth)} · ${fmtDeg(physics.lunarElevation)}`;
  if (moonPhaseBadge) moonPhaseBadge.textContent = `${physics.phaseName} · ${physics.moonPhasePct}%`;
  if (sunPhase) sunPhase.textContent = getSkyBadgeLabel(physics, dn);

  const cssCol = `#${lighting.sunLight.color.getHexString()}`;
  if (statusDot) {
    statusDot.style.background = cssCol;
    statusDot.style.boxShadow = `0 0 10px ${cssCol}`;
  }

  rotationBtn?.setAttribute("aria-pressed", String(sunState.rotation));
  revolutionBtn?.setAttribute("aria-pressed", String(sunState.revolution));
  moonLinkBtn?.setAttribute("aria-pressed", String(physics.linkMoonToPhysics));
  shadowsBtn?.setAttribute("aria-pressed", String(sunState.shadows));
  tsBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.scale === physics.timeScaleId));

  sunPresetBtns.forEach((btn) => {
    const match =
      Math.abs(Number(btn.dataset.az) - sunState.azimuth) < 4 &&
      Math.abs(Number(btn.dataset.el) - sunState.elevation) < 4;
    btn.classList.toggle("is-active", match);
  });

  const prev = sunState.trail[sunState.trail.length - 1];
  if (!prev || Math.abs(prev.az - sunState.azimuth) > 1.2 || Math.abs(prev.el - sunState.elevation) > 0.8) {
    sunState.trail.push({ az: sunState.azimuth, el: sunState.elevation });
    if (sunState.trail.length > 26) sunState.trail.shift();
  }
}

// --- Live Interactive Solar Orbit Plane Canvas ---
function projectOrbitPoint(azDeg, elDeg, cx, cy, rx, ry, maxH) {
  const azRad = THREE.MathUtils.degToRad(azDeg);
  const elRad = THREE.MathUtils.degToRad(elDeg);
  const cosEl = Math.cos(elRad);
  return {
    x: cx + Math.sin(azRad) * cosEl * rx,
    y: cy + Math.cos(azRad) * cosEl * ry - Math.sin(elRad) * maxH,
    depth: Math.cos(azRad) * cosEl,
  };
}

function drawOrbitCanvas(elapsedSec) {
  if (!orbitCtx || !orbitCanvas || dockBody?.hidden || sunPanel?.hidden) return;
  const ctx = orbitCtx;
  const w = orbitCanvas.width;
  const h = orbitCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.62;
  const rx = w * 0.36;
  const ry = h * 0.16;
  const maxH = h * 0.44;
  const physics = worldPhysics.getState();

  ctx.clearRect(0, 0, w, h);

  // Sky dome gradient shifts Day -> Sunset -> Starlit Night live!
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (physics.nightFactor > 0.5) {
    bg.addColorStop(0, "#09152e");
    bg.addColorStop(0.65, "#152b54");
    bg.addColorStop(1, "#2a4978");
  } else if (physics.sunElevation < 18) {
    bg.addColorStop(0, "#19356e");
    bg.addColorStop(0.62, "#6c5f94");
    bg.addColorStop(1, "#de8f54");
  } else {
    bg.addColorStop(0, "#0c4287");
    bg.addColorStop(0.62, "#1f84dc");
    bg.addColorStop(1, "#62bbf7");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars on night/twilight dome
  if (physics.starVisibility > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${(physics.starVisibility * 0.85).toFixed(2)})`;
    for (let i = 0; i < 22; i++) {
      const sx = ((i * 73 + 19) % 98 + 1) * 0.01 * w;
      const sy = ((i * 41 + 11) % 48 + 3) * 0.01 * h;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.9 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Horizon / orbital plane disc
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  const discGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
  discGrad.addColorStop(0, physics.nightFactor > 0.5 ? "rgba(155, 195, 255, 0.20)" : "rgba(255, 224, 178, 0.28)");
  discGrad.addColorStop(0.65, "rgba(130, 200, 255, 0.14)");
  discGrad.addColorStop(1, "rgba(255, 255, 255, 0.07)");
  ctx.fillStyle = discGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.40)";
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.lineTo(cx + rx, cy);
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx, cy + ry);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.20)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = "700 17px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("N", cx, cy - ry - 14);
  ctx.fillText("S", cx, cy + ry + 14);
  ctx.fillText("W", cx - rx - 16, cy);
  ctx.fillText("E", cx + rx + 16, cy);

  // Dashed orbital track for Moon (inclined 5.145°!)
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 360 - 180;
    const e = 12 + Math.sin(THREE.MathUtils.degToRad(a)) * 16;
    const pt = projectOrbitPoint(a, e, cx, cy, rx * 0.96, ry * 0.96, maxH);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = "rgba(170, 206, 255, 0.36)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Sun trail
  if (sunState.trail.length > 1) {
    for (let i = 1; i < sunState.trail.length; i++) {
      const p0 = projectOrbitPoint(sunState.trail[i - 1].az, sunState.trail[i - 1].el, cx, cy, rx, ry, maxH);
      const p1 = projectOrbitPoint(sunState.trail[i].az, sunState.trail[i].el, cx, cy, rx, ry, maxH);
      const alpha = (i / sunState.trail.length) * 0.55;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = `rgba(255, 224, 130, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5 + (i / sunState.trail.length) * 3.0;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  // Clamp elevation visually inside orbit canvas while preserving true sign above/below horizon
  const sunPt = projectOrbitPoint(physics.sunAzimuth, THREE.MathUtils.clamp(physics.sunElevation, -28, 86), cx, cy, rx, ry, maxH);
  const moonPt = projectOrbitPoint(physics.lunarAzimuth, THREE.MathUtils.clamp(physics.lunarElevation, -28, 86), cx, cy, rx * 0.96, ry * 0.96, maxH);

  const drawRay = (pt, col) => {
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(cx, cy - 14);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  };

  const drawTree = () => {
    ctx.fillStyle = "rgba(12, 8, 8, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#523524";
    ctx.fillRect(cx - 3.5, cy - 16, 7, 18);
    const cg = ctx.createRadialGradient(cx + Math.sin(THREE.MathUtils.degToRad(physics.sunAzimuth)) * 8, cy - 26, 2, cx, cy - 24, 22);
    cg.addColorStop(0, physics.nightFactor > 0.5 ? "#7a98d4" : "#ffd452");
    cg.addColorStop(0.55, physics.nightFactor > 0.5 ? "#4a2b3d" : "#f05a1b");
    cg.addColorStop(1, "#2a0c0e");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy - 24, 15, 0, Math.PI * 2);
    ctx.arc(cx - 10, cy - 19, 10, 0, Math.PI * 2);
    ctx.arc(cx + 11, cy - 18, 9, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawSunOrb = () => {
    const pulse = 1 + Math.sin(elapsedSec * 3.4) * 0.08;
    const halo = ctx.createRadialGradient(sunPt.x, sunPt.y, 4, sunPt.x, sunPt.y, 30 * pulse);
    halo.addColorStop(0, "rgba(255, 250, 215, 0.95)");
    halo.addColorStop(0.36, "rgba(255, 195, 70, 0.50)");
    halo.addColorStop(1, "rgba(255, 165, 35, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunPt.x, sunPt.y, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sunPt.x, sunPt.y, dragTarget === "sun" ? 13 : 11, 0, Math.PI * 2);
    ctx.fillStyle = physics.sunElevation < 0 ? "#e8783a" : "#ffd654";
    ctx.fill();
    ctx.lineWidth = dragTarget === "sun" ? 3 : 2;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  };

  // Draw Moon orb WITH REAL LIVE PHASE SHADING right inside the control panel!
  const drawMoonOrb = () => {
    const r = dragTarget === "moon" ? 12.5 : 10.5;
    const glow = ctx.createRadialGradient(moonPt.x, moonPt.y, 3, moonPt.x, moonPt.y, 24);
    glow.addColorStop(0, `rgba(185, 215, 255, ${0.22 + physics.moonLuxFactor * 0.52})`);
    glow.addColorStop(1, "rgba(130, 175, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moonPt.x, moonPt.y, 24, 0, Math.PI * 2);
    ctx.fill();

    // Base dark side (Earthshine blue-gray)
    ctx.save();
    ctx.beginPath();
    ctx.arc(moonPt.x, moonPt.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#263759";
    ctx.fillRect(moonPt.x - r, moonPt.y - r, r * 2, r * 2);

    // Sunlit side pointing toward Sun on canvas
    const toSunAngle = Math.atan2(sunPt.y - moonPt.y, sunPt.x - moonPt.x);
    ctx.translate(moonPt.x, moonPt.y);
    ctx.rotate(toSunAngle);
    ctx.fillStyle = "#edf3ff";
    // Bright half toward Sun
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    // Elliptical terminator controlled by real phase fraction!
    const k = physics.moonPhaseFraction;
    const ex = Math.abs(2 * k - 1) * r;
    ctx.fillStyle = k >= 0.5 ? "#edf3ff" : "#263759";
    ctx.beginPath();
    ctx.ellipse(0, 0, ex, r + 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(moonPt.x, moonPt.y, r, 0, Math.PI * 2);
    ctx.lineWidth = dragTarget === "moon" ? 2.8 : 1.8;
    ctx.strokeStyle = dragTarget === "moon" ? "#ffffff" : "rgba(210, 230, 255, 0.85)";
    ctx.stroke();
  };

  // Depth-sort Tree, Sun & Moon so they realistically pass behind/in front of each other!
  const items = [
    { d: 0, fn: drawTree },
    {
      d: sunPt.depth,
      fn: () => {
        drawRay(sunPt, "rgba(255,228,150,0.48)");
        drawSunOrb();
      },
    },
    {
      d: moonPt.depth,
      fn: () => {
        drawRay(moonPt, `rgba(170,205,255,${0.25 + physics.moonLuxFactor * 0.35})`);
        drawMoonOrb();
      },
    },
  ];
  items.sort((a, b) => a.d - b.d);
  items.forEach((item) => item.fn());

  // Cache canvas hit coords for accurate drag-and-drop picking
  lastSunPt = sunPt;
  lastMoonPt = moonPt;
}

let dragTarget = null; // 'sun' | 'moon'
let lastSunPt = { x: 100, y: 100 };
let lastMoonPt = { x: 300, y: 100 };

function updateBodyFromOrbitPointer(e) {
  if (!orbitCanvas || !dragTarget) return;
  const rect = orbitCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const az = (x - 0.5) * 320;
  const el = THREE.MathUtils.clamp(((0.76 - y) / 0.64) * 110 - 24, -24, 86);
  if (dragTarget === "moon") {
    worldPhysics.setMoon(az, el);
    applySunState({}, false);
  } else {
    dayNightCtrl.notifyManualSun(az, el);
    applySunState({ azimuth: az, elevation: el });
  }
  drawOrbitCanvas(performance.now() * 0.001);
}

orbitCanvas?.addEventListener("pointerdown", (e) => {
  if (!orbitCanvas) return;
  const rect = orbitCanvas.getBoundingClientRect();
  const cx = ((e.clientX - rect.left) / rect.width) * orbitCanvas.width;
  const cy = ((e.clientY - rect.top) / rect.height) * orbitCanvas.height;
  const dSun = Math.hypot(cx - lastSunPt.x, cy - lastSunPt.y);
  const dMoon = Math.hypot(cx - lastMoonPt.x, cy - lastMoonPt.y);
  dragTarget = dMoon < dSun && dMoon < 46 ? "moon" : "sun";
  orbitCanvas.setPointerCapture(e.pointerId);
  applySunState({ rotation: false, revolution: false }, false);
  updateBodyFromOrbitPointer(e);
});
orbitCanvas?.addEventListener("pointermove", (e) => {
  if (!dragTarget) return;
  updateBodyFromOrbitPointer(e);
});
const stopOrbitDrag = (e) => {
  if (!dragTarget) return;
  dragTarget = null;
  if (orbitCanvas?.hasPointerCapture(e.pointerId)) orbitCanvas.releasePointerCapture(e.pointerId);
  drawOrbitCanvas(performance.now() * 0.001);
};
orbitCanvas?.addEventListener("pointerup", stopOrbitDrag);
orbitCanvas?.addEventListener("pointercancel", stopOrbitDrag);

// --- Dock Section Toggles ---
function setSection(panel, toggle, open) {
  if (!panel || !toggle) return;
  panel.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open && panel === sunPanel) drawOrbitCanvas(performance.now() * 0.001);
}

function setDockOpen(open) {
  setSection(dockBody, dockToggle, open);
  if (open) drawOrbitCanvas(performance.now() * 0.001);
}

function setPanelOpen(open) {
  setDockOpen(open);
  if (open) setSection(sunPanel, sunToggle, true);
}

dockToggle?.addEventListener("click", () => setDockOpen(Boolean(dockBody?.hidden)));
sunToggle?.addEventListener("click", () => setSection(sunPanel, sunToggle, Boolean(sunPanel?.hidden)));
timeToggle?.addEventListener("click", () => setSection(timePanel, timeToggle, Boolean(timePanel?.hidden)));
cameraToggle?.addEventListener("click", () => setSection(cameraPanel, cameraToggle, Boolean(cameraPanel?.hidden)));
qualityToggle?.addEventListener("click", () => setSection(qualityPanel, qualityToggle, Boolean(qualityPanel?.hidden)));
windToggle?.addEventListener("click", () => setSection(windPanel, windToggle, Boolean(windPanel?.hidden)));
leavesToggle?.addEventListener("click", () => setSection(leavesPanel, leavesToggle, Boolean(leavesPanel?.hidden)));
seasonToggle?.addEventListener("click", () => setSection(seasonPanel, seasonToggle, Boolean(seasonPanel?.hidden)));
weatherToggle?.addEventListener("click", () => setSection(weatherPanel, weatherToggle, Boolean(weatherPanel?.hidden)));
exportToggle?.addEventListener("click", () => setSection(exportPanel, exportToggle, Boolean(exportPanel?.hidden)));

// Seasons & Weather reversible application (zero destructive asset edits!)
function applySeasonAndWeather() {
  const s = seasonCtrl.getState();
  const w = weatherCtrl.getState();
  const phys = worldPhysics.getState();
  // Independent non-overlapping Season × Weather physical quantities!
  // Rain-on-snow melts snowpack; Clear winter shows crisp frost base; Heavy Snow builds full drifts!
  const rainMelt = THREE.MathUtils.clamp(w.rain * 1.4, 0, 1);
  const snowAmt = THREE.MathUtils.clamp(
    Math.max(s.snowBase * (1 - rainMelt * 0.85), w.snowAccumulation),
    0,
    1,
  );
  const terrainSnow = THREE.MathUtils.clamp(snowAmt * (w.id === "heavy_snow" ? 1.05 : (w.id === "snow" ? 0.92 : 0.72)), 0, 1);
  const rockSnow = THREE.MathUtils.clamp(snowAmt * (w.id === "clear" && s.winter > 0.5 ? 0.48 : 1.08), 0, 1);
  const branchSnow = THREE.MathUtils.clamp(snowAmt * (w.id === "clear" && s.winter > 0.5 ? 0.35 : 0.96), 0, 1);
  const soilWet = w.soilWetness ?? THREE.MathUtils.clamp(w.rain * 1.15, 0, 1);
  const rockWet = w.rockWetness ?? THREE.MathUtils.clamp(w.rain * 1.15, 0, 1);
  const barkWet = w.barkWetness ?? THREE.MathUtils.clamp(w.rain * 1.0, 0, 1);
  const grassWet = w.grassMoisture ?? THREE.MathUtils.clamp(w.rain * 1.2, 0, 1);
  const mossMix = THREE.MathUtils.clamp(s.spring * 0.85 + s.summer + rockWet * 0.25 * (1 - s.winter), 0, 1);

  // Canopy (100% clean bare shedding in Winter, vibrant Spring/Summer, exact Autumn!)
  classicCanopy.userData.setSeason?.(s, branchSnow, barkWet);
  // Trunk, Branches & fine skeletal winter twigs (snow pillows, frost, wet sheen, seasonal bounce!)
  classicTrunk.userData.setEnvironment?.(s, branchSnow, barkWet);

  // Terrain (meadow green, slow-drying soil dampness/sheen, independent snowpack!)
  classicTerrain.material.userData.uMeadowMix.value = Math.min(1, s.spring + s.summer);
  classicTerrain.material.userData.uMeadowCol.value.copy(s.spring >= s.summer ? tmpSpringGreen : tmpSummerGreen);
  classicTerrain.material.userData.uSnowCover.value = terrainSnow;
  classicTerrain.material.userData.uRainWetness.value = soilWet;
  classicTerrain.material.roughness = 0.88 - soilWet * 0.38;

  // Boulders & Pebbles (independent moss, fast-wetting glossy stone & sharp top snow caps!)
  for (const rock of [boulders, pebbles]) {
    if (rock.material?.userData?.uSnowCover) {
      rock.material.userData.uSnowCover.value = rockSnow;
      rock.material.userData.uMossMix.value = mossMix;
      rock.material.userData.uRainWetness.value = rockWet;
      rock.material.roughness = 0.86 - rockWet * 0.44;
    }
  }

  // Grass (true seasonal greens/dormant winter frost, shortened under snowpack, dew/rain droop!)
  for (const g of [shortGrass, tallGrass]) {
    g.material.color.copy(s.id === "autumn" ? s.grassColor : tmpWhite);
    if (g.material.userData?.uGrassSnow) {
      g.material.userData.uGrassSnow.value = terrainSnow;
      g.material.userData.uGrassWet.value = grassWet;
      g.material.userData.uGrassSpring.value = s.spring;
      g.material.userData.uGrassSummer.value = s.summer;
      g.material.userData.uGrassWinter.value = s.winter;
    }
  }

  fallenLeaves.material.color.copy(s.fallenLeafColor);
  // Keep orange fallen leaf carpet visible in Autumn only (fresh green meadow in Spring/Summer, clean snow in Winter!)
  fallenLeaves.visible = s.autumn > 0.35 && snowAmt < 0.72;
  fallingLeaves.mesh.visible = s.leafRateMul > 0.05;
  leafSystem.mesh.visible = s.leafRateMul > 0.05;

  // Season-accurate falling leaf colors (ZERO orange autumn leaves in Spring/Summer!)
  if (s.spring >= 0.45) {
    leafSystem.setSeasonTint(0.92, "#FFB8D2");
    fallingLeaves.setSeasonTint?.(0.92, "#FFB8D2");
  } else if (s.summer >= 0.45) {
    leafSystem.setSeasonTint(0.94, "#56A430");
    fallingLeaves.setSeasonTint?.(0.94, "#56A430");
  } else {
    leafSystem.setSeasonTint(0.0, "#6BB83C");
    fallingLeaves.setSeasonTint?.(0.0, "#6BB83C");
  }

  // Non-destructive GLB seasonal tint (preserves EXT_mesh_gpu_instancing & restores exact Autumn colors!)
  if (loadedInfo) {
    for (const mesh of loadedInfo.groups.foliageMeshes) {
      const mat = mesh.material;
      if (!mat) continue;
      if (!originalGlbFoliageColors.has(mat)) originalGlbFoliageColors.set(mat, mat.color.clone());
      const baseCol = originalGlbFoliageColors.get(mat);
      mat.color.copy(baseCol);
      if (s.spring > 0.01) mat.color.lerp(tmpSpringGreen, s.spring * 0.85);
      if (s.summer > 0.01) mat.color.lerp(tmpSummerGreen, s.summer * 0.88);
      if (s.winter > 0.01) mat.color.lerp(tmpWinterFrost, s.winter * 0.82);
    }
    for (const mesh of loadedInfo.groups.terrainMeshes) {
      const mat = mesh.material;
      if (!mat) continue;
      if (!originalGlbTerrainColor.has(mat)) originalGlbTerrainColor.set(mat, mat.color.clone());
      const baseCol = originalGlbTerrainColor.get(mat);
      mat.color.copy(baseCol);
      if (s.spring + s.summer > 0.01) mat.color.lerp(tmpSpringGreen, (s.spring + s.summer) * 0.65);
      if (snowAmt > 0.01) mat.color.lerp(tmpWhite, snowAmt * 0.92);
    }
  }

  // Feed leaf rate multiplier cleanly into LeafParticleSystem (Summer quiet, Autumn full, Windstorm strong, Winter off)
  const leafEnabled = s.leafRateMul > 0.05;
  leafSystem.setParams({
    spawnRate: THREE.MathUtils.clamp(s.leafRateMul * w.leafBoost, 0, 2.5),
    enabled: leafEnabled,
  });

  if (seasonBadge) seasonBadge.textContent = s.label;
  if (weatherBadge) weatherBadge.textContent = w.label;
  seasonBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.season === s.id));
  weatherBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.weather === w.id));
  if (wxIntensityInput) wxIntensityInput.value = String(w.intensity);
  if (wxDensityInput) wxDensityInput.value = String(w.particleDensity);
  if (wxSpeedInput) wxSpeedInput.value = String(w.transitionSpeed);
  if (wxIntensityVal) wxIntensityVal.textContent = `${w.intensity.toFixed(2)}×`;
  if (wxDensityVal) wxDensityVal.textContent = `${w.particleDensity.toFixed(2)}×`;
  if (wxSpeedVal) wxSpeedVal.textContent = `${w.transitionSpeed.toFixed(2)}×`;
  wxAutoBtn?.setAttribute("aria-pressed", String(w.autoWeather));
  if (seasonStatusEl) {
    const mo = phys.monthName ? `${phys.monthName} ${phys.dayOfMonth} · ` : "";
    seasonStatusEl.textContent = `${mo}${s.label}`;
  }
  if (envStatusEl) {
    envStatusEl.textContent = `${w.label} · Snow ${Math.round(snowAmt * 100)}%`;
  }

  applySunState({}, false);
}

const SEASON_EPOCH_MID = {
  winter: 15,  // Jan 15
  spring: 105, // Apr 15
  summer: 196, // Jul 15
  autumn: 288, // Oct 16 (peak Classic Ref!)
};

seasonBtns.forEach((btn) => btn.addEventListener("click", () => {
  const id = btn.dataset.season;
  if (SEASON_EPOCH_MID[id] !== undefined) worldPhysics.setEpochDays(SEASON_EPOCH_MID[id]);
  seasonCtrl.setSeason(id, { instant: false });
  applySeasonAndWeather();
}));
weatherBtns.forEach((btn) => btn.addEventListener("click", () => {
  weatherCtrl.setWeather(btn.dataset.weather, { instant: false });
  applySeasonAndWeather();
}));
wxIntensityInput?.addEventListener("input", () => {
  weatherCtrl.setOptions({ intensity: Number(wxIntensityInput.value) });
  applySeasonAndWeather();
});
wxDensityInput?.addEventListener("input", () => {
  weatherCtrl.setOptions({ particleDensity: Number(wxDensityInput.value) });
  applySeasonAndWeather();
});
wxSpeedInput?.addEventListener("input", () => {
  const spd = Number(wxSpeedInput.value);
  weatherCtrl.setOptions({ transitionSpeed: spd });
  seasonCtrl.setTransitionSpeed(spd);
  applySeasonAndWeather();
});
wxAutoBtn?.addEventListener("click", () => {
  weatherCtrl.setOptions({ autoWeather: !weatherCtrl.getState().autoWeather });
  applySeasonAndWeather();
});
seasonResetBtn?.addEventListener("click", () => {
  worldPhysics.setEpochDays(SEASON_EPOCH_MID.autumn);
  seasonCtrl.setSeason("autumn", { instant: true });
  applySeasonAndWeather();
});
envResetBtn?.addEventListener("click", () => {
  weatherCtrl.setOptions({ intensity: 1.0, particleDensity: 1.0, transitionSpeed: 1.2, autoWeather: false });
  weatherCtrl.setWeather("clear", { instant: true });
  applySeasonAndWeather();
});
applySeasonAndWeather();

// Leaves UI wiring (Phase 2B)
function syncLeavesUI(l) {
  if (leavesBadge) leavesBadge.textContent = l.label;
  if (leavesEnabledBtn) {
    leavesEnabledBtn.setAttribute("aria-pressed", String(l.enabled));
    leavesEnabledBtn.textContent = l.enabled ? "Leaves On" : "Leaves Off";
  }
  leafPresetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.leaf === l.preset && l.enabled));
  if (lDensityInput) lDensityInput.value = String(l.density);
  if (lSpeedInput) lSpeedInput.value = String(l.fallSpeed);
  if (lSpawnInput) lSpawnInput.value = String(l.spawnRate);
  if (lSizeInput) lSizeInput.value = String(l.leafSize);
  if (lWindInput) lWindInput.value = String(l.windInfluence);
  if (lDensityVal) lDensityVal.textContent = String(l.density);
  if (lSpeedVal) lSpeedVal.textContent = `${l.fallSpeed.toFixed(2)}×`;
  if (lSpawnVal) lSpawnVal.textContent = `${l.spawnRate.toFixed(2)}×`;
  if (lSizeVal) lSizeVal.textContent = `${l.leafSize.toFixed(2)}×`;
  if (lWindVal) lWindVal.textContent = `${l.windInfluence.toFixed(2)}×`;
  if (leavesStatsEl) leavesStatsEl.textContent = `${l.drawnCount} active · ${l.maxPool} pool max`;
}
leafSystem.onChange(syncLeavesUI);
leavesEnabledBtn?.addEventListener("click", () => leafSystem.setParams({ enabled: !leafSystem.getState().enabled }));
leavesResetBtn?.addEventListener("click", () => leafSystem.reset());
leafPresetBtns.forEach((btn) => btn.addEventListener("click", () => leafSystem.applyPreset(btn.dataset.leaf)));
lDensityInput?.addEventListener("input", () => leafSystem.setParams({ density: Number(lDensityInput.value) }));
lSpeedInput?.addEventListener("input", () => leafSystem.setParams({ fallSpeed: Number(lSpeedInput.value) }));
lSpawnInput?.addEventListener("input", () => leafSystem.setParams({ spawnRate: Number(lSpawnInput.value) }));
lSizeInput?.addEventListener("input", () => leafSystem.setParams({ leafSize: Number(lSizeInput.value) }));
lWindInput?.addEventListener("input", () => leafSystem.setParams({ windInfluence: Number(lWindInput.value) }));
syncLeavesUI(leafSystem.getState());

// Wind UI wiring (Phase 2A)
function syncWindToScene() {
  const shared = windCtrl.sharedUniforms;
  classicTrunk.userData.setWind?.(shared);
  classicCanopy.userData.setWind?.(shared);
  updateGrassWind(shortGrass.material, shared.uWindTime.value, shared.uWindStrength.value, shared.uWindDir.value);
  updateGrassWind(tallGrass.material, shared.uWindTime.value + 0.8, shared.uWindStrength.value * 1.15, shared.uWindDir.value);
}

windCtrl.onChange((w) => {
  if (windBadge) windBadge.textContent = w.label;
  if (windEnabledBtn) {
    windEnabledBtn.setAttribute("aria-pressed", String(w.enabled));
    windEnabledBtn.textContent = w.enabled ? "Wind On" : "Wind Off";
  }
  windRotateBtn?.setAttribute("aria-pressed", String(w.autoRotate));
  windPresetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.wind === w.preset && w.enabled));
  if (wIntensityInput) wIntensityInput.value = String(w.intensity);
  if (wDirInput) wDirInput.value = String(w.direction);
  if (wSpeedInput) wSpeedInput.value = String(w.speed);
  if (wTurbInput) wTurbInput.value = String(w.turbulence);
  if (wIntensityVal) wIntensityVal.textContent = w.intensity.toFixed(2);
  if (wDirVal) wDirVal.textContent = fmtDeg(w.direction);
  if (wSpeedVal) wSpeedVal.textContent = `${w.speed.toFixed(2)}×`;
  if (wTurbVal) wTurbVal.textContent = w.turbulence.toFixed(2);
});
windEnabledBtn?.addEventListener("click", () => windCtrl.setParams({ enabled: !windCtrl.getState().enabled }));
windRotateBtn?.addEventListener("click", () => windCtrl.setParams({ autoRotate: !windCtrl.getState().autoRotate }));
windPresetBtns.forEach((btn) => btn.addEventListener("click", () => windCtrl.applyPreset(btn.dataset.wind)));
wIntensityInput?.addEventListener("input", () => windCtrl.setParams({ intensity: Number(wIntensityInput.value) }));
wDirInput?.addEventListener("input", () => windCtrl.setParams({ direction: Number(wDirInput.value), autoRotate: false }));
wSpeedInput?.addEventListener("input", () => windCtrl.setParams({ speed: Number(wSpeedInput.value) }));
wTurbInput?.addEventListener("input", () => windCtrl.setParams({ turbulence: Number(wTurbInput.value) }));

// Camera UI wiring
cameraCtrl.onChange((id) => {
  const def = CAMERA_PRESETS[id] || CAMERA_PRESETS.default;
  if (cameraBadge) cameraBadge.textContent = def.label;
  cameraPresetBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.camera === id);
  });
});
cameraPresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => cameraCtrl.goToPreset(btn.dataset.camera));
});
cameraResetBtn?.addEventListener("click", () => cameraCtrl.reset());
document.querySelector("#reset-view")?.addEventListener("click", () => cameraCtrl.reset());

// Quality UI wiring (Default / Low / Medium / High / Manual + individual feature option bars)
qualityMgr.onChange((q) => {
  if (qualityBadge) qualityBadge.textContent = q.label;
  if (qualityNote) {
    const sh = q.shadowsEnabled ? `${q.shadowMapSize}px ${q.shadowFilter.toUpperCase()}` : "No shadows";
    qualityNote.textContent = `${q.maxPixelRatio.toFixed(2).replace(/\.00$/, ".0")}× DPR · ${sh}${q.environmentIBL ? " · IBL" : ""}${q.bloomEnabled ? " · Bloom" : ""}`;
  }
  qualityBtns.forEach((btn) => {
    const active = btn.dataset.quality === q.id;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  if (qDprInput) qDprInput.value = String(q.maxPixelRatio);
  if (qDprVal) qDprVal.textContent = `${q.maxPixelRatio.toFixed(2).replace(/\.00$/, ".0")}×`;
  if (qShadowsBtn) {
    qShadowsBtn.setAttribute("aria-pressed", String(q.shadowsEnabled));
    qShadowsBtn.textContent = q.shadowsEnabled ? "On" : "Off";
  }
  qShadowSizeBtns.forEach((b) => b.classList.toggle("is-active", Number(b.dataset.shadowSize) === q.shadowMapSize));
  qShadowFilterBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.shadowFilter === q.shadowFilter));
  qAnisoBtns.forEach((b) => b.classList.toggle("is-active", Number(b.dataset.aniso) === q.requestedAnisotropy));
  if (qIblBtn) {
    qIblBtn.setAttribute("aria-pressed", String(q.environmentIBL));
    qIblBtn.textContent = q.environmentIBL ? "On" : "Off";
  }
  if (qBloomBtn) {
    qBloomBtn.setAttribute("aria-pressed", String(q.bloomEnabled));
    qBloomBtn.textContent = q.bloomEnabled ? "On" : "Off";
  }
  if (qBloomInput) qBloomInput.value = String(q.bloomStrength);
  if (qBloomVal) qBloomVal.textContent = q.bloomStrength.toFixed(2);
  if (shadowsBtn) shadowsBtn.setAttribute("aria-pressed", String(q.shadowsEnabled));
  windCtrl.setParams({ lowQuality: q.id === "low" });
  leafSystem.setParams({ qualityScale: q.id === "low" ? 0.4 : (q.id === "high" ? 1.12 : 1.0) });
  weatherParticles.setQualityScale(q.id === "low" ? 0.4 : (q.id === "high" ? 1.1 : 1.0));
});
qualityBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.quality;
    if (id === "default") setSceneSource("classic");
    qualityMgr.apply(id);
    qualityMgr.render();
  });
});
sourceBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    setSceneSource(btn.dataset.source);
    if (activeSource === "glb") {
      qualityMgr.setManual({});
    }
    qualityMgr.render();
  });
});
qDprInput?.addEventListener("input", () => {
  qualityMgr.setManual({ maxPixelRatio: Number(qDprInput.value) });
  qualityMgr.render();
});
qShadowsBtn?.addEventListener("click", () => {
  const next = !qualityMgr.getState().shadowsEnabled;
  sunState.shadows = next;
  qualityMgr.setManual({ shadows: next });
  qualityMgr.render();
});
qShadowSizeBtns.forEach((b) => b.addEventListener("click", () => {
  qualityMgr.setManual({ shadowMapSize: Number(b.dataset.shadowSize) });
  qualityMgr.render();
}));
qShadowFilterBtns.forEach((b) => b.addEventListener("click", () => {
  qualityMgr.setManual({ shadowFilter: b.dataset.shadowFilter });
  qualityMgr.render();
}));
qAnisoBtns.forEach((b) => b.addEventListener("click", () => {
  qualityMgr.setManual({ anisotropy: Number(b.dataset.aniso) });
  qualityMgr.render();
}));
qIblBtn?.addEventListener("click", () => {
  qualityMgr.setManual({ useEnvironmentIBL: !qualityMgr.getState().environmentIBL });
  qualityMgr.render();
});
qBloomBtn?.addEventListener("click", () => {
  qualityMgr.setManual({ postProcessing: !qualityMgr.getState().bloomEnabled });
  qualityMgr.render();
});
qBloomInput?.addEventListener("input", () => {
  qualityMgr.setManual({ postProcessing: true, bloomStrength: Number(qBloomInput.value) });
  qualityMgr.render();
});

// Sun & Time-of-Day UI wiring (single coordinated DayNightController)
function syncFromDayNight(dn, syncInputs = true) {
  if (!dn) return;
  if (dn.manualSunOverride) return;
  applySunState(
    { rotation: false, revolution: false, azimuth: dn.azimuth, elevation: dn.elevation },
    syncInputs,
  );
  drawOrbitCanvas(performance.now() * 0.001);
}

timeSlider?.addEventListener("input", () => {
  const dn = dayNightCtrl.setTimeOfDay(Number(timeSlider.value), { instant: true, cancelAuto: true });
  syncFromDayNight(dn, false);
});
timePresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.timePreset;
    const def = DAY_NIGHT_PRESETS[id];
    if (def) worldPhysics.setMoonElongation(def.lunarElongationDeg);
    dayNightCtrl.applyPreset(id, { instant: false });
    drawOrbitCanvas(performance.now() * 0.001);
  });
});
timeAutoBtn?.addEventListener("click", () => {
  const next = !dayNightCtrl.getState().autoCycle;
  dayNightCtrl.setOptions({ autoCycle: next });
  applySunState({ rotation: false, revolution: false }, false);
});
timeRaysBtn?.addEventListener("click", () => {
  dayNightCtrl.setOptions({ lightRaysEnabled: !dayNightCtrl.getState().lightRaysEnabled });
  applySunState({}, false);
});
timeFogBtn?.addEventListener("click", () => {
  dayNightCtrl.setOptions({ fogEnabled: !dayNightCtrl.getState().fogEnabled });
  applySunState({}, false);
});
timeSpeedInput?.addEventListener("input", () => {
  dayNightCtrl.setOptions({ cycleSpeed: Number(timeSpeedInput.value) });
  applySunState({}, false);
});

azInput?.addEventListener("input", () => {
  const az = Number(azInput.value);
  dayNightCtrl.notifyManualSun(az, sunState.elevation);
  applySunState({ azimuth: az, rotation: false, revolution: false }, false);
});
elInput?.addEventListener("input", () => {
  const el = Number(elInput.value);
  dayNightCtrl.notifyManualSun(sunState.azimuth, el);
  applySunState({ elevation: el, rotation: false, revolution: false }, false);
});
intensityInput?.addEventListener("input", () => applySunState({ intensity: Number(intensityInput.value) }, false));
warmthInput?.addEventListener("input", () => applySunState({ warmth: Number(warmthInput.value) }, false));
exposureInput?.addEventListener("input", () => applySunState({ exposure: Number(exposureInput.value) }, false));
speedInput?.addEventListener("input", () => applySunState({ speed: Number(speedInput.value) }, false));
rotationBtn?.addEventListener("click", () => {
  const next = !sunState.rotation;
  if (next) dayNightCtrl.setOptions({ autoCycle: false });
  worldPhysics.setOptions({ autoRotate: next });
  applySunState({ rotation: next }, false);
});
revolutionBtn?.addEventListener("click", () => {
  const next = !sunState.revolution;
  worldPhysics.setOptions({ autoRevolve: next });
  if (next) {
    dayNightCtrl.setOptions({ autoCycle: false });
    // Revolution advances months & seasons -> auto-engage season-appropriate weather (user can still turn off!)
    weatherCtrl.setOptions({ autoWeather: true });
    applySeasonAndWeather();
  }
  applySunState({ revolution: next }, false);
});
shadowsBtn?.addEventListener("click", () => applySunState({ shadows: !sunState.shadows }, false));
resetSunBtn?.addEventListener("click", () => {
  sunState.trail = [];
  worldPhysics.setMoonElongation(162);
  dayNightCtrl.resetToPreset(loadedPreset.sun);
  applySunState({ ...loadedPreset.sun });
  drawOrbitCanvas(performance.now() * 0.001);
});
moonLinkBtn?.addEventListener("click", () => {
  const cur = worldPhysics.getState().linkMoonToPhysics;
  worldPhysics.setOptions({ linkMoonToPhysics: !cur });
  applySunState({}, false);
  drawOrbitCanvas(performance.now() * 0.001);
});
tsBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    worldPhysics.setOptions({ timeScaleId: btn.dataset.scale });
    applySunState({}, false);
  });
});
sunPresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode === "fullmoon") {
      // Exact Full Rear Moon placed clearly in upper-left sky beside maple crown (az -22°, el +26°..31°)!
      worldPhysics.setMoonElongation(180);
      dayNightCtrl.applyPreset("night", { instant: true });
      applySunState({ rotation: false, revolution: false, azimuth: 158, elevation: -26 });
    } else if (mode === "newmoon") {
      worldPhysics.setMoonElongation(0);
      dayNightCtrl.notifyManualSun(0, -28);
      applySunState({ rotation: false, revolution: false, azimuth: 0, elevation: -28 });
    } else {
      worldPhysics.setMoonElongation(162);
      dayNightCtrl.resetToPreset(loadedPreset.sun);
      applySunState({
        rotation: false,
        revolution: false,
        azimuth: Number(btn.dataset.az),
        elevation: Number(btn.dataset.el),
      });
    }
    drawOrbitCanvas(performance.now() * 0.001);
  });
});

// --- Export Module ---
function setExportStatus(msg) {
  if (exportStatus) exportStatus.textContent = msg;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function buildPresetPayload() {
  return {
    scene: "Autumn Maple — Interactive 3D Scene",
    version: 1,
    asset: loadedPreset.asset,
    exportedAt: new Date().toISOString(),
    camera: {
      position: camera.position.toArray().map((n) => Number(n.toFixed(3))),
      target: cameraCtrl.controls.target.toArray().map((n) => Number(n.toFixed(3))),
      fov: camera.fov,
    },
    sun: {
      azimuth: Math.round(sunState.azimuth * 10) / 10,
      elevation: Math.round(sunState.elevation * 10) / 10,
      intensity: Number(sunState.intensity.toFixed(2)),
      warmth: Math.round(sunState.warmth),
      exposure: Number(sunState.exposure.toFixed(2)),
      shadows: sunState.shadows,
      speed: Number(sunState.speed.toFixed(1)),
      rotation: sunState.rotation,
      revolution: sunState.revolution,
    },
    quality: qualityMgr.getState().id,
  };
}

function exportPngSnapshot() {
  qualityMgr.render();
  canvas.toBlob((blob) => {
    if (!blob) {
      setExportStatus("Could not capture PNG.");
      return;
    }
    triggerDownload(blob, "autumn-maple.png");
    setExportStatus(`Saved autumn-maple.png (${Math.round(blob.size / 1024)} KB)`);
  }, "image/png");
}

function exportSceneGlb() {
  if (!loadedRoot) {
    setExportStatus("Model not loaded yet.");
    return Promise.resolve({ ok: false, error: "not loaded" });
  }
  if (exportGlbBtn) exportGlbBtn.disabled = true;
  setExportStatus("Exporting autumn-maple.glb...");
  const exporter = new GLTFExporter();
  return new Promise((resolve) => {
    exporter.parse(
      loadedRoot,
      (result) => {
        const blob = new Blob([result], { type: "model/gltf-binary" });
        triggerDownload(blob, "autumn-maple.glb");
        setExportStatus(`Saved autumn-maple.glb (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`);
        if (exportGlbBtn) exportGlbBtn.disabled = false;
        resolve({ ok: true, bytes: blob.size });
      },
      (err) => {
        setExportStatus(`GLB export failed: ${err?.message || err}`);
        if (exportGlbBtn) exportGlbBtn.disabled = false;
        resolve({ ok: false, error: String(err) });
      },
      { binary: true },
    );
  });
}

function exportPresetJson() {
  const json = JSON.stringify(buildPresetPayload(), null, 2);
  triggerDownload(new Blob([json], { type: "application/json" }), "autumn-maple-preset.json");
  setExportStatus("Saved autumn-maple-preset.json");
  return json;
}

async function copyPresetJson() {
  const json = JSON.stringify(buildPresetPayload(), null, 2);
  try {
    await navigator.clipboard.writeText(json);
    setExportStatus("Copied preset JSON to clipboard.");
  } catch {
    setExportStatus("Clipboard blocked — use Save JSON.");
  }
  return json;
}

exportPngBtn?.addEventListener("click", exportPngSnapshot);
exportGlbBtn?.addEventListener("click", () => { exportSceneGlb(); });
exportJsonBtn?.addEventListener("click", exportPresetJson);
copyJsonBtn?.addEventListener("click", () => { copyPresetJson(); });

// --- Phase 1 Async Initialization (Preset + Original GLB + Quality + Error Recovery) ---
async function initializeScene({ glbUrlOverride, presetUrlOverride } = {}) {
  isReady = false;
  loadError = null;
  loaderUI.showLoading("Initializing Autumn Maple scene...");

  try {
    const { preset, warning } = await loadScenePreset(
      presetUrlOverride || "/presets/autumn-maple-preset.json",
      (pct, msg) => loaderUI.setProgress(pct, msg),
    );
    loadedPreset = preset;
    lastLoadWarning = warning;

    // Restore camera & sun from JSON preset
    cameraCtrl.applyPresetConfig(preset.camera);
    applySunState({ ...preset.sun });

    // Load original GLB (preserving EXT_mesh_gpu_instancing + embedded textures + hierarchy)
    const targetGlb = glbUrlOverride || preset.asset || "/models/autumn-maple.glb";
    const { root, info } = await loadAutumnMapleGLB(targetGlb, {
      onProgress: (pct, msg) => loaderUI.setProgress(pct, msg),
    });

    // Replace previous loaded model cleanly if retrying
    if (loadedRoot) {
      scene.remove(loadedRoot);
      disposeObjectResources(loadedRoot);
    }

    loadedRoot = root;
    loadedInfo = info;
    enhancedMats = enhanceGLBMaterials(info);

    // Patch loaded GLB trunk/twigs + EXT_mesh_gpu_instancing foliage with non-destructive GPU wind
    info.groups.trunkMeshes.forEach((m) => windCtrl.patchGLBBranchMaterial(m.material));
    info.groups.foliageMeshes.forEach((m, idx) => windCtrl.patchGLBFoliageMaterial(m.material, idx));
    scene.add(loadedRoot);

    // Apply initial graphics quality tier & show exact commit 3ab3a09 look as Default!
    const initialQuality = preset.quality || detectRecommendedQuality();
    setSceneSource("classic");
    qualityMgr.apply(initialQuality);
    applySunState({ ...preset.sun });
    syncWindToScene();

    sky.position.copy(camera.position);
    qualityMgr.render();
    drawOrbitCanvas(0);

    isReady = true;
    loaderUI.showSuccess("Scene ready");
  } catch (err) {
    loadError = err?.message || String(err);
    loaderUI.showError(loadError, () => {
      initializeScene({ presetUrlOverride });
    });
  }
}

// Also skip applySunState shadow churn inside initializeScene before GLB loads
const initialDockOpen = window.innerWidth >= 900;
setPanelOpen(initialDockOpen);

function resize() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  qualityMgr.resize(width, height);
  if (isReady) {
    sky.position.copy(camera.position);
    qualityMgr.render();
  }
}
window.addEventListener("resize", resize);
resize();

let rafId = 0;
let paused = false;
let previous = performance.now();

function animate(now) {
  if (paused) return;
  rafId = requestAnimationFrame(animate);
  const elapsed = now * 0.001;
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;

  const prevHour = dayNightCtrl.getState().timeOfDay;
  const dnStep = dayNightCtrl.update(dt);
  if (dnStep) {
    // Full 24h day/night wrap advances Earth's calendar by +1 day (syncs Moon phase & Seasons!)
    if (dayNightCtrl.getState().autoCycle && dnStep.timeOfDay < prevHour - 12) {
      const adv = worldPhysics.advanceDays(1.0);
      if (adv.seasonFromEpoch !== seasonCtrl.getState().id) {
        seasonCtrl.setSeason(adv.seasonFromEpoch, { instant: false });
        applySeasonAndWeather();
      }
    }
    applySunState({ azimuth: dnStep.azimuth, elevation: dnStep.elevation });
  } else if (sunState.rotation || sunState.revolution) {
    const nextPhysics = worldPhysics.step(dt, sunState.speed);
    if (nextPhysics) {
      // Keep Time & Lighting clock synced smoothly during Rotation/Revolution without forcing manual override!
      dayNightCtrl.setTimeOfDay(nextPhysics.solarHour, { instant: true, cancelAuto: false });
      if (sunState.revolution && nextPhysics.seasonFromEpoch !== seasonCtrl.getState().id) {
        seasonCtrl.setSeason(nextPhysics.seasonFromEpoch, { instant: false });
        applySeasonAndWeather();
      }
      applySunState({ azimuth: nextPhysics.sunAzimuth, elevation: nextPhysics.sunElevation });
    }
  }

  const sStep = seasonCtrl.update(dt);
  const wStep = weatherCtrl.update(dt, seasonCtrl.getState().id);
  if (sStep || wStep) applySeasonAndWeather();

  // Couple real Windstorm/Fog boost & diurnal thermal wind into WindController (non-destructively!)
  const curPhys = worldPhysics.getState();
  const wxStateNow = weatherCtrl.getState();
  windCtrl.setWeatherBoost(wxStateNow.windBoost, curPhys.thermalFactor);

  // Real relative cloud drift accumulated along wind direction vector (never jumps!)
  const wState = windCtrl.sharedUniforms;
  cloudDriftVec.x += wState.uWindDir.value.x * wState.uWindStrength.value * dt * 0.42;
  cloudDriftVec.y += wState.uWindDir.value.y * wState.uWindStrength.value * dt * 0.42;

  windCtrl.update(dt);
  syncWindToScene();
  classicCanopy.userData.update?.(elapsed);
  fallingLeaves.update(elapsed, dt, windCtrl.getState());
  leafSystem.update(dt, windCtrl.getState());
  weatherParticles.update(dt, {
    weatherState: wxStateNow,
    seasonState: seasonCtrl.getState(),
    windState: windCtrl.getState(),
    nightFactor: curPhys.nightFactor,
    moonLux: curPhys.moonLuxFactor,
  });
  sky.userData.update?.(elapsed, cloudDriftVec);
  cameraCtrl.update(dt);
  sky.position.copy(camera.position);
  celestial.update(camera, worldPhysics.getState(), lighting.sunLight.color);
  drawOrbitCanvas(elapsed);
  qualityMgr.render();
}

// Clean resource disposal on page unload
window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(rafId);
  cameraCtrl.dispose();
  qualityMgr.dispose();
  windCtrl.dispose();
  leafSystem.dispose();
  fallingLeaves.dispose?.();
  worldPhysics.dispose();
  dayNightCtrl.dispose();
  seasonCtrl.dispose();
  weatherCtrl.dispose();
  weatherParticles.dispose();
  celestial.dispose();
  lighting.dispose();
  if (loadedRoot) disposeObjectResources(loadedRoot);
  disposeObjectResources(classicGroup);
  renderer.dispose();
});

// Read-only test & inspection API
window.__AUTUMN_SCENE__ = {
  get ready() {
    return isReady;
  },
  get error() {
    return loadError;
  },
  pause() {
    paused = true;
    cancelAnimationFrame(rafId);
  },
  resume() {
    if (!paused) return;
    paused = false;
    previous = performance.now();
    rafId = requestAnimationFrame(animate);
  },
  setView(pos, lookAt) {
    cameraCtrl.setImmediate(pos, lookAt);
    sky.position.copy(camera.position);
    qualityMgr.render();
  },
  setCameraPreset(id, instant = true) {
    cameraCtrl.goToPreset(id, { instant });
    sky.position.copy(camera.position);
    qualityMgr.render();
  },
  setQuality(id) {
    const state = qualityMgr.apply(id);
    qualityMgr.render();
    return state;
  },
  setManualQuality(partial) {
    const state = qualityMgr.setManual(partial);
    qualityMgr.render();
    return state;
  },
  setSceneSource(src) {
    setSceneSource(src);
    qualityMgr.render();
    return activeSource;
  },
  setSun(azimuth, elevation, extra = {}) {
    dayNightCtrl.notifyManualSun(azimuth, elevation);
    applySunState({ azimuth, elevation, ...extra });
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
  },
  setTimePreset(id, instant = true) {
    const def = DAY_NIGHT_PRESETS[id];
    if (def) worldPhysics.setMoonElongation(def.lunarElongationDeg);
    const dn = dayNightCtrl.applyPreset(id, { instant });
    if (instant) {
      applySunState({ rotation: false, revolution: false, azimuth: dn.azimuth, elevation: dn.elevation });
    }
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return dn;
  },
  setTimeOfDay(hour, instant = true) {
    const dn = dayNightCtrl.setTimeOfDay(hour, { instant, cancelAuto: true });
    if (instant) {
      applySunState({ rotation: false, revolution: false, azimuth: dn.azimuth, elevation: dn.elevation });
    }
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return dn;
  },
  setDayNightOptions(partial) {
    const dn = dayNightCtrl.setOptions(partial);
    applySunState({}, false);
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return dn;
  },
  stepDayNight(steps = 10, dt = 0.05) {
    let last = null;
    for (let i = 0; i < steps; i++) {
      const next = dayNightCtrl.update(dt);
      if (next) last = next;
    }
    if (last) applySunState({ azimuth: last.azimuth, elevation: last.elevation });
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return dayNightCtrl.getState();
  },
  stepRevolution(steps = 15, dt = 0.05, speedMul = 1.0) {
    sunState.revolution = true;
    worldPhysics.setOptions({ autoRevolve: true });
    weatherCtrl.setOptions({ autoWeather: true });
    let phys = null;
    for (let i = 0; i < steps; i++) {
      phys = worldPhysics.step(dt, speedMul);
      if (phys && phys.seasonFromEpoch !== seasonCtrl.getState().id) {
        seasonCtrl.setSeason(phys.seasonFromEpoch, { instant: true });
      }
      weatherCtrl.update(dt, seasonCtrl.getState().id);
    }
    applySeasonAndWeather();
    return {
      month: worldPhysics.getState().monthName,
      dayOfMonth: worldPhysics.getState().dayOfMonth,
      season: seasonCtrl.getState().id,
      weather: weatherCtrl.getState().id,
      autoWeather: weatherCtrl.getState().autoWeather,
    };
  },
  stepFullCoupled(steps = 40, dt = 0.05, { rotate = true, revolve = true, speedMul = 1.5 } = {}) {
    sunState.rotation = rotate;
    sunState.revolution = revolve;
    worldPhysics.setOptions({ autoRotate: rotate, autoRevolve: revolve });
    if (revolve) weatherCtrl.setOptions({ autoWeather: true });
    for (let i = 0; i < steps; i++) {
      const p = worldPhysics.step(dt, speedMul);
      if (p) {
        dayNightCtrl.setTimeOfDay(p.solarHour, { instant: true, cancelAuto: false });
        if (revolve && p.seasonFromEpoch !== seasonCtrl.getState().id) {
          seasonCtrl.setSeason(p.seasonFromEpoch, { instant: false });
        }
      }
      seasonCtrl.update(dt);
      weatherCtrl.update(dt, seasonCtrl.getState().id);
      windCtrl.setWeatherBoost(weatherCtrl.getState().windBoost, worldPhysics.getState().thermalFactor);
      windCtrl.update(dt);
    }
    applySeasonAndWeather();
    const st = worldPhysics.getState();
    return {
      month: st.monthName,
      dayOfMonth: st.dayOfMonth,
      solarHour: st.solarHour,
      sunAzimuth: st.sunAzimuth,
      season: seasonCtrl.getState().id,
      weather: weatherCtrl.getState().id,
      autoWeather: weatherCtrl.getState().autoWeather,
      windEffective: windCtrl.getState().effectiveStrength,
    };
  },
  resetLighting() {
    sunState.trail = [];
    worldPhysics.setMoonElongation(162);
    dayNightCtrl.resetToPreset(loadedPreset.sun);
    applySunState({ ...loadedPreset.sun });
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return dayNightCtrl.getState();
  },
  setSeason(id, instant = true) {
    if (SEASON_EPOCH_MID[id] !== undefined) worldPhysics.setEpochDays(SEASON_EPOCH_MID[id]);
    seasonCtrl.setSeason(id, { instant });
    applySeasonAndWeather();
    weatherParticles.update(0.016, {
      weatherState: weatherCtrl.getState(),
      seasonState: seasonCtrl.getState(),
      windState: windCtrl.getState(),
      nightFactor: worldPhysics.getState().nightFactor,
      moonLux: worldPhysics.getState().moonLuxFactor,
    });
    qualityMgr.render();
    return seasonCtrl.getState();
  },
  setWeather(id, instant = true) {
    weatherCtrl.setWeather(id, { instant });
    applySeasonAndWeather();
    weatherParticles.update(0.25, {
      weatherState: weatherCtrl.getState(),
      seasonState: seasonCtrl.getState(),
      windState: windCtrl.getState(),
      nightFactor: worldPhysics.getState().nightFactor,
      moonLux: worldPhysics.getState().moonLuxFactor,
    });
    qualityMgr.render();
    return weatherCtrl.getState();
  },
  setWeatherOptions(partial) {
    weatherCtrl.setOptions(partial);
    applySeasonAndWeather();
    weatherParticles.update(0.016, {
      weatherState: weatherCtrl.getState(),
      seasonState: seasonCtrl.getState(),
      windState: windCtrl.getState(),
      nightFactor: worldPhysics.getState().nightFactor,
      moonLux: worldPhysics.getState().moonLuxFactor,
    });
    qualityMgr.render();
    return weatherCtrl.getState();
  },
  resetEnvironment() {
    worldPhysics.setEpochDays(SEASON_EPOCH_MID.autumn);
    seasonCtrl.setSeason("autumn", { instant: true });
    weatherCtrl.setOptions({ intensity: 1.0, particleDensity: 1.0, transitionSpeed: 1.2, autoWeather: false });
    weatherCtrl.setWeather("clear", { instant: true });
    applySeasonAndWeather();
    weatherParticles.update(0.016, {
      weatherState: weatherCtrl.getState(),
      seasonState: seasonCtrl.getState(),
      windState: windCtrl.getState(),
      nightFactor: worldPhysics.getState().nightFactor,
      moonLux: worldPhysics.getState().moonLuxFactor,
    });
    qualityMgr.render();
    return { season: seasonCtrl.getState().id, weather: weatherCtrl.getState().id };
  },
  setMoon(azimuth, elevation) {
    const p = worldPhysics.setMoon(azimuth, elevation);
    applySunState({}, false);
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return p;
  },
  setMoonElongation(elonDeg) {
    const p = worldPhysics.setMoonElongation(elonDeg);
    applySunState({}, false);
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return p;
  },
  stepPhysics(realDt, speedMul = 1.0) {
    const p = worldPhysics.step(realDt, speedMul);
    if (p) applySunState({ azimuth: p.sunAzimuth, elevation: p.sunElevation });
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
    return worldPhysics.getState();
  },
  setPanelOpen(open) {
    setPanelOpen(open);
  },
  setDockOpen(open) {
    setDockOpen(open);
  },
  setSectionOpen(name, open) {
    if (name === "sun") setSection(sunPanel, sunToggle, open);
    if (name === "time") setSection(timePanel, timeToggle, open);
    if (name === "camera") setSection(cameraPanel, cameraToggle, open);
    if (name === "quality") setSection(qualityPanel, qualityToggle, open);
    if (name === "wind") setSection(windPanel, windToggle, open);
    if (name === "leaves") setSection(leavesPanel, leavesToggle, open);
    if (name === "season") setSection(seasonPanel, seasonToggle, open);
    if (name === "weather") setSection(weatherPanel, weatherToggle, open);
    if (name === "export") setSection(exportPanel, exportToggle, open);
  },
  setWind(partial, opts) {
    let st = partial?.preset
      ? windCtrl.applyPreset(partial.preset, opts)
      : windCtrl.setParams(partial, opts);
    if (partial?.preset) {
      const rest = { ...partial };
      delete rest.preset;
      if (Object.keys(rest).length > 0) st = windCtrl.setParams(rest, opts);
    }
    syncWindToScene();
    qualityMgr.render();
    return st;
  },
  setLeaves(partial) {
    const st = partial?.preset
      ? leafSystem.applyPreset(partial.preset)
      : leafSystem.setParams(partial);
    qualityMgr.render();
    return st;
  },
  stepLeaves(steps = 10, dt = 0.05) {
    for (let i = 0; i < steps; i++) leafSystem.update(dt, windCtrl.getState());
    syncLeavesUI(leafSystem.getState());
    qualityMgr.render();
    return { state: leafSystem.getState(), samples: leafSystem.getSamplePositions(6) };
  },
  resetLeaves() {
    const st = leafSystem.reset();
    qualityMgr.render();
    return st;
  },
  resetView() {
    cameraCtrl.reset({ instant: true });
    sky.position.copy(camera.position);
    qualityMgr.render();
  },
  setTime(elapsedSec, dtSec = 0.016) {
    windCtrl.setTimeImmediate(elapsedSec);
    syncWindToScene();
    classicCanopy.userData.update?.(elapsedSec);
    fallingLeaves.update(elapsedSec, dtSec, windCtrl.getState());
    sky.userData.update?.(elapsedSec, cloudDriftVec);
    drawOrbitCanvas(elapsedSec);
    qualityMgr.render();
  },
  stepAirborneLeaves(steps = 30, dtSec = 0.05, startElapsed = 0.2) {
    for (let i = 0; i < steps; i++) {
      fallingLeaves.update(startElapsed + i * dtSec, dtSec, windCtrl.getState());
    }
    qualityMgr.render();
    return fallingLeaves.getDebugState();
  },
  getAirborneLeaves() {
    return fallingLeaves.getDebugState();
  },
  reloadAsset(glbUrl, presetUrl) {
    return initializeScene({ glbUrlOverride: glbUrl, presetUrlOverride: presetUrl });
  },
  exportPresetJson: buildPresetPayload,
  exportSceneGlb,
  getTreeCenter() {
    return loadedInfo?.groups?.tree
      ? [loadedInfo.groups.tree.position.x, loadedInfo.groups.tree.position.y + 2.95, loadedInfo.groups.tree.position.z]
      : [0.2, 3.6, -0.5];
  },
  getState() {
    return {
      ready: isReady,
      error: loadError,
      warning: lastLoadWarning,
      cameraPreset: cameraCtrl.getActivePreset(),
      source: activeSource,
      cameraPos: camera.position.toArray(),
      target: cameraCtrl.controls.target.toArray(),
      sun: { ...sunState, trail: undefined },
      physics: (() => {
        const p = worldPhysics.getState();
        return {
          sunAzimuth: p.sunAzimuth,
          sunElevation: p.sunElevation,
          lunarAzimuth: p.lunarAzimuth,
          lunarElevation: p.lunarElevation,
          moonPhaseFraction: p.moonPhaseFraction,
          moonPhasePct: p.moonPhasePct,
          phaseName: p.phaseName,
          activeBody: p.activeBody,
          nightFactor: p.nightFactor,
          thermalFactor: p.thermalFactor,
          linkMoonToPhysics: p.linkMoonToPhysics,
          timeScaleId: p.timeScaleId,
          monthName: p.monthName,
          dayOfMonth: p.dayOfMonth,
          seasonFromEpoch: p.seasonFromEpoch,
        };
      })(),
      quality: qualityMgr.getState(),
      wind: windCtrl.getState(),
      leaves: leafSystem.getState(),
      season: (() => {
        const s = seasonCtrl.getState();
        return { id: s.id, label: s.label, snowBase: s.snowBase, blossomRate: s.blossomRate, leafRateMul: s.leafRateMul };
      })(),
      weather: (() => {
        const w = weatherCtrl.getState();
        return { id: w.id, label: w.label, rain: w.rain, snow: w.snow, fogAdd: w.fogAdd, windBoost: w.windBoost, snowAccumulation: w.snowAccumulation, intensity: w.intensity, particleDensity: w.particleDensity };
      })(),
      weatherCounts: weatherParticles.getCounts(),
      dayNight: (() => {
        const d = dayNightCtrl.getState({ azimuth: sunState.azimuth, elevation: sunState.elevation });
        return {
          timeOfDay: d.timeOfDay,
          timeLabel: d.timeLabel,
          periodId: d.periodId,
          periodLabel: d.periodLabel,
          preset: d.preset,
          autoCycle: d.autoCycle,
          cycleSpeed: d.cycleSpeed,
          lightRaysEnabled: d.lightRaysEnabled,
          fogEnabled: d.fogEnabled,
          fogColorHex: d.fogColorHex,
          fogDensity: d.fogDensity,
          rayStrength: d.rayStrength,
          manualSunOverride: d.manualSunOverride,
        };
      })(),
      glbInfo: loadedInfo
        ? {
            nodeCount: loadedInfo.nodeCount,
            meshCount: loadedInfo.meshCount,
            instancedMeshes: loadedInfo.instancedMeshes,
            totalInstances: loadedInfo.totalInstances,
            materialCount: loadedInfo.materialCount,
            textureCount: loadedInfo.textureCount,
          }
        : null,
    };
  },
};

initializeScene();
rafId = requestAnimationFrame(animate);
