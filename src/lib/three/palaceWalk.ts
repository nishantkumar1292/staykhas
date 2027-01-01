import * as T from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { buildRooms } from "./guestWings";
import { buildLakeCourt, buildMahe } from "./guestCourts";
import { buildSuite } from "./palaceSuite";
import { buildEstate } from "./palaceEstate";
import type { TimeOfDayPreset } from "@/types/stay";
import { buildTerrace } from "./poolTerrace";
import { createPoolWater } from "./poolWater";
import type { BuiltSceneResult } from "./types";

export async function loadPalaceWalk(
  renderer: T.WebGLRenderer,
  signal: AbortSignal,
  warm: (root: T.Object3D, camera: T.Camera, target: T.Scene) => Promise<void>,
  mahe = false,
) {
  const resources = new Set<{ dispose(): void }>();
  let disposed = false;
  async function read(name: string) {
    const response = await fetch(`/models/terrace/${name}`, { signal });
    if (!response.ok) throw new Error(`Terrace material unavailable (${response.status})`);
    return response;
  }
  async function tile(name: string) {
    const blob = await (await read(name)).blob();
    signal.throwIfAborted();
    const image = await createImageBitmap(blob, { imageOrientation: "flipY" });
    if (disposed || signal.aborted) {
      image.close();
      throw new DOMException("Cancelled", "AbortError");
    }
    const map = new T.Texture(image);
    resources.add(map);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    map.needsUpdate = true;
    map.addEventListener("dispose", () => image.close());
    return map;
  }
  const scene = new T.Scene();
  const group = new T.Group();
  const model: BuiltSceneResult = { group, waterMeshes: [], nightLights: [], nightEmissiveMaterials: [] };
  function dispose() {
    disposed = true;
    for (const resource of resources) resource.dispose();
    resources.clear();
    scene.clear();
    group.clear();
  }
  try {
    const [stone, normal, skyline, ghat, sky] = await Promise.all([
      tile("marble.jpg"),
      tile("marble-normal.jpg"),
      mahe ? undefined : tile("pichola.webp"),
      mahe ? undefined : tile("ghat.webp"),
      read("sunset.hdr").then((r) => r.arrayBuffer()),
    ]);
    signal.throwIfAborted();
    stone.colorSpace = T.SRGBColorSpace;
    for (const map of [skyline, ghat])
      if (map) {
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
      }
    const { data, width, height, type } = new HDRLoader().parse(sky);
    const env = new T.DataTexture(data, width, height, T.RGBAFormat, type);
    resources.add(env);
    env.mapping = T.EquirectangularReflectionMapping;
    env.colorSpace = T.LinearSRGBColorSpace;
    env.flipY = true;
    env.needsUpdate = true;
    env.minFilter = env.magFilter = T.LinearFilter;
    scene.background = env;
    scene.backgroundRotation.y = 1.59;
    scene.backgroundIntensity = 0.31;
    scene.environment = env;
    scene.environmentRotation.copy(scene.backgroundRotation);
    scene.environmentIntensity = mahe ? 0.16 : 0.1;
    scene.fog = new T.FogExp2(0xffe6ce, mahe ? 0.016 : 0.0084);
    const sun = new T.DirectionalLight(0xffc98f, 4.1);
    // One stable shadow projection per property. Moving the light in steps caused
    // seams and distant shadow edges to shimmer as the player crossed a cell.
    sun.castShadow = true;
    sun.shadow.autoUpdate = false;
    const r = mahe ? 23 : 67;
    sun.target.position.set(mahe ? 0 : 20, 3, mahe ? 0 : -25);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: 0.8 * r, bottom: -0.8 * r, near: 1, far: 210 });
    sun.shadow.camera.updateProjectionMatrix();
    const resolution = Math.min(
      renderer.capabilities.maxTextureSize,
      renderer.domElement.clientWidth < 740 || mahe ? 2048 : 4096,
    );
    sun.shadow.mapSize.set(resolution, resolution);
    sun.shadow.normalBias = mahe ? 0.013 : 0.024;
    sun.shadow.bias = -0.000075;
    sun.shadow.radius = 1.23;
    resources.add(sun);
    const fill = new T.HemisphereLight(0xe9efff, 0xffc49c, 1.13);
    scene.add(sun, sun.target, fill);
    // Yield between HDR decoding, geometry construction and shader preparation.
    const yieldForInput = async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
    };
    await yieldForInput();
    const kit = buildTerrace(scene, group, stone, normal, skyline, resources, mahe, ghat);
    await yieldForInput();
    if (mahe) buildMahe(kit);
    else {
      buildEstate(kit);
      await yieldForInput();
      buildLakeCourt(kit);
    }
    await yieldForInput();
    const interiors = mahe ? undefined : buildSuite(kit);
    await yieldForInput();
    const furnishings = buildRooms(kit, mahe);
    const water = createPoolWater(renderer, mahe);
    scene.add(water.mesh);
    resources.add(water);
    await yieldForInput();
    // A reflection uses linear colour and a different set of shader programs.
    // Start both compilations off the first interactive frame.
    async function prepare(root: T.Object3D, camera: T.Camera) {
      const target = renderer.getRenderTarget();
      let reflection;
      try {
        renderer.setRenderTarget(water.mesh.getRenderTarget());
        reflection = warm(root, camera, scene);
      } finally {
        renderer.setRenderTarget(target);
      }
      await reflection;
      if (!disposed) await warm(root, camera, scene);
    }
    await prepare(scene, new T.PerspectiveCamera());
    signal.throwIfAborted();
    const settings = {
      golden: [0xffc98f, 4.1, 1.13, 0.31, 11],
      dawn: [0xffbca4, 2.7, 1.18, 0.4, 6],
      noon: [0xfff2e2, 4.4, 1.55, 0.62, 24],
      twilight: [0xabbdfc, 0.75, 0.52, 0.056, 8],
    };
    let preset: TimeOfDayPreset | undefined;
    function update(t: number, quality: number, focus: T.Vector3, time: TimeOfDayPreset, overview = false) {
      if (interiors) {
        // Include all shadow casters when caching the light for a new time of day.
        const all = overview || time !== preset;
        kit.terrace.visible = all || focus.y >= 3.5 || (focus.z >= -30 && focus.x < 39);
        interiors.bedroom.visible = all || (focus.x > 28 && focus.z > -18);
        interiors.rooms.visible = all || (focus.x > 37 && focus.z > -18);
      }
      furnishings(focus);
      if (time !== preset) {
        const [color, power, ambient, sky, elevation] = settings[time];
        preset = time;
        sun.color.setHex(color);
        sun.intensity = power;
        fill.intensity = ambient;
        fill.color.setHex(time === "twilight" ? 0x95abff : 0xe9efff);
        scene.backgroundIntensity = sky;
        scene.fog!.color.setHex(time === "twilight" ? 0x897899 : 0xffe6ce);
        sun.position.set(21, elevation, 6).setLength(103).add(sun.target.position);
        sun.shadow.needsUpdate = renderer.shadowMap.needsUpdate = true;
      }
      (scene.fog as T.FogExp2).density = overview ? 0.004 : mahe ? 0.016 : 0.0084;
      water.update(t, quality, renderer.shadowMap.needsUpdate);
    }
    return { scene, model, update, prepare, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
