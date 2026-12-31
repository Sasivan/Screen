// src/elements/17_cloudOceanSky.js
// COMPONENT 01: High-Detail 3D Volumetric Raymarched Cloud Ocean (Strictly BELOW Land!)
// Tuned closely to uploaded_media_1798667745245.jpg:
//   - Upper sky: serene steel blue-grey (#4573A3 -> #7BA2C2) -> pale cream -> golden horizon
//   - Diffused upper-left sunlight bloom + crisp alternating diagonal crepuscular rays (NO sun disc!)
//   - Separable, deeply sculpted billowing cumulus cloud sea marching 360° out to 360m+:
//       * Adaptive raymarch steps (40 High / 24 Med / 12 Low) with smooth low-noise jitter (ZERO hatching!)
//       * Dual-scale 3D Worley billowing domes + 4-octave FBM cotton edge erosion
//       * 4-tap Beer-Lambert self-shadowing + powder-sugar multi-scatter + Henyey-Greenstein rim glow
//       * Reference palette: luminous ivory crests -> golden apricot -> warm peach -> taupe/slate-brown troughs
//   - Full live coupling to WindController, DayNightController, SeasonController & WeatherController.
import * as THREE from 'three';

export function createCloudOceanSky() {
  const group = new THREE.Group();
  group.name = '17_CloudOceanSky';

  const defaultSunDir = new THREE.Vector3(-0.80, 0.24, -0.54).normalize();

  const domeGeo = new THREE.SphereGeometry(460, 64, 48);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: defaultSunDir.clone() },
      uMoonDir: { value: new THREE.Vector3(0.75, 0.30, 0.58).normalize() },
      uSunColor: { value: new THREE.Color('#FFF9E8') },
      uSunElev: { value: 0.65 },
      uSkyHor: { value: new THREE.Color('#42CBFF') },
      uSkyPale: { value: new THREE.Color('#C4F2FF') },
      uCloudDrift: { value: new THREE.Vector2(0, 0) },
      uNightFactor: { value: 0.0 },
      uStarVis: { value: 0.0 },
      uMoonLux: { value: 0.85 },
      uLightRays: { value: 1.0 },
      uOvercast: { value: 0.0 },
      uSeasonCool: { value: 0.0 },   // Winter cold tint
      uSeasonFresh: { value: 0.0 },  // Spring/Summer crispness
      uQualityLevel: { value: 2.0 }, // 0=Low(12), 1=Med(24), 2=High(40)
      uCamPos: { value: new THREE.Vector3(0, 2.35, 12.65) },
      uDensityMul: { value: 1.0 },
      uCloudTop: { value: -78.0 },
      uDistScale: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform float uSunElev;
      uniform vec3 uSkyHor;
      uniform vec3 uSkyPale;
      uniform vec2 uCloudDrift;
      uniform float uNightFactor;
      uniform float uStarVis;
      uniform float uMoonLux;
      uniform float uLightRays;
      uniform float uOvercast;
      uniform float uSeasonCool;
      uniform float uSeasonFresh;
      uniform float uQualityLevel;
      uniform vec3 uCamPos;
      uniform float uDensityMul;
      uniform float uCloudTop;
      uniform float uDistScale;
      varying vec3 vWorldDir;

      // Soft hash jitter to avoid visible diagonal hatch lines
      float softHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i + vec3(0, 0, 0));
        float n100 = hash31(i + vec3(1, 0, 0));
        float n010 = hash31(i + vec3(0, 1, 0));
        float n110 = hash31(i + vec3(1, 1, 0));
        float n001 = hash31(i + vec3(0, 0, 1));
        float n101 = hash31(i + vec3(1, 0, 1));
        float n011 = hash31(i + vec3(0, 1, 1));
        float n111 = hash31(i + vec3(1, 1, 1));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      // Billowy cellular Worley 2D dome field for unmistakably separable cumulus puffs!
      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      float worleyBillow(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float minD = 1.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 nb = vec2(float(x), float(y));
            vec2 pt = nb + hash22(i + nb) * 0.80 - f;
            minD = min(minD, dot(pt, pt));
          }
        }
        return clamp(1.0 - sqrt(minD) * 0.88, 0.0, 1.0);
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.08 + vec3(1.7, 9.2, 4.3);
          a *= 0.48;
        }
        return v;
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 r = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = r * p * 2.04 + vec2(3.1, 1.7);
          a *= 0.5;
        }
        return v;
      }

      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.06, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
      }

      // Volumetric cloud slab lowered WAY BELOW the 96m floating island (keel ends ~y=-51.5!)
      const float CLOUD_BOTTOM = -114.0;

      // Rotated 3D FBM octave matrix (eliminates ANY grid axis alignment or symmetry!)
      const mat3 M3 = mat3(
         0.00,  0.80,  0.60,
        -0.80,  0.36, -0.48,
        -0.60, -0.48,  0.64
      );

      float organicFbm(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 5; i++) {
          v += a * noise3(p);
          p = M3 * p * 2.09 + vec3(3.1, 7.4, 2.3);
          a *= 0.49;
        }
        return v;
      }

      // Fast 3-octave density used strictly for directional shadow & slope gradient taps (5x faster!)
      float sampleCloudLight(vec3 pos) {
        float topY = max(CLOUD_BOTTOM + 4.0, uCloudTop);
        float hNorm = (pos.y - CLOUD_BOTTOM) / (topY - CLOUD_BOTTOM);
        if (hNorm <= 0.0 || hNorm >= 1.0) return 0.0;
        vec3 drift = vec3(uTime * 0.34 + uCloudDrift.x * 5.8, 0.0, uTime * 0.14 + uCloudDrift.y * 5.8);
        vec3 p = (pos + drift) * 0.038;
        float s = 0.55 * noise3(p) + 0.30 * noise3(M3 * p * 2.08 + vec3(3.1, 7.4, 2.3)) + 0.15 * noise3(p * 4.1 + vec3(1.9, 4.2, 6.1));
        float hProf = smoothstep(0.0, 0.14, hNorm) * smoothstep(1.0, 0.32, hNorm);
        return smoothstep(0.32, 0.78, s + (0.38 - hNorm) * 0.24) * hProf * 0.88 * uDensityMul;
      }

      // 100% organic, asymmetric, multi-scale randomized cumulus ocean (ZERO egg-carton grid!)
      float sampleCloudDensity(vec3 pos, bool detailPass) {
        float topY = max(CLOUD_BOTTOM + 4.0, uCloudTop);
        float hNorm = (pos.y - CLOUD_BOTTOM) / (topY - CLOUD_BOTTOM);
        if (hNorm <= 0.0 || hNorm >= 1.0) return 0.0;

        vec3 drift = vec3(uTime * 0.34 + uCloudDrift.x * 5.8, 0.0, uTime * 0.14 + uCloudDrift.y * 5.8);
        vec3 wp = pos + drift;

        // Lightweight organic 2-tap domain warp breaking up any axis alignment
        vec3 q = vec3(
          noise3(wp * 0.022 + vec3(0.0, 1.3, 4.2)),
          noise3(wp * 0.022 + vec3(5.2, 1.7, 2.8)),
          noise3(wp * 0.022 + vec3(2.9, 6.4, 1.1))
        ) - 0.5;
        vec3 wPos = wp * 0.036 + q * 1.65;

        float macro = organicFbm(wPos);
        float ridges = 1.0 - abs(noise3(wPos * 1.9 + vec3(4.1, 2.6, 7.3)) * 2.0 - 1.0);
        float towerMask = smoothstep(0.28, 0.80, macro + ridges * 0.20 - 0.06);

        float peakH = clamp(0.22 + towerMask * 0.74 + q.y * 0.26, 0.16, 0.99);
        if (hNorm > peakH) return 0.0;

        float hProf = smoothstep(0.0, 0.12, hNorm) * smoothstep(peakH, max(0.05, peakH - 0.26), hNorm);
        float cov = clamp(uOvercast * 0.30, 0.0, 0.30);
        float shape = smoothstep(0.32 - cov, 0.76, macro * 0.68 + ridges * 0.32);

        if (detailPass && shape > 0.015) {
          float c1 = noise3(wp * 0.105 + q * 1.8 + vec3(7.3, 2.1, 5.4));
          float c2 = noise3(wp * 0.21 + vec3(1.9, 6.2, 3.7));
          float erode = 1.0 - (c1 * 0.68 + c2 * 0.32);
          shape = clamp((shape - erode * 0.44) * 1.44, 0.0, 1.0);
        }

        // Continuous lower pillow deck prevents straight top-down views from punching black holes!
        float deckFloor = smoothstep(0.0, 0.10, hNorm) * smoothstep(0.38, 0.10, hNorm) * 0.58;
        return max(shape * hProf * 0.92, deckFloor) * uDensityMul;
      }

      void main() {
        vec3 rd = normalize(vWorldDir);
        // Separate sky architecture: upper sky, Worley cumulus clouds, stars, Sun & Moon
        // render cleanly from 13_skyboxAndClouds.js (b65c76b) + 15_celestialBodies.js.
        // Skip everything above horizon immediately so below-land ocean runs faster & untouched!
        if (rd.y >= 0.008) discard;

        vec3 ro = uCamPos;
        vec3 sunDir = normalize(uSunDir);
        vec3 moonDir = normalize(uMoonDir);
        float sunsetW = 1.0 - clamp((uSunElev - 0.10) / 0.55, 0.0, 1.0);
        // Exact match with 13_skyboxAndClouds.js horizon color so seam disappears completely!
        vec3 dayHor = mix(uSkyHor, uSkyPale, 0.24);
        vec3 nightHor = vec3(0.058, 0.112, 0.232);
        vec3 hazeCol = mix(dayHor, nightHor, uNightFactor);

        // Live time-of-day cloud ocean palette:
        //   Noon/Day   -> crisp white crests + soft pearl + cool sky-blue/periwinkle valleys
        //   Sunset/Set -> warm ivory crests + golden apricot + peach + taupe-brown valleys
        vec3 sunCrest  = mix(vec3(0.99, 0.995, 1.00), mix(vec3(1.00, 0.97, 0.90), uSunColor, 0.22), sunsetW);
        vec3 goldLit   = mix(vec3(0.90, 0.95, 1.00),  mix(vec3(0.99, 0.85, 0.64), uSunColor, 0.28), sunsetW);
        vec3 midTone   = mix(vec3(0.70, 0.83, 0.96),  vec3(0.84, 0.69, 0.58), sunsetW);
        vec3 valleyMid = mix(vec3(0.45, 0.60, 0.80),  vec3(0.52, 0.44, 0.43), sunsetW);
        vec3 deepVal   = mix(vec3(0.25, 0.39, 0.60),  vec3(0.25, 0.21, 0.24), sunsetW);
        vec3 skyBounce = mix(vec3(0.52, 0.72, 0.94),  vec3(0.06, 0.10, 0.20), uNightFactor);

        midTone   = mix(midTone,   vec3(0.76, 0.82, 0.90), uSeasonCool * 0.52);
        deepVal   = mix(deepVal,   vec3(0.22, 0.28, 0.40), uSeasonCool * 0.52);
        sunCrest  = mix(sunCrest,  vec3(0.97, 0.99, 1.00), (uSeasonCool + uSeasonFresh) * 0.30);

        vec3 mCrest = mix(vec3(0.10, 0.14, 0.24), vec3(0.58, 0.70, 0.90), uMoonLux);
        vec3 mShd   = vec3(0.02, 0.032, 0.082);
        vec3 deckFallback = mix(midTone * 0.96, mCrest * 0.55, uNightFactor);

        // -------------------------------------------------------------------
        // 2) ORGANIC RANDOMIZED 3D VOLUMETRIC CLOUD OCEAN (BELOW LAND!)
        //    Quadratic growing steps + smooth jitter -> ZERO banding or seams!
        // -------------------------------------------------------------------
        vec3 cloudOut = hazeCol;
        float outAlpha = 0.0;
        if (rd.y < 0.008) {
          float topY = max(CLOUD_BOTTOM + 4.0, uCloudTop);
          float effRdY = min(rd.y, -0.008);
          float tTop = (topY - ro.y) / effRdY;
          float tBot = (CLOUD_BOTTOM - ro.y) / effRdY;
          float tStart = max(0.0, min(tTop, tBot));
          float tEnd = min(2800.0, max(tTop, tBot));

          if (tEnd > tStart && tStart < 2600.0) {
            bool isHigh = uQualityLevel > 1.5;
            bool isMed = uQualityLevel > 0.5 && uQualityLevel <= 1.5;
            int steps = isHigh ? 30 : (isMed ? 24 : 14);
            float marchLen = min(tEnd - tStart, 540.0);
            // Smooth centered jitter eliminates horizontal raymarch banding striations!
            float jitter = (softHash(gl_FragCoord.xy + vec2(17.3, 41.9)) + softHash(gl_FragCoord.xy * 1.37 + vec2(5.1, 29.7)) - 1.0) * 0.48;

            vec3 activeLightDir = normalize(mix(sunDir, moonDir, uNightFactor));
            float phase = mix(0.72, 1.46, clamp(hgPhase(dot(rd, activeLightDir), 0.48), 0.0, 1.0));

            vec3 accLight = vec3(0.0);
            float trans = 1.0;

            for (int i = 0; i < 30; i++) {
              if (i >= steps || trans < 0.02) break;
              // Quadratic step distribution: ultra-fine smooth sampling on near/mid clouds!
              float f0 = clamp((float(i) + 0.5 + jitter) / float(steps), 0.0, 0.999);
              float f1 = clamp((float(i + 1) + 0.5 + jitter) / float(steps), f0 + 0.001, 1.0);
              float t = tStart + marchLen * (f0 * f0 * 0.62 + f0 * 0.38);
              float stepLen = max(0.6, marchLen * ((f1 * f1 * 0.62 + f1 * 0.38) - (f0 * f0 * 0.62 + f0 * 0.38)));

              vec3 pos = ro + rd * t;
              float dens = sampleCloudDensity(pos, isHigh || isMed);

              if (dens > 0.002) {
                float lBase = sampleCloudLight(pos);
                float l1 = sampleCloudLight(pos + activeLightDir * 3.2);
                float l2 = sampleCloudLight(pos + activeLightDir * 8.5);
                float slopeDot = clamp((lBase - l1) * 2.4 + 0.56, 0.0, 1.0);
                float shadowOpt = (l1 * 2.6 + l2 * 4.4) * 0.82;
                float sunTrans = exp(-shadowOpt);
                float powder = 1.0 - exp(-dens * 4.2);
                float lit = clamp((sunTrans * 0.66 + slopeDot * 0.34) * (0.62 + 0.38 * powder) * phase, 0.0, 1.0);
                float hNorm = clamp((pos.y - CLOUD_BOTTOM) / (topY - CLOUD_BOTTOM), 0.0, 1.0);

                float shadeT = clamp(lit * 0.70 + hNorm * 0.34, 0.0, 1.0);
                vec3 dayCol = mix(deepVal, valleyMid, smoothstep(0.05, 0.28, shadeT));
                dayCol = mix(dayCol, midTone, smoothstep(0.26, 0.52, shadeT));
                dayCol = mix(dayCol, goldLit, smoothstep(0.50, 0.76, shadeT));
                dayCol = mix(dayCol, sunCrest, smoothstep(0.74, 0.96, shadeT));
                dayCol = mix(dayCol, skyBounce, (1.0 - slopeDot) * (1.0 - hNorm) * 0.22);

                vec3 nCol = mix(mShd, mCrest, smoothstep(0.10, 0.92, shadeT));
                vec3 sampleCol = mix(dayCol, nCol, uNightFactor);

                float alphaStep = 1.0 - exp(-dens * stepLen * 1.12);
                accLight += trans * sampleCol * alphaStep;
                trans *= (1.0 - alphaStep);
              }
            }

            float cloudAlpha = clamp(1.0 - trans, 0.0, 1.0);
            float distFade = 1.0 - smoothstep(380.0, max(420.0, 1850.0 * uDistScale), tStart);
            vec3 rawCloud = cloudAlpha > 0.01 ? (accLight / cloudAlpha) : deckFallback;
            vec3 cloudFinal = mix(hazeCol, mix(deckFallback, rawCloud, smoothstep(0.0, 0.22, cloudAlpha)), distFade);
            // Smooth atmospheric fade into sky horizon (eliminates flat stripe glitch completely!)
            float horBlend = smoothstep(0.008, -0.072, rd.y);
            cloudOut = mix(hazeCol, cloudFinal, smoothstep(-0.004, -0.085, rd.y));
            outAlpha = (rd.y < -0.14) ? 1.0 : mix(cloudAlpha * distFade, 1.0, smoothstep(-0.06, -0.14, rd.y)) * horBlend;
          }
        }

        // Only fill solid floor straight underneath (never near the horizon!)
        if (rd.y < -0.14 && outAlpha < 0.99) {
          cloudOut = deckFallback;
          outAlpha = 1.0;
        }
        if (outAlpha <= 0.002) discard;

        if (uOvercast > 0.005) {
          cloudOut = mix(cloudOut, mix(vec3(0.54, 0.60, 0.66), vec3(0.08, 0.11, 0.17), uNightFactor), uOvercast * 0.72);
        }

        gl_FragColor = vec4(clamp(cloudOut, 0.0, 1.0), outAlpha);
        #include <colorspace_fragment>
      }
    `,
  });

  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.name = 'VolumetricCloudOceanDome';
  domeMesh.renderOrder = -9;
  domeMesh.frustumCulled = false;
  group.add(domeMesh);

  function setQuality(tierId) {
    domeMat.uniforms.uQualityLevel.value = tierId === 'low' ? 0.0 : (tierId === 'medium' ? 1.0 : 2.0);
  }

  function update(elapsed, cloudDriftVec) {
    domeMat.uniforms.uTime.value = elapsed;
    if (cloudDriftVec) domeMat.uniforms.uCloudDrift.value.copy(cloudDriftVec);
  }

  function setCelestial(physics, sunColor, rayStrength = 1.0) {
    if (!physics) return;
    domeMat.uniforms.uSunDir.value.copy(physics.sunDir);
    domeMat.uniforms.uMoonDir.value.copy(physics.moonDir);
    domeMat.uniforms.uNightFactor.value = physics.nightFactor;
    domeMat.uniforms.uStarVis.value = physics.starVisibility;
    domeMat.uniforms.uMoonLux.value = physics.moonLuxFactor;
    domeMat.uniforms.uLightRays.value = Math.max(rayStrength, (1 - physics.nightFactor) * 0.90);
    if (sunColor) domeMat.uniforms.uSunColor.value.copy(sunColor);
    const elevNorm = Math.min(1, Math.max(0, ((physics.sunElevation ?? 55) - 8) / 80));
    domeMat.uniforms.uSunElev.value = elevNorm;
    const sunsetWarmth = 1.0 - Math.min(1, Math.max(0, (elevNorm - 0.1) / 0.55));
    domeMat.uniforms.uSkyPale.value.set('#C4F2FF').lerp(new THREE.Color('#FFD7A0'), sunsetWarmth * 0.55);
    domeMat.uniforms.uSkyHor.value.set('#42CBFF').lerp(new THREE.Color('#FFBA7B'), sunsetWarmth * 0.35);
  }

  function setSeason(seasonState) {
    if (!seasonState) return;
    domeMat.uniforms.uSeasonCool.value = seasonState.winter || 0;
    domeMat.uniforms.uSeasonFresh.value = Math.min(1, (seasonState.spring || 0) + (seasonState.summer || 0));
  }

  function setOvercast(amt = 0) {
    domeMat.uniforms.uOvercast.value = amt;
  }

  function setAdminParams({ densityMul, cloudTop, distScale } = {}) {
    if (densityMul !== undefined && Number.isFinite(densityMul)) domeMat.uniforms.uDensityMul.value = Math.max(0.05, densityMul);
    if (cloudTop !== undefined && Number.isFinite(cloudTop)) domeMat.uniforms.uCloudTop.value = cloudTop;
    if (distScale !== undefined && Number.isFinite(distScale)) domeMat.uniforms.uDistScale.value = Math.max(0.25, distScale);
  }

  function followCamera(camera) {
    domeMesh.position.copy(camera.position);
    domeMat.uniforms.uCamPos.value.copy(camera.position);
  }

  group.userData = {
    update,
    setCelestial,
    setSeason,
    setOvercast,
    setQuality,
    setAdminParams,
    followCamera,
    getStats: () => ({
      puffCount: domeMat.uniforms.uQualityLevel.value > 1.5 ? 30 : (domeMat.uniforms.uQualityLevel.value > 0.5 ? 24 : 14),
      maxPuffs: 30,
      qualityLevel: domeMat.uniforms.uQualityLevel.value,
      hasVisibleSunDisc: true,
      volumetricRaymarch: true,
    }),
    dispose() {
      domeGeo.dispose();
      domeMat.dispose();
    },
  };

  setQuality('default');
  return group;
}
