// src/elements/cloudOceanTSL.js
// Reusable Three.js TSL / NodeMaterial path for WebGPURenderer (Component 01).
// Exports createCloudOceanSkyTSL() using `three/tsl` and `three/webgpu` NodeMaterial
// without replacing or disturbing the project's active WebGLRenderer pipeline.
//
// Usage when switching to WebGPURenderer:
//   import { createCloudOceanSkyTSL } from './src/elements/cloudOceanTSL.js';
//   const skyTSL = createCloudOceanSkyTSL();
//   scene.add(skyTSL.mesh);

export async function createCloudOceanSkyTSL() {
  const [{ SphereGeometry, BackSide, Vector3, Color, Mesh }, webgpu] = await Promise.all([
    import('three'),
    import('three/webgpu'),
  ]);
  const tsl = await import('three/tsl');

  const uSunDir = tsl.uniform(new Vector3(-0.78, 0.28, -0.55).normalize());
  const uZenith = tsl.uniform(new Color('#5E8AB8'));
  const uMidSky = tsl.uniform(new Color('#9BBACC'));
  const uCream = tsl.uniform(new Color('#EADFD0'));
  const uGolden = tsl.uniform(new Color('#FADFB8'));
  const uCloudShadow = tsl.uniform(new Color('#8A7A78'));
  const uCloudCrest = tsl.uniform(new Color('#FFF5DE'));
  const uTime = tsl.uniform(0);

  const dir = tsl.normalize(tsl.positionLocal);
  const h = dir.y;

  // Atmospheric gradient: blue-grey zenith -> pale cream -> golden horizon
  let skyCol = tsl.mix(uGolden, uCream, tsl.smoothstep(-0.02, 0.14, h));
  skyCol = tsl.mix(skyCol, uMidSky, tsl.smoothstep(0.10, 0.34, h));
  skyCol = tsl.mix(skyCol, uZenith, tsl.smoothstep(0.30, 0.78, h));

  // Diffused upper-left sunlight bloom (NO hard visible sun disc)
  const sd = tsl.max(tsl.dot(dir, tsl.normalize(uSunDir)), 0.0);
  const scatter = tsl.pow(sd, 2.6).mul(0.42).add(tsl.pow(sd, 9.0).mul(0.45));
  skyCol = tsl.mix(skyCol, uCloudCrest, tsl.clamp(scatter, 0.0, 0.85));

  // Soft lower cloud ocean band blended seamlessly across the 360° horizon
  const bankMask = tsl.smoothstep(0.11, -0.04, h);
  const cloudWave = tsl.sin(dir.x.mul(14.0).add(uTime.mul(0.2))).mul(tsl.cos(dir.z.mul(14.0))).mul(0.5).add(0.5);
  const cloudCol = tsl.mix(uCloudShadow, uCloudCrest, tsl.clamp(cloudWave.mul(0.55).add(sd.mul(0.45)), 0.0, 1.0));
  const finalCol = tsl.mix(skyCol, cloudCol, bankMask);

  const material = new webgpu.MeshBasicNodeMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
  });
  material.colorNode = finalCol;

  const mesh = new Mesh(new SphereGeometry(132, 64, 48), material);
  mesh.name = 'CloudOceanSkyTSL';
  mesh.renderOrder = -12;
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms: { uSunDir, uTime, uZenith, uMidSky, uCream, uGolden },
    update(elapsed) {
      uTime.value = elapsed;
    },
    setSunDir(dirVec) {
      uSunDir.value.copy(dirVec).normalize();
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
