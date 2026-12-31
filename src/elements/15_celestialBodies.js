// src/elements/15_celestialBodies.js
// Visible 3D Sun disc + Mie corona and physically phased 3D Moon (front & rear hemisphere!)
// Phase shading is computed directly from dot(moonNormal, sunDir) with subtle procedural
// lunar maria/craters and cool Earthshine illuminating the dark side.
// Both orbs follow camera position (infinite sky depth, zero clipping across 360° orbit).
import * as THREE from 'three';

export function createCelestialBodies() {
  const group = new THREE.Group();
  group.name = '15_CelestialBodies';
  group.renderOrder = -8;

  // --- SUN (photosphere disc + soft Mie atmospheric corona) ---
  const sunGeo = new THREE.PlaneGeometry(24, 24);
  const sunMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uColor: { value: new THREE.Color('#FFF6DC') },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv);
        float disc = smoothstep(0.16, 0.11, d);
        float innerGlow = exp(-d * 4.8) * 0.65;
        float corona = exp(-d * 2.1) * 0.24 * smoothstep(1.0, 0.25, d);
        float alpha = clamp((disc + innerGlow + corona) * uIntensity, 0.0, 1.0);
        if (alpha < 0.005) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.94), disc * 0.85);
        gl_FragColor = vec4(col * (0.9 + disc * 0.6), alpha);
      }
    `,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.name = 'SunElement';
  sunMesh.renderOrder = -8;
  group.add(sunMesh);

  // --- MOON (real 3D sphere shader with exact sunlit phase terminator + maria + Earthshine) ---
  const moonGeo = new THREE.SphereGeometry(4.4, 36, 28);
  const moonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uDayFade: { value: 0.38 }, // subtle pale daytime ghost moon, crisp glowing silver moon at dusk/night!
      uEarthshine: { value: 0.09 },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uDayFade;
      uniform float uEarthshine;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i+vec3(0,0,0)), hash31(i+vec3(1,0,0)), f.x),
              mix(hash31(i+vec3(0,1,0)), hash31(i+vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i+vec3(0,0,1)), hash31(i+vec3(1,0,1)), f.x),
              mix(hash31(i+vec3(0,1,1)), hash31(i+vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * noise3(p);
          p *= 2.1;
          a *= 0.5;
        }
        return s;
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 s = normalize(uSunDir);

        // Procedural lunar highlands & darker basaltic maria (no external textures)
        float maria = smoothstep(0.38, 0.68, fbm(vLocalPos * 2.8 + vec3(1.2, 3.7, 0.5)));
        float craters = fbm(vLocalPos * 8.5 + vec3(4.1, 1.9, 6.2));
        vec3 albedo = mix(vec3(0.56, 0.59, 0.65), vec3(0.88, 0.90, 0.93), maria * 0.72 + craters * 0.28);

        // Exact physical sunlit terminator based on dot(moonNormal, sunDir)
        float ndl = dot(n, s);
        float lit = smoothstep(-0.08, 0.14, ndl);
        float limb = smoothstep(-0.02, 0.35, 1.0 - abs(vLocalPos.z) * 0.0);

        // Faint cool blue-gray Earthshine on the unlit rear/dark side
        vec3 litColor = albedo * vec3(1.0, 0.98, 0.94) * (0.28 + 0.85 * max(ndl, 0.0));
        vec3 darkColor = albedo * vec3(0.36, 0.52, 0.78) * uEarthshine;
        vec3 col = mix(darkColor, litColor, lit) * limb;

        // Visible cleanly at night/dusk, subtle translucent moon during bright blue day
        float alpha = mix(uDayFade, 1.0, lit) * (uDayFade + (1.0 - uDayFade) * 0.72);
        alpha = clamp(max(lit * mix(0.65, 1.0, 1.0 - uDayFade), uDayFade * 0.55), 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.name = 'MoonElement';
  moonMesh.renderOrder = -8;
  group.add(moonMesh);

  // Soft outer moonlight halo sprite
  const haloGeo = new THREE.PlaneGeometry(26, 26);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uOpacity: { value: 0.2 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv);
        float g = exp(-d * 3.1) * smoothstep(1.0, 0.2, d);
        gl_FragColor = vec4(vec3(0.68, 0.82, 1.0), g * uOpacity);
      }
    `,
  });
  const moonHalo = new THREE.Mesh(haloGeo, haloMat);
  moonHalo.name = 'MoonHalo';
  moonHalo.renderOrder = -9;
  group.add(moonHalo);

  const SUN_DIST = 112;
  const MOON_DIST = 104;
  let hideSunDisc = false; // Visible adaptive Sun disc & Moon matching previous sky commit (b65c76b)!

  function update(camera, physics, sunColor) {
    group.position.copy(camera.position);

    // Position Sun along exact sunDir & face camera (hidden when diffused cloud-ocean sky is active)
    sunMesh.position.copy(physics.sunDir).multiplyScalar(SUN_DIST);
    sunMesh.quaternion.copy(camera.quaternion);
    if (sunColor) sunMat.uniforms.uColor.value.copy(sunColor);
    const sunAbove = THREE.MathUtils.smoothstep(physics.sunElevation, -5, 4);
    sunMesh.visible = !hideSunDisc && sunAbove > 0.01;
    sunMat.uniforms.uIntensity.value = sunAbove;

    // Position Moon along exact moonDir (visible front & rear 360°!)
    moonMesh.position.copy(physics.moonDir).multiplyScalar(MOON_DIST);
    moonHalo.position.copy(moonMesh.position);
    moonHalo.quaternion.copy(camera.quaternion);

    const moonAbove = THREE.MathUtils.smoothstep(physics.lunarElevation, -5, 4);
    moonMesh.visible = moonAbove > 0.01;
    moonHalo.visible = moonAbove > 0.01;

    moonMat.uniforms.uSunDir.value.copy(physics.sunDir);
    // Faint translucent moon during bright midday, crisp luminous moon at sunset/night!
    moonMat.uniforms.uDayFade.value = THREE.MathUtils.lerp(0.32, 0.96, physics.nightFactor);
    moonMat.uniforms.uEarthshine.value = THREE.MathUtils.lerp(0.18, 0.14, physics.moonPhaseFraction);
    haloMat.uniforms.uOpacity.value = moonAbove * physics.nightFactor * (0.12 + physics.moonLuxFactor * 0.42);
  }

  return {
    mesh: group,
    update,
    setHideSunDisc(hide) {
      hideSunDisc = Boolean(hide);
      if (hideSunDisc) sunMesh.visible = false;
    },
    dispose() {
      sunGeo.dispose();
      sunMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
    },
  };
}
