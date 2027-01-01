import type * as THREE from "three";
import type { TimeOfDayPreset } from "@/types/stay";
import type { BuiltSceneResult, TimeOfDayLighting } from "./types";

export const TIME_OF_DAY_PRESETS: Record<TimeOfDayPreset, TimeOfDayLighting> = {
  dawn: {
    preset: "dawn",
    label: "Dawn",
    clockTime: "05:50",
    skyTop: "#739ac4",
    skyHorizon: "#ffd1b8",
    fogColor: "#efc7b5",
    fogDensity: 0.009,
    sunColor: "#ffbd90",
    sunIntensity: 2.25,
    sunPosition: [48, 11, -18],
    ambientColor: "#ffddcc",
    ambientIntensity: 0.39,
    hemiSky: "#c9dfff",
    hemiGround: "#cb947c",
    hemiIntensity: 1.12,
    nightFactor: 0.22,
    exposure: 1.08,
  },
  noon: {
    preset: "noon",
    label: "Noon",
    clockTime: "12:30",
    skyTop: "#267fca",
    skyHorizon: "#d5f0ff",
    fogColor: "#c1dbea",
    fogDensity: 0.004,
    sunColor: "#fff7e2",
    sunIntensity: 3.5,
    sunPosition: [14, 56, 16],
    ambientColor: "#fff7ef",
    ambientIntensity: 0.35,
    hemiSky: "#c4e4ff",
    hemiGround: "#e4bf96",
    hemiIntensity: 1.27,
    nightFactor: 0,
    exposure: 0.93,
  },
  golden: {
    preset: "golden",
    label: "Golden",
    clockTime: "17:40",
    skyTop: "#4788ab",
    skyHorizon: "#ffc783",
    fogColor: "#edbb8e",
    fogDensity: 0.006,
    sunColor: "#ffbc71",
    sunIntensity: 3.65,
    sunPosition: [-36, 19, 31],
    ambientColor: "#ffebcf",
    ambientIntensity: 0.34,
    hemiSky: "#c0d9f4",
    hemiGround: "#e6a165",
    hemiIntensity: 0.94,
    nightFactor: 0.16,
    exposure: 1.04,
  },
  twilight: {
    preset: "twilight",
    label: "Twilight",
    clockTime: "20:15",
    skyTop: "#070d20",
    skyHorizon: "#2d2442",
    fogColor: "#1c1b30",
    fogDensity: 0.008,
    sunColor: "#8ab0ff",
    sunIntensity: 0.78,
    sunPosition: [-49, 12, -15],
    ambientColor: "#9fa9ed",
    ambientIntensity: 0.34,
    hemiSky: "#9abfff",
    hemiGround: "#a47e76",
    hemiIntensity: 0.76,
    nightFactor: 1,
    exposure: 1.08,
  },
};

export const skyGradient = `
  uniform vec3 zenith, horizon, sunDirection, sunTint;
  uniform float night;
  vec3 skyColor(vec3 ray) {
    return mix(horizon, zenith, 1. - exp(-3.8 * max(0., ray.y)));
  }`;

const reflections: Record<TimeOfDayPreset, number> = {
  dawn: 0.45, noon: 0.62, golden: 0.58, twilight: 0.28,
};

export function createAtmosphericSkyDome(T: typeof THREE) {
  const group = new T.Group();
  const uniforms = {
    zenith: { value: new T.Color() },
    horizon: { value: new T.Color() },
    sunDirection: { value: new T.Vector3() },
    sunTint: { value: new T.Color() },
    night: { value: 0 },
    ground: { value: new T.Color() },
    radiance: { value: 5 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(240, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
      fragmentShader: `
      varying vec3 direction;
      ${skyGradient}
      uniform vec3 ground;
      uniform float radiance;
      void main() {
        vec3 ray = normalize(direction);
        vec3 sky = mix(ground, skyColor(ray), smoothstep(-0.26, 0., ray.y));
        float angle = max(0., 1. - dot(ray, sunDirection));
        float disc = 1. - smoothstep(0.00009, 0.00015, angle);
        float halo = exp(-angle * 9.) * 0.32 + exp(-angle * 160.) * 0.8;
        gl_FragColor = vec4(sky + sunTint * (disc * radiance + halo) * (1. - 0.92 * night), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.renderOrder = -100;

  const positions = [];
  const colors = [];
  for (let i = 0; i < 1700; i++) {
    const y = 0.035 + 0.965 * Math.random();
    const radius = Math.sqrt(1 - y * y);
    const phi = Math.random() * Math.PI * 2;
    positions.push(200 * radius * Math.cos(phi), 200 * y, 200 * radius * Math.sin(phi));
    const brightness = (0.2 + Math.random() ** 3) * Math.min(1, y * 6);
    colors.push(brightness, brightness, brightness * 1.15);
  }
  const field = new T.BufferGeometry();
  field.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  field.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const stars = new T.Points(
    field,
    new T.PointsMaterial({
      vertexColors: true,
      size: 1.2,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  stars.renderOrder = -99;
  group.add(dome, stars);

  const studio = new T.Scene();
  const source = new T.Mesh(dome.geometry, dome.material.clone());
  studio.add(source);
  let generator: THREE.PMREMGenerator | undefined;
  let target: THREE.WebGLRenderTarget | undefined;
  let baked: TimeOfDayPreset | undefined;
  let subject: BuiltSceneResult | undefined;
  const finishes = new Map<THREE.MeshStandardMaterial, number>();

  function releaseEnvironment(scene: THREE.Scene) {
    for (const [mat, amount] of finishes) {
      mat.envMapIntensity = amount;
      mat.envMap = null;
    }
    finishes.clear();
    subject = undefined;
    scene.environment = null;
  }

  function illuminate(renderer: THREE.WebGLRenderer, scene: THREE.Scene, model: BuiltSceneResult, preset: TimeOfDayLighting) {
    if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) return;
    if (!target || baked !== preset.preset) {
      const u = source.material.uniforms;
      u.zenith.value.set(preset.skyTop);
      u.horizon.value.set(preset.skyHorizon);
      u.sunDirection.value.fromArray(preset.sunPosition).normalize();
      u.sunTint.value.set(preset.sunColor);
      u.night.value = preset.nightFactor;
      u.ground.value.set(preset.hemiGround).multiplyScalar(0.52 - 0.41 * preset.nightFactor);
      u.radiance.value = 32 * preset.sunIntensity;
      generator ??= new T.PMREMGenerator(renderer);
      const next = generator.fromScene(studio, 0, 0.1, 300, { size: 128 });
      target?.dispose();
      target = next;
      baked = preset.preset;
    }
    scene.environment = target.texture;
    // Three substitutes scene.environmentIntensity for envMapIntensity on implicit maps.
    if (subject !== model) {
      subject = model;
      model.group.traverse((object) => {
        if (!(object instanceof T.Mesh)) return;
        for (const mat of [object.material].flat()) {
          if (mat instanceof T.MeshStandardMaterial && !mat.envMap && mat.envMapIntensity !== 1) {
            finishes.set(mat, mat.envMapIntensity);
          }
        }
      });
    }
    for (const [mat, amount] of finishes) {
      mat.envMap = scene.environment;
      mat.envMapIntensity = scene.environmentIntensity * amount;
    }
  }

  return {
    group,
    uniforms,
    stars,
    color: new T.Color(),
    illuminate,
    releaseEnvironment,
    dispose() {
      target?.dispose();
      generator?.dispose();
      source.material.dispose();
      dome.geometry.dispose();
      dome.material.dispose();
      field.dispose();
      stars.material.dispose();
    },
  };
}

interface LightingRig {
  sky: ReturnType<typeof createAtmosphericSkyDome>;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  fog: THREE.FogExp2;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
}

const lampIntensity = new WeakMap<THREE.Light, number>();

export function applyLightingTransition(
  { sky, sun, hemi, ambient, fog, renderer, scene }: LightingRig,
  model: BuiltSceneResult,
  preset: TimeOfDayLighting,
  blend: number,
) {
  const { uniforms, color, stars } = sky;
  const mix = (a: number, b: number) => a + (b - a) * blend;
  const tint = (from: THREE.Color, hex: string) => from.lerp(color.set(hex), blend);
  tint(uniforms.zenith.value, preset.skyTop);
  tint(uniforms.horizon.value, preset.skyHorizon);
  tint(sun.color, preset.sunColor);
  sun.position.lerp(uniforms.sunDirection.value.fromArray(preset.sunPosition), blend);
  uniforms.sunDirection.value.copy(sun.position).normalize();
  uniforms.sunTint.value.copy(sun.color);
  sun.intensity = mix(sun.intensity, preset.sunIntensity);
  tint(hemi.color, preset.hemiSky);
  tint(hemi.groundColor, preset.hemiGround);
  hemi.intensity = mix(hemi.intensity, preset.hemiIntensity);
  tint(ambient.color, preset.ambientColor);
  ambient.intensity = mix(ambient.intensity, preset.ambientIntensity);
  tint(fog.color, preset.fogColor);
  fog.density = mix(fog.density, preset.fogDensity);
  renderer.toneMappingExposure = mix(renderer.toneMappingExposure, preset.exposure);
  const night = mix(uniforms.night.value, preset.nightFactor);
  uniforms.night.value = night;
  stars.material.opacity = night ** 3 * 0.85;
  stars.visible = stars.material.opacity > 0.01;
  uniforms.ground.value.copy(hemi.groundColor).multiplyScalar(0.52 - 0.41 * night);
  scene.environmentIntensity = mix(scene.environmentIntensity, reflections[preset.preset]);
  sky.illuminate(renderer, scene, model, preset);
  for (const lamp of model.nightLights) {
    if (!lampIntensity.has(lamp)) lampIntensity.set(lamp, lamp.intensity || 4);
    lamp.intensity = lampIntensity.get(lamp)! * night * night;
  }
  for (const material of model.nightEmissiveMaterials) {
    material.emissiveIntensity = 0.08 + 3.2 * night * night;
  }
  renderer.shadowMap.needsUpdate = true;
  return night;
}
