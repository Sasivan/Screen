import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { SCENE_CONFIG } from "./src/elements/14_paletteAndConfig.js";
import { createTrunkAndBranches } from "./src/elements/01_trunkAndBranches.js";
import { createSwirlingMapleCanopy } from "./src/elements/_swirlingCanopy.js";
import { createHillsideBoulders } from "./src/elements/06_hillsideBoulders.js";
import { createGroundPebbles } from "./src/elements/07_groundPebbles.js";
import { createDryGrassShort, updateGrassWind } from "./src/elements/08_dryGrassShort.js";
import { createDryGrassTall } from "./src/elements/09_dryGrassTall.js";
import { createFallenLeafPatches } from "./src/elements/10_fallenLeafPatches.js";
import { createFloatingLeafParticles } from "./src/elements/11_floatingLeafParticles.js";
import { createHillTerrain, getTerrainHeight } from "./src/elements/12_hillTerrain.js";
import { createSkyboxAndClouds } from "./src/elements/13_skyboxAndClouds.js";

const canvas = document.querySelector("#scene");
const status = document.querySelector("#scene-status");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 160);
const target = new THREE.Vector3(0.18, 2.75, -0.35);
camera.position.set(0.08, 2.35, 12.65);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(target);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 6.5;
controls.maxDistance = 26;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI * 0.65;
controls.update();
controls.saveState();

const hemiLight = new THREE.HemisphereLight(0xaad9ff, 0xa84319, 1.25);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.55);
sun.position.set(...SCENE_CONFIG.sunDirection);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 48;
sun.shadow.camera.left = -14;
sun.shadow.camera.right = 14;
sun.shadow.camera.top = 15;
sun.shadow.camera.bottom = -12;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.025;
scene.add(sun);

const rimLight = new THREE.DirectionalLight(0xffcf88, 0.92);
rimLight.position.set(10, 9, -11);
scene.add(rimLight);

const frontFill = new THREE.DirectionalLight(0xffe0b2, 0.65);
frontFill.position.set(4, 5, 12);
scene.add(frontFill);

const sky = createSkyboxAndClouds();
const terrain = createHillTerrain({ size: 136, depth: 136, centerZ: 0, segments: 128 });

const tree = new THREE.Group();
tree.name = "SwirlingAutumnMaple";
const [treeX, , treeZ] = SCENE_CONFIG.treePosition;
tree.position.set(treeX, getTerrainHeight(treeX, treeZ) - 0.14, treeZ);

const trunk = createTrunkAndBranches();
const canopy = createSwirlingMapleCanopy({ sprigCount: 3400, edgeLeafCount: 3200 });
tree.add(trunk, canopy);

const boulders = createHillsideBoulders();
const pebbles = createGroundPebbles({ count: 32 });
const shortGrass = createDryGrassShort({ count: 1600 });
const tallGrass = createDryGrassTall({ count: 560 });
const fallenLeaves = createFallenLeafPatches({ count: 10000 });
const fallingLeaves = createFloatingLeafParticles({ count: 36 });
scene.add(sky, terrain, tree, boulders, pebbles, shortGrass, tallGrass, fallenLeaves, fallingLeaves.mesh);

if (status) status.hidden = true;

// --- Modular Control Dock + Interactive Live Solar Orbit System ---
const DEFAULT_SUN = {
  azimuth: -56,
  elevation: 34,
  intensity: 1.0,
  warmth: 0,
  exposure: 1.08,
  shadows: true,
  speed: 1.0,
  rotation: false,
  revolution: false,
};

const sunState = {
  ...DEFAULT_SUN,
  revPhase: 0.35,
  trail: [],
};

const sunDirVec = new THREE.Vector3();
const sunColorObj = new THREE.Color();
const sunHighCol = new THREE.Color("#FFF6DF");
const sunMidCol = new THREE.Color("#FFD288");
const sunLowCol = new THREE.Color("#FF9242");
const coolTintCol = new THREE.Color("#D6ECFF");
const warmTintCol = new THREE.Color("#FF9A3C");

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
const presetBtns = Array.from(document.querySelectorAll(".sun-preset"));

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

  const azRad = THREE.MathUtils.degToRad(sunState.azimuth);
  const elRad = THREE.MathUtils.degToRad(sunState.elevation);
  const cosEl = Math.cos(elRad);
  sunDirVec.set(
    Math.sin(azRad) * cosEl,
    Math.sin(elRad),
    Math.cos(azRad) * cosEl,
  ).normalize();

  const elevNorm = THREE.MathUtils.clamp((sunState.elevation - 8) / (88 - 8), 0, 1);
  if (elevNorm < 0.45) {
    sunColorObj.copy(sunLowCol).lerp(sunMidCol, elevNorm / 0.45);
  } else {
    sunColorObj.copy(sunMidCol).lerp(sunHighCol, (elevNorm - 0.45) / 0.55);
  }
  const wNorm = sunState.warmth / 100;
  if (wNorm > 0) {
    sunColorObj.lerp(warmTintCol, wNorm * 0.6);
  } else if (wNorm < 0) {
    sunColorObj.lerp(coolTintCol, -wNorm * 0.6);
  }

  // Update physical Three.js lighting + shadows + exposure
  sun.position.copy(sunDirVec).multiplyScalar(22);
  sun.color.copy(sunColorObj);
  sun.intensity = (1.85 + elevNorm * 0.9) * sunState.intensity;
  sun.castShadow = sunState.shadows;
  renderer.shadowMap.enabled = sunState.shadows;
  renderer.toneMappingExposure = sunState.exposure;

  rimLight.position.set(-sunDirVec.x * 16, Math.max(4, sunDirVec.y * 10), -sunDirVec.z * 16);
  rimLight.intensity = 0.72 + sunState.intensity * 0.24;
  frontFill.intensity = 0.48 + sunState.intensity * 0.18;
  hemiLight.intensity = (0.85 + elevNorm * 0.42) * THREE.MathUtils.lerp(0.85, 1.15, (sunState.intensity - 0.4) / 1.8);

  // Sync custom GLSL shaders across trunk, canopy, sky, and drifting leaves
  trunk.userData.setSun?.(sunDirVec, sunColorObj);
  canopy.userData.setSun?.(sunDirVec, sunColorObj, elevNorm);
  sky.userData.setSun?.(sunDirVec, sunColorObj, elevNorm);
  fallingLeaves.setSun?.(sunDirVec);

  // Sync UI controls & live status readouts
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

  presetBtns.forEach((btn) => {
    const match =
      Math.abs(Number(btn.dataset.az) - sunState.azimuth) < 3 &&
      Math.abs(Number(btn.dataset.el) - sunState.elevation) < 3;
    btn.classList.toggle("is-active", match);
  });

  // Record orbital motion trail point
  const prev = sunState.trail[sunState.trail.length - 1];
  if (!prev || Math.abs(prev.az - sunState.azimuth) > 1.2 || Math.abs(prev.el - sunState.elevation) > 0.8) {
    sunState.trail.push({ az: sunState.azimuth, el: sunState.elevation });
    if (sunState.trail.length > 26) sunState.trail.shift();
  }
}

// --- Live Interactive Orbital Plane Canvas ---
function projectOrbitPoint(azDeg, elDeg, cx, cy, rx, ry, maxH) {
  const azRad = THREE.MathUtils.degToRad(azDeg);
  const elRad = THREE.MathUtils.degToRad(elDeg);
  const cosEl = Math.cos(elRad);
  const px = cx + Math.sin(azRad) * cosEl * rx;
  const py = cy + Math.cos(azRad) * cosEl * ry - Math.sin(elRad) * maxH;
  const depth = Math.cos(azRad) * cosEl; // >0 in front, <0 behind
  return { x: px, y: py, depth };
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

  // Subtle dynamic sky gradient reacting to sun elevation
  const elevNorm = THREE.MathUtils.clamp((sunState.elevation - 8) / 80, 0, 1);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, elevNorm > 0.3 ? "#0c4287" : "#1c2d5c");
  bg.addColorStop(0.62, elevNorm > 0.3 ? "#1f84dc" : "#5a5c8a");
  bg.addColorStop(1, elevNorm > 0.3 ? "#62bbf7" : "#c78556");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars on upper dome when low sun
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

  // Horizon / orbital plane disc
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

  // Inner grid ring
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.stroke();
  ctx.setLineDash([]);

  // Crosshair cardinal axes on the plane
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.lineTo(cx + rx, cy);
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx, cy + ry);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.20)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Cardinal labels
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = "700 18px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("N", cx, cy - ry - 15);
  ctx.fillText("S", cx, cy + ry + 15);
  ctx.fillText("W", cx - rx - 18, cy);
  ctx.fillText("E", cx + rx + 18, cy);

  // Tilted seasonal orbital ellipse (revolution track at current elevation!)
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

  // Motion trail comet-tail behind the sun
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

  // Subtle vertical drop-line to plane + golden ray toward center tree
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

  // Stylized center autumn maple hill marker (drawn in front if sun is behind!)
  const drawTree = () => {
    ctx.fillStyle = "rgba(18, 10, 8, 0.25)";
    ctx.beginPath();
    ctx.ellipse(cx + (cx - sunPt.x) * 0.08, cy + 2, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = "#523524";
    ctx.fillRect(cx - 4, cy - 18, 8, 20);

    // Crown lobes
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

  // Live glowing pulsing sun orb
  const drawSun = () => {
    const pulse = 1 + Math.sin(elapsedSec * 3.4) * 0.08;
    const cssCol = `#${sunColorObj.getHexString()}`;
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

  // Proper depth sorting so sun orbits naturally behind & in front of the tree!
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

// Dragging directly inside the live orbit canvas sets azimuth & elevation smoothly!
let orbitDragging = false;
function updateSunFromOrbitPointer(e) {
  if (!orbitCanvas) return;
  const rect = orbitCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const az = (x - 0.5) * 320;
  const el = THREE.MathUtils.clamp((0.86 - y) / 0.72 * 80 + 8, 8, 88);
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
  if (orbitCanvas?.hasPointerCapture(e.pointerId)) {
    orbitCanvas.releasePointerCapture(e.pointerId);
  }
};
orbitCanvas?.addEventListener("pointerup", stopOrbitDrag);
orbitCanvas?.addEventListener("pointercancel", stopOrbitDrag);

// --- Dock & Section Toggles ---
function setDockOpen(open) {
  if (!dockBody || !dockToggle) return;
  dockBody.hidden = !open;
  dockToggle.setAttribute("aria-expanded", String(open));
  if (open) drawOrbitCanvas(performance.now() * 0.001);
}

function setSunSectionOpen(open) {
  if (!sunPanel || !sunToggle) return;
  sunPanel.hidden = !open;
  sunToggle.setAttribute("aria-expanded", String(open));
  if (open) drawOrbitCanvas(performance.now() * 0.001);
}

function setPanelOpen(open) {
  setDockOpen(open);
  if (open) setSunSectionOpen(true);
}

function setExportSectionOpen(open) {
  if (!exportPanel || !exportToggle) return;
  exportPanel.hidden = !open;
  exportToggle.setAttribute("aria-expanded", String(open));
}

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
    exportedAt: new Date().toISOString(),
    camera: {
      position: camera.position.toArray().map((n) => Number(n.toFixed(3))),
      target: controls.target.toArray().map((n) => Number(n.toFixed(3))),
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
  };
}

function exportPngSnapshot() {
  renderer.render(scene, camera);
  canvas.toBlob((blob) => {
    if (!blob) {
      setExportStatus("Could not capture PNG.");
      return;
    }
    triggerDownload(blob, "autumn-maple.png");
    setExportStatus(`Saved autumn-maple.png (${Math.round(blob.size / 1024)} KB)`);
  }, "image/png");
}

function buildExportableGroup() {
  const exportRoot = new THREE.Group();
  exportRoot.name = "AutumnMapleScene";

  // Clone sculpted trunk & branches with standard glTF-compatible bark material
  const treeClone = new THREE.Group();
  treeClone.name = "SwirlingAutumnMaple";
  treeClone.position.copy(tree.position);

  const barkSourceMat = trunk.children[0]?.material;
  const barkMap = barkSourceMat?.uniforms?.uMap?.value || null;
  const barkBump = barkSourceMat?.uniforms?.uBump?.value || null;
  const stdBark = new THREE.MeshStandardMaterial({
    name: "MapleBark",
    color: barkMap ? 0xffffff : 0x5d4332,
    map: barkMap,
    bumpMap: barkBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.0,
  });

  trunk.children.forEach((child, idx) => {
    if (!child.isMesh) return;
    const m = new THREE.Mesh(child.geometry, stdBark);
    m.name = idx === 0 ? "TrunkAndMainBranches" : `Twig_${idx}`;
    treeClone.add(m);
  });

  // Include canopy instanced foliage converted to glTF-compatible standard material
  canopy.traverse((obj) => {
    if (!obj.isInstancedMesh) return;
    const map = obj.material?.uniforms?.uMap?.value || null;
    const stdLeaf = new THREE.MeshStandardMaterial({
      name: `${obj.name || "Leaves"}_Mat`,
      map,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
    });
    const inst = new THREE.InstancedMesh(obj.geometry, stdLeaf, obj.count);
    inst.name = obj.name || "MapleFoliage";
    inst.instanceMatrix.copy(obj.instanceMatrix);
    if (obj.instanceColor) inst.instanceColor = obj.instanceColor;
    treeClone.add(inst);
  });
  exportRoot.add(treeClone);

  // Include boulders & hillside terrain meshes cleanly
  const cloneStatic = (src, name) => {
    const grp = new THREE.Group();
    grp.name = name;
    src.traverse((obj) => {
      if (!obj.isMesh || obj.isInstancedMesh) return;
      const mat = obj.material?.isShaderMaterial
        ? new THREE.MeshStandardMaterial({ color: 0xb3431c, roughness: 0.95 })
        : obj.material;
      const m = new THREE.Mesh(obj.geometry, mat);
      m.position.copy(obj.position);
      m.rotation.copy(obj.rotation);
      m.scale.copy(obj.scale);
      grp.add(m);
    });
    if (grp.children.length > 0) exportRoot.add(grp);
  };
  cloneStatic(boulders, "HillsideBoulders");
  cloneStatic(terrain, "HillTerrain");

  return exportRoot;
}

function exportSceneGlb() {
  if (!exportGlbBtn) return;
  exportGlbBtn.disabled = true;
  setExportStatus("Building autumn-maple.glb...");
  const exporter = new GLTFExporter();
  const root = buildExportableGroup();

  return new Promise((resolve) => {
    exporter.parse(
      root,
      (result) => {
        const blob = new Blob([result], { type: "model/gltf-binary" });
        triggerDownload(blob, "autumn-maple.glb");
        const mb = (blob.size / (1024 * 1024)).toFixed(2);
        setExportStatus(`Saved autumn-maple.glb (${mb} MB)`);
        exportGlbBtn.disabled = false;
        resolve({ ok: true, bytes: blob.size });
      },
      (err) => {
        setExportStatus(`GLB export failed: ${err?.message || err}`);
        exportGlbBtn.disabled = false;
        resolve({ ok: false, error: String(err) });
      },
      { binary: true },
    );
  });
}

function exportPresetJson() {
  const json = JSON.stringify(buildPresetPayload(), null, 2);
  const blob = new Blob([json], { type: "application/json" });
  triggerDownload(blob, "autumn-maple-preset.json");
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

dockToggle?.addEventListener("click", () => {
  setDockOpen(Boolean(dockBody?.hidden));
});
sunToggle?.addEventListener("click", () => {
  setSunSectionOpen(Boolean(sunPanel?.hidden));
});
exportToggle?.addEventListener("click", () => {
  setExportSectionOpen(Boolean(exportPanel?.hidden));
});
exportPngBtn?.addEventListener("click", exportPngSnapshot);
exportGlbBtn?.addEventListener("click", () => { exportSceneGlb(); });
exportJsonBtn?.addEventListener("click", exportPresetJson);
copyJsonBtn?.addEventListener("click", () => { copyPresetJson(); });

// Sliders & controls
azInput?.addEventListener("input", () => applySunState({ azimuth: Number(azInput.value) }, false));
elInput?.addEventListener("input", () => applySunState({ elevation: Number(elInput.value) }, false));
intensityInput?.addEventListener("input", () => applySunState({ intensity: Number(intensityInput.value) }, false));
warmthInput?.addEventListener("input", () => applySunState({ warmth: Number(warmthInput.value) }, false));
exposureInput?.addEventListener("input", () => applySunState({ exposure: Number(exposureInput.value) }, false));
speedInput?.addEventListener("input", () => applySunState({ speed: Number(speedInput.value) }, false));

rotationBtn?.addEventListener("click", () => {
  applySunState({ rotation: !sunState.rotation }, false);
});
revolutionBtn?.addEventListener("click", () => {
  applySunState({ revolution: !sunState.revolution }, false);
});
shadowsBtn?.addEventListener("click", () => {
  applySunState({ shadows: !sunState.shadows }, false);
});
resetSunBtn?.addEventListener("click", () => {
  sunState.trail = [];
  applySunState({ ...DEFAULT_SUN });
});
presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    applySunState({
      rotation: false,
      revolution: false,
      azimuth: Number(btn.dataset.az),
      elevation: Number(btn.dataset.el),
    });
  });
});

document.querySelector("#reset-view")?.addEventListener("click", () => controls.reset());

// Open dock on wide desktop screens, collapsed on compact viewports
setPanelOpen(window.innerWidth >= 900);
applySunState({ ...DEFAULT_SUN });
drawOrbitCanvas(0);

let rafId = 0;
let paused = false;

window.__AUTUMN_SCENE__ = {
  ready: true,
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
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(lookAt[0], lookAt[1], lookAt[2]);
    controls.update();
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  },
  setSun(azimuth, elevation, extra = {}) {
    applySunState({ azimuth, elevation, ...extra });
    drawOrbitCanvas(performance.now() * 0.001);
    renderer.render(scene, camera);
  },
  setPanelOpen(open) {
    setPanelOpen(open);
    drawOrbitCanvas(performance.now() * 0.001);
  },
  setDockOpen(open) {
    setDockOpen(open);
  },
  setSunSectionOpen(open) {
    setSunSectionOpen(open);
  },
  setExportSectionOpen(open) {
    setExportSectionOpen(open);
  },
  exportPresetJson() {
    return buildPresetPayload();
  },
  exportSceneGlb,
  resetView() {
    controls.reset();
    renderer.render(scene, camera);
  },
  setTime(elapsedSec, dtSec = 0.016) {
    canopy.userData.update?.(elapsedSec);
    updateGrassWind(shortGrass.material, elapsedSec);
    updateGrassWind(tallGrass.material, elapsedSec + 0.8);
    fallingLeaves.update(elapsedSec, dtSec);
    sky.userData.update?.(elapsedSec);
    drawOrbitCanvas(elapsedSec);
    renderer.render(scene, camera);
  },
  getTreeCenter() {
    return [tree.position.x, tree.position.y + 2.95, tree.position.z];
  },
  getState() {
    return {
      cameraPos: camera.position.toArray(),
      target: controls.target.toArray(),
      treePos: tree.position.toArray(),
      sun: { ...sunState, trail: undefined },
    };
  },
};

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

  canopy.userData.update?.(elapsed);
  updateGrassWind(shortGrass.material, elapsed);
  updateGrassWind(tallGrass.material, elapsed + 0.8);
  fallingLeaves.update(elapsed, dt);
  sky.userData.update?.(elapsed);
  controls.update();
  sky.position.copy(camera.position);
  drawOrbitCanvas(elapsed);
  renderer.render(scene, camera);
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
window.addEventListener("resize", resize);
resize();
renderer.render(scene, camera);
rafId = requestAnimationFrame(animate);
