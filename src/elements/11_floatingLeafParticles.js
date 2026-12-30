// 11. Realistic Aerodynamic Multi-Shape Falling Autumn Leaves (ZERO fixed/frozen leaves!)
// Features:
//  - 3 detailed botanical shapes (512x512 veined procedural textures + curled 3D S-fold geometry):
//      1) 5-lobed Japanese maple (heavier, broad gliding pendulum swings)
//      2) Serrated curved ovate beech/cherry leaf (medium mass, fluttering side-slip)
//      3) Slender golden willow leaf (light mass, high wind catch & longer glide)
//  - Real aerodynamic falling physics coupled directly to WindController & gravity (9.80665 m/s²):
//      * Size- & shape-dependent mass/drag/fall speed
//      * Natural pendulum rocking + lateral slip perpendicular to tilt
//      * Terrain collision via getTerrainHeight(x, z), slope alignment, brief wind-slide & fade-out duration
//      * Upwind respawn relative to current wind direction (never stuck or frozen in the sky!)
//  - Day & Night backlit shader visible against bright blue sky and dark midnight night
import * as THREE from 'three';
import { getMapleLeafTexture, createCurledLeafGeometry } from './05_mapleLeafCards.js';
import { getTerrainHeight } from './12_hillTerrain.js';
import { ASTRONOMY } from '../foundation/worldPhysics.js';

function createDetailedOvalLeafTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);

  // Subtle dried tip gradient
  const grad = ctx.createLinearGradient(0, -210, 0, 200);
  grad.addColorStop(0, '#f0d8c8');
  grad.addColorStop(0.25, '#ffffff');
  grad.addColorStop(0.8, '#f5ebe4');
  grad.addColorStop(1, '#d8b99e');
  ctx.fillStyle = grad;

  // Slightly serrated ovate outline + slender petiole stem
  ctx.beginPath();
  ctx.moveTo(-4, 212);
  ctx.lineTo(-4, 152);
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 146 - t * 356;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const tooth = i > 0 && i < steps ? (i % 2 === 0 ? 11 : -2) : 0;
    const x = -(env * 124 + tooth * env);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(0, -222);
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const y = 146 - t * 356;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const tooth = i > 0 && i < steps ? (i % 2 === 0 ? 11 : -2) : 0;
    const x = env * 124 + tooth * env;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(4, 152);
  ctx.lineTo(4, 212);
  ctx.closePath();
  ctx.fill();

  // Crisp botanical branching venation
  ctx.strokeStyle = 'rgba(130, 58, 42, 0.34)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 204);
  ctx.lineTo(0, -198);
  ctx.stroke();

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(138, 66, 48, 0.24)';
  for (let i = -3; i <= 4; i++) {
    const y = -i * 34 + 34;
    const span = Math.cos((i / 6.2) * Math.PI * 0.5) * 96;
    ctx.beginPath();
    ctx.moveTo(0, y + 10);
    ctx.quadraticCurveTo(-span * 0.55, y - 6, -span, y - 28);
    ctx.moveTo(0, y + 10);
    ctx.quadraticCurveTo(span * 0.55, y - 6, span, y - 28);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDetailedWillowLeafTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size * 0.5, size * 0.51);

  const grad = ctx.createLinearGradient(0, -230, 0, 210);
  grad.addColorStop(0, '#efe1c4');
  grad.addColorStop(0.28, '#fffaf0');
  grad.addColorStop(0.82, '#f7ebd5');
  grad.addColorStop(1, '#d8be98');
  ctx.fillStyle = grad;

  // Slender asymmetrical curved willow silhouette
  ctx.beginPath();
  ctx.moveTo(-3, 224);
  ctx.lineTo(-3, 178);
  ctx.bezierCurveTo(-56, 70, -64, -76, -12, -182);
  ctx.quadraticCurveTo(0, -220, 8, -230);
  ctx.quadraticCurveTo(18, -196, 26, -148);
  ctx.bezierCurveTo(64, -42, 48, 86, 4, 178);
  ctx.lineTo(4, 224);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(150, 96, 44, 0.34)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 216);
  ctx.quadraticCurveTo(6, -10, 6, -212);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(150, 96, 44, 0.22)';
  for (let i = -4; i <= 5; i++) {
    const y = -i * 28 + 20;
    const span = Math.max(12, Math.cos((i / 6.8) * Math.PI * 0.5) * 42);
    ctx.beginPath();
    ctx.moveTo(2, y + 6);
    ctx.lineTo(-span + 2, y - 16);
    ctx.moveTo(2, y + 6);
    ctx.lineTo(span + 2, y - 16);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBacklitFloatingLeafMaterial(map) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    toneMapped: false,
    uniforms: {
      uMap: { value: map },
      uSunDir: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uNightFactor: { value: 0.0 },
      uMoonLux: { value: 0.85 },
      uSeasonBlend: { value: 0.0 },
      uSeasonTint: { value: new THREE.Color('#6BB83C') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        mat4 m = modelMatrix * instanceMatrix;
        vWorldNormal = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uMoonLux;
      uniform float uSeasonBlend;
      uniform vec3 uSeasonTint;
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.38) discard;
        float centerGlow = 1.0 - smoothstep(0.08, 0.62, length(vUv - vec2(0.5, 0.52)));
        vec3 deepTone = vColor * vec3(0.84, 0.24, 0.22);
        vec3 warmGlow = mix(vColor, vec3(1.0, 0.80, 0.24), 0.42);
        vec3 col = mix(deepTone, warmGlow, centerGlow * 0.85);
        float light = 0.82 + 0.34 * abs(dot(normalize(vWorldNormal), normalize(uSunDir)));
        vec3 outCol = tex.rgb * col * light;
        if (uSeasonBlend > 0.005) {
          outCol = mix(outCol, tex.rgb * uSeasonTint * light, uSeasonBlend);
        }
        if (uNightFactor > 0.005) {
          vec3 moonLeaf = tex.rgb * vColor * vec3(0.28, 0.30, 0.54) * (0.30 + 0.72 * uMoonLux);
          moonLeaf += vec3(0.28, 0.46, 0.82) * centerGlow * 0.22 * uMoonLux;
          outCol = mix(outCol, moonLeaf, uNightFactor);
        }
        gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createFloatingLeafParticles({ count = 42 } = {}) {
  const group = new THREE.Group();
  group.name = '11_FloatingLeafParticles';

  // Rich curled 3D geometry so zooming right up to ANY falling leaf shows real S-fold curvature
  const mapleGeo = createCurledLeafGeometry(0.30);
  const ovalGeo = createCurledLeafGeometry(0.29);
  const willowGeo = createCurledLeafGeometry(0.31);

  const mapleMat = createBacklitFloatingLeafMaterial(getMapleLeafTexture());
  const ovalMat = createBacklitFloatingLeafMaterial(createDetailedOvalLeafTexture());
  const willowMat = createBacklitFloatingLeafMaterial(createDetailedWillowLeafTexture());

  // Mass & drag tuned per botanical leaf shape (smaller willow catches wind far more easily!)
  const specs = [
    {
      name: 'AirborneMapleLeaves',
      geo: mapleGeo,
      mat: mapleMat,
      count: Math.round(count * 0.50),
      palette: [0xf22e12, 0xff5414, 0xd41c14, 0xff821a],
      scaleRange: [0.72, 1.28],
      mass: 1.05,
      drag: 1.35,
      pendulumAmp: 0.75,
    },
    {
      name: 'AirborneOvalLeaves',
      geo: ovalGeo,
      mat: ovalMat,
      count: Math.round(count * 0.28),
      palette: [0xc81a14, 0xe82d12, 0xff4e16, 0xb51418],
      scaleRange: [0.78, 1.22],
      mass: 0.90,
      drag: 1.55,
      pendulumAmp: 0.92,
    },
    {
      name: 'AirborneWillowLeaves',
      geo: willowGeo,
      mat: willowMat,
      count: count - Math.round(count * 0.50) - Math.round(count * 0.28),
      palette: [0xffad1a, 0xff8614, 0xf4bc28, 0xe64014],
      scaleRange: [0.85, 1.32],
      mass: 0.72,
      drag: 1.85,
      pendulumAmp: 1.15,
    },
  ];

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const normalTmp = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const batches = [];

  let seed = 11077;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function spawnLeaf(p, spec, windDirDeg = 18, scatter = false) {
    const rad = THREE.MathUtils.degToRad(windDirDeg);
    const wx = Math.cos(rad);
    const wz = Math.sin(rad);

    if (scatter) {
      // Spread naturally around & downwind of canopy at startup (ZERO frozen coordinates!)
      p.x = (rand() - 0.5) * 11.5;
      p.y = 1.6 + rand() * 5.8;
      p.z = (rand() - 0.5) * 8.5;
    } else {
      // Respawn upwind near canopy rim so continuous wind direction feels seamless from any orbit!
      const theta = rand() * Math.PI * 2;
      p.x = 0.2 + Math.cos(theta) * (1.8 + rand() * 2.2) - wx * (1.4 + rand() * 2.0);
      p.y = 3.2 + rand() * 3.1;
      p.z = -0.5 + Math.sin(theta) * (1.4 + rand() * 1.9) - wz * (1.2 + rand() * 1.8);
    }

    p.scale = spec.scaleRange[0] + rand() * (spec.scaleRange[1] - spec.scaleRange[0]);
    p.mass = spec.mass * (0.78 + p.scale * 0.25);
    p.drag = spec.drag * (1.15 - p.scale * 0.14);
    p.vx = wx * (0.2 + rand() * 0.35);
    p.vy = -(0.12 + rand() * 0.32);
    p.vz = wz * (0.2 + rand() * 0.35);
    p.phase = rand() * Math.PI * 2;
    p.freq = 1.15 + rand() * 1.15;
    p.rollFreq = 1.8 + rand() * 1.5;
    p.rx = rand() * Math.PI * 2;
    p.ry = rand() * Math.PI * 2;
    p.rz = rand() * Math.PI * 2;
    p.spinY = (rand() - 0.5) * 1.8;
    p.landed = false;
    p.landTimer = 0;
    p.dwellDuration = 1.2 + rand() * 2.0; // settles then displaces/fades out cleanly!
    p.life = 0;
    p.maxLife = 12.0 + rand() * 10.0;
  }

  specs.forEach((spec) => {
    const inst = new THREE.InstancedMesh(spec.geo, spec.mat, spec.count);
    inst.name = spec.name;
    inst.frustumCulled = false;
    const particles = [];

    for (let i = 0; i < spec.count; i++) {
      const p = {};
      spawnLeaf(p, spec, 18, true);
      particles.push(p);
      color.setHex(spec.palette[i % spec.palette.length]);
      inst.setColorAt(i, color);
    }

    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
    batches.push({ inst, spec, mat: spec.mat, particles });
  });

  function update(elapsed, dt = 0.016, windState = null) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const windOn = windState ? windState.enabled : true;
    const windStr = windOn ? (windState?.effectiveStrength ?? windState?.intensity ?? 0.58) : 0.06;
    const windDirDeg = windState?.direction ?? 18;
    const windTurb = windOn ? (windState?.turbulence ?? 0.38) : 0.08;
    const rad = THREE.MathUtils.degToRad(windDirDeg);
    const wx = Math.cos(rad);
    const wz = Math.sin(rad);
    const perpX = -wz;
    const perpZ = wx;
    const gBase = ASTRONOMY.GRAVITY_MPS2 * 0.12;

    for (const batch of batches) {
      const { inst, spec, particles } = batch;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += safeDt;

        if (p.landed) {
          p.landTimer += safeDt;
          // Slide gently along hillside if wind is blowing strongly
          if (windStr > 0.7) {
            const slide = (windStr - 0.55) * 0.28 / p.mass;
            p.x += wx * slide * safeDt;
            p.z += wz * slide * safeDt;
            p.y = getTerrainHeight(p.x, p.z) + 0.036;
          }
          // Smoothly shrink & displace leaf after its ground duration
          const fade = 1.0 - THREE.MathUtils.smoothstep(p.landTimer, p.dwellDuration * 0.55, p.dwellDuration);
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx, p.ry, p.rz);
          dummy.scale.setScalar(Math.max(0.0001, p.scale * fade));
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          if (p.landTimer >= p.dwellDuration) {
            spawnLeaf(p, spec, windDirDeg, false);
          }
          continue;
        }

        // Authentic aerodynamic pendulum flutter: tilt drives lateral side-slip!
        const osc = Math.sin(elapsed * p.freq + p.phase);
        const tilt = osc * spec.pendulumAmp * (0.65 + windTurb * 0.45);
        const sideSlip = -Math.sin(tilt) * (0.62 + windStr * 0.35) / p.mass;
        const gust = (0.72 + 0.38 * Math.sin(elapsed * 0.85 - (p.x * wx + p.z * wz) * 0.38)) * windStr;
        const updraft = windStr > 0.55
          ? Math.max(-0.2, Math.sin(elapsed * 1.9 + p.phase * 1.7) * 0.34 * gust / p.mass)
          : 0;

        const targetVx = (wx * gust * 1.65 + perpX * sideSlip) / p.mass;
        const targetVz = (wz * gust * 1.65 + perpZ * sideSlip) / p.mass;
        const kDrag = Math.min(1, safeDt * p.drag * 1.7);
        p.vx += (targetVx - p.vx) * kDrag;
        p.vz += (targetVz - p.vz) * kDrag;

        const gravPull = -gBase * p.mass;
        p.vy += (gravPull + updraft - p.vy * p.drag * 0.78) * safeDt;
        const term = 1.15 * p.mass;
        if (p.vy < -term) p.vy = -term;
        if (p.vy > 0.95) p.vy = 0.95;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        // Smooth leaf orientation following its aerodynamic glide tilt
        p.ry += (p.spinY + Math.cos(elapsed * p.rollFreq + p.phase) * windTurb * 1.1) * safeDt;
        p.rx = tilt * 0.78 + Math.sin(elapsed * p.rollFreq * 0.6 + p.phase) * 0.25;
        p.rz = Math.cos(elapsed * p.freq + p.phase) * 0.55;

        // Smooth terrain landing + slope alignment
        const rawGroundY = getTerrainHeight(p.x, p.z);
        const groundY = rawGroundY + 0.036;
        if (p.y <= groundY) {
          p.y = groundY;
          p.landed = true;
          p.landTimer = 0;
          const eps = 0.14;
          const hx = getTerrainHeight(p.x + eps, p.z) - rawGroundY;
          const hz = getTerrainHeight(p.x, p.z + eps) - rawGroundY;
          normalTmp.set(-hx, eps, -hz).normalize();
          dummy.quaternion.setFromUnitVectors(upVec, normalTmp);
          dummy.rotateY(p.ry);
          p.rx = dummy.rotation.x;
          p.rz = dummy.rotation.z;
          continue;
        }

        if (p.life > p.maxLife || Math.hypot(p.x, p.z) > 15.5) {
          spawnLeaf(p, spec, windDirDeg, false);
        }

        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        // Gentle entry scale-in so spawning never pops abruptly
        const spawnIn = THREE.MathUtils.smoothstep(p.life, 0.0, 0.45);
        dummy.scale.setScalar(Math.max(0.01, p.scale * spawnIn));
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  update(0, 0.016, null);

  return {
    mesh: group,
    update,
    setSun(sunDir, nightFactor = 0, moonLux = 0.85) {
      for (const batch of batches) {
        batch.mat.uniforms.uSunDir.value.copy(sunDir).normalize();
        batch.mat.uniforms.uNightFactor.value = nightFactor;
        batch.mat.uniforms.uMoonLux.value = moonLux;
      }
    },
    setSeasonTint(blend = 0, colorHex = '#6BB83C') {
      for (const batch of batches) {
        batch.mat.uniforms.uSeasonBlend.value = blend;
        batch.mat.uniforms.uSeasonTint.value.set(colorHex);
      }
    },
    getDebugState() {
      const all = batches.flatMap((b) => b.particles);
      return {
        totalCount: all.length,
        fixedCount: all.filter((p) => p.fixed).length,
        landedCount: all.filter((p) => p.landed).length,
        samples: all.slice(0, 6).map((p) => ({
          x: Number(p.x.toFixed(3)),
          y: Number(p.y.toFixed(3)),
          z: Number(p.z.toFixed(3)),
          landed: p.landed,
        })),
      };
    },
    dispose() {
      mapleGeo.dispose();
      ovalGeo.dispose();
      willowGeo.dispose();
      mapleMat.dispose();
      ovalMat.dispose();
      willowMat.dispose();
    },
  };
}
