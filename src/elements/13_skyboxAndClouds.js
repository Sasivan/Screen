// 13. Realistic Makoto Shinkai / lettra.dev 3D GLSL Sky & Billowing Puff-Cumulus Clouds
// Uses 3D cellular/Worley puff spheres eroded by multi-octave FBM cauliflower detail +
// 3-step directional sunlight marching on an infinite sky sphere (r = 120, centered on camera).
// Zero cloud clipping, zero amoeba blobs, crisp cotton shine & real-time Sun Direction relighting!
import * as THREE from 'three';

export function createSkyboxAndClouds() {
  const group = new THREE.Group();
  group.name = '13_SkyboxAndClouds';

  const skyGeo = new THREE.SphereGeometry(120, 64, 48);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#0064E4') },
      uMidColor: { value: new THREE.Color('#0B92FA') },
      uHorizonColor: { value: new THREE.Color('#2AB8FF') },
      uPaleHorizon: { value: new THREE.Color('#A8E8FF') },
      uSunColor: { value: new THREE.Color('#FFF9E8') },
      uSunDirection: { value: new THREE.Vector3(-0.69, 0.56, 0.46).normalize() },
      uSunElev: { value: 0.35 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uPaleHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDirection;
      uniform float uSunElev;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      vec3 hash33(vec3 p) {
        p = vec3(
          dot(p, vec3(127.1, 311.7, 74.7)),
          dot(p, vec3(269.5, 183.3, 246.1)),
          dot(p, vec3(113.5, 271.9, 124.6))
        );
        return fract(sin(p) * 43758.5453123);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);

        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

        float x00 = mix(n000, n100, f.x);
        float x10 = mix(n010, n110, f.x);
        float x01 = mix(n001, n101, f.x);
        float x11 = mix(n011, n111, f.x);

        return mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.07 + vec3(1.7, 9.2, 4.3);
          a *= 0.5;
        }
        return v;
      }

      // 3D Worley cellular puff field: creates REAL rounded overlapping cumulus cotton puffs!
      float worleyPuff(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        float minD = 1.0;
        for (int z = -1; z <= 1; z++) {
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec3 nb = vec3(float(x), float(y), float(z));
              vec3 pt = nb + hash33(i + nb) * 0.85 - f;
              minD = min(minD, dot(pt, pt));
            }
          }
        }
        return clamp(1.0 - sqrt(minD) * 0.92, 0.0, 1.0);
      }

      vec3 rotY(vec3 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
      }

      // Crisp billowing cauliflower density built from real rounded Worley puffs + fine FBM erosion!
      float cloudField(vec3 dir, float h, float t) {
        vec3 p = rotY(dir, -t * 0.0085);
        vec3 drift = vec3(t * 0.007, 0.0, 0.0);

        // Fine realistic multi-scale Worley puffs -> authentic scalloped cauliflower cotton tufts!
        float macroPuff = worleyPuff(vec3(p.x * 7.8, p.y * 10.5, p.z * 7.8) + drift);
        float midPuff   = worleyPuff(vec3(p.x * 16.5, p.y * 22.0, p.z * 16.5) + vec3(3.1, 1.7, 5.2) + drift * 1.4);
        float fbmErode  = fbm3(p * 24.0 + vec3(7.4, 2.3, 4.9) + drift * 1.8);
        float puffShape = macroPuff * 0.52 + midPuff * 0.28 + fbmErode * 0.34;

        // Clean isolated weather clusters (~65% clear electric blue sky, ~35% crisp sculpted clouds!)
        float weather = fbm3(vec3(p.x * 2.8, p.y * 3.6, p.z * 2.8) + vec3(1.8, 0.4, 6.2));
        float leftBank = smoothstep(0.45, 0.88, dot(normalize(vec3(p.x, 0.0, p.z)), normalize(vec3(-0.78, 0.0, -0.62)))) * smoothstep(0.52, 0.08, h);
        float altWeight = mix(0.58, 0.32, smoothstep(0.06, 0.46, h)) * smoothstep(-0.02, 0.05, h) * (1.0 - smoothstep(0.60, 0.86, h));
        float baseFlat = smoothstep(0.03, 0.13, h);

        float env = smoothstep(0.44, 0.72, weather + leftBank * 0.22) * (altWeight + leftBank * 0.16) * (0.68 + 0.32 * baseFlat);
        return puffShape * env * 2.15;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDirection);
        float h = dir.y;

        // 1) Crisp Vivid Daytime Cobalt-Azure Sky Gradient (matching uploaded sky reference!)
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        sky = mix(sky, uTopColor, smoothstep(0.22, 0.66, h));
        float horizonGlow = 1.0 - smoothstep(0.0, 0.09, abs(h));
        sky = mix(sky, uPaleHorizon, horizonGlow * 0.24);

        // Dynamic live Sun Halo & Tight Bright Solar Core
        float sd = max(dot(dir, sunDir), 0.0);
        sky = mix(sky, uSunColor, pow(sd, 6.0) * 0.22 + pow(sd, 64.0) * 0.56);

        // 2) Crisp High-Altitude Feathered Diagonal Cirrus Wisps
        vec3 cDir = rotY(dir, -uTime * 0.0055);
        float diagA = cDir.x * 1.10 - cDir.y * 1.48 + cDir.z * 0.32;
        float diagB = cDir.x * 0.54 + cDir.y * 0.40 + cDir.z * 1.02;
        vec3 streakPos = vec3(diagA * 6.5, diagB * 1.4, cDir.z * 2.0);
        float s1 = fbm3(vec3(streakPos.x * 3.4, streakPos.y * 0.62, streakPos.z * 1.5));
        float s2 = fbm3(vec3(streakPos.x * 9.8 + 2.4, streakPos.y * 1.15, streakPos.z * 2.1));
        float wispEnv = smoothstep(0.42, 0.72, fbm3(cDir * 2.3 + vec3(4.1, 1.3, 6.8)));
        float cirrusBand = smoothstep(0.16, 0.34, h) * (1.0 - smoothstep(0.76, 0.94, h));
        float cirrusMask = smoothstep(0.60, 0.80, s1 * 0.76 + s2 * 0.32) * cirrusBand * wispEnv;
        sky = mix(sky, mix(vec3(0.86, 0.96, 1.0), uSunColor, 0.16), cirrusMask * 0.62);

        // 3) 3D Worley-Puff Cumulus Clouds with 3-Step Optical-Depth Sun Lighting!
        if (h > -0.04) {
          float d = cloudField(dir, h, uTime);
          float alpha = smoothstep(0.32, 0.37, d);
          if (alpha > 0.004) {
            // 3-step light march straight toward live uSunDirection for real 3D rounded puff volume!
            float sStep1 = cloudField(normalize(dir + sunDir * 0.022), h + sunDir.y * 0.022, uTime);
            float sStep2 = cloudField(normalize(dir + sunDir * 0.052), h + sunDir.y * 0.052, uTime);
            float sStep3 = cloudField(normalize(dir + sunDir * 0.095), h + sunDir.y * 0.095, uTime);
            float opticalDepth = max(0.0, (sStep1 + sStep2 + sStep3) * 0.333 - d + 0.04);

            // Real Beer-Lambert light transmittance -> crisp blazing white tops & deep cool cerulean shadows!
            float trans = exp(-opticalDepth * 7.8);
            float heightLit = smoothstep(0.02, 0.28, h) * 0.32;
            float litAmt = clamp(trans * 0.88 + heightLit, 0.0, 1.0);

            float sunsetWarmth = 1.0 - clamp((uSunElev - 0.1) / 0.55, 0.0, 1.0);
            // Blinding pure white sunlit cotton shine -> soft cool Shinkai periwinkle-blue shadow ridges!
            vec3 brightTop = mix(vec3(1.0, 1.0, 0.992), uSunColor, 0.10 + sunsetWarmth * 0.30);
            vec3 midShade  = mix(vec3(0.84, 0.92, 0.995), vec3(0.95, 0.86, 0.84), sunsetWarmth * 0.30);
            vec3 deepShade = mix(vec3(0.60, 0.78, 0.96), vec3(0.82, 0.68, 0.78), sunsetWarmth * 0.38);

            vec3 cloudCol = mix(deepShade, midShade, smoothstep(0.0, 0.55, litAmt));
            cloudCol = mix(cloudCol, brightTop, smoothstep(0.45, 0.92, litAmt));

            // Sparkling silver-lining forward-scatter shine on thin sunlit edges!
            float edgeThin = 1.0 - smoothstep(0.42, 0.68, d);
            float silverShine = pow(sd, 3.0) * edgeThin * 0.32 + edgeThin * litAmt * 0.12;
            cloudCol += mix(vec3(1.0), uSunColor, 0.45) * silverShine;

            float horFade = smoothstep(-0.04, 0.02, h);
            sky = mix(sky, clamp(cloudCol, 0.0, 1.0), alpha * horFade);
          }
        }

        if (h < 0.0) {
          vec3 groundHaze = mix(uPaleHorizon, uHorizonColor, smoothstep(0.0, -0.35, h));
          sky = mix(sky, groundHaze, smoothstep(0.0, -0.10, h));
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -10;
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  group.userData.update = (elapsed) => {
    skyMat.uniforms.uTime.value = elapsed;
  };

  group.userData.setSun = (sunDir, sunColor, elevNorm = 0.5) => {
    skyMat.uniforms.uSunDirection.value.copy(sunDir).normalize();
    if (sunColor) skyMat.uniforms.uSunColor.value.copy(sunColor);
    skyMat.uniforms.uSunElev.value = elevNorm;
    const sunsetWarmth = 1.0 - Math.min(1, Math.max(0, (elevNorm - 0.1) / 0.55));
    skyMat.uniforms.uPaleHorizon.value.set('#C4F2FF').lerp(new THREE.Color('#FFD7A0'), sunsetWarmth * 0.52);
    skyMat.uniforms.uHorizonColor.value.set('#42CBFF').lerp(new THREE.Color('#FFBA7B'), sunsetWarmth * 0.30);
    skyMat.uniforms.uTopColor.value.set('#0064E4').lerp(new THREE.Color('#1B4B9E'), sunsetWarmth * 0.42);
  };

  return group;
}
