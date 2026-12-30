// 11. Multi-Shape Curled 3D Floating Autumn Leaves (matches uploaded_media_1798633357996.jpg sky shot!)
// Combines crisp 5-lobed Japanese maple leaves, curved crimson oval leaves, and slender golden willow leaves.
import * as THREE from 'three';
import { getMapleLeafTexture, createCurledLeafGeometry } from './05_mapleLeafCards.js';

function createOvalLeafTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);

  const grad = ctx.createLinearGradient(0, -96, 0, 96);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#f2eeee');
  grad.addColorStop(1, '#e6d8d4');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, 94);
  ctx.lineTo(-4, 72);
  ctx.bezierCurveTo(-56, 46, -62, -26, -24, -76);
  ctx.quadraticCurveTo(-8, -98, 0, -108);
  ctx.quadraticCurveTo(8, -98, 24, -76);
  ctx.bezierCurveTo(62, -26, 56, 46, 4, 72);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(145, 76, 62, 0.28)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 88);
  ctx.lineTo(0, -96);
  for (let i = -3; i <= 2; i++) {
    const y = i * 22;
    ctx.moveTo(0, y + 6);
    ctx.lineTo(-28, y - 14);
    ctx.moveTo(0, y + 6);
    ctx.lineTo(28, y - 14);
  }
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSlenderWillowLeafTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);

  const grad = ctx.createLinearGradient(0, -110, 0, 110);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#faf3e6');
  grad.addColorStop(1, '#e8d8c2');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.quadraticCurveTo(-30, 16, -24, -46);
  ctx.quadraticCurveTo(-12, -88, 0, -114);
  ctx.quadraticCurveTo(12, -88, 24, -46);
  ctx.quadraticCurveTo(30, 16, 0, 108);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(160, 108, 62, 0.28)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 102);
  ctx.lineTo(0, -104);
  ctx.stroke();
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
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.40) discard;
        float centerGlow = 1.0 - smoothstep(0.08, 0.62, length(vUv - vec2(0.5, 0.54)));
        vec3 deepTone = vColor * vec3(0.86, 0.24, 0.24);
        vec3 warmGlow = mix(vColor, vec3(1.0, 0.78, 0.22), 0.42);
        vec3 col = mix(deepTone, warmGlow, centerGlow * 0.85);
        float light = 0.90 + 0.24 * abs(dot(normalize(vWorldNormal), uSunDir));
        gl_FragColor = vec4(clamp(tex.rgb * col * light, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createFloatingLeafParticles({ count = 48 } = {}) {
  const group = new THREE.Group();
  group.name = '11_FloatingLeafParticles';

  const geo = createCurledLeafGeometry(0.32);
  const mapleMat = createBacklitFloatingLeafMaterial(getMapleLeafTexture());
  const ovalMat = createBacklitFloatingLeafMaterial(createOvalLeafTexture());
  const willowMat = createBacklitFloatingLeafMaterial(createSlenderWillowLeafTexture());

  const specs = [
    { mat: mapleMat, count: Math.round(count * 0.50), palette: [0xf22810, 0xff4c12, 0xd81818, 0xff7818], scaleMul: 1.0 },
    { mat: ovalMat, count: Math.round(count * 0.28), palette: [0xc81214, 0xe82410, 0xff4616, 0xb80e16], scaleMul: 1.08 },
    { mat: willowMat, count: count - Math.round(count * 0.50) - Math.round(count * 0.28), palette: [0xffa818, 0xff8414, 0xf2b824, 0xe83a14], scaleMul: 1.15 },
  ];

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const batches = [];

  let seed = 11077;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  specs.forEach((spec, sIdx) => {
    const inst = new THREE.InstancedMesh(geo, spec.mat, spec.count);
    const particles = [];

    for (let i = 0; i < spec.count; i++) {
      // A few graceful sky accent leaves framing upper & right azure sky (NO giant trunk-blocking leaf!)
      if (sIdx === 0 && i === 0) {
        particles.push({ fixed: true, x: 2.30, y: 1.72, z: 1.8, rx: 0.42, ry: -0.25, rz: 0.38, phase: 0.3, scale: 1.65, amp: 0.32 });
        color.setHex(0xff2c10);
      } else if (sIdx === 0 && i === 1) {
        particles.push({ fixed: true, x: 3.15, y: 5.85, z: 0.9, rx: 0.55, ry: 0.35, rz: -0.45, phase: 1.2, scale: 1.95, amp: 0.40 });
        color.setHex(0xee1618);
      } else if (sIdx === 1 && i === 0) {
        particles.push({ fixed: true, x: 0.45, y: 6.75, z: 0.4, rx: 0.35, ry: -0.4, rz: 0.25, phase: 2.2, scale: 1.60, amp: 0.38 });
        color.setHex(0xd41418);
      } else if (sIdx === 2 && i === 0) {
        particles.push({ fixed: true, x: 4.35, y: 4.15, z: 0.8, rx: 0.48, ry: 0.25, rz: -0.72, phase: 0.9, scale: 1.75, amp: 0.36 });
        color.setHex(0xff9a14);
      } else {
        particles.push({
          fixed: false,
          x: (rand() - 0.35) * 14.0,
          y: 0.9 + rand() * 8.0,
          z: (rand() - 0.5) * 10.0,
          speedY: 0.22 + rand() * 0.34,
          speedX: 0.42 + rand() * 0.56,
          freq: 1.15 + rand() * 1.45,
          phase: rand() * Math.PI * 2,
          spinX: (rand() - 0.5) * 2.6,
          spinY: (rand() - 0.5) * 2.2,
          scale: (0.58 + rand() * 0.62) * spec.scaleMul,
        });
        color.setHex(spec.palette[i % spec.palette.length]);
      }
      inst.setColorAt(i, color);
    }

    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
    batches.push({ inst, mat: spec.mat, particles });
  });

  function update(elapsed, dt) {
    const gust = 0.78 + 0.42 * Math.sin(elapsed * 0.65);

    for (const batch of batches) {
      const { inst, particles } = batch;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.fixed) {
          const t = elapsed * 1.05 + p.phase;
          dummy.position.set(
            p.x + Math.sin(t * 0.85) * p.amp,
            p.y + Math.sin(t * 1.7) * (p.amp * 0.45),
            p.z + Math.cos(t * 0.75) * (p.amp * 0.55),
          );
          dummy.rotation.set(
            p.rx + Math.sin(t * 1.4) * 0.34,
            p.ry + Math.cos(t * 1.0) * 0.46,
            p.rz + Math.sin(t * 0.9) * 0.28,
          );
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const flutterX = Math.sin(elapsed * p.freq + p.phase) * 0.46;
        const flutterZ = Math.cos(elapsed * p.freq * 0.8 + p.phase) * 0.34;
        const liftY = Math.sin(elapsed * p.freq * 1.6 + p.phase) * 0.14;

        p.x += (p.speedX * gust + flutterX) * dt;
        p.y -= (p.speedY - liftY) * dt;
        p.z += flutterZ * dt;

        if (p.y < -0.6 || p.x > 9.4) {
          p.x = -6.4 + rand() * 6.0;
          p.y = 5.4 + rand() * 3.8;
          p.z = (rand() - 0.5) * 8.4;
        }

        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(
          elapsed * p.spinX + p.phase + flutterZ * 0.9,
          elapsed * p.spinY + p.phase,
          Math.sin(elapsed * p.freq * 1.1 + p.phase) * 1.05,
        );
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  update(0, 0);
  return {
    mesh: group,
    update,
    setSun(sunDir) {
      for (const batch of batches) {
        batch.mat.uniforms.uSunDir.value.copy(sunDir).normalize();
      }
    },
  };
}
