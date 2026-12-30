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

// Atmospheric environment & ground details complementing the loaded GLB scene
const sky = createSkyboxAndClouds();
const boulders = createHillsideBoulders();
const pebbles = createGroundPebbles({ count: 32 });
const shortGrass = createDryGrassShort({ count: 1600 });
const tallGrass = createDryGrassTall({ count: 560 });
const fallenLeaves = createFallenLeafPatches({ count: 10000 });
const fallingLeaves = createFloatingLeafParticles({ count: 36 });
scene.add(sky, boulders, pebbles, shortGrass, tallGrass, fallenLeaves, fallingLeaves.mesh);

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

const sunToggle = document.querySelector("#sun-toggle");
const sunPanel = document.querySelector("#sun-panel");
const sunPhase = document.querySelector("#sun-phase");
const sunReadout = document.querySelector("#sun-readout");
const orbitCanvas = document.querySelector("#sun-orbit-canvas");
const orbitCtx = orbitCanvas?.getContext("2d");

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

const exportToggle = document.querySelector("#export-toggle");
const exportPanel = document.querySelector("#export-panel");
const exportPngBtn = document.querySelector("#export-png");
const exportGlbBtn = document.querySelector("#export-glb");
const exportJsonBtn = document.querySelector("#export-json");
const copyJsonBtn = document.querySelector("#copy-json");
const exportStatus = document.querySelector("#export-status");

function fmtDeg(v) {
  const r = Math.round(v);
  return `${r < 0 ? "−" : ""}${Math.abs(r)}°`;
}

function getSunPhaseLabel(az, el) {
  if (Math.abs(az) > 125) return "Backlit";
  if (el >= 65) return "Noon";
  if (el <= 20) return az < 0 ? "Dawn" : "Golden";
  if (az < -20) return "Morning";
  if (az > 20) return "Afternoon";
  return "Midday";
}

function applySunState(next = {}, syncInputs = true) {
  Object.assign(sunState, next);
  sunState.elevation = THREE.MathUtils.clamp(sunState.elevation, 8, 88);
  sunState.azimuth = ((sunState.azimuth + 540) % 360) - 180;
  sunState.intensity = THREE.MathUtils.clamp(sunState.intensity, 0.4, 2.2);
  sunState.warmth = THREE.MathUtils.clamp(sunState.warmth, -100, 100);
  sunState.exposure = THREE.MathUtils.clamp(sunState.exposure, 0.75, 1.45);
  sunState.speed = THREE.MathUtils.clamp(sunState.speed, 0.2, 3.0);

  const { sunDirVec, sunColorObj, elevNorm } = lighting.applySun(sunState);
  if (Object.prototype.hasOwnProperty.call(next, "shadows")) {
    qualityMgr.setShadowsAllowed(sunState.shadows);
  }
  enhancedMats?.updateFoliageWarmth(elevNorm);
  classicTrunk.userData.setSun?.(sunDirVec, sunColorObj);
  classicCanopy.userData.setSun?.(sunDirVec, sunColorObj, elevNorm);
  sky.userData.setSun?.(sunDirVec, sunColorObj, elevNorm);
  fallingLeaves.setSun?.(sunDirVec);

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
  if (sunReadout) sunReadout.textContent = `${fmtDeg(sunState.azimuth)} · ${fmtDeg(sunState.elevation)}`;
  if (sunPhase) sunPhase.textContent = getSunPhaseLabel(sunState.azimuth, sunState.elevation);

  const cssCol = `#${sunColorObj.getHexString()}`;
  if (statusDot) {
    statusDot.style.background = cssCol;
    statusDot.style.boxShadow = `0 0 10px ${cssCol}`;
  }

  rotationBtn?.setAttribute("aria-pressed", String(sunState.rotation));
  revolutionBtn?.setAttribute("aria-pressed", String(sunState.revolution));
  shadowsBtn?.setAttribute("aria-pressed", String(sunState.shadows));

  sunPresetBtns.forEach((btn) => {
    const match =
      Math.abs(Number(btn.dataset.az) - sunState.azimuth) < 3 &&
      Math.abs(Number(btn.dataset.el) - sunState.elevation) < 3;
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
  const cy = h * 0.67;
  const rx = w * 0.36;
  const ry = h * 0.17;
  const maxH = h * 0.52;

  ctx.clearRect(0, 0, w, h);

  const elevNorm = THREE.MathUtils.clamp((sunState.elevation - 8) / 80, 0, 1);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, elevNorm > 0.3 ? "#0c4287" : "#1c2d5c");
  bg.addColorStop(0.62, elevNorm > 0.3 ? "#1f84dc" : "#5a5c8a");
  bg.addColorStop(1, elevNorm > 0.3 ? "#62bbf7" : "#c78556");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (elevNorm < 0.35) {
    ctx.fillStyle = `rgba(255,255,255,${(0.35 - elevNorm) * 1.4})`;
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 73 + 19) % 100) * 0.01 * w;
      const sy = ((i * 41 + 11) % 42) * 0.01 * h;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  const discGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
  discGrad.addColorStop(0, "rgba(255, 224, 178, 0.28)");
  discGrad.addColorStop(0.65, "rgba(130, 200, 255, 0.16)");
  discGrad.addColorStop(1, "rgba(255, 255, 255, 0.08)");
  ctx.fillStyle = discGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.stroke();
  ctx.setLineDash([]);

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
  ctx.font = "700 18px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("N", cx, cy - ry - 15);
  ctx.fillText("S", cx, cy + ry + 15);
  ctx.fillText("W", cx - rx - 18, cy);
  ctx.fillText("E", cx + rx + 18, cy);

  ctx.beginPath();
  const trackTilt = sunState.revolution ? Math.sin(sunState.revPhase * 0.7) * 14 : 0;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 360 - 180;
    const e = sunState.revolution
      ? 48 + Math.sin(THREE.MathUtils.degToRad(a + 90)) * 28 + Math.cos(sunState.revPhase) * 6
      : sunState.elevation;
    const pt = projectOrbitPoint(a + trackTilt, THREE.MathUtils.clamp(e, 8, 88), cx, cy, rx, ry, maxH);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = sunState.rotation || sunState.revolution
    ? "rgba(255, 232, 160, 0.65)"
    : "rgba(255, 255, 255, 0.30)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -(elapsedSec * (sunState.rotation || sunState.revolution ? 26 * sunState.speed : 8));
  ctx.stroke();
  ctx.setLineDash([]);

  if (sunState.trail.length > 1) {
    for (let i = 1; i < sunState.trail.length; i++) {
      const p0 = projectOrbitPoint(sunState.trail[i - 1].az, sunState.trail[i - 1].el, cx, cy, rx, ry, maxH);
      const p1 = projectOrbitPoint(sunState.trail[i].az, sunState.trail[i].el, cx, cy, rx, ry, maxH);
      const alpha = (i / sunState.trail.length) * 0.6;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = `rgba(255, 224, 130, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5 + (i / sunState.trail.length) * 3.5;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  const sunPt = projectOrbitPoint(sunState.azimuth, sunState.elevation, cx, cy, rx, ry, maxH);
  const gndPt = projectOrbitPoint(sunState.azimuth, 0, cx, cy, rx, ry, maxH);

  const drawRay = () => {
    ctx.beginPath();
    ctx.moveTo(sunPt.x, sunPt.y);
    ctx.lineTo(gndPt.x, gndPt.y);
    ctx.strokeStyle = "rgba(255,255,255,0.34)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(sunPt.x, sunPt.y);
    ctx.lineTo(cx, cy - 16);
    const rayGrad = ctx.createLinearGradient(sunPt.x, sunPt.y, cx, cy - 16);
    rayGrad.addColorStop(0, "rgba(255, 238, 175, 0.85)");
    rayGrad.addColorStop(1, "rgba(255, 198, 100, 0.14)");
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(gndPt.x, gndPt.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 235, 165, 0.78)";
    ctx.fill();
  };

  const drawTree = () => {
    ctx.fillStyle = "rgba(18, 10, 8, 0.25)";
    ctx.beginPath();
    ctx.ellipse(cx + (cx - sunPt.x) * 0.08, cy + 2, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#523524";
    ctx.fillRect(cx - 4, cy - 18, 8, 20);
    const crownGrad = ctx.createRadialGradient(
      cx + Math.sin(THREE.MathUtils.degToRad(sunState.azimuth)) * 9,
      cy - 30,
      3,
      cx,
      cy - 26,
      24,
    );
    crownGrad.addColorStop(0, "#ffd452");
    crownGrad.addColorStop(0.5, "#f05a1b");
    crownGrad.addColorStop(1, "#7c1110");
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - 26, 17, 0, Math.PI * 2);
    ctx.arc(cx - 11, cy - 21, 11, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy - 20, 10, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawSun = () => {
    const pulse = 1 + Math.sin(elapsedSec * 3.4) * 0.08;
    const cssCol = `#${lighting.sunLight.color.getHexString()}`;
    const halo = ctx.createRadialGradient(sunPt.x, sunPt.y, 4, sunPt.x, sunPt.y, 34 * pulse);
    halo.addColorStop(0, "rgba(255, 250, 220, 0.95)");
    halo.addColorStop(0.32, "rgba(255, 195, 70, 0.55)");
    halo.addColorStop(1, "rgba(255, 165, 35, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunPt.x, sunPt.y, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sunPt.x, sunPt.y, 11.5 * (0.95 + elevNorm * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = cssCol;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  };

  if (sunPt.depth < 0) {
    drawRay();
    drawSun();
    drawTree();
  } else {
    drawTree();
    drawRay();
    drawSun();
  }
}

let orbitDragging = false;
function updateSunFromOrbitPointer(e) {
  if (!orbitCanvas) return;
  const rect = orbitCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const az = (x - 0.5) * 320;
  const el = THREE.MathUtils.clamp(((0.86 - y) / 0.72) * 80 + 8, 8, 88);
  applySunState({ azimuth: az, elevation: el });
}

orbitCanvas?.addEventListener("pointerdown", (e) => {
  orbitDragging = true;
  orbitCanvas.setPointerCapture(e.pointerId);
  applySunState({ rotation: false, revolution: false }, false);
  updateSunFromOrbitPointer(e);
});
orbitCanvas?.addEventListener("pointermove", (e) => {
  if (!orbitDragging) return;
  updateSunFromOrbitPointer(e);
});
const stopOrbitDrag = (e) => {
  if (!orbitDragging) return;
  orbitDragging = false;
  if (orbitCanvas?.hasPointerCapture(e.pointerId)) orbitCanvas.releasePointerCapture(e.pointerId);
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
cameraToggle?.addEventListener("click", () => setSection(cameraPanel, cameraToggle, Boolean(cameraPanel?.hidden)));
qualityToggle?.addEventListener("click", () => setSection(qualityPanel, qualityToggle, Boolean(qualityPanel?.hidden)));
exportToggle?.addEventListener("click", () => setSection(exportPanel, exportToggle, Boolean(exportPanel?.hidden)));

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

// Sun UI wiring
azInput?.addEventListener("input", () => applySunState({ azimuth: Number(azInput.value) }, false));
elInput?.addEventListener("input", () => applySunState({ elevation: Number(elInput.value) }, false));
intensityInput?.addEventListener("input", () => applySunState({ intensity: Number(intensityInput.value) }, false));
warmthInput?.addEventListener("input", () => applySunState({ warmth: Number(warmthInput.value) }, false));
exposureInput?.addEventListener("input", () => applySunState({ exposure: Number(exposureInput.value) }, false));
speedInput?.addEventListener("input", () => applySunState({ speed: Number(speedInput.value) }, false));
rotationBtn?.addEventListener("click", () => applySunState({ rotation: !sunState.rotation }, false));
revolutionBtn?.addEventListener("click", () => applySunState({ revolution: !sunState.revolution }, false));
shadowsBtn?.addEventListener("click", () => applySunState({ shadows: !sunState.shadows }, false));
resetSunBtn?.addEventListener("click", () => {
  sunState.trail = [];
  applySunState({ ...loadedPreset.sun });
});
sunPresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    applySunState({
      rotation: false,
      revolution: false,
      azimuth: Number(btn.dataset.az),
      elevation: Number(btn.dataset.el),
    });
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
    scene.add(loadedRoot);

    // Apply initial graphics quality tier & show exact commit 3ab3a09 look as Default!
    const initialQuality = preset.quality || detectRecommendedQuality();
    setSceneSource("classic");
    qualityMgr.apply(initialQuality);
    applySunState({ ...preset.sun });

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

  if (sunState.rotation || sunState.revolution) {
    const next = {};
    if (sunState.rotation) {
      next.azimuth = ((sunState.azimuth + dt * 28 * sunState.speed + 180) % 360) - 180;
    }
    if (sunState.revolution) {
      sunState.revPhase += dt * 0.85 * sunState.speed;
      next.elevation = 46 + Math.sin(sunState.revPhase) * 32;
      if (!sunState.rotation) {
        next.azimuth = sunState.azimuth + Math.cos(sunState.revPhase * 0.5) * dt * 18 * sunState.speed;
      }
    }
    applySunState(next);
  }

  classicCanopy.userData.update?.(elapsed);
  updateGrassWind(shortGrass.material, elapsed);
  updateGrassWind(tallGrass.material, elapsed + 0.8);
  fallingLeaves.update(elapsed, dt);
  sky.userData.update?.(elapsed);
  cameraCtrl.update(dt);
  sky.position.copy(camera.position);
  drawOrbitCanvas(elapsed);
  qualityMgr.render();
}

// Clean resource disposal on page unload
window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(rafId);
  cameraCtrl.dispose();
  qualityMgr.dispose();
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
    applySunState({ azimuth, elevation, ...extra });
    drawOrbitCanvas(performance.now() * 0.001);
    qualityMgr.render();
  },
  setPanelOpen(open) {
    setPanelOpen(open);
  },
  setDockOpen(open) {
    setDockOpen(open);
  },
  setSectionOpen(name, open) {
    if (name === "sun") setSection(sunPanel, sunToggle, open);
    if (name === "camera") setSection(cameraPanel, cameraToggle, open);
    if (name === "quality") setSection(qualityPanel, qualityToggle, open);
    if (name === "export") setSection(exportPanel, exportToggle, open);
  },
  resetView() {
    cameraCtrl.reset({ instant: true });
    sky.position.copy(camera.position);
    qualityMgr.render();
  },
  setTime(elapsedSec, dtSec = 0.016) {
    classicCanopy.userData.update?.(elapsedSec);
    updateGrassWind(shortGrass.material, elapsedSec);
    updateGrassWind(tallGrass.material, elapsedSec + 0.8);
    fallingLeaves.update(elapsedSec, dtSec);
    sky.userData.update?.(elapsedSec);
    drawOrbitCanvas(elapsedSec);
    qualityMgr.render();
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
      quality: qualityMgr.getState(),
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
