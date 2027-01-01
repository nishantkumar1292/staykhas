import type * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { skyGradient, type createAtmosphericSkyDome } from "./lighting";

type SkyUniforms = ReturnType<typeof createAtmosphericSkyDome>["uniforms"];

export function createPhotorealWaterMaterial(
  T: typeof THREE,
  base: THREE.MeshStandardMaterial,
  lightingUniforms: SkyUniforms,
  elapsed = { value: 0 },
) {
  const ocean = base.name === "ocean";
  const lake = base.name === "lake";
  const opacity = Math.min(base.opacity, lake ? 1 : ocean ? 0.95 : 0.87);
  return new T.ShaderMaterial({
    name: "Fresnel water",
    lights: true,
    fog: true,
    vertexColors: base.vertexColors,
    side: base.side,
    transparent: opacity < 1,
    depthWrite: base.depthWrite,
    forceSinglePass: true,
    uniforms: {
      ...T.UniformsUtils.merge([T.UniformsLib.lights, T.UniformsLib.fog]),
      ...lightingUniforms,
      elapsed,
      tint: { value: base.color },
      emission: { value: base.emissive },
      opacity: { value: opacity },
      waterDepth: { value: ocean ? 2.6 : lake ? 1.85 : 0.64 },
      chop: { value: ocean ? 0.115 : lake ? 0.083 : 0.045 },
    },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec3 worldPoint, waterTint;
      uniform vec3 tint;
      #ifdef PLANAR_REFLECTION
        varying vec4 mirrored;
        uniform mat4 reflectionView;
      #endif
      void main() {
        waterTint = tint;
        #ifdef USE_COLOR
          waterTint *= color;
        #endif
        vec4 worldPosition = modelMatrix * vec4(position, 1.);
        worldPoint = worldPosition.xyz;
        #ifdef PLANAR_REFLECTION
          mirrored = reflectionView * worldPosition;
        #endif
        vec4 mvPosition = viewMatrix * worldPosition;
        vec3 transformedNormal = mat3(viewMatrix) * vec3(0., 1., 0.);
        gl_Position = projectionMatrix * mvPosition;
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <shadowmap_pars_fragment>
      uniform bool receiveShadow;
      #include <shadowmask_pars_fragment>
      ${skyGradient}
      varying vec3 worldPoint, waterTint;
      uniform float elapsed, waterDepth, chop, opacity;
      uniform vec3 emission;
      #ifdef DISTANT_SHORE
        uniform vec4 bounds;
      #endif
      #ifdef PLANAR_REFLECTION
        varying vec4 mirrored;
        uniform sampler2D reflectionMap;
        uniform float waterline;
      #endif

      // Analytic derivatives of cubic value noise, one four-corner lookup per octave.
      vec2 slope(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        vec4 h = fract(dot(cell, vec2(.1031, .11369)) + vec4(0., .1031, .11369, .21679));
        h *= h + 33.33;
        h = fract(h * (h + h));
        vec2 u = f * f * (3. - 2. * f);
        vec2 d = h.yz - h.xx + (h.x - h.y - h.z + h.w) * u.yx;
        return d * 6. * f * (1. - f);
      }
      void main() {
        vec2 p = worldPoint.xz * vec2(1.65, 3.1);
        vec2 flow = elapsed * vec2(.23, -.34);
        mat2 rot = mat2(.8, -.6, .6, .8);
        float footprint = length(fwidth(p));
        vec2 swell = slope(p + flow);
        vec2 ripples = slope(rot * p * 2.03 - flow * 1.18) * rot;
        vec2 detail = slope(p * 4.17 + flow.yx * 1.7);
        vec2 glints = slope(rot * p * 8.31 + flow * 2.1) * rot;
        vec2 waves = swell + .65 * ripples + (.39 * detail + .24 * glints) *
          (1. - smoothstep(.035, .28, footprint));
        vec3 n = normalize(vec3(waves.x * chop, 1., waves.y * chop));
        vec3 view = normalize(cameraPosition - worldPoint);
        vec3 reflected = reflect(-view, n);
        float cosine = clamp(dot(n, view), 0., 1.);
        float fresnel = .0204 + .9796 * pow(1. - cosine, 5.);
        float shadow = getShadowMask();
        float sun = max(0., dot(reflected, sunDirection));
        float sparkle = 6.5 * pow(sun, 840.) + .38 * pow(sun, 56.);
        float daylight = 1. - .83 * night;
        vec3 sky = skyColor(reflected);
        #ifdef PLANAR_REFLECTION
          vec2 uv = mirrored.xy / mirrored.w;
          uv += waves * vec2(.035, .11) * chop;
          vec4 reflection = texture2D(reflectionMap, uv);
          float coverage = 1. - smoothstep(.92, 1., max(abs(uv.x * 2. - 1.), abs(uv.y * 2. - 1.)));
          coverage *= 1. - smoothstep(.02, .14, abs(worldPoint.y - waterline));
          sky = mix(sky, reflection.rgb, coverage * reflection.a);
        #endif
        float path = waterDepth / max(.38, cosine);
        vec3 transmittance = exp(-vec3(.95, .34, .16) * path);
        float caustic = pow(max(0., 1. - abs(swell.x + ripples.y + .37 * detail.x)), 8.);
        vec3 bed = waterTint * (1.14 + .32 * caustic * shadow);
        vec3 scatter = waterTint * vec3(.24, .58, .82);
        vec3 water = mix(scatter, bed, transmittance) * daylight * (.55 + .45 * shadow);
        water += emission * (night * 2.4);
        vec3 rgb = mix(water, sky, fresnel) + sunTint * sparkle * shadow * daylight;
        gl_FragColor = vec4(rgb, mix(opacity, 1., fresnel));
        #ifdef DISTANT_SHORE
          vec2 edge = (worldPoint.xz - bounds.xy) * bounds.zw;
          gl_FragColor.a *= 1. - smoothstep(.45, 1., dot(edge, edge));
          if (gl_FragColor.a < .001) discard;
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function upgradeWaterMeshes(T: typeof THREE, waterMeshes: THREE.Mesh[], lightingUniforms: SkyUniforms) {
  const elapsed = { value: 0 };
  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const shaders = new Map<THREE.MeshStandardMaterial, THREE.ShaderMaterial>();
  function upgrade(base: THREE.Material) {
    if (!(base instanceof T.MeshStandardMaterial)) return base;
    let shader = shaders.get(base);
    if (!shader) {
      shader = createPhotorealWaterMaterial(T, base, lightingUniforms, elapsed);
      shaders.set(base, shader);
    }
    return shader;
  }
  // Capture the dominant water plane once per camera/lighting change. Only
  // the distortion moves on idle frames, even for estates with dozens of pools.
  let area = 0;
  let height = 0;
  for (const mesh of waterMeshes) {
    const base = mesh.material;
    originals.set(mesh, base);
    mesh.material = Array.isArray(base) ? base.map(upgrade) : upgrade(base);
    const box = new T.Box3().setFromObject(mesh);
    const size = box.getSize(new T.Vector3());
    // Feather broad water backdrops into the atmosphere. Keep modeled coastlines and pool rims intact.
    if (mesh.material instanceof T.ShaderMaterial && !mesh.material.vertexColors && size.x >= 48 && size.z >= 30) {
      const center = box.getCenter(new T.Vector3());
      mesh.material.defines.DISTANT_SHORE = 1;
      mesh.material.uniforms.bounds = { value: new T.Vector4(center.x, center.z, 2 / size.x, 2 / size.z) };
      mesh.material.transparent = true;
    }
    if (size.y > 0.05 || size.x * size.z <= area) continue;
    area = size.x * size.z;
    height = box.max.y;
  }
  let mirror: Reflector | undefined;
  const reflectionView = new T.Matrix4();
  const lastView = new T.Matrix4();
  const view = new T.Matrix4();
  return {
    elapsed,
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sky: THREE.Group) {
      if (area < 12 || camera.position.y <= height || !renderer.extensions.has("EXT_color_buffer_float")) return;
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!renderer.shadowMap.needsUpdate && lastView.equals(view)) return;
      lastView.copy(view);
      if (!mirror) {
        mirror = new Reflector(undefined, { textureWidth: 512, textureHeight: 320, multisample: 0 });
        mirror.rotation.x = -Math.PI / 2;
        mirror.position.y = height;
        mirror.updateMatrixWorld();
        for (const shader of shaders.values()) {
          shader.defines.PLANAR_REFLECTION = 1;
          shader.uniforms.reflectionMap = { value: mirror.getRenderTarget().texture };
          shader.uniforms.reflectionView = { value: reflectionView };
          shader.uniforms.waterline = { value: height };
          shader.needsUpdate = true;
        }
      }
      const alpha = renderer.getClearAlpha();
      const visible = waterMeshes.filter(mesh => mesh.visible);
      sky.visible = false;
      for (const mesh of visible) mesh.visible = false;
      renderer.setClearAlpha(0);
      try {
        mirror.onBeforeRender(renderer, scene, camera, mirror.geometry, mirror.material as THREE.Material, sky);
        // Reflector maps local coordinates to UVs. Water vertices are already in world space.
        const material = mirror.material as THREE.ShaderMaterial;
        reflectionView.copy(mirror.matrixWorld).invert().premultiply(material.uniforms.textureMatrix.value);
      } finally {
        renderer.setClearAlpha(alpha);
        sky.visible = true;
        for (const mesh of visible) mesh.visible = true;
      }
    },
    dispose() {
      mirror?.geometry.dispose();
      mirror?.dispose();
      for (const [mesh, base] of originals) mesh.material = base;
      for (const shader of shaders.values()) shader.dispose();
    },
  };
}
