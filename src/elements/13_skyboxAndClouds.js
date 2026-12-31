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
      uMoonDirection: { value: new THREE.Vector3(0.69, 0.25, -0.68).normalize() },
      uMoonLux: { value: 0.85 },
      uNightFactor: { value: 0.0 },
      uStarVis: { value: 0.0 },
      uLightRays: { value: 0.0 },
      uOvercast: { value: 0.0 },
      uSeasonSpring: { value: 0.0 },
      uSeasonSummer: { value: 0.0 },
      uSeasonAutumn: { value: 1.0 },
      uSeasonWinter: { value: 0.0 },
      uShowClouds: { value: 1.0 },
      uCloudDrift: { value: new THREE.Vector2(0, 0) },
      uCovShiftManual: { value: 0.0 },
      uEdgeSoft: { value: 0.14 },
      uCloudBright: { value: 1.0 },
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
      uniform vec3 uMoonDirection;
      uniform float uMoonLux;
      uniform float uNightFactor;
      uniform float uStarVis;
      uniform float uLightRays;
      uniform float uOvercast;
      uniform float uSeasonSpring;
      uniform float uSeasonSummer;
      uniform float uSeasonAutumn;
      uniform float uSeasonWinter;
      uniform float uShowClouds;
      uniform vec2 uCloudDrift;
      uniform float uCovShiftManual;
      uniform float uEdgeSoft;
      uniform float uCloudBright;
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

      // Smaller, more numerous, varied & continuously morphing sky cumulus cloudlets!
      // Reacts smoothly to both wind drift vector AND seasonal coverage/climate!
      float cloudField(vec3 dir, float h, float t) {
        vec3 flow = vec3(uCloudDrift.x * 0.24 + t * 0.014, t * 0.004, uCloudDrift.y * 0.24 + t * 0.007);
        vec3 p = rotY(dir, -(uCloudDrift.x * 0.045 + t * 0.003));

        // Higher spatial frequencies -> many smaller sculpted puffs instead of 2 giant blobs!
        float macroPuff = worleyPuff(vec3(p.x * 13.8, p.y * 18.0, p.z * 13.8) + flow);
        float midPuff   = worleyPuff(vec3(p.x * 26.5, p.y * 34.0, p.z * 26.5) + vec3(3.1, 1.7, 5.2) + flow * 1.48);
        float fbmErode  = fbm3(p * 34.0 + vec3(7.4, 2.3, 4.9) + flow * 1.9);
        float puffShape = macroPuff * 0.50 + midPuff * 0.30 + fbmErode * 0.30;

        // Multi-scale drifting weather patches create diverse scattered cloudlets across 360°!
        float weatherA = fbm3(vec3(p.x * 4.4, p.y * 5.2, p.z * 4.4) + flow * 0.42 + vec3(1.8, 0.4, 6.2));
        float weatherB = fbm3(vec3(p.x * 8.6, p.y * 9.8, p.z * 8.6) - flow * 0.28 + vec3(5.2, 2.1, 1.4));
        float weather = weatherA * 0.68 + weatherB * 0.32;

        // Season-reactive cloud coverage (Spring airy, Summer scattered, Autumn crisp, Winter fuller)
        float covShift = uSeasonWinter * 0.08 + uOvercast * 0.16 + uSeasonSummer * 0.03 - uSeasonSpring * 0.02 + uCovShiftManual;
        float altWeight = smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.58, 0.90, h));
        float env = smoothstep(0.39 - covShift, 0.62 - covShift * 0.5, weather) * altWeight;
        return puffShape * env * 1.72;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDirection);
        float h = dir.y;

        // 1) Crisp Vivid Daytime Cobalt-Azure Sky Gradient -> smooth Twilight & Starlit Night!
        vec3 daySky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        daySky = mix(daySky, uTopColor, smoothstep(0.22, 0.66, h));
        float horizonGlow = 1.0 - smoothstep(0.0, 0.09, abs(h));
        daySky = mix(daySky, uPaleHorizon, horizonGlow * 0.24);

        vec3 nightTop = vec3(0.008, 0.018, 0.062);
        vec3 nightMid = vec3(0.020, 0.048, 0.132);
        vec3 nightHor = vec3(0.058, 0.112, 0.232);
        vec3 nightSky = mix(nightHor, nightMid, smoothstep(0.0, 0.28, h));
        nightSky = mix(nightSky, nightTop, smoothstep(0.24, 0.72, h));
        vec3 sky = mix(daySky, nightSky, uNightFactor);

        // Rose-violet-amber twilight belt ONLY during sunrise/sunset/dusk (fades cleanly at deep night!)
        float duskBand = smoothstep(0.28, -0.02, h) * smoothstep(-0.14, 0.02, h);
        float duskPeak = 1.0 - smoothstep(0.18, 0.58, uSunElev);
        float notDeepNight = 1.0 - smoothstep(0.62, 0.96, uNightFactor);
        float towardSun = clamp(dot(dir, normalize(vec3(sunDir.x, 0.05, sunDir.z))) * 0.5 + 0.5, 0.0, 1.0);
        vec3 duskGlow = mix(vec3(0.24, 0.14, 0.36), vec3(0.92, 0.44, 0.22), towardSun);
        sky = mix(sky, duskGlow, duskBand * duskPeak * notDeepNight * (0.45 + 0.35 * towardSun));

        // Dynamic live Sun Halo (day/dusk) & Moon Glow (night)
        float sd = max(dot(dir, sunDir), 0.0);
        sky = mix(sky, uSunColor, (pow(sd, 6.0) * 0.22 + pow(sd, 64.0) * 0.56) * (1.0 - uNightFactor * 0.85));

        // Optional lightweight crepuscular light rays radiating from Sun at Sunrise/Sunset
        if (uLightRays > 0.01 && h > -0.02) {
          float sunCone = pow(sd, 2.2) * (1.0 - smoothstep(0.65, 0.99, sd) * 0.35);
          vec3 refUp = abs(sunDir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 tRight = normalize(cross(refUp, sunDir));
          vec3 tUp = normalize(cross(sunDir, tRight));
          float ang = atan(dot(dir, tUp), dot(dir, tRight));
          float shaft1 = pow(max(0.0, sin(ang * 7.0 + uTime * 0.08)), 4.0);
          float shaft2 = pow(max(0.0, sin(ang * 13.0 - uTime * 0.05 + 1.4)), 5.0);
          float rayMask = (shaft1 * 0.65 + shaft2 * 0.45) * sunCone * smoothstep(-0.02, 0.14, h) * (1.0 - smoothstep(0.55, 0.92, h));
          vec3 rayCol = mix(vec3(1.0, 0.72, 0.40), uSunColor, 0.55);
          sky += rayCol * rayMask * uLightRays * 0.48;
        }

        vec3 moonDir = normalize(uMoonDirection);
        float md = max(dot(dir, moonDir), 0.0);
        sky += vec3(0.45, 0.65, 0.95) * (pow(md, 14.0) * 0.20 + pow(md, 96.0) * 0.38) * uNightFactor * uMoonLux;
        // Subtle atmospheric lunar ring halo around bright Full/Gibbous Moon
        float haloRing = exp(-pow((acos(clamp(md, -1.0, 1.0)) - 0.28) / 0.055, 2.0));
        sky += vec3(0.50, 0.68, 0.95) * haloRing * 0.09 * uNightFactor * uMoonLux;

        // Subtle Milky Way dust band + crisp multi-color twinkling stars at night!
        if (uStarVis > 0.01 && h > 0.0) {
          vec3 mDir = rotY(dir, -uTime * 0.0012);
          float band = exp(-pow((mDir.y * 0.72 + mDir.x * 0.56 - mDir.z * 0.24) * 4.2, 2.0));
          float dust = fbm3(mDir * 5.2 + vec3(2.3, 1.1, 4.7));
          float dustDark = smoothstep(0.32, 0.68, fbm3(mDir * 10.5 - vec3(1.4, 3.8, 2.2)));
          vec3 mwCol = mix(vec3(0.10, 0.16, 0.34), vec3(0.30, 0.38, 0.58), dust) * (0.65 + 0.35 * dustDark);
          sky += mwCol * band * uStarVis * smoothstep(0.02, 0.25, h) * (0.58 - 0.32 * uMoonLux);

          vec3 sg = mDir * 165.0;
          vec3 si = floor(sg);
          vec3 sf = fract(sg) - 0.5;
          float rnd = hash31(si);
          if (rnd > 0.980) {
            float twinkle = 0.60 + 0.40 * sin(uTime * 2.6 + rnd * 140.0);
            float sz = rnd > 0.996 ? 0.32 : 0.20;
            float starDot = smoothstep(sz, 0.02, length(sf)) * twinkle;
            float starFade = smoothstep(0.01, 0.18, h) * uStarVis;
            vec3 starTint = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.90, 0.72), fract(rnd * 37.0));
            sky += starTint * starDot * starFade * (rnd > 0.996 ? 1.55 : 1.0);
          }

          // Subtle occasional shooting star glint across deep night sky
          float mCycle = fract(uTime * 0.075);
          if (mCycle < 0.09) {
            float prog = mCycle / 0.09;
            vec2 mHead = vec2(-0.45 + prog * 0.72, 0.58 - prog * 0.28);
            vec2 dp = vec2(dir.x, dir.y) - mHead;
            vec2 mv = normalize(vec2(0.72, -0.28));
            float along = dot(dp, mv);
            float perp = abs(dp.x * mv.y - dp.y * mv.x);
            float trail = smoothstep(0.008, 0.0, perp) * smoothstep(-0.18, 0.0, along) * step(along, 0.01) * (1.0 - abs(prog - 0.5) * 2.0);
            sky += vec3(0.85, 0.94, 1.0) * trail * uStarVis * step(0.0, dir.z * -1.0 + 0.2) * 0.95;
          }
        }

        // 2) Crisp High-Altitude Feathered Diagonal Cirrus Wisps
        vec3 cDir = rotY(dir, -(uTime * 0.003 + uCloudDrift.x * 0.095));
        float diagA = cDir.x * 1.10 - cDir.y * 1.48 + cDir.z * 0.32;
        float diagB = cDir.x * 0.54 + cDir.y * 0.40 + cDir.z * 1.02;
        vec3 streakPos = vec3(diagA * 6.5, diagB * 1.4, cDir.z * 2.0);
        float s1 = fbm3(vec3(streakPos.x * 3.4, streakPos.y * 0.62, streakPos.z * 1.5));
        float s2 = fbm3(vec3(streakPos.x * 9.8 + 2.4, streakPos.y * 1.15, streakPos.z * 2.1));
        float wispEnv = smoothstep(0.42, 0.72, fbm3(cDir * 2.3 + vec3(4.1, 1.3, 6.8)));
        float cirrusBand = smoothstep(0.16, 0.34, h) * (1.0 - smoothstep(0.76, 0.94, h));
        float cirrusMask = smoothstep(0.60, 0.80, s1 * 0.76 + s2 * 0.32) * cirrusBand * wispEnv;
        vec3 cirrusCol = mix(mix(vec3(0.86, 0.96, 1.0), uSunColor, 0.16), vec3(0.42, 0.56, 0.78) * (0.45 + 0.55 * uMoonLux), uNightFactor);
        sky = mix(sky, cirrusCol, cirrusMask * mix(0.62, 0.34, uNightFactor) * uShowClouds);

        // 3) Smaller Scattered Soft-Cotton Cumulus Clouds lit by Sun/Moon & Season!
        if (h > -0.02 && uShowClouds > 0.01) {
          float d = cloudField(dir, h, uTime);
          float alpha = smoothstep(0.28, 0.28 + max(0.02, uEdgeSoft), d) * 0.88;
          if (alpha > 0.004) {
            vec3 lightDir = normalize(mix(sunDir, moonDir, uNightFactor));
            float sStep1 = cloudField(normalize(dir + lightDir * 0.020), h + lightDir.y * 0.020, uTime);
            float sStep2 = cloudField(normalize(dir + lightDir * 0.048), h + lightDir.y * 0.048, uTime);
            float opticalDepth = max(0.0, (sStep1 + sStep2) * 0.5 - d + 0.03);

            float trans = exp(-opticalDepth * 7.2);
            float heightLit = smoothstep(0.04, 0.30, h) * 0.20;
            float litAmt = clamp(trans * 0.86 + heightLit, 0.0, 1.0);

            float sunsetWarmth = 1.0 - clamp((uSunElev - 0.1) / 0.55, 0.0, 1.0);
            vec3 brightTop = mix(vec3(0.95, 0.97, 0.99), uSunColor, 0.08 + sunsetWarmth * 0.24);
            vec3 midShade  = mix(vec3(0.75, 0.84, 0.94), vec3(0.88, 0.79, 0.78), sunsetWarmth * 0.26);
            vec3 deepShade = mix(vec3(0.50, 0.65, 0.84), vec3(0.70, 0.60, 0.70), sunsetWarmth * 0.32);

            // Subtle seasonal palette tint on upper sky cloudlets
            brightTop = mix(brightTop, vec3(0.88, 0.92, 0.97), uSeasonWinter * 0.55);
            deepShade = mix(deepShade, vec3(0.46, 0.56, 0.70), uSeasonWinter * 0.50);
            brightTop = mix(brightTop, vec3(0.98, 0.96, 0.92), uSeasonAutumn * 0.22);

            // Cool silver-blue moonlit cloud palette at night scaled by real lunar phase!
            vec3 mTop = mix(vec3(0.06, 0.10, 0.20), vec3(0.52, 0.65, 0.86), uMoonLux);
            vec3 mMid = mix(vec3(0.03, 0.06, 0.13), vec3(0.18, 0.29, 0.48), uMoonLux);
            vec3 mDeep = vec3(0.015, 0.030, 0.075);

            brightTop = mix(brightTop, mTop, uNightFactor);
            midShade = mix(midShade, mMid, uNightFactor);
            deepShade = mix(deepShade, mDeep, uNightFactor);

            vec3 cloudCol = mix(deepShade, midShade, smoothstep(0.0, 0.56, litAmt));
            cloudCol = mix(cloudCol, brightTop, smoothstep(0.46, 0.94, litAmt));

            // Tamed matte cotton edge glow (less shiny/harsh than before!)
            float edgeThin = 1.0 - smoothstep(0.40, 0.66, d);
            float activeDot = mix(sd, md, uNightFactor);
            float silverShine = pow(activeDot, 4.0) * edgeThin * 0.10 + edgeThin * litAmt * 0.05;
            cloudCol += mix(vec3(1.0), uSunColor, 0.35) * silverShine * mix(1.0, 0.30 + 0.55 * uMoonLux, uNightFactor);

            float horFade = smoothstep(-0.02, 0.08, h);
            sky = mix(sky, clamp(cloudCol * uCloudBright, 0.0, 1.0), alpha * horFade);
          }
        }

        if (h < 0.0) {
          vec3 groundDay = mix(uPaleHorizon, uHorizonColor, smoothstep(0.0, -0.35, h));
          vec3 groundNight = mix(nightHor, nightTop, smoothstep(0.0, -0.35, h));
          sky = mix(sky, mix(groundDay, groundNight, uNightFactor), smoothstep(0.0, -0.10, h));
        }

        // Overcast storm tint during rain, heavy snow, fog & windstorm
        if (uOvercast > 0.005) {
          vec3 stormSky = mix(vec3(0.56, 0.64, 0.72), vec3(0.08, 0.11, 0.18), uNightFactor);
          sky = mix(sky, stormSky, uOvercast * 0.78);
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

  group.userData.update = (elapsed, cloudDriftVec) => {
    skyMat.uniforms.uTime.value = elapsed;
    if (cloudDriftVec) skyMat.uniforms.uCloudDrift.value.copy(cloudDriftVec);
  };

  group.userData.setOvercast = (amt) => {
    skyMat.uniforms.uOvercast.value = amt;
  };

  group.userData.setCloudsVisible = (on) => {
    skyMat.uniforms.uShowClouds.value = on ? 1.0 : 0.0;
  };

  group.userData.setAdminParams = ({ covShift, edgeSoft, brightness } = {}) => {
    if (covShift !== undefined && Number.isFinite(covShift)) skyMat.uniforms.uCovShiftManual.value = covShift;
    if (edgeSoft !== undefined && Number.isFinite(edgeSoft)) skyMat.uniforms.uEdgeSoft.value = Math.max(0.02, edgeSoft);
    if (brightness !== undefined && Number.isFinite(brightness)) skyMat.uniforms.uCloudBright.value = Math.max(0.2, brightness);
  };

  group.userData.setSeason = (s) => {
    if (!s) return;
    skyMat.uniforms.uSeasonSpring.value = s.spring || 0;
    skyMat.uniforms.uSeasonSummer.value = s.summer || 0;
    skyMat.uniforms.uSeasonAutumn.value = s.autumn ?? 1;
    skyMat.uniforms.uSeasonWinter.value = s.winter || 0;
  };

  group.userData.setCelestial = (physics, sunColor, rayStrength = 0.0) => {
    skyMat.uniforms.uSunDirection.value.copy(physics.sunDir);
    skyMat.uniforms.uMoonDirection.value.copy(physics.moonDir);
    skyMat.uniforms.uMoonLux.value = physics.moonLuxFactor;
    skyMat.uniforms.uNightFactor.value = physics.nightFactor;
    skyMat.uniforms.uStarVis.value = physics.starVisibility;
    skyMat.uniforms.uLightRays.value = rayStrength;
    if (sunColor) skyMat.uniforms.uSunColor.value.copy(sunColor);
    const elevNorm = Math.min(1, Math.max(0, (physics.sunElevation - 8) / 80));
    skyMat.uniforms.uSunElev.value = elevNorm;
    const sunsetWarmth = 1.0 - Math.min(1, Math.max(0, (elevNorm - 0.1) / 0.55));
    skyMat.uniforms.uPaleHorizon.value.set('#C4F2FF').lerp(new THREE.Color('#FFD7A0'), sunsetWarmth * 0.55);
    skyMat.uniforms.uHorizonColor.value.set('#42CBFF').lerp(new THREE.Color('#FFBA7B'), sunsetWarmth * 0.35);
    skyMat.uniforms.uTopColor.value.set('#0064E4').lerp(new THREE.Color('#1B4B9E'), sunsetWarmth * 0.45);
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
