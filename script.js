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
import { createCloudOceanSky } from "./src/elements/17_cloudOceanSky.js";
import { createFloatingIslandBase } from "./src/elements/18_floatingIslandBase.js";
import { createAutumnMapleSec02 } from "./src/elements/19_autumnMapleSec02.js";
import { createItemsOnIslandSec03 } from "./src/elements/20_itemsOnIslandSec03.js";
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
import { evaluateEnvironmentMatrix } from "./src/foundation/environmentMatrix.js";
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
const camera = new THREE.PerspectiveCamera(44, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.2, 960);

const cameraCtrl = createCameraController({
  camera,
  domElement: canvas,
  presetConfig: DEFAULT_PRESET.camera,
});

const lighting = createLightingRig({ scene, renderer });
const loaderUI = createLoadingOverlay("scene-loader");
const windCtrl = createWindController({ preset: "breeze", direction: 18 });
windCtrl.setParams({ enabled: false }, { instant: true }); // default OFF per user preference
const worldPhysics = createWorldPhysics({ sunAzimuth: -28, sunElevation: 64, lunarElongationDeg: 162 });
const dayNightCtrl = createDayNightController({ timeOfDay: DAY_NIGHT_PRESETS.noon.hour }); // Noon default!
const seasonCtrl = createSeasonController("autumn");
const weatherCtrl = createWeatherController("clear");
const weatherParticles = createWeatherParticles({ maxRain: 900, maxSnow: 620, maxBlossoms: 140 });
const celestial = createCelestialBodies();

// Atmospheric environment & ground details complementing the loaded GLB scene
const classicSky = createSkyboxAndClouds();
const cloudOceanSky = createCloudOceanSky({ maxPuffs: 260 });
let activeSkyMode = "cloud_ocean"; // Component 01 warm sunset cloud ocean (default!) | 'classic'
let sky = classicSky;
classicSky.visible = true;
cloudOceanSky.visible = true;
const boulders = createHillsideBoulders();
const pebbles = createGroundPebbles({ count: 32 });
const shortGrass = createDryGrassShort({ count: 1600 });
const tallGrass = createDryGrassTall({ count: 560 });
const fallenLeaves = createFallenLeafPatches({ count: 10000 });
const fallingLeaves = createFloatingLeafParticles({ count: 36 });
const leafSystem = createLeafParticleSystem({ maxPool: 400, initialPreset: "breeze" });
leafSystem.setParams({ enabled: false }); // default OFF per user preference
fallingLeaves.mesh.visible = false;
scene.add(classicSky, cloudOceanSky, celestial.mesh, boulders, pebbles, shortGrass, tallGrass, fallenLeaves, fallingLeaves.mesh, leafSystem.mesh, weatherParticles.mesh);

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

// Section 01 floating island: 2× previous (scale 2.165 -> 4.33, ~96m wide!)
// Center soil mound: EXACT same world area & height as previous (world r = 11.30m, peak = 2.49m!)
// Section 02 tree: EXACT same size (scale 1.95) seated on the mound peak!
const islandBase = createFloatingIslandBase({
  scale: 4.33,
  moundRadiusLocal: 2.61,
  moundHeightLocal: 0.575,
});
scene.add(islandBase.mesh);

const SEC02_TREE_SCALE = 1.95;
const SEC02_ANCHOR_Y = islandBase.getSurfaceHeight(0, 0) - 0.14;
const sec02Tree = createAutumnMapleSec02({
  scale: SEC02_TREE_SCALE,
  getSurfaceHeight: (x, z) => islandBase.getSurfaceHeight(x, z),
  anchorY: SEC02_ANCHOR_Y,
});
sec02Tree.mesh.position.set(0, SEC02_ANCHOR_Y, 0);
scene.add(sec02Tree.mesh);

// Section 03 modular surface, water, foliage & perimeter dressing items!
const sec03Items = createItemsOnIslandSec03({
  islandScale: 4.33,
  getSurfaceHeight: (x, z) => islandBase.getSurfaceHeight(x, z),
  islandMesh: islandBase.mesh,
});
scene.add(sec03Items.mesh);

const studioWhiteBg = new THREE.Color("#FFFFFF");
let sceneMode = "full_scene"; // 'full_scene' (default: Sec 01+02+03) | 'items_sec03' | 'island_tree' | 'tree_sec02' | 'island_sec01' | 'classic_scene'
const ISLAND_CAMERA_CONFIG = {
  position: [30.0, 32.0, 134.0],
  target: [0.0, -5.0, 0.0],
  minDistance: 8.0,
  maxDistance: 280.0,
  minPolarAngle: 0.06,
  maxPolarAngle: Math.PI - 0.12,
};
const TREE_ONLY_CAMERA_CONFIG = {
  position: [0.0, 5.2, 26.5],
  target: [0.0, 4.4, 0.0],
  minDistance: 5.0,
  maxDistance: 65.0,
  minPolarAngle: 0.06,
  maxPolarAngle: Math.PI - 0.12,
};

let activeSource = "classic"; // 'classic' = exact commit 3ab3a09 look (default), 'glb' = loaded autumn-maple.glb
let loadedRoot = null;
let loadedInfo = null;
let enhancedMats = null;
let loadedPreset = structuredClone(DEFAULT_PRESET);
let lastLoadWarning = null;
let loadError = null;
let isReady = false;

function setSceneMode(mode, { updateCamera = false } = {}) {
  const allowed = ["full_scene", "items_sec03", "island_tree", "tree_sec02", "island_sec01", "classic_scene"];
  sceneMode = allowed.includes(mode) ? mode : "full_scene";
  const showIsland = sceneMode === "full_scene" || sceneMode === "island_tree" || sceneMode === "island_sec01";
  const showSec02Tree = sceneMode === "full_scene" || sceneMode === "island_tree" || sceneMode === "tree_sec02";
  const showSec03Items = sceneMode === "full_scene" || sceneMode === "items_sec03";
  const showLegacy = sceneMode === "classic_scene";
  const isolatedWhite = sceneMode === "tree_sec02" || sceneMode === "items_sec03";

  islandBase.mesh.visible = showIsland;
  sec02Tree.mesh.visible = showSec02Tree;
  sec03Items.mesh.visible = showSec03Items;
  sec02Tree.mesh.position.set(0, sceneMode === "tree_sec02" ? 0 : SEC02_ANCHOR_Y, 0);
  sec02Tree.setDriftingVisible(showSec02Tree && leafSystem.getState().enabled);

  // Strict isolation hides sky dome & clouds behind pure white studio backdrop.
  // Otherwise keep b65c76b upper sky + Worley clouds + stars visible, plus lower cloud sea in cloud_ocean mode!
  classicSky.visible = !isolatedWhite;
  cloudOceanSky.visible = !isolatedWhite && activeSkyMode === "cloud_ocean";
  celestial.mesh.visible = !isolatedWhite;
  weatherParticles.mesh.visible = !isolatedWhite;
  scene.background = isolatedWhite ? studioWhiteBg : null;

  // Hide legacy tree/ground/props WITHOUT deleting any code or assets!
  classicGroup.visible = showLegacy && activeSource === "classic";
  if (loadedRoot) loadedRoot.visible = showLegacy && activeSource === "glb";
  boulders.visible = showLegacy;
  pebbles.visible = showLegacy;
  shortGrass.visible = showLegacy;
  tallGrass.visible = showLegacy;
  fallenLeaves.visible = showLegacy && seasonCtrl.getState().autumn > 0.35;
  const leavesAllowed = showLegacy && leafSystem.getState().enabled && seasonCtrl.getState().leafRateMul > 0.05;
  fallingLeaves.mesh.visible = leavesAllowed;
  leafSystem.mesh.visible = leavesAllowed;

  if (showIsland || showSec02Tree || showSec03Items) {
    if (sceneMode === "tree_sec02") {
      lighting.setShadowBounds({ left: -24, right: 24, top: 24, bottom: -20, near: 2, far: 92, dist: 40 });
    } else {
      lighting.setShadowBounds({ left: -62, right: 62, top: 58, bottom: -58, near: 4, far: 220, dist: 100 });
    }
    const cfg = sceneMode === "tree_sec02" ? TREE_ONLY_CAMERA_CONFIG : ISLAND_CAMERA_CONFIG;
    if (updateCamera) {
      cameraCtrl.applyPresetConfig(cfg);
    } else {
      cameraCtrl.controls.minDistance = cfg.minDistance;
      cameraCtrl.controls.maxDistance = cfg.maxDistance;
      cameraCtrl.controls.maxPolarAngle = cfg.maxPolarAngle;
    }
  } else {
    lighting.setShadowBounds({ left: -14, right: 14, top: 15, bottom: -12, near: 1, far: 48, dist: 22 });
    if (updateCamera) {
      cameraCtrl.applyPresetConfig({
        ...loadedPreset.camera,
        minDistance: 5.0,
        maxDistance: 34,
        minPolarAngle: 0.06,
        maxPolarAngle: 2.26,
      });
    }
  }
  sceneModeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.sceneMode === sceneMode));
  applySunState({}, false);
  cloudOceanSky.userData.followCamera?.(camera);
  classicSky.position.copy(camera.position);
}

function setSceneSource(src) {
  activeSource = src === "glb" && loadedRoot ? "glb" : "classic";
  const showLegacy = sceneMode === "classic_scene";
  classicGroup.visible = showLegacy && activeSource === "classic";
  if (loadedRoot) loadedRoot.visible = showLegacy && activeSource === "glb";
  sourceBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.source === activeSource));
}

function setSkyMode(mode) {
  activeSkyMode = mode === "classic" ? "classic" : "cloud_ocean";
  // Previous commit (b65c76b) sky + Worley cumulus clouds + cirrus + stars + Sun/Moon
  // stay active in the upper sky for BOTH modes; Cloud Ocean adds the separate lower cloud sea below land!
  classicSky.visible = true;
  cloudOceanSky.visible = activeSkyMode === "cloud_ocean";
  sky = classicSky;
  celestial.setHideSunDisc(false);
  skyBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.sky === activeSkyMode));
  applySunState({}, false);
  classicSky.position?.copy?.(camera.position);
  if (activeSkyMode === "cloud_ocean") cloudOceanSky.userData.followCamera?.(camera);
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
const oceanDriftVec = new THREE.Vector2(0, 0);

const adminState = {
  // Sky & Upper Clouds (5 sliders)
  skyCloudsVisible: true,
  cloudSpeed: 1.0,
  skyCovShift: 0.0,
  skyEdgeSoft: 0.14,
  skyBrightness: 1.0,
  overcastAuto: true,
  overcastVal: 0.0,
  // Cloud Ocean (5 sliders)
  oceanVisible: true,
  oceanQuality: "high",
  oceanSpeed: 1.0,
  oceanDensity: 1.0,
  oceanTop: -78,
  oceanDist: 1.0,
  oceanOvercastAuto: true,
  oceanOvercastVal: 0.0,
  // Tree & Bark (5 sliders)
  woodVisible: true,
  canopyVisible: true,
  shedAuto: true,
  shedVal: 0.0,
  treeAuto: true,
  canopySnowVal: 0.0,
  barkSnowVal: 0.0,
  barkMossVal: 0.0,
  barkWetVal: 0.0,
  // Rocks & Pathway (5 sliders)
  stoneRoughAuto: true,
  stoneRoughVal: 0.78,
  stoneSnowVal: 0.0,
  stoneWetVal: 0.0,
  stoneMossVal: 0.0,
  stoneFrostVal: 0.0,
  // Water & Ice (6 sliders)
  waterVisible: true,
  mistVisible: true,
  iceAuto: true,
  iceVal: 0.0,
  snowOnIceAuto: true,
  snowOnIceVal: 0.0,
  flowAuto: true,
  flowVal: 1.0,
  foamAuto: true,
  foamVal: 0.0,
  mistOpAuto: true,
  mistOpVal: 0.56,
  turbAuto: true,
  turbVal: 0.0,
  // Shadows (5 sliders)
  canopyShad: true,
  driftShad: true,
  shadAuto: true,
  shadInt: 0.88,
  shadRad: 2.1,
  shadBias: -0.00055,
  shadNBias: 0.09,
  shadFrustum: 84,
  // Celestial / Season / Weather / Wind extra dev sliders
  moonLuxScale: 1.0,
  windGustWeight: 1.0,
  seasonSnowBase: 1.0,
  seasonLeafAuto: true,
  seasonLeafVal: 1.0,
  wxSnowAuto: true,
  wxSnowVal: 0.0,
  wxWetAuto: true,
  wxWetVal: 0.0,
  wxFogAuto: true,
  wxFogVal: 0.002,
  vis: { pathway: true, boulders: true, pebbles: true, island: true, turf: true, roots: true },
};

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
const sceneModeBtns = Array.from(document.querySelectorAll("[data-scene-mode]"));
const skyBtns = Array.from(document.querySelectorAll("[data-sky]"));

const windToggle = document.querySelector("#wind-toggle");
const windPanel = document.querySelector("#wind-panel");
const windBadge = document.querySelector("#wind-badge");
const windEnabledBtn = document.querySelector("#wind-enabled");
const windRotateBtn = document.querySelector("#wind-rotate");
const windElBtns = Array.from(document.querySelectorAll(".wind-el-btn"));
const windPresetBtns = Array.from(document.querySelectorAll(".wind-preset"));
const lockPills = Array.from(document.querySelectorAll(".lock-pill"));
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
const leavesMatchTreeBtn = document.querySelector("#leaves-match-tree");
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

const grassToggle = document.querySelector("#grass-toggle");
const grassPanel = document.querySelector("#grass-panel");
const grassBadge = document.querySelector("#grass-badge");
const grassEnabledBtn = document.querySelector("#grass-enabled");
const grassResetBtn = document.querySelector("#grass-reset");
const grassSeasonalBtn = document.querySelector("#grass-seasonal");
const grassStyleBtns = Array.from(document.querySelectorAll(".grass-style-btn"));
const grassTexBtns = Array.from(document.querySelectorAll(".grass-tex-btn"));
const grassAreaBtns = Array.from(document.querySelectorAll(".grass-area-btn"));
const gDensityInput = document.querySelector("#g-density");
const gHeightInput = document.querySelector("#g-height");
const gWidthInput = document.querySelector("#g-width");
const gOuterInput = document.querySelector("#g-outer");
const gInnerInput = document.querySelector("#g-inner");
const gClumpInput = document.querySelector("#g-clump");
const gTurfInput = document.querySelector("#g-turf");
const gWindInput = document.querySelector("#g-wind");
const gDensityVal = document.querySelector("#g-density-val");
const gHeightVal = document.querySelector("#g-height-val");
const gWidthVal = document.querySelector("#g-width-val");
const gOuterVal = document.querySelector("#g-outer-val");
const gInnerVal = document.querySelector("#g-inner-val");
const gClumpVal = document.querySelector("#g-clump-val");
const gTurfVal = document.querySelector("#g-turf-val");
const gWindVal = document.querySelector("#g-wind-val");
const grassStatsEl = document.querySelector("#grass-stats");

const sectionLocks = {
  wind: false,
  leaves: false,
  grass: false,
  season: false,
  weather: false,
};
let matchTreeLeaves = true;

function syncLockPills() {
  lockPills.forEach((pill) => {
    const key = pill.dataset.lock;
    const locked = Boolean(sectionLocks[key]);
    pill.setAttribute("aria-pressed", String(locked));
    pill.classList.toggle("is-locked", locked);
    const shortLabel = key === "leaves" || key === "grass";
    pill.textContent = shortLabel ? (locked ? "Manual" : "Auto") : (locked ? "Lifecycle: Manual" : "Lifecycle: Auto");
  });
}

function setSectionLock(key, locked) {
  if (!(key in sectionLocks)) return sectionLocks;
  sectionLocks[key] = Boolean(locked);
  if (key === "weather") {
    if (sectionLocks.weather) {
      weatherCtrl.setOptions({ autoWeather: false });
    } else if (liveCycleActive) {
      weatherCtrl.setOptions({ autoWeather: true });
    }
  }
  syncLockPills();
  saveUserSettings();
  return { ...sectionLocks };
}

function lockSectionIfCycling(key) {
  if (liveCycleActive && !sectionLocks[key]) setSectionLock(key, true);
}

lockPills.forEach((pill) => {
  pill.addEventListener("click", () => {
    const key = pill.dataset.lock;
    setSectionLock(key, !sectionLocks[key]);
  });
});
syncLockPills();

const simStartBtn = document.querySelector("#sim-start");
const simStartLabel = document.querySelector("#sim-start-label");
const simLiveStatus = document.querySelector("#sim-live-status");
const simDateSlider = document.querySelector("#sim-date-slider");
const simDateVal = document.querySelector("#sim-date-val");
const yearDialCanvas = document.querySelector("#year-dial-canvas");
const yearDialCtx = yearDialCanvas ? yearDialCanvas.getContext("2d") : null;
const simSpeedBtns = Array.from(document.querySelectorAll(".sim-speed-btn"));
let liveCycleActive = false;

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
  // Completely disable flat white/blue scene FogExp2 washout over the floating island!
  // (Legacy classic_scene keeps its original atmospheric fog; island uses mist + sky haze separately.)
  const fogScale = sceneMode === "classic_scene" ? 1.0 : 0.0;
  const rawFogDens = !adminState.wxFogAuto
    ? adminState.wxFogVal
    : (dn.fogEnabled ? dn.fogDensity + wx.fogAdd : wx.fogAdd);
  const combinedFogDensity = rawFogDens * fogScale;

  const effPhysics = adminState.moonLuxScale !== 1.0
    ? { ...physics, moonLuxFactor: THREE.MathUtils.clamp(physics.moonLuxFactor * adminState.moonLuxScale, 0, 2.0) }
    : physics;

  const { sunDirVec, sunColorObj, activeDirVec, elevNorm } = lighting.applySun({
    ...sunState,
    intensity: effectiveIntensity,
    warmth: effectiveWarmth,
    physics: effPhysics,
    fogColor: tmpEnvFogColor,
    fogDensity: combinedFogDensity,
    overcast: wx.overcast,
  });
  if (Object.prototype.hasOwnProperty.call(next, "shadows")) {
    qualityMgr.setShadowsAllowed(sunState.shadows);
  }
  enhancedMats?.updateFoliageWarmth(elevNorm);
  const sunTint = effPhysics.nightFactor > 0.5
    ? lighting.sunLight.color.clone().lerp(new THREE.Color("#9EC0F5"), 0.65)
    : lighting.sunLight.color;
  classicTrunk.userData.setSun?.(activeDirVec, sunTint, effPhysics.nightFactor, effPhysics.moonLuxFactor);
  classicCanopy.userData.setSun?.(activeDirVec, sunTint, elevNorm, effPhysics.nightFactor, effPhysics.moonLuxFactor);
  sec02Tree.setSun(activeDirVec, sunTint, effPhysics.nightFactor, effPhysics.moonLuxFactor);
  sec03Items.setSun(sunTint, effPhysics.nightFactor, activeDirVec);
  const skyOv = !adminState.overcastAuto ? adminState.overcastVal : wx.overcast;
  const oceanOv = !adminState.oceanOvercastAuto ? adminState.oceanOvercastVal : wx.overcast;
  sky.userData.setCelestial?.(effPhysics, sunColorObj, dn.rayStrength * (1 - skyOv * 0.85));
  sky.userData.setOvercast?.(skyOv);
  classicSky.userData.setCelestial?.(effPhysics, sunColorObj, dn.rayStrength * (1 - skyOv * 0.85));
  classicSky.userData.setOvercast?.(skyOv);
  cloudOceanSky.userData.setCelestial?.(effPhysics, sunColorObj, dn.rayStrength * (1 - oceanOv * 0.85));
  cloudOceanSky.userData.setOvercast?.(oceanOv);
  celestial.update(camera, effPhysics, sunColorObj);
  fallingLeaves.setSun?.(activeDirVec, effPhysics.nightFactor, effPhysics.moonLuxFactor);
  leafSystem.setLighting(activeDirVec, effPhysics.nightFactor, effPhysics.moonLuxFactor);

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
  simSpeedBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.scale === physics.timeScaleId));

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
}

dockToggle?.addEventListener("click", () => setDockOpen(Boolean(dockBody?.hidden)));
sunToggle?.addEventListener("click", () => setSection(sunPanel, sunToggle, Boolean(sunPanel?.hidden)));
timeToggle?.addEventListener("click", () => setSection(timePanel, timeToggle, Boolean(timePanel?.hidden)));
cameraToggle?.addEventListener("click", () => setSection(cameraPanel, cameraToggle, Boolean(cameraPanel?.hidden)));
qualityToggle?.addEventListener("click", () => setSection(qualityPanel, qualityToggle, Boolean(qualityPanel?.hidden)));
windToggle?.addEventListener("click", () => setSection(windPanel, windToggle, Boolean(windPanel?.hidden)));
leavesToggle?.addEventListener("click", () => setSection(leavesPanel, leavesToggle, Boolean(leavesPanel?.hidden)));
grassToggle?.addEventListener("click", () => setSection(grassPanel, grassToggle, Boolean(grassPanel?.hidden)));
seasonToggle?.addEventListener("click", () => setSection(seasonPanel, seasonToggle, Boolean(seasonPanel?.hidden)));
weatherToggle?.addEventListener("click", () => setSection(weatherPanel, weatherToggle, Boolean(weatherPanel?.hidden)));
exportToggle?.addEventListener("click", () => setSection(exportPanel, exportToggle, Boolean(exportPanel?.hidden)));

const STORAGE_KEY = "autumn-maple-settings-v1";
const SCENE_REVISION = 3; // bump whenever a new section becomes the default active scene
const SUN_DEFAULT_REV = 1; // bump once to migrate pre-Noon saved states to Noon default
let hydratingSettings = false;
let saveSettingsTimer = null;

function saveUserSettingsNow() {
  if (hydratingSettings || !isReady) return;
  try {
    const wp = worldPhysics.getState();
    const dn = dayNightCtrl.getState();
    const w = windCtrl.getState();
    const l = leafSystem.getState();
    const wx = weatherCtrl.getState();
    const q = qualityMgr.getState();
    const payload = {
      sceneRevision: SCENE_REVISION,
      sunDefaultRev: SUN_DEFAULT_REV,
      sceneMode,
      skyMode: activeSkyMode,
      source: activeSource,
      // Sun, Time & Physics (every slider & manual toggle!)
      sun: {
        azimuth: Number(sunState.azimuth.toFixed(1)),
        elevation: Number(sunState.elevation.toFixed(1)),
        intensity: Number(sunState.intensity.toFixed(2)),
        warmth: Math.round(sunState.warmth),
        exposure: Number(sunState.exposure.toFixed(2)),
        shadows: Boolean(sunState.shadows),
        speed: Number(sunState.speed.toFixed(2)),
        rotation: Boolean(sunState.rotation),
        revolution: Boolean(sunState.revolution),
      },
      manualSunOverride: Boolean(dn.manualSunOverride),
      timeOfDay: Number(dn.timeOfDay.toFixed(3)),
      autoCycle: Boolean(dn.autoCycle),
      cycleSpeed: Number((dn.cycleSpeed ?? 1.0).toFixed(2)),
      lightRaysEnabled: Boolean(dn.lightRaysEnabled),
      fogEnabled: Boolean(dn.fogEnabled),
      timeScaleId: wp.timeScaleId,
      linkMoonToPhysics: Boolean(wp.linkMoonToPhysics),
      moonElongationDeg: Number((wp.moonElongationDeg ?? 162).toFixed(1)),
      rotation: Boolean(sunState.rotation),
      revolution: Boolean(sunState.revolution),
      // Wind
      windEnabled: Boolean(w.enabled),
      windPreset: w.preset,
      wind: {
        enabled: Boolean(w.enabled),
        preset: w.preset,
        intensity: Number(w.intensity.toFixed(2)),
        direction: Number(w.direction.toFixed(1)),
        speed: Number(w.speed.toFixed(2)),
        turbulence: Number(w.turbulence.toFixed(2)),
        autoRotate: Boolean(w.autoRotate),
        elements: w.elements,
      },
      // Leaves
      leavesEnabled: Boolean(l.enabled),
      matchTreeLeaves: Boolean(matchTreeLeaves),
      leaves: {
        enabled: Boolean(l.enabled),
        preset: l.preset,
        density: Number(l.density.toFixed(2)),
        fallSpeed: Number(l.fallSpeed.toFixed(2)),
        spawnRate: Number(l.spawnRate.toFixed(2)),
        leafSize: Number(l.leafSize.toFixed(2)),
        windInfluence: Number(l.windInfluence.toFixed(2)),
      },
      // Grass
      grass: (() => {
        const g = sec03Items.getGrass();
        return {
          enabled: Boolean(g.enabled),
          style: g.style,
          texture: g.texture,
          area: g.area,
          density: Number(g.density.toFixed(2)),
          height: Number(g.height.toFixed(2)),
          width: Number(g.width.toFixed(2)),
          outerRange: Number(g.outerRange.toFixed(2)),
          innerStart: Number(g.innerStart.toFixed(2)),
          clumpiness: Number(g.clumpiness.toFixed(2)),
          turfBlend: Number(g.turfBlend.toFixed(2)),
          windSway: Number((g.windSway ?? 1.0).toFixed(2)),
          seasonalGrowth: Boolean(g.seasonalGrowth ?? true),
        };
      })(),
      // Season & Weather
      season: seasonCtrl.getState().id,
      weather: wx.id,
      autoWeather: Boolean(wx.autoWeather),
      wx: {
        intensity: Number((wx.intensity ?? 1.0).toFixed(2)),
        particleDensity: Number((wx.particleDensity ?? 1.0).toFixed(2)),
        transitionSpeed: Number((wx.transitionSpeed ?? 1.2).toFixed(2)),
        autoWeather: Boolean(wx.autoWeather),
      },
      // Quality preset + manual feature overrides
      quality: q.id,
      qualityManual: q.id === "manual"
        ? {
            maxPixelRatio: Number(q.maxPixelRatio.toFixed(2)),
            shadows: Boolean(q.shadowsEnabled),
            shadowMapSize: Number(q.shadowMapSize),
            shadowFilter: q.shadowFilter,
            anisotropy: Number(q.requestedAnisotropy),
            useEnvironmentIBL: Boolean(q.environmentIBL),
            postProcessing: Boolean(q.bloomEnabled),
            bloomStrength: Number(q.bloomStrength.toFixed(2)),
          }
        : null,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function saveUserSettings() {
  if (hydratingSettings || !isReady) return;
  if (saveSettingsTimer) clearTimeout(saveSettingsTimer);
  saveSettingsTimer = setTimeout(() => {
    saveSettingsTimer = null;
    saveUserSettingsNow();
  }, 120);
}

function loadSavedUserSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Seasons & Weather reversible application (zero destructive asset edits!)
function applySeasonAndWeather() {
  const s = seasonCtrl.getState();
  const w = weatherCtrl.getState();
  const phys = worldPhysics.getState();
  const windNow = windCtrl.getState();
  // Unified 112-scenario Environment Interaction Matrix (soil, rock, bark, canopy, grass,
  // groundLeaves, fallingLeaves, streams, moss, skyClouds — independent per surface!)
  const env = evaluateEnvironmentMatrix({
    season: s,
    weather: w,
    nightFactor: phys.nightFactor,
    twilightFactor: phys.twilightFactor,
    windStrength: windNow.effectiveStrength,
  });
  const sSnowScale = adminState.seasonSnowBase ?? 1.0;
  const wxSnowMan = !adminState.wxSnowAuto ? adminState.wxSnowVal : null;
  const wxWetMan = !adminState.wxWetAuto ? adminState.wxWetVal : null;
  const snowAmt = wxSnowMan !== null ? wxSnowMan : THREE.MathUtils.clamp(env.snowPack * sSnowScale, 0, 1);
  const terrainSnow = wxSnowMan !== null ? wxSnowMan : THREE.MathUtils.clamp(env.soil.snowCover * sSnowScale, 0, 1);
  const rockSnow = wxSnowMan !== null ? wxSnowMan : THREE.MathUtils.clamp(env.rock.snowCover * sSnowScale, 0, 1);
  const branchSnow = wxSnowMan !== null ? wxSnowMan : THREE.MathUtils.clamp(env.bark.snowCover * sSnowScale, 0, 1);
  const soilWet = wxWetMan !== null ? wxWetMan : env.soil.wetness;
  const rockWet = wxWetMan !== null ? wxWetMan : env.rock.wetness;
  const barkWet = wxWetMan !== null ? wxWetMan : env.bark.wetness;
  const grassWet = wxWetMan !== null ? wxWetMan : env.grass.moisture;
  const mossMix = env.moss.lushness;

  // Canopy (100% clean bare shedding -> ~22% sheltered winter snow-catching leaves, independent canopy film!)
  classicCanopy.userData.setSeason?.(s, env.canopy.snowCover, env.canopy.wetness);
  classicSky.userData.setSeason?.(s);
  cloudOceanSky.userData.setSeason?.(s);
  islandBase.setEnvironment(env, 0, 0, s);
  sec02Tree.setEnvironment(s, branchSnow, barkWet, env.canopy.snowCover, env.canopy.wetness, env.bark.frostRim, env.streams.freeze);
  sec03Items.setEnvironment(env, 0, 0, s);
  sec02Tree.setDriftingVisible(
    (sceneMode === "full_scene" || sceneMode === "island_tree" || sceneMode === "tree_sec02")
    && adminState.canopyVisible
    && leafSystem.getState().enabled
    && s.leafRateMul > 0.05
  );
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

  const showLegacy = sceneMode === "classic_scene";
  fallenLeaves.material.color.copy(s.fallenLeafColor);
  // Keep orange fallen leaf carpet visible in Autumn only (fresh green meadow in Spring/Summer, clean snow in Winter!)
  fallenLeaves.visible = showLegacy && s.autumn > 0.35 && snowAmt < 0.72;
  const leavesOn = leafSystem.getState().enabled;
  fallingLeaves.mesh.visible = showLegacy && leavesOn && s.leafRateMul > 0.05;
  leafSystem.mesh.visible = showLegacy && leavesOn && s.leafRateMul > 0.05;

  // Season-accurate falling leaf colors (strictly regulates pink petals to ONLY when blossoms exist on the tree!)
  if (!matchTreeLeaves) {
    leafSystem.setSeasonTint(0.0, "#E25E18");
    fallingLeaves.setSeasonTint?.(0.0, "#E25E18");
  } else if (s.spring > 0.25 && s.winter < 0.005) {
    // Keep single-tint pool crisp fresh spring green (per-leaf 80% green / 20% pink petals render on sec02Tree.driftMesh)
    leafSystem.setSeasonTint(0.92, s.summer >= 0.45 ? "#4E9C2C" : "#6BB832");
    fallingLeaves.setSeasonTint?.(0.92, s.summer >= 0.45 ? "#4E9C2C" : "#6BB832");
  } else if (s.summer >= 0.45) {
    leafSystem.setSeasonTint(0.94, "#4E9C2C");
    fallingLeaves.setSeasonTint?.(0.94, "#4E9C2C");
  } else if (s.winter >= 0.35) {
    leafSystem.setSeasonTint(0.88, "#8C4224");
    fallingLeaves.setSeasonTint?.(0.88, "#8C4224");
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

  // Feed leaf rate multiplier cleanly into LeafParticleSystem (never force-enables if user turned Leaves OFF!)
  const sLeafRate = !adminState.seasonLeafAuto
    ? adminState.seasonLeafVal
    : THREE.MathUtils.clamp(s.leafRateMul * w.leafBoost, 0, 2.5);
  leafSystem.setParams({
    spawnRate: THREE.MathUtils.clamp(sLeafRate, 0, 2.5),
  });

  if (typeof applyAllAdminOverrides === "function") applyAllAdminOverrides();

  if (seasonBadge) seasonBadge.textContent = s.transitionPct > 0 ? `${s.transitionPct}%` : s.label;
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
    seasonStatusEl.textContent = `${mo}${s.phaseLabel || s.label}`;
  }
  if (envStatusEl) {
    envStatusEl.textContent = `${w.label} · Snow ${Math.round(snowAmt * 100)}%`;
  }
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());

  applySunState({}, false);
  saveUserSettings();
}

function drawYearDial(epochDays) {
  if (!yearDialCtx || !yearDialCanvas) return;
  const ctx = yearDialCtx;
  const w = yearDialCanvas.width;
  const h = yearDialCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rOuter = w * 0.39;
  const ringW = 19;

  ctx.clearRect(0, 0, w, h);

  // Subtle recessed dial plate
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + ringW * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  ctx.fill();

  // 12 month seasonal color arcs (2-month peak + 1-month gradient blend!)
  // Start at top (-PI/2) for Jan 1, clockwise through Dec 31.
  const arcColors = [
    "#8FB9E0", // Jan (Peak Winter)
    "#9AD0A8", // Feb (Winter -> Spring)
    "#6FBE54", // Mar (Peak Spring)
    "#57AD42", // Apr (Peak Spring)
    "#47963A", // May (Spring -> Summer)
    "#2F7E30", // Jun (Peak Summer)
    "#2A732C", // Jul (Peak Summer)
    "#C9A136", // Aug (Summer -> Autumn)
    "#E47420", // Sep (Peak Autumn)
    "#CF3519", // Oct (Peak Autumn)
    "#8C584C", // Nov (Autumn -> Winter)
    "#82ACD8", // Dec (Peak Winter)
  ];
  const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const monthLetters = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  let accDay = 0;
  for (let m = 0; m < 12; m++) {
    const a0 = -Math.PI * 0.5 + (accDay / 365) * Math.PI * 2;
    const a1 = -Math.PI * 0.5 + ((accDay + monthDays[m]) / 365) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, a0 + 0.012, a1 - 0.012);
    ctx.strokeStyle = arcColors[m];
    ctx.lineWidth = ringW;
    ctx.lineCap = "butt";
    ctx.stroke();

    const aMid = (a0 + a1) * 0.5;
    const lr = rOuter + 21;
    ctx.fillStyle = "rgba(22,56,88,0.72)";
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(monthLetters[m], cx + Math.cos(aMid) * lr, cy + Math.sin(aMid) * lr);
    accDay += monthDays[m];
  }

  // Current date handle dot
  const normDay = ((epochDays % 365) + 365) % 365;
  const ang = -Math.PI * 0.5 + (normDay / 365) * Math.PI * 2;
  const hx = cx + Math.cos(ang) * rOuter;
  const hy = cy + Math.sin(ang) * rOuter;

  // Radial pointer tick
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(ang) * (rOuter - 20), cy + Math.sin(ang) * (rOuter - 20));
  ctx.lineTo(hx, hy);
  ctx.strokeStyle = "rgba(22,56,88,0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(hx, hy, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = "#FFF8E6";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#D44A14";
  ctx.stroke();

  // Inner date & season phase readout
  const p = worldPhysics.getState();
  const s = seasonCtrl.getState();
  const dateStr = p.monthName ? `${p.monthName} ${p.dayOfMonth}` : "Oct 16";
  const subStr = s.transitionPct > 0 ? `${s.transitionPct}% blend` : s.label;

  ctx.fillStyle = "#163858";
  ctx.font = "800 30px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(dateStr, cx, cy - 8);

  ctx.fillStyle = "#B8440B";
  ctx.font = "700 15px Segoe UI, sans-serif";
  ctx.fillText(subStr, cx, cy + 20);
}

function syncLiveCycleBar() {
  if (simStartBtn) {
    simStartBtn.setAttribute("aria-pressed", String(liveCycleActive));
    const iconPath = simStartBtn.querySelector("svg path");
    if (iconPath) iconPath.setAttribute("d", liveCycleActive ? "M6.5 6.5h11v11h-11z" : "M8 5.5v13l10-6.5z");
  }
  if (simStartLabel) simStartLabel.textContent = liveCycleActive ? "Stop Live Cycle" : "Start Live Cycle";
  const p = worldPhysics.getState();
  const s = seasonCtrl.getState();
  const w = weatherCtrl.getState();
  if (simLiveStatus) {
    const mo = p.monthName ? `${p.monthName} ${p.dayOfMonth}` : "Oct 16";
    const ph = s.phaseLabel || s.label;
    simLiveStatus.textContent = `${mo} · ${ph} · ${w.label}`;
    const dInt = Math.floor(((p.epochDays % 365) + 365) % 365);
    if (simDateSlider && document.activeElement !== simDateSlider) {
      simDateSlider.value = String(dInt);
    }
    const cBadge = document.querySelector("#cycle-badge");
    if (cBadge) cBadge.textContent = mo;
    const sDayIn = document.querySelector("#s-year-day");
    const sDayTx = document.querySelector("#s-day-val");
    if (sDayIn && document.activeElement !== sDayIn) sDayIn.value = String(dInt);
    if (sDayTx) sDayTx.textContent = mo;
    if (yearDialCanvas) yearDialCanvas.setAttribute("aria-valuenow", String(dInt));
    if (simDateVal) simDateVal.textContent = mo;
  }
  simSpeedBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.scale === p.timeScaleId));
  drawYearDial(p.epochDays);
}

let draggingYearDial = false;
function setDateFromDialPointer(e) {
  if (!yearDialCanvas) return;
  const rect = yearDialCanvas.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width * 0.5);
  const dy = e.clientY - (rect.top + rect.height * 0.5);
  let ang = Math.atan2(dy, dx) + Math.PI * 0.5;
  if (ang < 0) ang += Math.PI * 2;
  const day = Math.round((ang / (Math.PI * 2)) * 364);
  worldPhysics.setEpochDays(day);
  seasonCtrl.setFromEpochDays(day);
  applySeasonAndWeather();
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
}
yearDialCanvas?.addEventListener("pointerdown", (e) => {
  draggingYearDial = true;
  yearDialCanvas.setPointerCapture(e.pointerId);
  setDateFromDialPointer(e);
});
yearDialCanvas?.addEventListener("pointermove", (e) => {
  if (!draggingYearDial) return;
  setDateFromDialPointer(e);
});
const stopYearDial = (e) => {
  if (!draggingYearDial) return;
  draggingYearDial = false;
  if (yearDialCanvas?.hasPointerCapture(e.pointerId)) yearDialCanvas.releasePointerCapture(e.pointerId);
};
yearDialCanvas?.addEventListener("pointerup", stopYearDial);
yearDialCanvas?.addEventListener("pointercancel", stopYearDial);
yearDialCanvas?.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  const step = (e.key === "ArrowRight" || e.key === "ArrowUp") ? 5 : -5;
  const nextDay = (Math.floor(worldPhysics.getState().epochDays) + step + 365) % 365;
  worldPhysics.setEpochDays(nextDay);
  seasonCtrl.setFromEpochDays(nextDay);
  applySeasonAndWeather();
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
});
simSpeedBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    worldPhysics.setOptions({ timeScaleId: btn.dataset.scale });
    applySunState({}, false);
    syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
    saveUserSettings();
  });
});

simDateSlider?.addEventListener("input", () => {
  const day = Number(simDateSlider.value);
  worldPhysics.setEpochDays(day);
  seasonCtrl.setFromEpochDays(day);
  applySeasonAndWeather();
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
});

function setLiveCycle(on) {
  liveCycleActive = Boolean(on);
  if (liveCycleActive) {
    // Reset all section locks to Auto so the full live cycle animates everything right away
    for (const k of Object.keys(sectionLocks)) sectionLocks[k] = false;
    syncLockPills();
    dayNightCtrl.setOptions({ autoCycle: false });
    worldPhysics.setOptions({ timeScaleId: "hour", autoRotate: true, autoRevolve: true });
    sunState.rotation = true;
    sunState.revolution = true;
    weatherCtrl.setOptions({ autoWeather: true });
    windCtrl.setParams({ enabled: true });
    leafSystem.setParams({ enabled: true });
  } else {
    worldPhysics.setOptions({ autoRotate: false, autoRevolve: false });
    sunState.rotation = false;
    sunState.revolution = false;
    weatherCtrl.setOptions({ autoWeather: false });
    windCtrl.setParams({ enabled: false });
    leafSystem.setParams({ enabled: false });
  }
  applySeasonAndWeather();
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
  saveUserSettings();
  return { liveCycleActive, season: seasonCtrl.getState().id, weather: weatherCtrl.getState().id, locks: { ...sectionLocks } };
}

simStartBtn?.addEventListener("click", () => setLiveCycle(!liveCycleActive));

const SEASON_EPOCH_MID = {
  winter: 0,   // Jan 1 (Peak Winter: Dec 1 – Jan 31)
  spring: 90,  // Apr 1 (Peak Spring: Mar 1 – Apr 30)
  summer: 181, // Jul 1 (Peak Summer: Jun 1 – Jul 31)
  autumn: 273, // Oct 1 (Peak Autumn: Sep 1 – Oct 31)
};

seasonBtns.forEach((btn) => btn.addEventListener("click", () => {
  lockSectionIfCycling("season");
  const id = btn.dataset.season;
  if (SEASON_EPOCH_MID[id] !== undefined) {
    worldPhysics.setEpochDays(SEASON_EPOCH_MID[id]);
    seasonCtrl.setFromEpochDays(SEASON_EPOCH_MID[id]);
  } else {
    seasonCtrl.setSeason(id, { instant: false });
  }
  applySeasonAndWeather();
}));
weatherBtns.forEach((btn) => btn.addEventListener("click", () => {
  lockSectionIfCycling("weather");
  weatherCtrl.setWeather(btn.dataset.weather, { instant: false });
  applySeasonAndWeather();
}));
wxIntensityInput?.addEventListener("input", () => {
  lockSectionIfCycling("weather");
  weatherCtrl.setOptions({ intensity: Number(wxIntensityInput.value) });
  applySeasonAndWeather();
});
wxDensityInput?.addEventListener("input", () => {
  lockSectionIfCycling("weather");
  weatherCtrl.setOptions({ particleDensity: Number(wxDensityInput.value) });
  applySeasonAndWeather();
});
wxSpeedInput?.addEventListener("input", () => {
  lockSectionIfCycling("season");
  const spd = Number(wxSpeedInput.value);
  weatherCtrl.setOptions({ transitionSpeed: spd });
  seasonCtrl.setTransitionSpeed(spd);
  applySeasonAndWeather();
});
wxAutoBtn?.addEventListener("click", () => {
  const nextAuto = !weatherCtrl.getState().autoWeather;
  weatherCtrl.setOptions({ autoWeather: nextAuto });
  if (liveCycleActive) setSectionLock("weather", !nextAuto);
  applySeasonAndWeather();
});
seasonResetBtn?.addEventListener("click", () => {
  lockSectionIfCycling("season");
  worldPhysics.setEpochDays(SEASON_EPOCH_MID.autumn);
  seasonCtrl.setSeason("autumn", { instant: true });
  applySeasonAndWeather();
});
envResetBtn?.addEventListener("click", () => {
  lockSectionIfCycling("weather");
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
  if (leavesStatsEl) {
    const mix = sec02Tree.getDriftingLeafMix?.();
    let mixLabel = "Gold–Red";
    if (!l.enabled || !adminState.canopyVisible) mixLabel = "Off";
    else if (mix?.pinkPct > 0) mixLabel = `${mix.greenPct}% Green · ${mix.pinkPct}% Pink`;
    else if (mix?.greenPct > 50) mixLabel = "Green";
    else if (mix?.russetPct > 50) mixLabel = "Russet";
    else if (!matchTreeLeaves) mixLabel = "Autumn Mix";
    const activeShown = (l.enabled && adminState.canopyVisible && seasonCtrl.getState().leafRateMul > 0.05)
      ? (sceneMode === "classic_scene" ? l.drawnCount : (mix?.count ?? l.drawnCount))
      : 0;
    leavesStatsEl.textContent = `${activeShown} active · ${mixLabel}`;
  }
}
// Keep floating accent leaves coupled cleanly to Leaves On/Off toggle
leafSystem.onChange((l) => {
  syncLeavesUI(l);
  const showLegacy = sceneMode === "classic_scene";
  const showSec02 = sceneMode === "full_scene" || sceneMode === "island_tree" || sceneMode === "tree_sec02";
  fallingLeaves.mesh.visible = showLegacy && l.enabled && seasonCtrl.getState().leafRateMul > 0.05;
  leafSystem.mesh.visible = showLegacy && l.enabled && seasonCtrl.getState().leafRateMul > 0.05;
  sec02Tree.setDriftingVisible(showSec02 && adminState.canopyVisible && l.enabled && seasonCtrl.getState().leafRateMul > 0.05);
  saveUserSettings();
});
function setMatchTreeLeaves(on) {
  matchTreeLeaves = Boolean(on);
  sec02Tree.setMatchTreeLeaves?.(matchTreeLeaves);
  leavesMatchTreeBtn?.setAttribute("aria-pressed", String(matchTreeLeaves));
  applySeasonAndWeather();
  saveUserSettings();
  qualityMgr.render();
  return matchTreeLeaves;
}
leavesMatchTreeBtn?.setAttribute("aria-pressed", String(matchTreeLeaves));
leavesMatchTreeBtn?.addEventListener("click", () => {
  lockSectionIfCycling("leaves");
  setMatchTreeLeaves(!matchTreeLeaves);
});
leavesEnabledBtn?.addEventListener("click", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ enabled: !leafSystem.getState().enabled });
});
leavesResetBtn?.addEventListener("click", () => {
  lockSectionIfCycling("leaves");
  leafSystem.reset();
});
leafPresetBtns.forEach((btn) => btn.addEventListener("click", () => {
  lockSectionIfCycling("leaves");
  leafSystem.applyPreset(btn.dataset.leaf);
}));
lDensityInput?.addEventListener("input", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ density: Number(lDensityInput.value) });
});
lSpeedInput?.addEventListener("input", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ fallSpeed: Number(lSpeedInput.value) });
});
lSpawnInput?.addEventListener("input", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ spawnRate: Number(lSpawnInput.value) });
});
lSizeInput?.addEventListener("input", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ leafSize: Number(lSizeInput.value) });
});
lWindInput?.addEventListener("input", () => {
  lockSectionIfCycling("leaves");
  leafSystem.setParams({ windInfluence: Number(lWindInput.value) });
});
syncLeavesUI(leafSystem.getState());

// Grass UI wiring (Section 03 interactive tufts, styles, textures, range & areas)
function capWord(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}
function syncGrassUI(g) {
  if (!g) return;
  if (grassBadge) grassBadge.textContent = g.enabled ? capWord(g.style) : "Off";
  if (grassEnabledBtn) {
    grassEnabledBtn.setAttribute("aria-pressed", String(g.enabled));
    grassEnabledBtn.textContent = g.enabled ? "Grass On" : "Grass Off";
  }
  grassSeasonalBtn?.setAttribute("aria-pressed", String(Boolean(g.seasonalGrowth ?? true)));
  grassStyleBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.grassStyle === g.style));
  grassTexBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.grassTex === g.texture));
  grassAreaBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.grassArea === g.area));
  if (gDensityInput) gDensityInput.value = String(g.density);
  if (gHeightInput) gHeightInput.value = String(g.height);
  if (gWidthInput) gWidthInput.value = String(g.width);
  if (gOuterInput) gOuterInput.value = String(g.outerRange);
  if (gInnerInput) gInnerInput.value = String(g.innerStart);
  if (gClumpInput) gClumpInput.value = String(g.clumpiness);
  if (gTurfInput) gTurfInput.value = String(g.turfBlend);
  if (gWindInput) gWindInput.value = String(g.windSway ?? 1.0);
  if (gDensityVal) gDensityVal.textContent = `${Math.round(g.density * 100)}%`;
  if (gHeightVal) gHeightVal.textContent = `${g.height.toFixed(2)}×`;
  if (gWidthVal) gWidthVal.textContent = `${g.width.toFixed(2)}×`;
  if (gOuterVal) gOuterVal.textContent = `${Math.round(g.outerRange * 100)}%`;
  if (gInnerVal) gInnerVal.textContent = `${Math.round(g.innerStart * 100)}%`;
  if (gClumpVal) gClumpVal.textContent = `${Math.round(g.clumpiness * 100)}%`;
  if (gTurfVal) gTurfVal.textContent = `${Math.round(g.turfBlend * 100)}%`;
  if (gWindVal) gWindVal.textContent = `${(g.windSway ?? 1.0).toFixed(2)}×`;
  if (grassStatsEl) grassStatsEl.textContent = `${g.activeCount.toLocaleString()} tufts · ${capWord(g.texture)} · ${capWord(g.area)}`;
}
function updateGrassSetting(partial) {
  const g = sec03Items.setGrass(partial);
  syncGrassUI(g);
  applySeasonAndWeather();
  saveUserSettings();
  qualityMgr.render();
  return g;
}
grassEnabledBtn?.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  updateGrassSetting({ enabled: !sec03Items.getGrass().enabled });
});
grassSeasonalBtn?.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  updateGrassSetting({ seasonalGrowth: !(sec03Items.getGrass().seasonalGrowth ?? true) });
});
grassResetBtn?.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  const g = sec03Items.resetGrass();
  syncGrassUI(g);
  applySeasonAndWeather();
  saveUserSettings();
  qualityMgr.render();
});
grassStyleBtns.forEach((b) => b.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  updateGrassSetting({ style: b.dataset.grassStyle });
}));
grassTexBtns.forEach((b) => b.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  updateGrassSetting({ texture: b.dataset.grassTex });
}));
grassAreaBtns.forEach((b) => b.addEventListener("click", () => {
  lockSectionIfCycling("grass");
  updateGrassSetting({ area: b.dataset.grassArea });
}));
gDensityInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ density: Number(gDensityInput.value) }); });
gHeightInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ height: Number(gHeightInput.value) }); });
gWidthInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ width: Number(gWidthInput.value) }); });
gOuterInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ outerRange: Number(gOuterInput.value) }); });
gInnerInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ innerStart: Number(gInnerInput.value) }); });
gClumpInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ clumpiness: Number(gClumpInput.value) }); });
gTurfInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ turfBlend: Number(gTurfInput.value) }); });
gWindInput?.addEventListener("input", () => { lockSectionIfCycling("grass"); updateGrassSetting({ windSway: Number(gWindInput.value) }); });
syncGrassUI(sec03Items.getGrass());

// Wind UI wiring (Phase 2A)
function syncWindToScene() {
  const shared = windCtrl.sharedUniforms;
  const wState = windCtrl.getState();
  const grassMult = wState.elements?.grass?.enabled ? (wState.elements.grass.weight ?? 1.0) : 0.0;
  classicTrunk.userData.setWind?.(shared);
  classicCanopy.userData.setWind?.(shared);
  sec02Tree.setWind(shared);
  sec03Items.setWind(shared, grassMult, wState.rawStrength);
  updateGrassWind(shortGrass.material, shared.uWindTime.value, wState.rawStrength * grassMult, shared.uWindDir.value);
  updateGrassWind(tallGrass.material, shared.uWindTime.value + 0.8, wState.rawStrength * grassMult * 1.15, shared.uWindDir.value);
}

windCtrl.onChange((w) => {
  if (windBadge) windBadge.textContent = w.label;
  if (windEnabledBtn) {
    windEnabledBtn.setAttribute("aria-pressed", String(w.enabled));
    windEnabledBtn.textContent = w.enabled ? "Wind On" : "Wind Off";
  }
  windRotateBtn?.setAttribute("aria-pressed", String(w.autoRotate));
  windElBtns.forEach((btn) => {
    const elKey = btn.dataset.windEl;
    const on = Boolean(w.elements?.[elKey]?.enabled ?? true);
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", String(on));
  });
  windPresetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.wind === w.preset && w.enabled));
  if (wIntensityInput) wIntensityInput.value = String(w.intensity);
  if (wDirInput) wDirInput.value = String(w.direction);
  if (wSpeedInput) wSpeedInput.value = String(w.speed);
  if (wTurbInput) wTurbInput.value = String(w.turbulence);
  if (wIntensityVal) wIntensityVal.textContent = w.intensity.toFixed(2);
  if (wDirVal) wDirVal.textContent = fmtDeg(w.direction);
  if (wSpeedVal) wSpeedVal.textContent = `${w.speed.toFixed(2)}×`;
  if (wTurbVal) wTurbVal.textContent = w.turbulence.toFixed(2);
  saveUserSettings();
});
windEnabledBtn?.addEventListener("click", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ enabled: !windCtrl.getState().enabled });
});
windRotateBtn?.addEventListener("click", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ autoRotate: !windCtrl.getState().autoRotate });
});
windElBtns.forEach((btn) => btn.addEventListener("click", () => {
  lockSectionIfCycling("wind");
  const key = btn.dataset.windEl;
  const cur = Boolean(windCtrl.getState().elements?.[key]?.enabled ?? true);
  windCtrl.setElement(key, { enabled: !cur });
  syncWindToScene();
  qualityMgr.render();
}));
windPresetBtns.forEach((btn) => btn.addEventListener("click", () => {
  lockSectionIfCycling("wind");
  windCtrl.applyPreset(btn.dataset.wind);
}));
wIntensityInput?.addEventListener("input", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ intensity: Number(wIntensityInput.value) });
});
wDirInput?.addEventListener("input", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ direction: Number(wDirInput.value), autoRotate: false });
});
wSpeedInput?.addEventListener("input", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ speed: Number(wSpeedInput.value) });
});
wTurbInput?.addEventListener("input", () => {
  lockSectionIfCycling("wind");
  windCtrl.setParams({ turbulence: Number(wTurbInput.value) });
});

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
  cloudOceanSky.userData.setQuality?.(q.id);
  saveUserSettings();
});
qualityBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.quality;
    if (id === "default") setSceneSource("classic");
    qualityMgr.apply(id);
    qualityMgr.render();
  });
});
sceneModeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    setSceneMode(btn.dataset.sceneMode, { updateCamera: true });
    saveUserSettings();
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
skyBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    setSkyMode(btn.dataset.sky);
    saveUserSettings();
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
  saveUserSettings();
});
timePresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.timePreset;
    const def = DAY_NIGHT_PRESETS[id];
    if (def) worldPhysics.setMoonElongation(def.lunarElongationDeg);
    dayNightCtrl.applyPreset(id, { instant: false });
    saveUserSettings();
    drawOrbitCanvas(performance.now() * 0.001);
  });
});
timeAutoBtn?.addEventListener("click", () => {
  const next = !dayNightCtrl.getState().autoCycle;
  dayNightCtrl.setOptions({ autoCycle: next });
  applySunState({ rotation: false, revolution: false }, false);
  saveUserSettings();
});
timeRaysBtn?.addEventListener("click", () => {
  dayNightCtrl.setOptions({ lightRaysEnabled: !dayNightCtrl.getState().lightRaysEnabled });
  applySunState({}, false);
  saveUserSettings();
});
timeFogBtn?.addEventListener("click", () => {
  dayNightCtrl.setOptions({ fogEnabled: !dayNightCtrl.getState().fogEnabled });
  applySunState({}, false);
  saveUserSettings();
});
timeSpeedInput?.addEventListener("input", () => {
  dayNightCtrl.setOptions({ cycleSpeed: Number(timeSpeedInput.value) });
  applySunState({}, false);
  saveUserSettings();
});

azInput?.addEventListener("input", () => {
  const az = Number(azInput.value);
  dayNightCtrl.notifyManualSun(az, sunState.elevation);
  applySunState({ azimuth: az, rotation: false, revolution: false }, false);
  saveUserSettings();
});
elInput?.addEventListener("input", () => {
  const el = Number(elInput.value);
  dayNightCtrl.notifyManualSun(sunState.azimuth, el);
  applySunState({ elevation: el, rotation: false, revolution: false }, false);
  saveUserSettings();
});
intensityInput?.addEventListener("input", () => { applySunState({ intensity: Number(intensityInput.value) }, false); saveUserSettings(); });
warmthInput?.addEventListener("input", () => { applySunState({ warmth: Number(warmthInput.value) }, false); saveUserSettings(); });
exposureInput?.addEventListener("input", () => { applySunState({ exposure: Number(exposureInput.value) }, false); saveUserSettings(); });
speedInput?.addEventListener("input", () => { applySunState({ speed: Number(speedInput.value) }, false); saveUserSettings(); });
rotationBtn?.addEventListener("click", () => {
  const next = !sunState.rotation;
  if (next) dayNightCtrl.setOptions({ autoCycle: false });
  worldPhysics.setOptions({ autoRotate: next });
  applySunState({ rotation: next }, false);
  saveUserSettings();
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
  saveUserSettings();
});
shadowsBtn?.addEventListener("click", () => { applySunState({ shadows: !sunState.shadows }, false); saveUserSettings(); });
resetSunBtn?.addEventListener("click", () => {
  sunState.trail = [];
  worldPhysics.setMoonElongation(162);
  dayNightCtrl.resetToPreset(loadedPreset.sun);
  applySunState({ ...loadedPreset.sun });
  saveUserSettings();
  drawOrbitCanvas(performance.now() * 0.001);
});
moonLinkBtn?.addEventListener("click", () => {
  const cur = worldPhysics.getState().linkMoonToPhysics;
  worldPhysics.setOptions({ linkMoonToPhysics: !cur });
  applySunState({}, false);
  saveUserSettings();
  drawOrbitCanvas(performance.now() * 0.001);
});
tsBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    worldPhysics.setOptions({ timeScaleId: btn.dataset.scale });
    applySunState({}, false);
    saveUserSettings();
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
    saveUserSettings();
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

    // Apply locked default Noon state + ALL toggles OFF, then restore any remembered user settings!
    const initialQuality = preset.quality || detectRecommendedQuality();
    hydratingSettings = true;
    setSceneSource("classic");
    setSkyMode("cloud_ocean");
    qualityMgr.apply(initialQuality);
    dayNightCtrl.setTimeOfDay(DAY_NIGHT_PRESETS.noon.hour, { instant: true, cancelAuto: true });
    applySunState({ ...preset.sun, rotation: false, revolution: false });
    windCtrl.setParams({ enabled: false }, { instant: true });
    leafSystem.setParams({ enabled: false });
    weatherCtrl.setOptions({ autoWeather: false });
    weatherCtrl.setWeather("clear", { instant: true });
    seasonCtrl.setSeason("autumn", { instant: true });

    const saved = loadSavedUserSettings();
    let migratedDefaults = false;
    if (saved) {
      if (saved.skyMode) setSkyMode(saved.skyMode);
      if (saved.season && SEASON_EPOCH_MID[saved.season] !== undefined) {
        worldPhysics.setEpochDays(SEASON_EPOCH_MID[saved.season]);
        seasonCtrl.setSeason(saved.season, { instant: true });
      }
      if (saved.wx) {
        weatherCtrl.setOptions({
          intensity: saved.wx.intensity,
          particleDensity: saved.wx.particleDensity,
          transitionSpeed: saved.wx.transitionSpeed,
          autoWeather: saved.wx.autoWeather,
        });
        seasonCtrl.setTransitionSpeed(saved.wx.transitionSpeed ?? 1.2);
      } else if (typeof saved.autoWeather === "boolean") {
        weatherCtrl.setOptions({ autoWeather: saved.autoWeather });
      }
      if (saved.weather) weatherCtrl.setWeather(saved.weather, { instant: true });

      if (saved.wind) {
        windCtrl.setParams(saved.wind, { instant: true });
        if (saved.wind.elements) {
          for (const [k, v] of Object.entries(saved.wind.elements)) {
            if (v && typeof v === "object") windCtrl.setElement(k, v);
          }
        }
      } else if (typeof saved.windEnabled === "boolean") {
        windCtrl.setParams({ enabled: saved.windEnabled }, { instant: true });
      }
      if (typeof saved.matchTreeLeaves === "boolean") {
        matchTreeLeaves = saved.matchTreeLeaves;
        sec02Tree.setMatchTreeLeaves?.(matchTreeLeaves);
        leavesMatchTreeBtn?.setAttribute("aria-pressed", String(matchTreeLeaves));
      }
      if (saved.leaves) {
        leafSystem.setParams(saved.leaves);
      } else if (typeof saved.leavesEnabled === "boolean") {
        leafSystem.setParams({ enabled: saved.leavesEnabled });
      }
      if (saved.grass) {
        syncGrassUI(sec03Items.setGrass(saved.grass));
      }

      if (typeof saved.lightRaysEnabled === "boolean") dayNightCtrl.setOptions({ lightRaysEnabled: saved.lightRaysEnabled });
      if (typeof saved.fogEnabled === "boolean") dayNightCtrl.setOptions({ fogEnabled: saved.fogEnabled });
      if (typeof saved.cycleSpeed === "number") dayNightCtrl.setOptions({ cycleSpeed: saved.cycleSpeed });
      if (saved.timeScaleId) worldPhysics.setOptions({ timeScaleId: saved.timeScaleId });
      if (typeof saved.linkMoonToPhysics === "boolean") worldPhysics.setOptions({ linkMoonToPhysics: saved.linkMoonToPhysics });
      if (typeof saved.moonElongationDeg === "number") worldPhysics.setMoonElongation(saved.moonElongationDeg);

      // Upgrade pre-Noon saved states once to the new Noon default, then persist every manual change!
      const hasNoonRev = saved.sunDefaultRev === SUN_DEFAULT_REV;
      if (hasNoonRev) {
        if (typeof saved.autoCycle === "boolean") dayNightCtrl.setOptions({ autoCycle: saved.autoCycle });
        if (typeof saved.timeOfDay === "number") dayNightCtrl.setTimeOfDay(saved.timeOfDay, { instant: true, cancelAuto: false });
        if (saved.sun) {
          if (saved.manualSunOverride) {
            dayNightCtrl.notifyManualSun(saved.sun.azimuth, saved.sun.elevation);
          }
          applySunState({ ...saved.sun }, true);
        } else if (typeof saved.rotation === "boolean" || typeof saved.revolution === "boolean") {
          sunState.rotation = Boolean(saved.rotation);
          sunState.revolution = Boolean(saved.revolution);
          worldPhysics.setOptions({ autoRotate: sunState.rotation, autoRevolve: sunState.revolution });
        }
      } else {
        migratedDefaults = true;
      }

      if (saved.source) setSceneSource(saved.source);
      if (saved.quality === "manual" && saved.qualityManual) {
        qualityMgr.setManual(saved.qualityManual);
      } else if (saved.quality) {
        qualityMgr.apply(saved.quality);
      }
    }
    // Default to Full Scene (Sec 01 Island + Sec 02 Tree + Sec 03 Items).
    // Automatically upgrade pre-Section-3 saved preferences once so new sections appear immediately.
    const validModes = ["classic_scene", "tree_sec02", "island_sec01", "island_tree", "items_sec03", "full_scene"];
    const hasCurrentRev = saved?.sceneRevision === SCENE_REVISION;
    const targetMode = hasCurrentRev && validModes.includes(saved?.sceneMode) ? saved.sceneMode : "full_scene";
    if (!hasCurrentRev && saved?.sceneMode && saved.sceneMode !== "full_scene") migratedDefaults = true;
    setSceneMode(targetMode, { updateCamera: true });
    hydratingSettings = false;
    applySeasonAndWeather();
    syncWindToScene();

    classicSky.position.copy(camera.position);
    cloudOceanSky.userData.followCamera?.(camera);
    qualityMgr.render();
    drawOrbitCanvas(0);

    isReady = true;
    if (migratedDefaults) saveUserSettingsNow();
    loaderUI.showSuccess("Scene ready");
  } catch (err) {
    loadError = err?.message || String(err);
    loaderUI.showError(loadError, () => {
      initializeScene({ presetUrlOverride });
    });
  }
}

// Also skip applySunState shadow churn inside initializeScene before GLB loads
const initialDockOpen = false;
setPanelOpen(initialDockOpen);

const panelPinBtn = document.querySelector("#panel-pin");
const panelResizeHandle = document.querySelector("#panel-resize-handle");
const resetAllBtn = document.querySelector("#reset-all-btn");
let panelPinned = false;
let dockWidth = 296;
function applyAllAdminOverrides() {
  classicSky.userData.setAdminParams?.({
    covShift: adminState.skyCovShift,
    edgeSoft: adminState.skyEdgeSoft,
    brightness: adminState.skyBrightness,
  });
  cloudOceanSky.userData.setAdminParams?.({
    densityMul: adminState.oceanDensity,
    cloudTop: adminState.oceanTop,
    distScale: adminState.oceanDist,
  });
  sec02Tree.setAdminTreeOverrides?.({
    winterShed: adminState.shedAuto ? null : adminState.shedVal,
    canopySnow: adminState.treeAuto ? null : adminState.canopySnowVal,
    barkSnow: adminState.treeAuto ? null : adminState.barkSnowVal,
    barkMoss: adminState.treeAuto ? null : adminState.barkMossVal,
    barkWet: adminState.treeAuto ? null : adminState.barkWetVal,
  });
  sec03Items.applyAdminOverrides?.({
    stoneRoughness: adminState.stoneRoughAuto ? null : adminState.stoneRoughVal,
    stoneSnow: adminState.stoneRoughAuto ? null : adminState.stoneSnowVal,
    stoneWet: adminState.stoneRoughAuto ? null : adminState.stoneWetVal,
    stoneMoss: adminState.stoneRoughAuto ? null : adminState.stoneMossVal,
    stoneFrost: adminState.stoneRoughAuto ? null : adminState.stoneFrostVal,
    iceFreeze: adminState.iceAuto ? null : adminState.iceVal,
    snowOnIce: adminState.snowOnIceAuto ? null : adminState.snowOnIceVal,
    flowSpeed: adminState.flowAuto ? null : adminState.flowVal,
    foamBoost: adminState.foamAuto ? null : adminState.foamVal,
    mistOpacity: adminState.mistOpAuto ? null : adminState.mistOpVal,
    turbidity: adminState.turbAuto ? null : adminState.turbVal,
  });
  lighting.setShadowOverrides?.({
    intensity: adminState.shadAuto ? null : adminState.shadInt,
    radius: adminState.shadAuto ? null : adminState.shadRad,
    bias: adminState.shadAuto ? null : adminState.shadBias,
    normalBias: adminState.shadAuto ? null : adminState.shadNBias,
    frustumSize: adminState.shadAuto ? null : adminState.shadFrustum,
  });
}

function applyDockLayout() {
  document.documentElement.style.setProperty("--dock-w", `${dockWidth}px`);
  document.body.classList.toggle("panel-pinned", panelPinned);
  panelPinBtn?.setAttribute("aria-pressed", String(panelPinned));
  if (panelPinned) setPanelOpen(true);
  resize();
}

function resize() {
  const width = Math.max(240, panelPinned ? window.innerWidth - dockWidth : window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  qualityMgr.resize(width, height);
  if (isReady) {
    classicSky.position.copy(camera.position);
    cloudOceanSky.userData.followCamera?.(camera);
    qualityMgr.render();
  }
}
window.addEventListener("resize", resize);
resize();

let rafId = 0;
let paused = false;
let previous = performance.now();
let lastRevEpochDay = -1;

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
      if (!sectionLocks.season && adv.seasonFromEpoch !== seasonCtrl.getState().id) {
        seasonCtrl.setSeason(adv.seasonFromEpoch, { instant: false });
        applySeasonAndWeather();
      }
    }
    applySunState({ azimuth: dnStep.azimuth, elevation: dnStep.elevation });
    syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
  } else if (sunState.rotation || sunState.revolution) {
    const nextPhysics = worldPhysics.step(dt, sunState.speed);
    if (nextPhysics) {
      // STRICTLY COUPLED CALENDAR: Drive exact gradual 12-month season blend from epochDays!
      dayNightCtrl.setTimeOfDay(nextPhysics.solarHour, { instant: true, cancelAuto: false });
      if (sunState.revolution && !sectionLocks.season) {
        seasonCtrl.setFromEpochDays(nextPhysics.epochDays);
        if (Math.abs(nextPhysics.epochDays - lastRevEpochDay) > 0.08 || lastRevEpochDay < 0) {
          lastRevEpochDay = nextPhysics.epochDays;
          applySeasonAndWeather();
        }
      }
      applySunState({ azimuth: nextPhysics.sunAzimuth, elevation: nextPhysics.sunElevation });
      syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
    }
  }

  const sStep = seasonCtrl.update(dt);
  const wStep = weatherCtrl.update(dt, seasonCtrl.getState().id);
  if (sStep || wStep) applySeasonAndWeather();

  // Couple real Windstorm/Fog boost & diurnal thermal wind into WindController (skipped when Wind is locked Manual!)
  const curPhys = worldPhysics.getState();
  const wxStateNow = weatherCtrl.getState();
  if (sectionLocks.wind) {
    windCtrl.setWeatherBoost(0, 1.0);
  } else {
    windCtrl.setWeatherBoost(wxStateNow.windBoost, curPhys.thermalFactor);
  }

  // Real relative cloud drift accumulated along wind direction vector (respects Clouds wind element + Admin speed!)
  const wState = windCtrl.sharedUniforms;
  const wCtrlNow = windCtrl.getState();
  const cloudEl = wCtrlNow.elements?.clouds;
  const cloudMult = cloudEl ? (cloudEl.enabled ? cloudEl.weight : 0) : 1;
  const cloudFlow = cloudMult * Math.max(0.18, wCtrlNow.rawStrength) * (adminState.cloudSpeed ?? 1.0);
  cloudDriftVec.x += wState.uWindDir.value.x * cloudFlow * dt * 0.48;
  cloudDriftVec.y += wState.uWindDir.value.y * cloudFlow * dt * 0.48;
  const oceanFlow = cloudMult * Math.max(0.18, wCtrlNow.rawStrength) * (adminState.oceanSpeed ?? 1.0);
  oceanDriftVec.x += wState.uWindDir.value.x * oceanFlow * dt * 0.48;
  oceanDriftVec.y += wState.uWindDir.value.y * oceanFlow * dt * 0.48;

  if (!adminState.overcastAuto) classicSky.userData.setOvercast?.(adminState.overcastVal);
  if (!adminState.oceanOvercastAuto) cloudOceanSky.userData.setOvercast?.(adminState.oceanOvercastVal);
  applyAllAdminOverrides();
  const admShadStats = document.querySelector("#adm-shadow-stats");
  const admShadBadge = document.querySelector("#shadows-admin-badge");
  if (admShadStats && lighting.getShadowPhysics) {
    const sp = lighting.getShadowPhysics();
    if (admShadBadge) admShadBadge.textContent = sp.source === "moon" ? "Moon" : (sp.source === "none" ? "None" : "Sun");
    admShadStats.textContent = `${sp.source === "moon" ? "Moon" : (sp.source === "none" ? "None" : "Sun")} · Density ${sp.intensity.toFixed(2)} · Radius ${sp.radius.toFixed(2)} · ${sp.texelSizeCm}cm`;
  }

  windCtrl.update(dt);
  syncWindToScene();
  const groundLeavesLive = liveCycleActive || leafSystem.getState().enabled || windCtrl.getState().enabled || wxStateNow.id !== "clear" || seasonCtrl.getState().id !== "autumn";
  classicCanopy.userData.update?.(elapsed);
  sec02Tree.update(elapsed, dt, wCtrlNow);
  sec03Items.update(elapsed, camera, wCtrlNow, dt, groundLeavesLive);
  fallingLeaves.update(elapsed, dt, windCtrl.getState());
  leafSystem.update(dt, windCtrl.getState());
  weatherParticles.update(dt, {
    weatherState: wxStateNow,
    seasonState: seasonCtrl.getState(),
    windState: windCtrl.getState(),
    nightFactor: curPhys.nightFactor,
    moonLux: curPhys.moonLuxFactor,
  });
  classicSky.userData.update?.(elapsed, cloudDriftVec);
  cloudOceanSky.userData.update?.(elapsed, oceanDriftVec);
  cameraCtrl.update(dt);
  classicSky.position.copy(camera.position);
  cloudOceanSky.userData.followCamera?.(camera);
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
  cloudOceanSky.userData.dispose?.();
  islandBase.dispose();
  sec02Tree.dispose();
  sec03Items.dispose();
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
    classicSky.position.copy(camera.position);
    cloudOceanSky.userData.followCamera?.(camera);
    qualityMgr.render();
  },
  setCameraPreset(id, instant = true) {
    cameraCtrl.goToPreset(id, { instant });
    classicSky.position.copy(camera.position);
    cloudOceanSky.userData.followCamera?.(camera);
    qualityMgr.render();
  },
  setSkyMode(mode) {
    setSkyMode(mode);
    qualityMgr.render();
    return activeSkyMode;
  },
  getSkyStats() {
    return {
      mode: activeSkyMode,
      ...cloudOceanSky.userData.getStats?.(),
    };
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
  setSec02Drifting(on) {
    sec02Tree.setDriftingVisible(on);
    qualityMgr.render();
  },
  getSec03ItemsBounds() {
    const box = new THREE.Box3().setFromObject(sec03Items.mesh);
    return {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: box.getSize(new THREE.Vector3()).toArray(),
      visible: sec03Items.mesh.visible,
      islandVisible: islandBase.mesh.visible,
      treeVisible: sec02Tree.mesh.visible,
      sceneMode,
    };
  },
  getSec02TreeBounds() {
    const box = new THREE.Box3().setFromObject(sec02Tree.mesh);
    return {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: box.getSize(new THREE.Vector3()).toArray(),
      center: box.getCenter(new THREE.Vector3()).toArray(),
      visible: sec02Tree.mesh.visible,
      islandVisible: islandBase.mesh.visible,
      sceneMode,
    };
  },
  setSceneMode(mode, opts = { updateCamera: true }) {
    setSceneMode(mode, opts);
    qualityMgr.render();
    return sceneMode;
  },
  getIslandBounds() {
    const box = new THREE.Box3().setFromObject(islandBase.mesh);
    return {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: box.getSize(new THREE.Vector3()).toArray(),
      center: box.getCenter(new THREE.Vector3()).toArray(),
      visible: islandBase.mesh.visible,
      sceneMode,
      legacyVisible: {
        classicGroup: classicGroup.visible,
        glbRoot: Boolean(loadedRoot?.visible),
        boulders: boulders.visible,
        pebbles: pebbles.visible,
        shortGrass: shortGrass.visible,
        tallGrass: tallGrass.visible,
        fallenLeaves: fallenLeaves.visible,
        fallingLeaves: fallingLeaves.mesh.visible,
        leafSystem: leafSystem.mesh.visible,
      },
    };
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
    if (SEASON_EPOCH_MID[id] !== undefined) {
      worldPhysics.setEpochDays(SEASON_EPOCH_MID[id]);
      seasonCtrl.setFromEpochDays(SEASON_EPOCH_MID[id]);
    } else {
      seasonCtrl.setSeason(id, { instant });
    }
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
  setDateDay(dayOfYear) {
    worldPhysics.setEpochDays(dayOfYear);
    const st = seasonCtrl.setFromEpochDays(dayOfYear);
    applySeasonAndWeather();
    syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
    qualityMgr.render();
    return { ...st, monthName: worldPhysics.getState().monthName, dayOfMonth: worldPhysics.getState().dayOfMonth };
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
    if (name === "grass") setSection(grassPanel, grassToggle, open);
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
  setGrass(partial) {
    return updateGrassSetting(partial);
  },
  getGrass() {
    return sec03Items.getGrass();
  },
  resetGrass() {
    const g = sec03Items.resetGrass();
    syncGrassUI(g);
    saveUserSettings();
    qualityMgr.render();
    return g;
  },
  setLiveCycle(on) {
    const res = setLiveCycle(on);
    qualityMgr.render();
    return res;
  },
  setSectionLock(key, locked) {
    return setSectionLock(key, locked);
  },
  getSectionLocks() {
    return { ...sectionLocks };
  },
  setWindElement(key, partial) {
    const st = windCtrl.setElement(key, partial);
    syncWindToScene();
    qualityMgr.render();
    return st;
  },
  setMatchTreeLeaves(on) {
    return setMatchTreeLeaves(on);
  },
  getDriftingLeafMix() {
    return sec02Tree.getDriftingLeafMix?.() ?? null;
  },
  getGroundLeafStats() {
    return sec03Items.getGroundLeafStats();
  },
  stepGroundLeaves(steps = 16, dt = 0.5) {
    const res = sec03Items.stepGroundLeaves(steps, dt, windCtrl.getState());
    qualityMgr.render();
    return res;
  },
  evaluateMatrixScenario(seasonId, weatherId, nightFactor = 0, twilightFactor = 0, windStrength = 0.4) {
    return evaluateEnvironmentMatrix({
      season: { id: seasonId },
      weather: { id: weatherId, ...(weatherId === 'rain' ? { rain: 0.55, fogAdd: 0.0085, windBoost: 0.25, overcast: 0.45 } : weatherId === 'heavy_rain' ? { rain: 1, fogAdd: 0.0155, windBoost: 0.65, overcast: 0.78 } : weatherId === 'snow' ? { snow: 0.55, snowAccumulation: 0.55, fogAdd: 0.0095, windBoost: 0.14, overcast: 0.42 } : weatherId === 'heavy_snow' ? { snow: 1, snowAccumulation: 0.96, fogAdd: 0.021, windBoost: 0.52, overcast: 0.76 } : weatherId === 'fog' ? { fogAdd: 0.036, windBoost: -0.25, overcast: 0.55 } : weatherId === 'windstorm' ? { rain: 0.18, fogAdd: 0.011, windBoost: 1.15, overcast: 0.65 } : {}) },
      nightFactor,
      twilightFactor,
      windStrength,
    });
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
    classicSky.position.copy(camera.position);
    cloudOceanSky.userData.followCamera?.(camera);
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
  setPanelPinned(on) {
    panelPinned = Boolean(on);
    applyDockLayout();
    saveUserSettings();
    return { panelPinned, dockWidth };
  },
  setDockWidth(px) {
    dockWidth = THREE.MathUtils.clamp(Math.round(Number(px) || 296), 256, 540);
    applyDockLayout();
    saveUserSettings();
    return dockWidth;
  },
  resetAllSections() {
    resetAllAdminSections();
    return { reset: true, season: seasonCtrl.getState().id, time: dayNightCtrl.getState().preset };
  },
  getShadowPhysics() {
    return lighting.getShadowPhysics();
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

// -------------------------------------------------------------------------
// Admin / Dev Panel Wiring (Pin, Stretch Resize, Global Reset All,
// Per-Section Reset Icons & All Element Admin Sections)
// -------------------------------------------------------------------------
panelPinBtn?.addEventListener("click", () => {
  panelPinned = !panelPinned;
  applyDockLayout();
  try { localStorage.setItem("autumn-admin-pin", panelPinned ? "1" : "0"); } catch {}
});

let draggingDock = false;
panelResizeHandle?.addEventListener("pointerdown", (e) => {
  draggingDock = true;
  document.body.classList.add("resizing-dock");
  panelResizeHandle.setPointerCapture(e.pointerId);
});
panelResizeHandle?.addEventListener("pointermove", (e) => {
  if (!draggingDock) return;
  dockWidth = THREE.MathUtils.clamp(Math.round(window.innerWidth - e.clientX), 256, 540);
  document.documentElement.style.setProperty("--dock-w", `${dockWidth}px`);
  resize();
});
const stopDockResize = (e) => {
  if (!draggingDock) return;
  draggingDock = false;
  document.body.classList.remove("resizing-dock");
  if (panelResizeHandle?.hasPointerCapture(e.pointerId)) panelResizeHandle.releasePointerCapture(e.pointerId);
  try { localStorage.setItem("autumn-admin-width", String(dockWidth)); } catch {}
};
panelResizeHandle?.addEventListener("pointerup", stopDockResize);
panelResizeHandle?.addEventListener("pointercancel", stopDockResize);

// Bind all collapsible Admin / Presets / Cycle / Reset modules
const adminSections = [
  ["#presets-toggle", "#presets-panel"],
  ["#cycle-toggle", "#cycle-panel"],
  ["#sky-admin-toggle", "#sky-admin-panel"],
  ["#ocean-cloud-toggle", "#ocean-cloud-panel"],
  ["#tree-admin-toggle", "#tree-admin-panel"],
  ["#rocks-admin-toggle", "#rocks-admin-panel"],
  ["#water-admin-toggle", "#water-admin-panel"],
  ["#shadows-admin-toggle", "#shadows-admin-panel"],
  ["#reset-toggle", "#reset-panel"],
];
adminSections.forEach(([tSel, pSel]) => {
  const t = document.querySelector(tSel);
  const p = document.querySelector(pSel);
  t?.addEventListener("click", () => {
    const open = p?.hidden ?? true;
    setSection(p, t, open);
    if (open && pSel === "#cycle-panel") drawYearDial(worldPhysics.getState().epochDays);
  });
});

// Extra Dev Sliders inside Celestial, Camera, Quality, Wind, Seasons & Weather
const celMoonPhase = document.querySelector("#cel-moon-phase");
const celMoonPhaseVal = document.querySelector("#cel-moon-phase-val");
const celMoonLux = document.querySelector("#cel-moon-lux");
const celMoonLuxVal = document.querySelector("#cel-moon-lux-val");
celMoonPhase?.addEventListener("input", () => {
  const deg = Number(celMoonPhase.value);
  worldPhysics.setMoonElongation(deg);
  if (celMoonPhaseVal) celMoonPhaseVal.textContent = `${Math.round(deg)}°`;
  applySunState({}, false);
  drawOrbitCanvas(performance.now() * 0.001);
  qualityMgr.render();
});
celMoonLux?.addEventListener("input", () => {
  adminState.moonLuxScale = Number(celMoonLux.value);
  if (celMoonLuxVal) celMoonLuxVal.textContent = `${adminState.moonLuxScale.toFixed(2)}×`;
  applySunState({}, false);
  qualityMgr.render();
});

const camFov = document.querySelector("#cam-fov");
const camFovVal = document.querySelector("#cam-fov-val");
const camDamp = document.querySelector("#cam-damp");
const camDampVal = document.querySelector("#cam-damp-val");
const camMinDist = document.querySelector("#cam-min-dist");
const camMinVal = document.querySelector("#cam-min-val");
const camMaxDist = document.querySelector("#cam-max-dist");
const camMaxVal = document.querySelector("#cam-max-val");
const camOrbitSpeed = document.querySelector("#cam-orbit-speed");
const camOrbitVal = document.querySelector("#cam-orbit-val");
function syncCameraDevUI() {
  if (camFov) camFov.value = String(Math.round(camera.fov));
  if (camFovVal) camFovVal.textContent = `${Math.round(camera.fov)}°`;
  if (camDamp) camDamp.value = String(cameraCtrl.controls.dampingFactor);
  if (camDampVal) camDampVal.textContent = cameraCtrl.controls.dampingFactor.toFixed(3);
  if (camMinDist) camMinDist.value = String(cameraCtrl.controls.minDistance);
  if (camMinVal) camMinVal.textContent = `${cameraCtrl.controls.minDistance.toFixed(1)}m`;
  if (camMaxDist) camMaxDist.value = String(Math.round(cameraCtrl.controls.maxDistance));
  if (camMaxVal) camMaxVal.textContent = `${Math.round(cameraCtrl.controls.maxDistance)}m`;
  const spd = cameraCtrl.controls.autoRotate ? cameraCtrl.controls.autoRotateSpeed : 0;
  if (camOrbitSpeed) camOrbitSpeed.value = String(spd);
  if (camOrbitVal) camOrbitVal.textContent = spd <= 0.01 ? "Off" : `${spd.toFixed(1)}×`;
}
camFov?.addEventListener("input", () => {
  camera.fov = Number(camFov.value);
  camera.updateProjectionMatrix();
  if (camFovVal) camFovVal.textContent = `${Math.round(camera.fov)}°`;
  qualityMgr.render();
});
camDamp?.addEventListener("input", () => {
  cameraCtrl.controls.dampingFactor = Number(camDamp.value);
  if (camDampVal) camDampVal.textContent = cameraCtrl.controls.dampingFactor.toFixed(3);
});
camMinDist?.addEventListener("input", () => {
  cameraCtrl.controls.minDistance = Math.min(Number(camMinDist.value), cameraCtrl.controls.maxDistance - 2);
  if (camMinVal) camMinVal.textContent = `${cameraCtrl.controls.minDistance.toFixed(1)}m`;
});
camMaxDist?.addEventListener("input", () => {
  cameraCtrl.controls.maxDistance = Math.max(Number(camMaxDist.value), cameraCtrl.controls.minDistance + 2);
  if (camMaxVal) camMaxVal.textContent = `${Math.round(cameraCtrl.controls.maxDistance)}m`;
});
camOrbitSpeed?.addEventListener("input", () => {
  const spd = Number(camOrbitSpeed.value);
  cameraCtrl.controls.autoRotate = spd > 0.01;
  cameraCtrl.controls.autoRotateSpeed = spd;
  if (camOrbitVal) camOrbitVal.textContent = spd <= 0.01 ? "Off" : `${spd.toFixed(1)}×`;
});
syncCameraDevUI();

const qBloomThresh = document.querySelector("#q-bloom-thresh");
const qBloomThreshVal = document.querySelector("#q-bloom-thresh-val");
const qBloomRad = document.querySelector("#q-bloom-rad");
const qBloomRadVal = document.querySelector("#q-bloom-rad-val");
const qIblInt = document.querySelector("#q-ibl-int");
const qIblVal = document.querySelector("#q-ibl-val");
qBloomThresh?.addEventListener("input", () => {
  const v = Number(qBloomThresh.value);
  if (qBloomThreshVal) qBloomThreshVal.textContent = v.toFixed(2);
  qualityMgr.setManual({ postProcessing: true, bloomThreshold: v });
  qualityMgr.render();
});
qBloomRad?.addEventListener("input", () => {
  const v = Number(qBloomRad.value);
  if (qBloomRadVal) qBloomRadVal.textContent = v.toFixed(2);
  qualityMgr.setManual({ postProcessing: true, bloomRadius: v });
  qualityMgr.render();
});
qIblInt?.addEventListener("input", () => {
  const v = Number(qIblInt.value);
  if (qIblVal) qIblVal.textContent = v.toFixed(2);
  qualityMgr.setManual({ useEnvironmentIBL: true, iblIntensity: v });
  qualityMgr.render();
});

const wGust = document.querySelector("#w-gust");
const wGustVal = document.querySelector("#w-gust-val");
wGust?.addEventListener("input", () => {
  adminState.windGustWeight = Number(wGust.value);
  if (wGustVal) wGustVal.textContent = `${adminState.windGustWeight.toFixed(2)}×`;
  ["tree", "grass", "leaves", "clouds", "water"].forEach((k) => {
    const el = windCtrl.getState().elements?.[k];
    if (el) windCtrl.setElement(k, { enabled: el.enabled, weight: adminState.windGustWeight });
  });
  syncWindToScene();
  qualityMgr.render();
});

const sYearDay = document.querySelector("#s-year-day");
const sDayVal = document.querySelector("#s-day-val");
const sWinterShed = document.querySelector("#s-winter-shed");
const sShedVal = document.querySelector("#s-shed-val");
const sSnowBase = document.querySelector("#s-snow-base");
const sSnowVal = document.querySelector("#s-snow-val");
const sLeafRate = document.querySelector("#s-leaf-rate");
const sLeafVal = document.querySelector("#s-leaf-val");
sYearDay?.addEventListener("input", () => {
  lockSectionIfCycling("season");
  const d = Number(sYearDay.value);
  worldPhysics.setEpochDays(d);
  seasonCtrl.setFromEpochDays(d);
  const p = worldPhysics.getState();
  if (sDayVal) sDayVal.textContent = p.monthName ? `${p.monthName} ${p.dayOfMonth}` : `Day ${d}`;
  applySeasonAndWeather();
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
  qualityMgr.render();
});
sWinterShed?.addEventListener("input", () => {
  adminState.shedAuto = false;
  adminState.shedVal = Number(sWinterShed.value);
  if (sShedVal) sShedVal.textContent = `${Math.round(adminState.shedVal * 100)}%`;
  syncTreeAdminUI();
});
sSnowBase?.addEventListener("input", () => {
  adminState.seasonSnowBase = Number(sSnowBase.value);
  if (sSnowVal) sSnowVal.textContent = `${adminState.seasonSnowBase.toFixed(2)}×`;
  applySeasonAndWeather();
  qualityMgr.render();
});
sLeafRate?.addEventListener("input", () => {
  adminState.seasonLeafAuto = false;
  adminState.seasonLeafVal = Number(sLeafRate.value);
  if (sLeafVal) sLeafVal.textContent = `${adminState.seasonLeafVal.toFixed(2)}×`;
  applySeasonAndWeather();
  qualityMgr.render();
});

const wxSnowAcc = document.querySelector("#wx-snow-acc");
const wxSnowVal = document.querySelector("#wx-snow-val");
const wxWetAcc = document.querySelector("#wx-wet-acc");
const wxWetVal = document.querySelector("#wx-wet-val");
const wxFogDens = document.querySelector("#wx-fog-dens");
const wxFogVal = document.querySelector("#wx-fog-val");
wxSnowAcc?.addEventListener("input", () => {
  adminState.wxSnowAuto = false;
  adminState.wxSnowVal = Number(wxSnowAcc.value);
  if (wxSnowVal) wxSnowVal.textContent = `${Math.round(adminState.wxSnowVal * 100)}%`;
  applySeasonAndWeather();
  qualityMgr.render();
});
wxWetAcc?.addEventListener("input", () => {
  adminState.wxWetAuto = false;
  adminState.wxWetVal = Number(wxWetAcc.value);
  if (wxWetVal) wxWetVal.textContent = `${Math.round(adminState.wxWetVal * 100)}%`;
  applySeasonAndWeather();
  qualityMgr.render();
});
wxFogDens?.addEventListener("input", () => {
  adminState.wxFogAuto = false;
  adminState.wxFogVal = Number(wxFogDens.value);
  if (wxFogVal) wxFogVal.textContent = adminState.wxFogVal.toFixed(4);
  applySunState({}, false);
  qualityMgr.render();
});

// Wire Sky & Upper Clouds Admin (5 sliders)
const admSkyClouds = document.querySelector("#adm-sky-clouds");
const admOvercastAuto = document.querySelector("#adm-overcast-auto");
const admCloudSpeed = document.querySelector("#adm-cloud-speed");
const admCloudSpeedVal = document.querySelector("#adm-cloud-speed-val");
const admSkyCov = document.querySelector("#adm-sky-cov");
const admSkyCovVal = document.querySelector("#adm-sky-cov-val");
const admSkyEdge = document.querySelector("#adm-sky-edge");
const admSkyEdgeVal = document.querySelector("#adm-sky-edge-val");
const admSkyBright = document.querySelector("#adm-sky-bright");
const admSkyBrightVal = document.querySelector("#adm-sky-bright-val");
const admOvercast = document.querySelector("#adm-overcast");
const admOvercastVal = document.querySelector("#adm-overcast-val");
const skyAdmBadge = document.querySelector("#sky-admin-badge");
function syncSkyAdminUI(doRender = true) {
  admSkyClouds?.setAttribute("aria-pressed", String(adminState.skyCloudsVisible));
  if (admSkyClouds) admSkyClouds.textContent = adminState.skyCloudsVisible ? "Upper Clouds On" : "Upper Clouds Off";
  if (skyAdmBadge) skyAdmBadge.textContent = adminState.skyCloudsVisible ? "On" : "Off";
  admOvercastAuto?.setAttribute("aria-pressed", String(adminState.overcastAuto));
  if (admCloudSpeed) admCloudSpeed.value = String(adminState.cloudSpeed);
  if (admCloudSpeedVal) admCloudSpeedVal.textContent = `${adminState.cloudSpeed.toFixed(2)}×`;
  if (admSkyCov) admSkyCov.value = String(adminState.skyCovShift);
  if (admSkyCovVal) admSkyCovVal.textContent = `${adminState.skyCovShift >= 0 ? "+" : ""}${adminState.skyCovShift.toFixed(2)}`;
  if (admSkyEdge) admSkyEdge.value = String(adminState.skyEdgeSoft);
  if (admSkyEdgeVal) admSkyEdgeVal.textContent = adminState.skyEdgeSoft.toFixed(2);
  if (admSkyBright) admSkyBright.value = String(adminState.skyBrightness);
  if (admSkyBrightVal) admSkyBrightVal.textContent = `${adminState.skyBrightness.toFixed(2)}×`;
  if (admOvercast) admOvercast.value = String(adminState.overcastVal);
  if (admOvercastVal) admOvercastVal.textContent = adminState.overcastAuto ? "Auto" : `${Math.round(adminState.overcastVal * 100)}%`;
  classicSky.userData.setCloudsVisible?.(adminState.skyCloudsVisible);
  classicSky.userData.setAdminParams?.({
    covShift: adminState.skyCovShift,
    edgeSoft: adminState.skyEdgeSoft,
    brightness: adminState.skyBrightness,
  });
  const ov = adminState.overcastAuto ? weatherCtrl.getState().overcast : adminState.overcastVal;
  classicSky.userData.setOvercast?.(ov);
  if (doRender) qualityMgr.render();
}
admSkyClouds?.addEventListener("click", () => { adminState.skyCloudsVisible = !adminState.skyCloudsVisible; syncSkyAdminUI(); });
admOvercastAuto?.addEventListener("click", () => { adminState.overcastAuto = !adminState.overcastAuto; syncSkyAdminUI(); });
admCloudSpeed?.addEventListener("input", () => { adminState.cloudSpeed = Number(admCloudSpeed.value); syncSkyAdminUI(); });
admSkyCov?.addEventListener("input", () => { adminState.skyCovShift = Number(admSkyCov.value); syncSkyAdminUI(); });
admSkyEdge?.addEventListener("input", () => { adminState.skyEdgeSoft = Number(admSkyEdge.value); syncSkyAdminUI(); });
admSkyBright?.addEventListener("input", () => { adminState.skyBrightness = Number(admSkyBright.value); syncSkyAdminUI(); });
admOvercast?.addEventListener("input", () => { adminState.overcastAuto = false; adminState.overcastVal = Number(admOvercast.value); syncSkyAdminUI(); });

// Wire Cloud Ocean Admin (5 sliders)
const admOceanVis = document.querySelector("#adm-ocean-vis");
const admOceanOvercastAuto = document.querySelector("#adm-ocean-overcast-auto");
const admOceanQBtns = Array.from(document.querySelectorAll(".adm-ocean-q-btn"));
const admOceanSpeed = document.querySelector("#adm-ocean-speed");
const admOceanSpeedVal = document.querySelector("#adm-ocean-speed-val");
const admOceanDens = document.querySelector("#adm-ocean-dens");
const admOceanDensVal = document.querySelector("#adm-ocean-dens-val");
const admOceanTop = document.querySelector("#adm-ocean-top");
const admOceanTopVal = document.querySelector("#adm-ocean-top-val");
const admOceanDist = document.querySelector("#adm-ocean-dist");
const admOceanDistVal = document.querySelector("#adm-ocean-dist-val");
const admOceanOvercast = document.querySelector("#adm-ocean-overcast");
const admOceanOvercastVal = document.querySelector("#adm-ocean-overcast-val");
const oceanAdmBadge = document.querySelector("#ocean-cloud-badge");
function syncOceanAdminUI(doRender = true) {
  admOceanVis?.setAttribute("aria-pressed", String(adminState.oceanVisible));
  if (admOceanVis) admOceanVis.textContent = adminState.oceanVisible ? "Ocean On" : "Ocean Off";
  admOceanOvercastAuto?.setAttribute("aria-pressed", String(adminState.oceanOvercastAuto));
  if (oceanAdmBadge) oceanAdmBadge.textContent = adminState.oceanVisible ? adminState.oceanQuality.toUpperCase() : "Off";
  cloudOceanSky.visible = adminState.oceanVisible && activeSkyMode === "cloud_ocean";
  admOceanQBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.oceanQ === adminState.oceanQuality));
  cloudOceanSky.userData.setQuality?.(adminState.oceanQuality);
  if (admOceanSpeed) admOceanSpeed.value = String(adminState.oceanSpeed);
  if (admOceanSpeedVal) admOceanSpeedVal.textContent = `${adminState.oceanSpeed.toFixed(2)}×`;
  if (admOceanDens) admOceanDens.value = String(adminState.oceanDensity);
  if (admOceanDensVal) admOceanDensVal.textContent = `${adminState.oceanDensity.toFixed(2)}×`;
  if (admOceanTop) admOceanTop.value = String(adminState.oceanTop);
  if (admOceanTopVal) admOceanTopVal.textContent = `${Math.round(adminState.oceanTop)}m`;
  if (admOceanDist) admOceanDist.value = String(adminState.oceanDist);
  if (admOceanDistVal) admOceanDistVal.textContent = `${adminState.oceanDist.toFixed(2)}×`;
  if (admOceanOvercast) admOceanOvercast.value = String(adminState.oceanOvercastVal);
  if (admOceanOvercastVal) admOceanOvercastVal.textContent = adminState.oceanOvercastAuto ? "Auto" : `${Math.round(adminState.oceanOvercastVal * 100)}%`;
  cloudOceanSky.userData.setAdminParams?.({
    densityMul: adminState.oceanDensity,
    cloudTop: adminState.oceanTop,
    distScale: adminState.oceanDist,
  });
  const oOv = adminState.oceanOvercastAuto ? weatherCtrl.getState().overcast : adminState.oceanOvercastVal;
  cloudOceanSky.userData.setOvercast?.(oOv);
  if (doRender) qualityMgr.render();
}
admOceanVis?.addEventListener("click", () => { adminState.oceanVisible = !adminState.oceanVisible; syncOceanAdminUI(); });
admOceanOvercastAuto?.addEventListener("click", () => { adminState.oceanOvercastAuto = !adminState.oceanOvercastAuto; syncOceanAdminUI(); });
admOceanQBtns.forEach((b) => b.addEventListener("click", () => { adminState.oceanQuality = b.dataset.oceanQ; syncOceanAdminUI(); }));
admOceanSpeed?.addEventListener("input", () => { adminState.oceanSpeed = Number(admOceanSpeed.value); syncOceanAdminUI(); });
admOceanDens?.addEventListener("input", () => { adminState.oceanDensity = Number(admOceanDens.value); syncOceanAdminUI(); });
admOceanTop?.addEventListener("input", () => { adminState.oceanTop = Number(admOceanTop.value); syncOceanAdminUI(); });
admOceanDist?.addEventListener("input", () => { adminState.oceanDist = Number(admOceanDist.value); syncOceanAdminUI(); });
admOceanOvercast?.addEventListener("input", () => { adminState.oceanOvercastAuto = false; adminState.oceanOvercastVal = Number(admOceanOvercast.value); syncOceanAdminUI(); });

// Wire Tree & Bark Admin (5 sliders)
const admWoodVis = document.querySelector("#adm-wood-vis");
const admCanopyVis = document.querySelector("#adm-canopy-vis");
const admShedAuto = document.querySelector("#adm-shed-auto");
const admTreeAuto = document.querySelector("#adm-tree-auto");
const admShed = document.querySelector("#adm-shed");
const admShedVal = document.querySelector("#adm-shed-val");
const admCanopySnow = document.querySelector("#adm-canopy-snow");
const admCanopySnowVal = document.querySelector("#adm-canopy-snow-val");
const admBarkSnow = document.querySelector("#adm-bark-snow");
const admBarkSnowVal = document.querySelector("#adm-bark-snow-val");
const admBarkMoss = document.querySelector("#adm-bark-moss");
const admBarkMossVal = document.querySelector("#adm-bark-moss-val");
const admBarkWet = document.querySelector("#adm-bark-wet");
const admBarkWetVal = document.querySelector("#adm-bark-wet-val");
const treeAdmBadge = document.querySelector("#tree-admin-badge");
function syncTreeAdminUI(doRender = true) {
  admWoodVis?.setAttribute("aria-pressed", String(adminState.woodVisible));
  if (admWoodVis) admWoodVis.textContent = adminState.woodVisible ? "Wood On" : "Wood Off";
  admCanopyVis?.setAttribute("aria-pressed", String(adminState.canopyVisible));
  if (admCanopyVis) admCanopyVis.textContent = adminState.canopyVisible ? "Canopy On" : "Canopy Off";
  if (treeAdmBadge) treeAdmBadge.textContent = (adminState.woodVisible && adminState.canopyVisible) ? "On" : "Part";
  sec02Tree.setWoodVisible?.(adminState.woodVisible);
  sec02Tree.setCanopyVisible?.(adminState.canopyVisible);
  const showSec02Drifting = sceneMode === "full_scene" || sceneMode === "island_tree" || sceneMode === "tree_sec02";
  sec02Tree.setDriftingVisible(showSec02Drifting && adminState.canopyVisible && leafSystem.getState().enabled && seasonCtrl.getState().leafRateMul > 0.05);
  syncLeavesUI(leafSystem.getState());
  admShedAuto?.setAttribute("aria-pressed", String(adminState.shedAuto));
  if (admShedAuto) admShedAuto.textContent = adminState.shedAuto ? "Shed: Auto" : "Shed: Manual";
  admTreeAuto?.setAttribute("aria-pressed", String(adminState.treeAuto));
  if (admTreeAuto) admTreeAuto.textContent = adminState.treeAuto ? "Bark/Snow: Auto" : "Bark/Snow: Manual";
  if (admShed) admShed.value = String(adminState.shedVal);
  if (admShedVal) admShedVal.textContent = adminState.shedAuto ? "Auto" : `${Math.round(adminState.shedVal * 100)}%`;
  if (sWinterShed) sWinterShed.value = String(adminState.shedVal);
  if (sShedVal) sShedVal.textContent = adminState.shedAuto ? "Auto" : `${Math.round(adminState.shedVal * 100)}%`;
  if (admCanopySnow) admCanopySnow.value = String(adminState.canopySnowVal);
  if (admCanopySnowVal) admCanopySnowVal.textContent = adminState.treeAuto ? "Auto" : `${Math.round(adminState.canopySnowVal * 100)}%`;
  if (admBarkSnow) admBarkSnow.value = String(adminState.barkSnowVal);
  if (admBarkSnowVal) admBarkSnowVal.textContent = adminState.treeAuto ? "Auto" : `${Math.round(adminState.barkSnowVal * 100)}%`;
  if (admBarkMoss) admBarkMoss.value = String(adminState.barkMossVal);
  if (admBarkMossVal) admBarkMossVal.textContent = adminState.treeAuto ? "Auto" : `${Math.round(adminState.barkMossVal * 100)}%`;
  if (admBarkWet) admBarkWet.value = String(adminState.barkWetVal);
  if (admBarkWetVal) admBarkWetVal.textContent = adminState.treeAuto ? "Auto" : `${Math.round(adminState.barkWetVal * 100)}%`;
  if (doRender) {
    if (adminState.shedAuto || adminState.treeAuto) applySeasonAndWeather();
    applyAllAdminOverrides();
    qualityMgr.render();
  }
}
admWoodVis?.addEventListener("click", () => { adminState.woodVisible = !adminState.woodVisible; syncTreeAdminUI(); });
admCanopyVis?.addEventListener("click", () => { adminState.canopyVisible = !adminState.canopyVisible; syncTreeAdminUI(); });
admShedAuto?.addEventListener("click", () => { adminState.shedAuto = !adminState.shedAuto; syncTreeAdminUI(); });
admTreeAuto?.addEventListener("click", () => { adminState.treeAuto = !adminState.treeAuto; syncTreeAdminUI(); });
admShed?.addEventListener("input", () => { adminState.shedAuto = false; adminState.shedVal = Number(admShed.value); syncTreeAdminUI(); });
admCanopySnow?.addEventListener("input", () => { adminState.treeAuto = false; adminState.canopySnowVal = Number(admCanopySnow.value); syncTreeAdminUI(); });
admBarkSnow?.addEventListener("input", () => { adminState.treeAuto = false; adminState.barkSnowVal = Number(admBarkSnow.value); syncTreeAdminUI(); });
admBarkMoss?.addEventListener("input", () => { adminState.treeAuto = false; adminState.barkMossVal = Number(admBarkMoss.value); syncTreeAdminUI(); });
admBarkWet?.addEventListener("input", () => { adminState.treeAuto = false; adminState.barkWetVal = Number(admBarkWet.value); syncTreeAdminUI(); });

// Wire Rocks & Pathway Admin (5 sliders)
const admVisBtns = Array.from(document.querySelectorAll(".adm-vis-btn"));
const admStoneRoughAuto = document.querySelector("#adm-stone-rough-auto");
const admStoneRough = document.querySelector("#adm-stone-rough");
const admStoneRoughVal = document.querySelector("#adm-stone-rough-val");
const admStoneSnow = document.querySelector("#adm-stone-snow");
const admStoneSnowVal = document.querySelector("#adm-stone-snow-val");
const admStoneWet = document.querySelector("#adm-stone-wet");
const admStoneWetVal = document.querySelector("#adm-stone-wet-val");
const admStoneMoss = document.querySelector("#adm-stone-moss");
const admStoneMossVal = document.querySelector("#adm-stone-moss-val");
const admStoneFrost = document.querySelector("#adm-stone-frost");
const admStoneFrostVal = document.querySelector("#adm-stone-frost-val");
const rocksAdmBadge = document.querySelector("#rocks-admin-badge");
function syncRocksAdminUI(doRender = true) {
  let onCount = 0;
  admVisBtns.forEach((b) => {
    const k = b.dataset.visEl;
    const on = Boolean(adminState.vis[k]);
    if (on) onCount++;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-active", on);
    if (k === "island") islandBase.mesh.visible = on;
    else sec03Items.setElementVisible?.(k, on);
  });
  if (rocksAdmBadge) rocksAdmBadge.textContent = onCount === admVisBtns.length ? "All On" : `${onCount}/${admVisBtns.length}`;
  admStoneRoughAuto?.setAttribute("aria-pressed", String(adminState.stoneRoughAuto));
  if (admStoneRoughAuto) admStoneRoughAuto.textContent = adminState.stoneRoughAuto ? "Stone Materials: Auto" : "Stone Materials: Manual";
  if (admStoneRough) admStoneRough.value = String(adminState.stoneRoughVal);
  if (admStoneRoughVal) admStoneRoughVal.textContent = adminState.stoneRoughAuto ? "Auto" : adminState.stoneRoughVal.toFixed(2);
  if (admStoneSnow) admStoneSnow.value = String(adminState.stoneSnowVal);
  if (admStoneSnowVal) admStoneSnowVal.textContent = adminState.stoneRoughAuto ? "Auto" : `${Math.round(adminState.stoneSnowVal * 100)}%`;
  if (admStoneWet) admStoneWet.value = String(adminState.stoneWetVal);
  if (admStoneWetVal) admStoneWetVal.textContent = adminState.stoneRoughAuto ? "Auto" : `${Math.round(adminState.stoneWetVal * 100)}%`;
  if (admStoneMoss) admStoneMoss.value = String(adminState.stoneMossVal);
  if (admStoneMossVal) admStoneMossVal.textContent = adminState.stoneRoughAuto ? "Auto" : `${Math.round(adminState.stoneMossVal * 100)}%`;
  if (admStoneFrost) admStoneFrost.value = String(adminState.stoneFrostVal);
  if (admStoneFrostVal) admStoneFrostVal.textContent = adminState.stoneRoughAuto ? "Auto" : `${Math.round(adminState.stoneFrostVal * 100)}%`;
  if (doRender) {
    if (adminState.stoneRoughAuto) applySeasonAndWeather();
    applyAllAdminOverrides();
    qualityMgr.render();
  }
}
admVisBtns.forEach((b) => b.addEventListener("click", () => {
  const k = b.dataset.visEl;
  adminState.vis[k] = !adminState.vis[k];
  syncRocksAdminUI();
}));
admStoneRoughAuto?.addEventListener("click", () => { adminState.stoneRoughAuto = !adminState.stoneRoughAuto; syncRocksAdminUI(); });
admStoneRough?.addEventListener("input", () => { adminState.stoneRoughAuto = false; adminState.stoneRoughVal = Number(admStoneRough.value); syncRocksAdminUI(); });
admStoneSnow?.addEventListener("input", () => { adminState.stoneRoughAuto = false; adminState.stoneSnowVal = Number(admStoneSnow.value); syncRocksAdminUI(); });
admStoneWet?.addEventListener("input", () => { adminState.stoneRoughAuto = false; adminState.stoneWetVal = Number(admStoneWet.value); syncRocksAdminUI(); });
admStoneMoss?.addEventListener("input", () => { adminState.stoneRoughAuto = false; adminState.stoneMossVal = Number(admStoneMoss.value); syncRocksAdminUI(); });
admStoneFrost?.addEventListener("input", () => { adminState.stoneRoughAuto = false; adminState.stoneFrostVal = Number(admStoneFrost.value); syncRocksAdminUI(); });

// Wire Water & Ice Admin (6 sliders)
const admWaterVis = document.querySelector("#adm-water-vis");
const admMistVis = document.querySelector("#adm-mist-vis");
const admIceAuto = document.querySelector("#adm-ice-auto");
const admFlowAuto = document.querySelector("#adm-flow-auto");
const admIce = document.querySelector("#adm-ice");
const admFlow = document.querySelector("#adm-flow");
const admSnowOnIce = document.querySelector("#adm-snow-on-ice");
const admFoamBoost = document.querySelector("#adm-foam-boost");
const admMistOp = document.querySelector("#adm-mist-op");
const admTurbidity = document.querySelector("#adm-turbidity");
const admIceVal = document.querySelector("#adm-ice-val");
const admFlowVal = document.querySelector("#adm-flow-val");
const admSnowOnIceVal = document.querySelector("#adm-snow-on-ice-val");
const admFoamVal = document.querySelector("#adm-foam-val");
const admMistOpVal = document.querySelector("#adm-mist-op-val");
const admTurbidityVal = document.querySelector("#adm-turbidity-val");
const waterAdmBadge = document.querySelector("#water-admin-badge");
function syncWaterAdminUI(doRender = true) {
  admWaterVis?.setAttribute("aria-pressed", String(adminState.waterVisible));
  if (admWaterVis) admWaterVis.textContent = adminState.waterVisible ? "Water On" : "Water Off";
  admMistVis?.setAttribute("aria-pressed", String(adminState.mistVisible));
  if (admMistVis) admMistVis.textContent = adminState.mistVisible ? "Mist On" : "Mist Off";
  sec03Items.setElementVisible?.("water", adminState.waterVisible);
  sec03Items.setElementVisible?.("mist", adminState.mistVisible);
  admIceAuto?.setAttribute("aria-pressed", String(adminState.iceAuto));
  admFlowAuto?.setAttribute("aria-pressed", String(adminState.flowAuto));
  if (admIce) admIce.value = String(adminState.iceVal);
  if (admFlow) admFlow.value = String(adminState.flowVal);
  if (admSnowOnIce) admSnowOnIce.value = String(adminState.snowOnIceVal);
  if (admFoamBoost) admFoamBoost.value = String(adminState.foamVal);
  if (admMistOp) admMistOp.value = String(adminState.mistOpVal);
  if (admTurbidity) admTurbidity.value = String(adminState.turbVal);
  if (admIceVal) admIceVal.textContent = adminState.iceAuto ? "Auto" : `${Math.round(adminState.iceVal * 100)}%`;
  if (admFlowVal) admFlowVal.textContent = adminState.flowAuto ? "Auto" : `${adminState.flowVal.toFixed(2)}×`;
  if (admSnowOnIceVal) admSnowOnIceVal.textContent = adminState.snowOnIceAuto ? "Auto" : `${Math.round(adminState.snowOnIceVal * 100)}%`;
  if (admFoamVal) admFoamVal.textContent = adminState.foamAuto ? "Auto" : `${adminState.foamVal.toFixed(2)}`;
  if (admMistOpVal) admMistOpVal.textContent = adminState.mistOpAuto ? "Auto" : `${Math.round(adminState.mistOpVal * 100)}%`;
  if (admTurbidityVal) admTurbidityVal.textContent = adminState.turbAuto ? "Auto" : `${Math.round(adminState.turbVal * 100)}%`;
  if (waterAdmBadge) waterAdmBadge.textContent = !adminState.waterVisible ? "Off" : (!adminState.iceAuto ? `${Math.round(adminState.iceVal * 100)}% Ice` : "Live");
  if (doRender) {
    if (adminState.iceAuto && adminState.flowAuto && adminState.snowOnIceAuto && adminState.foamAuto && adminState.mistOpAuto && adminState.turbAuto) applySeasonAndWeather();
    applyAllAdminOverrides();
    qualityMgr.render();
  }
}
admWaterVis?.addEventListener("click", () => { adminState.waterVisible = !adminState.waterVisible; syncWaterAdminUI(); });
admMistVis?.addEventListener("click", () => { adminState.mistVisible = !adminState.mistVisible; syncWaterAdminUI(); });
admIceAuto?.addEventListener("click", () => { adminState.iceAuto = !adminState.iceAuto; adminState.snowOnIceAuto = adminState.iceAuto; syncWaterAdminUI(); });
admFlowAuto?.addEventListener("click", () => { adminState.flowAuto = !adminState.flowAuto; adminState.foamAuto = adminState.flowAuto; adminState.mistOpAuto = adminState.flowAuto; adminState.turbAuto = adminState.flowAuto; syncWaterAdminUI(); });
admIce?.addEventListener("input", () => { adminState.iceAuto = false; adminState.iceVal = Number(admIce.value); syncWaterAdminUI(); });
admFlow?.addEventListener("input", () => { adminState.flowAuto = false; adminState.flowVal = Number(admFlow.value); syncWaterAdminUI(); });
admSnowOnIce?.addEventListener("input", () => { adminState.snowOnIceAuto = false; adminState.snowOnIceVal = Number(admSnowOnIce.value); syncWaterAdminUI(); });
admFoamBoost?.addEventListener("input", () => { adminState.foamAuto = false; adminState.foamVal = Number(admFoamBoost.value); syncWaterAdminUI(); });
admMistOp?.addEventListener("input", () => { adminState.mistOpAuto = false; adminState.mistOpVal = Number(admMistOp.value); syncWaterAdminUI(); });
admTurbidity?.addEventListener("input", () => { adminState.turbAuto = false; adminState.turbVal = Number(admTurbidity.value); syncWaterAdminUI(); });

// Wire Shadows Admin (5 sliders)
const admCanopyShad = document.querySelector("#adm-canopy-shad");
const admDriftShad = document.querySelector("#adm-drift-shad");
const admShadAuto = document.querySelector("#adm-shad-auto");
const admShadInt = document.querySelector("#adm-shad-int");
const admShadIntVal = document.querySelector("#adm-shad-int-val");
const admShadRad = document.querySelector("#adm-shad-rad");
const admShadRadVal = document.querySelector("#adm-shad-rad-val");
const admShadBias = document.querySelector("#adm-shad-bias");
const admShadBiasVal = document.querySelector("#adm-shad-bias-val");
const admShadNBias = document.querySelector("#adm-shad-nbias");
const admShadNBiasVal = document.querySelector("#adm-shad-nbias-val");
const admShadFrustum = document.querySelector("#adm-shad-frustum");
const admShadFrustumVal = document.querySelector("#adm-shad-frustum-val");
function syncShadowsAdminUI(doRender = true) {
  admCanopyShad?.setAttribute("aria-pressed", String(adminState.canopyShad));
  admDriftShad?.setAttribute("aria-pressed", String(adminState.driftShad));
  admShadAuto?.setAttribute("aria-pressed", String(adminState.shadAuto));
  if (admShadAuto) admShadAuto.textContent = adminState.shadAuto ? "Shadow Physics: Auto" : "Shadow Physics: Manual";
  if (admShadInt) admShadInt.value = String(adminState.shadInt);
  if (admShadIntVal) admShadIntVal.textContent = adminState.shadAuto ? "Auto" : adminState.shadInt.toFixed(2);
  if (admShadRad) admShadRad.value = String(adminState.shadRad);
  if (admShadRadVal) admShadRadVal.textContent = adminState.shadAuto ? "Auto" : adminState.shadRad.toFixed(2);
  if (admShadBias) admShadBias.value = String(adminState.shadBias);
  if (admShadBiasVal) admShadBiasVal.textContent = adminState.shadAuto ? "Auto" : adminState.shadBias.toFixed(5);
  if (admShadNBias) admShadNBias.value = String(adminState.shadNBias);
  if (admShadNBiasVal) admShadNBiasVal.textContent = adminState.shadAuto ? "Auto" : adminState.shadNBias.toFixed(3);
  if (admShadFrustum) admShadFrustum.value = String(adminState.shadFrustum);
  if (admShadFrustumVal) admShadFrustumVal.textContent = adminState.shadAuto ? "Auto" : `${Math.round(adminState.shadFrustum)}m`;
  sec02Tree.setCanopyShadows?.(adminState.canopyShad);
  sec02Tree.setDriftingShadows?.(adminState.driftShad);
  leafSystem.mesh.castShadow = adminState.driftShad;
  lighting.setShadowOverrides?.({
    intensity: adminState.shadAuto ? null : adminState.shadInt,
    radius: adminState.shadAuto ? null : adminState.shadRad,
    bias: adminState.shadAuto ? null : adminState.shadBias,
    normalBias: adminState.shadAuto ? null : adminState.shadNBias,
    frustumSize: adminState.shadAuto ? null : adminState.shadFrustum,
  });
  if (doRender) {
    applySunState({}, false);
    qualityMgr.render();
  }
}
admCanopyShad?.addEventListener("click", () => { adminState.canopyShad = !adminState.canopyShad; syncShadowsAdminUI(); });
admDriftShad?.addEventListener("click", () => { adminState.driftShad = !adminState.driftShad; syncShadowsAdminUI(); });
admShadAuto?.addEventListener("click", () => { adminState.shadAuto = !adminState.shadAuto; syncShadowsAdminUI(); });
admShadInt?.addEventListener("input", () => { adminState.shadAuto = false; adminState.shadInt = Number(admShadInt.value); syncShadowsAdminUI(); });
admShadRad?.addEventListener("input", () => { adminState.shadAuto = false; adminState.shadRad = Number(admShadRad.value); syncShadowsAdminUI(); });
admShadBias?.addEventListener("input", () => { adminState.shadAuto = false; adminState.shadBias = Number(admShadBias.value); syncShadowsAdminUI(); });
admShadNBias?.addEventListener("input", () => { adminState.shadAuto = false; adminState.shadNBias = Number(admShadNBias.value); syncShadowsAdminUI(); });
admShadFrustum?.addEventListener("input", () => { adminState.shadAuto = false; adminState.shadFrustum = Number(admShadFrustum.value); syncShadowsAdminUI(); });

// Per-section reset handlers (supports batch=true so Reset All runs ONE single render!)
function resetSingleSection(moduleId, { batch = false } = {}) {
  if (moduleId === "celestial-module" || moduleId === "time-module") {
    worldPhysics.setMoonElongation(162);
    adminState.moonLuxScale = 1.0;
    if (celMoonPhase) celMoonPhase.value = "162";
    if (celMoonPhaseVal) celMoonPhaseVal.textContent = "162°";
    if (celMoonLux) celMoonLux.value = "1";
    if (celMoonLuxVal) celMoonLuxVal.textContent = "1.00×";
    const dn = dayNightCtrl.setTimeOfDay(DAY_NIGHT_PRESETS.sunset.hour, { instant: true, cancelAuto: true });
    if (!batch) applySunState({ azimuth: dn.azimuth, elevation: dn.elevation, rotation: false, revolution: false });
  } else if (moduleId === "camera-module") {
    camera.fov = 40;
    camera.updateProjectionMatrix();
    cameraCtrl.controls.dampingFactor = 0.065;
    cameraCtrl.controls.autoRotate = false;
    cameraCtrl.controls.autoRotateSpeed = 0;
    cameraCtrl.reset({ instant: batch });
    syncCameraDevUI();
  } else if (moduleId === "quality-module") {
    qualityMgr.apply("default");
    if (qBloomThresh) qBloomThresh.value = "0.92";
    if (qBloomThreshVal) qBloomThreshVal.textContent = "0.92";
    if (qBloomRad) qBloomRad.value = "0.42";
    if (qBloomRadVal) qBloomRadVal.textContent = "0.42";
    if (qIblInt) qIblInt.value = "0.28";
    if (qIblVal) qIblVal.textContent = "0.28";
  } else if (moduleId === "wind-module") {
    adminState.windGustWeight = 1.0;
    if (wGust) wGust.value = "1";
    if (wGustVal) wGustVal.textContent = "1.00×";
    windCtrl.setParams({ enabled: false, intensity: 0.58, direction: 18, speed: 1, turbulence: 0.38, autoRotate: false }, { instant: true });
    ["tree", "grass", "leaves", "clouds", "water"].forEach((k) => windCtrl.setElement(k, { enabled: true, weight: 1 }));
    syncWindToScene();
  } else if (moduleId === "leaves-module") {
    leafSystem.reset();
    leafSystem.setParams({ enabled: false });
    matchTreeLeaves = true;
    sec02Tree.setMatchTreeLeaves?.(true);
    leavesMatchTreeBtn?.setAttribute("aria-pressed", "true");
  } else if (moduleId === "grass-module") {
    syncGrassUI(sec03Items.resetGrass());
  } else if (moduleId === "season-module" || moduleId === "cycle-module") {
    adminState.seasonSnowBase = 1.0;
    adminState.seasonLeafAuto = true;
    adminState.seasonLeafVal = 1.0;
    if (sSnowBase) sSnowBase.value = "1";
    if (sSnowVal) sSnowVal.textContent = "1.00×";
    if (sLeafRate) sLeafRate.value = "1";
    if (sLeafVal) sLeafVal.textContent = "Auto";
    if (sYearDay) sYearDay.value = String(SEASON_EPOCH_MID.autumn);
    if (sDayVal) sDayVal.textContent = "Oct 16";
    worldPhysics.setEpochDays(SEASON_EPOCH_MID.autumn);
    seasonCtrl.setSeason("autumn", { instant: true });
  } else if (moduleId === "weather-module") {
    adminState.wxSnowAuto = true; adminState.wxSnowVal = 0.0;
    adminState.wxWetAuto = true; adminState.wxWetVal = 0.0;
    adminState.wxFogAuto = true; adminState.wxFogVal = 0.002;
    if (wxSnowAcc) wxSnowAcc.value = "0"; if (wxSnowVal) wxSnowVal.textContent = "Auto";
    if (wxWetAcc) wxWetAcc.value = "0"; if (wxWetVal) wxWetVal.textContent = "Auto";
    if (wxFogDens) wxFogDens.value = "0.002"; if (wxFogVal) wxFogVal.textContent = "Auto";
    weatherCtrl.setOptions({ intensity: 1, particleDensity: 1, transitionSpeed: 1.2, autoWeather: false });
    weatherCtrl.setWeather("clear", { instant: true });
  } else if (moduleId === "sky-admin-module") {
    adminState.skyCloudsVisible = true;
    adminState.cloudSpeed = 1.0;
    adminState.skyCovShift = 0.0;
    adminState.skyEdgeSoft = 0.14;
    adminState.skyBrightness = 1.0;
    adminState.overcastAuto = true;
    adminState.overcastVal = 0.0;
    if (!batch) syncSkyAdminUI();
  } else if (moduleId === "ocean-cloud-module") {
    adminState.oceanVisible = true;
    adminState.oceanQuality = "high";
    adminState.oceanSpeed = 1.0;
    adminState.oceanDensity = 1.0;
    adminState.oceanTop = -78;
    adminState.oceanDist = 1.0;
    adminState.oceanOvercastAuto = true;
    adminState.oceanOvercastVal = 0.0;
    if (!batch) syncOceanAdminUI();
  } else if (moduleId === "tree-admin-module") {
    adminState.woodVisible = true;
    adminState.canopyVisible = true;
    adminState.shedAuto = true;
    adminState.shedVal = 0.0;
    adminState.treeAuto = true;
    adminState.canopySnowVal = 0.0;
    adminState.barkSnowVal = 0.0;
    adminState.barkMossVal = 0.0;
    adminState.barkWetVal = 0.0;
    if (!batch) syncTreeAdminUI();
  } else if (moduleId === "rocks-admin-module") {
    adminState.vis = { pathway: true, boulders: true, pebbles: true, island: true, turf: true, roots: true };
    adminState.stoneRoughAuto = true;
    adminState.stoneRoughVal = 0.78;
    adminState.stoneSnowVal = 0.0;
    adminState.stoneWetVal = 0.0;
    adminState.stoneMossVal = 0.0;
    adminState.stoneFrostVal = 0.0;
    if (!batch) syncRocksAdminUI();
  } else if (moduleId === "water-admin-module") {
    adminState.waterVisible = true;
    adminState.mistVisible = true;
    adminState.iceAuto = true; adminState.iceVal = 0.0;
    adminState.snowOnIceAuto = true; adminState.snowOnIceVal = 0.0;
    adminState.flowAuto = true; adminState.flowVal = 1.0;
    adminState.foamAuto = true; adminState.foamVal = 0.0;
    adminState.mistOpAuto = true; adminState.mistOpVal = 0.56;
    adminState.turbAuto = true; adminState.turbVal = 0.0;
    if (!batch) syncWaterAdminUI();
  } else if (moduleId === "shadows-admin-module") {
    adminState.canopyShad = true;
    adminState.driftShad = true;
    adminState.shadAuto = true;
    adminState.shadInt = 0.88;
    adminState.shadRad = 2.1;
    adminState.shadBias = -0.00055;
    adminState.shadNBias = 0.09;
    adminState.shadFrustum = 84;
    if (!batch) syncShadowsAdminUI();
  }
  if (!batch) {
    applySeasonAndWeather();
    syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
    qualityMgr.render();
  }
}

// Group reset buttons inside collapsible Reset Sections module (directly above Export)
const resetStatusEl = document.querySelector("#reset-status");
document.querySelectorAll("[data-reset-group]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const grp = btn.dataset.resetGroup;
    if (grp === "all") {
      resetAllAdminSections();
      if (resetStatusEl) resetStatusEl.textContent = "All sections reset to Autumn Sunset defaults.";
    } else if (grp === "sky") {
      resetSingleSection("sky-admin-module", { batch: true });
      resetSingleSection("ocean-cloud-module", { batch: true });
      syncSkyAdminUI(false); syncOceanAdminUI(false);
      applySeasonAndWeather(); qualityMgr.render();
      if (resetStatusEl) resetStatusEl.textContent = "Sky & Cloud Ocean reset.";
    } else if (grp === "tree") {
      resetSingleSection("tree-admin-module", { batch: true });
      resetSingleSection("leaves-module", { batch: true });
      syncTreeAdminUI(false);
      applySeasonAndWeather(); qualityMgr.render();
      if (resetStatusEl) resetStatusEl.textContent = "Tree, Bark & Leaves reset.";
    } else if (grp === "rocks") {
      resetSingleSection("rocks-admin-module", { batch: true });
      resetSingleSection("water-admin-module", { batch: true });
      syncRocksAdminUI(false); syncWaterAdminUI(false);
      applySeasonAndWeather(); qualityMgr.render();
      if (resetStatusEl) resetStatusEl.textContent = "Rocks, Pathway & Water reset.";
    } else if (grp === "env") {
      resetSingleSection("season-module", { batch: true });
      resetSingleSection("weather-module", { batch: true });
      resetSingleSection("wind-module", { batch: true });
      resetSingleSection("grass-module", { batch: true });
      applySeasonAndWeather(); syncLiveCycleBar(); qualityMgr.render();
      if (resetStatusEl) resetStatusEl.textContent = "Seasons, Weather, Wind & Grass reset.";
    } else if (grp === "light") {
      resetSingleSection("celestial-module", { batch: true });
      resetSingleSection("shadows-admin-module", { batch: true });
      syncShadowsAdminUI(false);
      applySunState({}, false); qualityMgr.render();
      if (resetStatusEl) resetStatusEl.textContent = "Lighting & Shadows reset.";
    } else if (grp === "presets") {
      customPresets = [];
      activePresetId = "";
      saveCustomPresets();
      renderPresetList();
      if (resetStatusEl) resetStatusEl.textContent = "Custom saved presets cleared.";
    }
  });
});

function resetAllAdminSections() {
  liveCycleActive = false;
  sunState.rotation = false;
  sunState.revolution = false;
  worldPhysics.setOptions({ autoRotate: false, autoRevolve: false });
  for (const k of Object.keys(sectionLocks)) sectionLocks[k] = false;
  syncLockPills();
  [
    "celestial-module", "camera-module", "quality-module", "wind-module",
    "leaves-module", "grass-module", "season-module", "weather-module",
    "sky-admin-module", "ocean-cloud-module", "tree-admin-module",
    "rocks-admin-module", "water-admin-module", "shadows-admin-module",
  ].forEach((id) => resetSingleSection(id, { batch: true }));
  worldPhysics.setEpochDays(SEASON_EPOCH_MID.autumn);
  seasonCtrl.setSeason("autumn", { instant: true });
  const dnSunset = dayNightCtrl.setTimeOfDay(DAY_NIGHT_PRESETS.sunset.hour, { instant: true, cancelAuto: true });
  weatherCtrl.setWeather("clear", { instant: true });
  // Sync all admin UI widgets in one clean pass, then render ONCE!
  syncSkyAdminUI(false);
  syncOceanAdminUI(false);
  syncTreeAdminUI(false);
  syncRocksAdminUI(false);
  syncWaterAdminUI(false);
  syncShadowsAdminUI(false);
  applySeasonAndWeather();
  applySunState({ azimuth: dnSunset.azimuth, elevation: dnSunset.elevation, rotation: false, revolution: false });
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
  saveUserSettingsNow();
  qualityMgr.render();
}

resetAllBtn?.addEventListener("click", resetAllAdminSections);

// -------------------------------------------------------------------------
// Admin Saved Presets Manager (Built-in + User Custom Snapshots)
// -------------------------------------------------------------------------
const PRESETS_STORAGE_KEY = "autumn-admin-presets-v1";
const presetAddBtn = document.querySelector("#preset-add-btn");
const presetSaveForm = document.querySelector("#preset-save-form");
const presetNameInput = document.querySelector("#preset-name-input");
const presetCancelBtn = document.querySelector("#preset-cancel-btn");
const presetListEl = document.querySelector("#preset-list");
const presetSelectEl = document.querySelector("#preset-select");

function captureFullSnapshot() {
  const w = windCtrl.getState();
  const l = leafSystem.getState();
  const g = sec03Items.getGrass();
  const wx = weatherCtrl.getState();
  const dn = dayNightCtrl.getState();
  const wp = worldPhysics.getState();
  const q = qualityMgr.getState();
  return {
    epochDays: Math.floor(((wp.epochDays % 365) + 365) % 365),
    season: seasonCtrl.getState().id,
    timeOfDay: Number(dn.timeOfDay.toFixed(3)),
    sun: {
      azimuth: Number(sunState.azimuth.toFixed(1)),
      elevation: Number(sunState.elevation.toFixed(1)),
      intensity: Number(sunState.intensity.toFixed(2)),
      warmth: Math.round(sunState.warmth),
      exposure: Number(sunState.exposure.toFixed(2)),
      shadows: Boolean(sunState.shadows),
      rotation: Boolean(sunState.rotation),
      revolution: Boolean(sunState.revolution),
    },
    moonElongationDeg: Number((wp.moonElongationDeg ?? 162).toFixed(1)),
    weather: wx.id,
    wx: {
      intensity: Number((wx.intensity ?? 1).toFixed(2)),
      particleDensity: Number((wx.particleDensity ?? 1).toFixed(2)),
      transitionSpeed: Number((wx.transitionSpeed ?? 1.2).toFixed(2)),
      autoWeather: Boolean(wx.autoWeather),
    },
    wind: {
      enabled: Boolean(w.enabled),
      preset: w.preset,
      intensity: Number(w.intensity.toFixed(2)),
      direction: Number(w.direction.toFixed(1)),
      speed: Number(w.speed.toFixed(2)),
      turbulence: Number(w.turbulence.toFixed(2)),
      autoRotate: Boolean(w.autoRotate),
      elements: w.elements,
    },
    leaves: {
      enabled: Boolean(l.enabled),
      preset: l.preset,
      density: l.density,
      fallSpeed: Number(l.fallSpeed.toFixed(2)),
      spawnRate: Number(l.spawnRate.toFixed(2)),
      leafSize: Number(l.leafSize.toFixed(2)),
      windInfluence: Number(l.windInfluence.toFixed(2)),
    },
    matchTreeLeaves: Boolean(matchTreeLeaves),
    grass: {
      enabled: Boolean(g.enabled),
      style: g.style,
      texture: g.texture,
      area: g.area,
      density: Number(g.density.toFixed(2)),
      height: Number(g.height.toFixed(2)),
      width: Number(g.width.toFixed(2)),
      outerRange: Number(g.outerRange.toFixed(2)),
      innerStart: Number(g.innerStart.toFixed(2)),
      clumpiness: Number(g.clumpiness.toFixed(2)),
      turfBlend: Number(g.turfBlend.toFixed(2)),
      windSway: Number((g.windSway ?? 1).toFixed(2)),
      seasonalGrowth: Boolean(g.seasonalGrowth ?? true),
    },
    skyMode: activeSkyMode,
    quality: q.id === "manual" ? "default" : q.id,
    admin: JSON.parse(JSON.stringify(adminState)),
    locks: { ...sectionLocks },
  };
}

function applyFullSnapshot(snap) {
  if (!snap) return;
  if (typeof snap.skyMode === "string") setSkyMode(snap.skyMode);
  if (typeof snap.quality === "string") qualityMgr.apply(snap.quality);
  if (typeof snap.epochDays === "number") {
    worldPhysics.setEpochDays(snap.epochDays);
    seasonCtrl.setFromEpochDays(snap.epochDays);
  } else if (snap.season) {
    worldPhysics.setEpochDays(SEASON_EPOCH_MID[snap.season] ?? 273);
    seasonCtrl.setSeason(snap.season, { instant: true });
  }
  if (typeof snap.moonElongationDeg === "number") worldPhysics.setMoonElongation(snap.moonElongationDeg);
  let dnSnap = null;
  if (typeof snap.timeOfDay === "number") {
    dnSnap = dayNightCtrl.setTimeOfDay(snap.timeOfDay, { instant: true, cancelAuto: true });
  }
  if (snap.weather) weatherCtrl.setWeather(snap.weather, { instant: true });
  if (snap.wx) weatherCtrl.setOptions(snap.wx);
  if (snap.wind) {
    windCtrl.setParams(snap.wind, { instant: true });
    if (snap.wind.elements) {
      for (const [k, v] of Object.entries(snap.wind.elements)) {
        if (v && typeof v === "object") windCtrl.setElement(k, v);
      }
    }
  }
  if (typeof snap.matchTreeLeaves === "boolean") {
    matchTreeLeaves = snap.matchTreeLeaves;
    sec02Tree.setMatchTreeLeaves?.(matchTreeLeaves);
    leavesMatchTreeBtn?.setAttribute("aria-pressed", String(matchTreeLeaves));
  }
  if (snap.leaves) leafSystem.setParams(snap.leaves);
  if (snap.grass) syncGrassUI(sec03Items.setGrass(snap.grass));
  if (snap.admin) {
    Object.assign(adminState, snap.admin);
    if (snap.admin.vis) adminState.vis = { ...adminState.vis, ...snap.admin.vis };
  }
  if (snap.locks) {
    Object.assign(sectionLocks, snap.locks);
    syncLockPills();
  }
  syncSkyAdminUI(false);
  syncOceanAdminUI(false);
  syncTreeAdminUI(false);
  syncRocksAdminUI(false);
  syncWaterAdminUI(false);
  syncShadowsAdminUI(false);
  syncWindToScene();
  applySeasonAndWeather();
  if (snap.sun) applySunState(snap.sun, true);
  else if (dnSnap) applySunState({ azimuth: dnSnap.azimuth, elevation: dnSnap.elevation, rotation: false, revolution: false }, true);
  else applySunState({ rotation: false, revolution: false }, true);
  if (!adminState.shedAuto || !adminState.treeAuto || !adminState.stoneRoughAuto || !adminState.iceAuto || !adminState.flowAuto || !adminState.shadAuto) {
    applyAllAdminOverrides();
  }
  syncLiveCycleBar();
  syncLeavesUI(leafSystem.getState());
  saveUserSettingsNow();
  qualityMgr.render();
}

const BUILTIN_PRESETS = [
  {
    id: "builtin-autumn-sunset",
    name: "Autumn Sunset",
    builtin: true,
    snapshot: { epochDays: 273, season: "autumn", timeOfDay: DAY_NIGHT_PRESETS.sunset.hour, moonElongationDeg: 162, weather: "clear", wind: { enabled: false, intensity: 0.58, direction: 18, speed: 1, turbulence: 0.38 }, leaves: { enabled: false }, matchTreeLeaves: true },
  },
  {
    id: "builtin-spring-rain",
    name: "Spring Rain",
    builtin: true,
    snapshot: { epochDays: 90, season: "spring", timeOfDay: DAY_NIGHT_PRESETS.morning.hour, weather: "heavy_rain", wind: { enabled: true, preset: "breeze", intensity: 0.58, direction: 25, speed: 1, turbulence: 0.42 }, leaves: { enabled: true, preset: "breeze" }, matchTreeLeaves: true },
  },
  {
    id: "builtin-winter-snow",
    name: "Winter Snow",
    builtin: true,
    snapshot: { epochDays: 21, season: "winter", timeOfDay: DAY_NIGHT_PRESETS.noon.hour, weather: "heavy_snow", wind: { enabled: true, preset: "calm", intensity: 0.32, direction: 12, speed: 0.85, turbulence: 0.25 }, leaves: { enabled: false }, matchTreeLeaves: true },
  },
  {
    id: "builtin-full-moon",
    name: "Full Moon",
    builtin: true,
    snapshot: { epochDays: 273, season: "autumn", timeOfDay: DAY_NIGHT_PRESETS.night.hour, moonElongationDeg: 178, weather: "clear", wind: { enabled: false, intensity: 0.3, direction: 18, speed: 0.8, turbulence: 0.2 }, leaves: { enabled: false }, matchTreeLeaves: true },
  },
];

let customPresets = [];
let activePresetId = "";

function loadCustomPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    customPresets = Array.isArray(parsed) ? parsed : [];
  } catch {
    customPresets = [];
  }
}

function saveCustomPresets() {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(customPresets));
  } catch {}
}

function activatePresetById(id) {
  const all = [...BUILTIN_PRESETS, ...customPresets];
  const found = all.find((p) => p.id === id);
  if (!found) return null;
  activePresetId = found.id;
  applyFullSnapshot(found.snapshot);
  renderPresetList();
  return found;
}

// Update Presets & Cycle module badges whenever list/date refreshes
function renderPresetList() {
  const all = [...BUILTIN_PRESETS, ...customPresets];
  const pBadge = document.querySelector("#presets-badge");
  if (pBadge) pBadge.textContent = `${all.length} Saved`;
  if (presetListEl) {
    presetListEl.innerHTML = "";
    all.forEach((p) => {
      const wrap = document.createElement("span");
      wrap.className = `preset-chip-wrap${p.id === activePresetId ? " is-active" : ""}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-chip-btn";
      btn.textContent = p.name;
      btn.dataset.presetId = p.id;
      btn.addEventListener("click", () => activatePresetById(p.id));
      wrap.appendChild(btn);
      if (!p.builtin) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "preset-chip-del";
        del.textContent = "×";
        del.title = `Delete preset "${p.name}"`;
        del.setAttribute("aria-label", del.title);
        del.addEventListener("click", () => {
          customPresets = customPresets.filter((c) => c.id !== p.id);
          if (activePresetId === p.id) activePresetId = "";
          saveCustomPresets();
          renderPresetList();
        });
        wrap.appendChild(del);
      }
      presetListEl.appendChild(wrap);
    });
  }
  if (presetSelectEl) {
    presetSelectEl.innerHTML = `<option value="">Choose...</option>`;
    all.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.builtin ? p.name : `★ ${p.name}`;
      if (p.id === activePresetId) opt.selected = true;
      presetSelectEl.appendChild(opt);
    });
  }
}

presetAddBtn?.addEventListener("click", () => {
  if (!presetSaveForm) return;
  const open = presetSaveForm.hidden;
  presetSaveForm.hidden = !open;
  if (open) {
    if (presetNameInput) presetNameInput.value = "";
    presetNameInput?.focus();
  }
});
presetCancelBtn?.addEventListener("click", () => {
  if (presetSaveForm) presetSaveForm.hidden = true;
});
presetSaveForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = (presetNameInput?.value || "").trim();
  if (!name) return;
  const newPreset = {
    id: `custom-${Date.now()}`,
    name,
    builtin: false,
    snapshot: captureFullSnapshot(),
  };
  customPresets.push(newPreset);
  activePresetId = newPreset.id;
  saveCustomPresets();
  presetSaveForm.hidden = true;
  if (presetNameInput) presetNameInput.value = "";
  renderPresetList();
});
presetSelectEl?.addEventListener("change", () => {
  if (presetSelectEl.value) activatePresetById(presetSelectEl.value);
});
loadCustomPresets();
renderPresetList();

window.__AUTUMN_SCENE__.saveCustomPreset = (name) => {
  const clean = String(name || "").trim();
  if (!clean) return null;
  const np = { id: `custom-${Date.now()}`, name: clean, builtin: false, snapshot: captureFullSnapshot() };
  customPresets.push(np);
  activePresetId = np.id;
  saveCustomPresets();
  renderPresetList();
  return np;
};
window.__AUTUMN_SCENE__.activatePreset = (id) => activatePresetById(id);
window.__AUTUMN_SCENE__.listPresets = () => [...BUILTIN_PRESETS, ...customPresets].map((p) => ({ id: p.id, name: p.name, builtin: Boolean(p.builtin) }));

// Inject sleek per-section Reset icon sibling right beside every .module-header (zero nested buttons!)
document.querySelectorAll(".panel-module").forEach((mod) => {
  if (mod.id === "export-module" || mod.id === "reset-module" || mod.id === "presets-module") return;
  const header = mod.querySelector(":scope > .module-header");
  if (!header) return;
  const bar = document.createElement("div");
  bar.className = "module-bar";
  const rBtn = document.createElement("button");
  rBtn.type = "button";
  rBtn.className = "sec-reset-btn";
  rBtn.dataset.resetSec = mod.id;
  rBtn.title = `Reset ${header.querySelector("strong")?.textContent || "section"}`;
  rBtn.setAttribute("aria-label", rBtn.title);
  rBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
  rBtn.addEventListener("click", () => resetSingleSection(mod.id));
  mod.insertBefore(bar, header);
  bar.appendChild(header);
  bar.appendChild(rBtn);
});

// Restore saved Pin & Stretch width preferences
try {
  const savedW = Number(localStorage.getItem("autumn-admin-width"));
  if (Number.isFinite(savedW) && savedW >= 256 && savedW <= 540) dockWidth = savedW;
  if (localStorage.getItem("autumn-admin-pin") === "1") panelPinned = true;
} catch {}
document.documentElement.style.setProperty("--dock-w", `${dockWidth}px`);
if (panelPinned) {
  document.body.classList.add("panel-pinned");
  panelPinBtn?.setAttribute("aria-pressed", "true");
  setPanelOpen(true);
}

initializeScene();
rafId = requestAnimationFrame(animate);
