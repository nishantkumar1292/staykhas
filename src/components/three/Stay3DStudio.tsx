"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUp,
  Eye,
  EyeOff,
  Focus,
  Gamepad2,
  MapPin,
  Images,
  Maximize,
  Minimize,
  MoonStar,
  Mouse,
  Orbit,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Waves,
  X,
} from "lucide-react";
import type * as THREE from "three";
import type { CameraHotspot3D, CharacterId, StayProperty, TimeOfDayPreset, View3DMode } from "@/types/stay";
import type { BuiltSceneResult, MaterialLibrary } from "@/lib/three/types";
import { createMaterialLibrary } from "@/lib/three/materials";
import { applyLightingTransition, createAtmosphericSkyDome, TIME_OF_DAY_PRESETS } from "@/lib/three/lighting";
import { createSpatialDepthScene, spatialHome, viewpoints, type Viewpoint } from "@/lib/three/spatialDepthScene";
import { createCharacterExplorer, type AvatarSession, type WalkZone } from "@/lib/three/characterController";
import { ANIME_CHARACTERS } from "@/lib/three/animeCharacters";
import type { loadPalaceWalk } from "@/lib/three/palaceWalk";
import { lakeTour, maheTour, type PalaceStop } from "@/lib/three/palaceTour";
import { hasWalkthrough, maheStay } from "@/lib/three/walkthroughs";
import type { Stay3DStudioProps } from "./types";

type View = StayProperty["model3d"]["estateCamera"];
const times = ["dawn", "noon", "golden", "twilight"] as const;
const icons = { dawn: Sunrise, noon: Sun, golden: Sunset, twilight: MoonStar };
const modes = { spatial: "Illustrated 3D", explore: "Play 3D", estate: "360° Estate", suite: "360° Suite" };
const playKeys = new Set(["KeyA", "KeyD", "KeyW", "KeyS", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp",
  "ShiftLeft", "ShiftRight", "Space", "KeyE", "KeyV"]);
const home: View = { position: [0, 0, spatialHome], target: [0, 0, 0] };

function pavilion(T: typeof THREE, m: MaterialLibrary, mode: View3DMode): BuiltSceneResult {
  const group = new T.Group();
  const cube = new T.BoxGeometry();
  function block(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new T.Mesh(cube, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const suite = mode === "suite";
  const water = new T.Mesh(new T.CircleGeometry(155, 80), m.waterLake);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.32;
  water.receiveShadow = true;
  group.add(water);
  block(m.marbleCream, 0, -0.24, 0, 12, 0.6, 10);
  block(m.marbleWhite, 0, 0.1, 0, 11.6, 0.16, 9.6);
  for (let x = -5; x <= 5; x += 2.5) {
    for (const z of [-4, 4]) {
      if (suite && z > 0) continue;
      block(m.marbleWhite, x, 1.9, z, 0.23, 3.5, 0.23);
      block(m.brassGold, x, 3.45, z, 0.38, 0.16, 0.38);
      block(m.marbleCream, x, 0.38, z, 0.45, 0.4, 0.45);
    }
    if (x < 5) {
      block(m.brassGold, x + 1.25, 3.3, -4, 0.035, 0.6, 0.035);
      block(m.lanternGlow, x + 1.25, 2.8, -4, 0.22, 0.4, 0.22);
    }
  }
  if (suite) {
    block(m.teakWood, 0, 3.65, -4, 11, 0.25, 0.4);
    block(m.marbleEmerald, 0, 0.21, -1.25, 6, 0.05, 5.2);
    block(m.teakWood, 0, 0.47, -1.6, 3.8, 0.5, 3.8);
    block(m.linenIvory, 0, 0.94, -1.6, 3.65, 0.45, 3.7);
    block(m.velvetCrimson, 0, 1.19, -0.4, 3.7, 0.06, 0.68);
    for (const x of [-0.9, 0.9]) block(m.linenIvory, x, 1.3, -2.8, 1.5, 0.32, 0.8);
  } else {
    block(m.marbleCream, 0, 3.75, 0, 11.6, 0.3, 9.4);
    block(m.brassGold, 0, 3.95, 0, 11.2, 0.1, 9.1);
    for (const x of [-4, 0, 4]) {
      const dome = new T.Mesh(
        new T.SphereGeometry(x ? 1.2 : 2.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        m.marbleWhite,
      );
      dome.position.set(x, 4, 0);
      dome.castShadow = true;
      group.add(dome);
      block(m.brassGold, x, x ? 5.3 : 6.4, 0, 0.09, 0.6, 0.09);
    }
    group.scale.setScalar(1.85);
    water.scale.setScalar(1 / 1.85);
  }
  const lamp = new T.PointLight(0xffad59, 22, 12);
  lamp.position.set(0, 2.8, -2);
  group.add(lamp);
  return { group, nightLights: [lamp], nightEmissiveMaterials: [m.lanternGlow], waterMeshes: [water] };
}

// Builders can clone materials while retaining the library's shared maps.
function releaseModel(model: BuiltSceneResult, library: MaterialLibrary) {
  const shared = new Set<THREE.Material | THREE.Texture>();
  for (const material of Object.values(library)) {
    if (typeof material === "function") continue;
    shared.add(material);
    for (const value of Object.values(material)) {
      if ((value as THREE.Texture)?.isTexture) shared.add(value as THREE.Texture);
    }
  }
  const resources = new Set<{ dispose(): void }>();
  const materials = new Set<THREE.Material>(model.nightEmissiveMaterials);
  model.group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) resources.add(mesh.geometry);
    if (mesh.material) {
      for (const mat of [mesh.material].flat()) materials.add(mat);
    }
    if ("dispose" in object && typeof object.dispose === "function") {
      resources.add(object as THREE.InstancedMesh);
    }
  });
  for (const mat of materials) {
    if (shared.has(mat)) continue;
    resources.add(mat);
    for (const value of Object.values(mat)) {
      if (value?.isTexture && !shared.has(value)) resources.add(value);
    }
  }
  model.group.removeFromParent();
  for (const resource of resources) resource.dispose();
}

async function createCinema(
  T: typeof THREE,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
) {
  const [{ EffectComposer }, { RenderPass }, { ShaderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
    import("three/examples/jsm/postprocessing/EffectComposer.js"),
    import("three/examples/jsm/postprocessing/RenderPass.js"),
    import("three/examples/jsm/postprocessing/ShaderPass.js"),
    import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
    import("three/examples/jsm/postprocessing/OutputPass.js"),
  ]);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const supported = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: renderer.capabilities.isWebGL2 && supported.includes(4) ? 4 : 0,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(1);
  // Only the geometry pass needs MSAA and depth. AO and Output each swap the buffers once.
  composer.writeBuffer.samples = 0;
  composer.writeBuffer.depthBuffer = false;
  composer.readBuffer.depthTexture = new T.DepthTexture(1, 1);
  const ao = new ShaderPass(new T.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null }, depthMap: { value: composer.readBuffer.depthTexture },
      near: { value: camera.near }, far: { value: camera.far },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      #include <packing>
      uniform sampler2D tDiffuse, depthMap;
      uniform float near, far;
      varying vec2 coord;
      float distanceAt(vec2 uv) {
        return -perspectiveDepthToViewZ(texture2D(depthMap, uv).x, near, far);
      }
      float occlusion(vec2 offset, float center) {
        float gap = (center - distanceAt(coord + offset)) / (.04 * center);
        return clamp(gap * 5., -1., 1.) * (1. - smoothstep(.25, 1., abs(gap)));
      }
      void main() {
        float z = distanceAt(coord);
        vec2 size = vec2(textureSize(depthMap, 0));
        vec2 tap = vec2(1., 0.);
        float shade = 0.;
        for (int i = 0; i < 4; i++) {
          vec2 d = tap * size.y / size * (.003 + float(i) * .002);
          shade += max(0., occlusion(d, z) + occlusion(-d, z) - .045);
          tap = mat2(.7071, .7071, -.7071, .7071) * tap;
        }
        vec4 base = texture2D(tDiffuse, coord);
        gl_FragColor = vec4(base.rgb * (1. - min(.21, shade * .053)), base.a);
      }`,
  }));
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.28, 0.42, 0.88);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ao);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    target: composer.readBuffer,
    resize(qualityStep: number) {
      const { width, height } = renderer.domElement;
      composer.setSize(width, height);
      bloom.enabled = qualityStep < 2;
      if (qualityStep === 1) bloom.setSize(width / 2, height / 2);
    },
    render(dt: number) {
      composer.render(dt);
    },
    dispose() {
      for (const pass of composer.passes) pass.dispose();
      bloom.materialHighPassFilter.dispose();
      composer.dispose();
    },
  };
}

interface StudioEngine {
  select(key: Viewpoint): void;
  changeMode(mode: View3DMode, zone: WalkZone, character: CharacterId, stop?: PalaceStop): void;
  view(view: View): void;
  light(time: TimeOfDayPreset): void;
  orbit(enabled: boolean): void;
}

function Studio({ stay, initialMode = "spatial", variant = "inline", onClose, className, paused }: Stay3DStudioProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StudioEngine | null>(null);
  const explorer = useRef<ReturnType<typeof createCharacterExplorer> | null>(null);
  const { model3d: spec, photos } = stay;
  const entryMode = spec.photoOnly ? "spatial" : initialMode === "pool" || initialMode === "suite-walk" ? "explore" : initialMode;
  const entryStop = initialMode === "pool" ? "pool" : initialMode === "suite-walk" ? "suite" : "jetty";
  const [mode, setMode] = useState<View3DMode>(entryMode);
  const [place, setPlace] = useState<PalaceStop>(entryStop);
  const playing = mode === "explore";
  const [zone, setZone] = useState<WalkZone>(entryStop === "suite" ? "suite" : "estate");
  const [palaceStatus, setPalaceStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const palaceReady = palaceStatus === "ready";
  const inPalace = palaceReady && playing;
  const [hideTools, setHideTools] = useState(false);
  const isPalace = hasWalkthrough(stay.slug);
  const mahe = stay.slug === maheStay;
  const tour = mahe ? maheTour : lakeTour;
  const { locate: palaceLocation, stops: palaceStops, views: palaceViews, hotspots: palaceViewsByRoom } = tour;
  const [firstPerson, setFirstPerson] = useState(false);
  const togglePerspective = useCallback(() => {
    setFirstPerson(current => !current);
  }, []);
  useEffect(() => {
    explorer.current?.setFirstPerson(firstPerson && inPalace);
    if (!inPalace) setFirstPerson(false);
  }, [firstPerson, inPalace]);
  const firstTraveler: CharacterId = isPalace ? "ren" : "aarav";
  const [character, setCharacter] = useState<CharacterId>(firstTraveler);
  const [streaming, setStreaming] = useState(false);
  const [locked, setLocked] = useState(false);
  const [lockFailed, setLockFailed] = useState(false);
  const [nearby, setNearby] = useState<CameraHotspot3D>();
  const [discovery, setDiscovery] = useState<CameraHotspot3D>();
  const [mapOpen, setMapOpen] = useState(false);
  const [vantage, setVantage] = useState<Viewpoint>("hero");
  const [photoStatus, setPhotoStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [time, setTime] = useState(spec.defaultTimeOfDay);
  const [orbit, setOrbit] = useState(false);
  const [active, setActive] = useState<string>();
  const [drawer, setDrawer] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [photo, setPhoto] = useState<number>();
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const modal = variant === "modal";
  const hotspots = (palaceReady ? palaceViewsByRoom : spec.hotspots).filter((spot) => spot.mode === (playing ? zone : mode));
  const landmarkPhoto = discovery && photos[discovery.referenceImageIndex ?? (zone === "suite" ? 2 : 0)];
  const nextSpot = discovery && hotspots.length > 1 ? hotspots[(hotspots.indexOf(discovery) + 1) % hotspots.length] : undefined;
  const selected = hotspots.find((spot) => spot.id === active);
  const reference = photo === undefined ? undefined : photos[photo];
  const clearView = inPalace && hideTools && !reference;

  const inspect = useCallback(() => {
    const player = explorer.current;
    if (!player?.nearbyHotspot) return;
    if (document.pointerLockElement === canvas.current) document.exitPointerLock();
    player.clearInput();
    setDiscovery(player.nearbyHotspot);
  }, []);

  useEffect(() => {
    const host = root.current!;
    const surface = canvas.current!;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    let visible = modal;
    let initialized = false;
    let schedule: (() => void) | undefined;

    async function start() {
      const [T, { OrbitControls }, { getPropertySceneBuilder }, { upgradeWaterMeshes }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/controls/OrbitControls.js"),
        import("@/lib/three/models"),
        import("@/lib/three/waterShader"),
      ]);
      if (cancelled) return;
      const renderer = new T.WebGLRenderer({
        canvas: surface,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(42, 1, isPalace ? .128 : .06, 320);
      const controls = new OrbitControls(camera, surface);
      controls.enableDamping = true;
      controls.dampingFactor = 0.09;
      controls.screenSpacePanning = false;
      controls.minPolarAngle = 0.12;
      controls.autoRotateSpeed = 0.52;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      let library: MaterialLibrary | undefined;
      const builder = getPropertySceneBuilder(spec.builderId);
      const sky = createAtmosphericSkyDome(T);
      const sun = new T.DirectionalLight();
      sun.castShadow = true;
      const resolution = window.matchMedia("(max-width: 768px)").matches ? 1024 : 2048;
      sun.shadow.mapSize.set(resolution, resolution);
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.035;
      const hemi = new T.HemisphereLight();
      const ambient = new T.AmbientLight();
      const fog = new T.FogExp2(0xffffff);
      const rig = { sky, sun, hemi, ambient, fog, renderer, scene };
      scene.fog = fog;
      scene.add(sky.group, sun, hemi, ambient);

      let model: BuiltSceneResult | undefined;
      let palace: Awaited<ReturnType<typeof loadPalaceWalk>> | undefined;
      let palaceRequest: AbortController | undefined;
      let destination: PalaceStop = entryStop;
      let palaceMode: View3DMode = entryMode;
      let traveler = firstTraveler;
      let currentPlace: PalaceStop | undefined;
      const compiling = new Set<Promise<unknown>>();
      async function warm(root: THREE.Object3D, view: THREE.Camera, target: THREE.Scene) {
        const work = renderer.compileAsync(root, view, target);
        compiling.add(work);
        try { await work; } finally { compiling.delete(work); }
      }
      let water: ReturnType<typeof upgradeWaterMeshes> | undefined;
      let cinema: Awaited<ReturnType<typeof createCinema>> | undefined;
      const avatars: AvatarSession = {
        cache: new Map(),
        renderer,
        loading: setStreaming,
        prepare(root: THREE.Object3D) {
          if (palace) return palace.prepare(root, camera);
          const target = renderer.getRenderTarget();
          try {
            if (cinema && qualityStep < 3) renderer.setRenderTarget(cinema.target);
            if (root === scene) renderer.compile(scene, camera);
            else return warm(root, camera, scene);
          } finally {
            renderer.setRenderTarget(target);
          }
        },
      };
      let loadingCinema = false;
      let cinemaFailed = false;
      let spatialMode = false;
      let drift = false;
      let driftStart = 0;
      const driftOrigin = new T.Spherical();
      const driftAngle = new T.Spherical();
      const photoCamera = new T.PerspectiveCamera();
      let preset = TIME_OF_DAY_PRESETS[spec.defaultTimeOfDay];
      let night = preset.nightFactor;
      let transition = 0;
      let flight: ((dt: number) => void) | undefined;
      let elapsed = 0;
      let previous = 0;
      let nextFrame = 0;
      let frame = 0;
      let qualityStep = 0, averageMs = 1000 / 60, slowTime = 0;
      let lastShadow = 0, lastReflection = 0;
      let dirty = true;
      const invalidate = () => {
        dirty = true;
      };
      const spatial = createSpatialDepthScene(
        T, stay.slug, renderer.capabilities.getMaxAnisotropy(), invalidate, setPhotoStatus,
      );

      function orbit(enabled: boolean) {
        controls.autoRotate = enabled && !spatialMode;
        drift = enabled && spatialMode;
        if (drift) {
          driftStart = elapsed;
          driftOrigin.setFromVector3(camera.position);
        }
        setOrbit(enabled);
        if (enabled) flight = undefined;
      }

      function interrupt() {
        flight = undefined;
        orbit(false);
        setActive(undefined);
      }

      function view(destination: View, instant = false) {
        orbit(false);
        // Drain residual drag inertia before taking control of the camera.
        controls.enableDamping = false;
        controls.update();
        controls.enableDamping = true;
        const start = controls.target.clone();
        const end = new T.Vector3(...destination.target);
        const from = new T.Spherical().setFromVector3(camera.position.clone().sub(start));
        const to = new T.Spherical().setFromVector3(new T.Vector3(...destination.position).sub(end));
        const arc = T.MathUtils.euclideanModulo(to.theta - from.theta + Math.PI, Math.PI * 2) - Math.PI;
        const offset = new T.Spherical();
        let progress = instant || reduced.matches || (palace && palaceMode === "suite") ? 1 : 0;
        flight = (dt) => {
          progress = Math.min(1, progress + dt / 0.9);
          const t = progress < 0.5 ? 4 * progress ** 3 : 1 - 4 * (1 - progress) ** 3;
          controls.target.lerpVectors(start, end, t);
          controls.cursor.copy(controls.target);
          offset.set(
            T.MathUtils.lerp(from.radius, to.radius, t),
            T.MathUtils.lerp(from.phi, to.phi, t),
            from.theta + arc * t,
          );
          camera.position.setFromSpherical(offset).add(controls.target);
          if (progress === 1) flight = undefined;
        };
        flight(0);
      }

      function releaseArchitecture() {
        palaceRequest?.abort();
        palaceRequest = undefined;
        if (document.pointerLockElement === surface) document.exitPointerLock();
        explorer.current?.dispose();
        explorer.current = null;
        palace?.dispose();
        palace = undefined;
        if (!model || !library) return;
        sky.releaseEnvironment(scene);
        water?.dispose();
        water = undefined;
        releaseModel(model, library);
        model = undefined;
      }

      function disableCinema(error: unknown) {
        if (cancelled) return;
        console.warn("Rendering the studio without post-processing", error);
        cinemaFailed = true;
        renderer.setRenderTarget(null);
        renderer.autoClear = true;
        cinema?.dispose();
        cinema = undefined;
        invalidate();
      }

      function enableCinema() {
        if (cinema || loadingCinema || cinemaFailed ||
            (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float"))) return;
        loadingCinema = true;
        void createCinema(T, renderer, scene, camera).then((effects) => {
          if (cancelled || spatialMode || palace) return effects.dispose();
          cinema = effects;
          cinema.resize(qualityStep);
          if (explorer.current) avatars.prepare(scene);
          invalidate();
        }).catch(disableCinema).finally(() => { loadingCinema = false; });
      }

      function standardMode(next: View3DMode, zone: WalkZone, character: CharacterId) {
        setPalaceStatus("idle");
        setHideTools(false);
        const initial = !model || !!explorer.current;
        const play = next === "explore";
        if (!play) qualityStep = 0;
        averageMs = 1000 / 60;
        slowTime = 0;
        interrupt();
        controls.enabled = !play;
        setNearby(undefined);
        setDiscovery(undefined);
        setMapOpen(false);
        releaseArchitecture();
        spatialMode = next === "spatial";
        transition = 0;
        controls.enablePan = !spatialMode;
        controls.rotateSpeed = spatialMode ? 0.26 : 1;
        controls.zoomSpeed = spatialMode ? 0.64 : 1;
        controls.minAzimuthAngle = spatialMode ? -T.MathUtils.degToRad(22) : -Infinity;
        controls.maxAzimuthAngle = -controls.minAzimuthAngle;
        controls.minPolarAngle = spatialMode ? T.MathUtils.degToRad(76) : 0.12;
        if (spatialMode) {
          cinema?.dispose();
          cinema = undefined;
          controls.maxPolarAngle = T.MathUtils.degToRad(104);
          controls.minDistance = 10 / 1.35;
          controls.maxDistance = 10 / 0.78;
          controls.maxTargetRadius = 0;
          view(home, true);
          photoCamera.position.copy(camera.position);
          spatial.light(preset.preset, 1);
          void spatial.select("hero", true);
        } else {
          enableCinema();
          library ??= createMaterialLibrary(T);
          const scope = play ? zone : next;
          const suite = scope === "suite";
          const build = suite ? builder?.buildSuite : builder?.buildEstate;
          model = build?.(T, library) ?? pavilion(T, library, scope);
          water = upgradeWaterMeshes(T, model.waterMeshes, sky.uniforms);
          if (suite) model.group.add(spatial.panorama(sky.uniforms));
          scene.add(model.group);
          const span = suite ? 12 : 34;
          Object.assign(sun.shadow.camera, {
            left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 115,
          });
          sun.shadow.camera.updateProjectionMatrix();
          controls.minDistance = suite ? 2.4 : 6;
          controls.maxDistance = suite ? 25 : 78;
          controls.maxTargetRadius = suite ? 3 : 8;
          controls.maxPolarAngle = suite ? 1.61 : 1.66;
          if (play) {
            explorer.current = createCharacterExplorer(T, scene, camera, model, spec, zone, character, setNearby, avatars);
            surface.focus({ preventScroll: true });
          } else view(suite ? spec.suiteCamera : spec.estateCamera, initial);
          night = applyLightingTransition(rig, model, preset, 1);
          // Queue all programs together before the first draw blocks on any one shader.
          if (play) avatars.prepare(scene);
        }
        resize();
      }

      function palaceFailed(error: unknown) {
        console.warn("Palace unavailable", error);
        setPhoto(undefined);
        if (mahe) {
          setMode("spatial");
          standardMode("spatial", "estate", traveler);
        } else standardMode(palaceMode, destination === "suite" ? "suite" : "estate", explorer.current?.character ?? traveler);
        setPalaceStatus("failed");
        setStatus("ready");
      }

      function changeMode(next: View3DMode, zone: WalkZone, character: CharacterId, stop?: PalaceStop) {
        if (!isPalace || next === "spatial") return standardMode(next, zone, character);
        palaceMode = next;
        traveler = character;
        destination = stop ?? (zone === "suite" ? "suite" : "jetty");
        if (palace) showPalace();
        else if (!palaceRequest) void loadPalace();
      }

      function showPalace() {
        if (!palace) return;
        interrupt();
        spatialMode = false;
        transition = slowTime = 0;
        night = preset.nightFactor;
        renderer.toneMappingExposure = 1;
        renderer.shadowMap.needsUpdate = true;
        setNearby(undefined);
        setDiscovery(undefined);
        setMapOpen(false);
        setHideTools(false);
        setPalaceStatus("ready");
        setStatus("ready");
        controls.enabled = palaceMode !== "explore";
        if (palaceMode === "explore") {
          explorer.current ??= createCharacterExplorer(T, palace.scene, camera, palace.model, spec, "palace", traveler, setNearby, avatars);
          explorer.current.visit(palaceStops[destination]);
          currentPlace = undefined;
          surface.focus({ preventScroll: true });
        } else {
          if (document.pointerLockElement === surface) document.exitPointerLock();
          explorer.current?.dispose();
          explorer.current = null;
          setStreaming(false);
          const suite = palaceMode === "suite";
          Object.assign(controls, {
            enablePan: !suite, rotateSpeed: .78, zoomSpeed: .93, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity,
            minPolarAngle: suite ? 1.12 : .14, maxPolarAngle: suite ? 1.69 : 1.55,
            minDistance: suite ? 1.1 : 6, maxDistance: suite ? 8.7 : mahe ? 60 : 170, maxTargetRadius: suite ? 0 : mahe ? 12 : 46,
          });
          view(suite ? palaceViews.suite : palaceViews.estate, true);
        }
        resize();
      }

      async function loadPalace() {
        const request = palaceRequest = new AbortController();
        setPalaceStatus("loading");
        const timer = window.setTimeout(() => {
          request.abort();
          palaceRequest = undefined;
          palaceFailed("Request timed out");
        }, 25000);
        request.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
        try {
          const { loadPalaceWalk } = await import("@/lib/three/palaceWalk");
          if (request.signal.aborted) return;
          const walk = await loadPalaceWalk(renderer, request.signal, warm, mahe);
          if (request.signal.aborted) return walk.dispose();
          palaceRequest = undefined;
          releaseArchitecture();
          cinema?.dispose();
          cinema = undefined;
          palace = walk;
          qualityStep = 0;
          averageMs = 1000 / 60;
          showPalace();
        } catch (error) {
          if (request.signal.aborted) return;
          palaceRequest = undefined;
          request.abort();
          palaceFailed(error);
        } finally {
          clearTimeout(timer);
        }
      }

      function resize() {
        const { clientWidth: w, clientHeight: h } = host;
        if (!w || !h) return;
        camera.aspect = w / h;
        const fov = explorer.current ? 51 : 42;
        if (palace && palaceMode === "estate") {
          // Preserve enough horizontal field of view for both wings in portrait.
          camera.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(.57 / camera.aspect)), 46, 101);
        } else if (palace) camera.fov = camera.aspect < 1 ? 64 : explorer.current ? 55 : 49;
        else camera.fov = T.MathUtils.clamp(fov / Math.min(1, camera.aspect), fov, 76);
        camera.updateProjectionMatrix();
        spatial.resize(camera.aspect);
        const budget = palace ? [4200000, 3200000, 2350000, 1800000][qualityStep] : spatialMode ? 4000000 : explorer.current ? 1440000 : 2200000;
        const cap = qualityStep === 0 ? 2 : qualityStep === 1 ? 1.35 : 1;
        const density = palace && qualityStep === 0 ? Math.max(1.35, window.devicePixelRatio) : window.devicePixelRatio;
        const pixelRatio = Math.min(density, cap, Math.sqrt(budget / (w * h)));
        renderer.setDrawingBufferSize(w, h, pixelRatio);
        cinema?.resize(qualityStep);
        invalidate();
      }

      function keydown(event: KeyboardEvent) {
        if (!visible || host.inert || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
        if (
          !host.matches(":focus-within, :hover") ||
          (event.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable=true]")
        )
          return;
        if (explorer.current) {
          if (event.code === "KeyV" && !palace) return;
          if (!playKeys.has(event.code) || host.dataset.inspecting === "true") return;
          event.preventDefault();
          if (event.code === "Space") {
            if (!event.repeat) explorer.current.triggerJump();
          } else if (event.code === "KeyV") {
            if (!event.repeat) togglePerspective();
          } else if (event.code === "KeyE") {
            if (!event.repeat) inspect();
          } else explorer.current.setKey(event.code, true);
          return;
        }
        const key = event.key.toLowerCase();
        if (!["a", "s", "d", "w", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) return;
        event.preventDefault();
        interrupt();
        const delta = key === "a" || key === "w" || key === "arrowleft" || key === "arrowup" ? -1 : 1;
        const offset = camera.position.clone().sub(controls.target);
        if (spatialMode || key.startsWith("arrow")) {
          const angle = new T.Spherical().setFromVector3(offset);
          if (key === "arrowleft" || key === "arrowright" || key === "a" || key === "d") angle.theta += delta * 0.055;
          else angle.phi += delta * 0.04;
          camera.position.setFromSpherical(angle).add(controls.target);
        } else {
          const pan = new T.Vector3().setFromMatrixColumn(camera.matrix, key === "a" || key === "d" ? 0 : 2);
          pan.y = 0;
          pan.normalize().multiplyScalar(delta * offset.length() * 0.025);
          controls.target.add(pan);
          camera.position.add(pan);
        }
        controls.update();
      }

      function keyup(event: KeyboardEvent) {
        explorer.current?.setKey(event.code, false);
      }

      let drag: { id: number; x: number; y: number } | undefined;
      function resetInput() {
        drag = undefined;
        explorer.current?.clearInput();
      }
      function lockChange() {
        resetInput();
        const active = document.pointerLockElement === surface;
        if (active && !explorer.current) document.exitPointerLock();
        setLocked(active && !!explorer.current);
      }
      function lockError() {
        if (explorer.current) setLockFailed(true);
      }
      function look(event: MouseEvent) {
        if (document.pointerLockElement === surface) explorer.current?.rotateCamera(event.movementX, event.movementY);
      }
      function grab(event: globalThis.PointerEvent) {
        if (!explorer.current || document.pointerLockElement || drag || event.button !== 0) return;
        surface.focus({ preventScroll: true });
        surface.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }
      function pan(event: globalThis.PointerEvent) {
        if (drag?.id !== event.pointerId || !surface.hasPointerCapture(event.pointerId)) return;
        explorer.current?.rotateCamera(event.clientX - drag.x, event.clientY - drag.y);
        drag.x = event.clientX;
        drag.y = event.clientY;
      }
      function drop(event: globalThis.PointerEvent) {
        if (event.pointerId === drag?.id) drag = undefined;
      }
      function wheel(event: WheelEvent) {
        if (!explorer.current || event.ctrlKey) return;
        event.preventDefault();
        explorer.current.zoom(event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1));
      }

      function adaptQuality(dt: number) {
        if (!dt || qualityStep === 3) return;
        averageMs = T.MathUtils.damp(averageMs, dt * 1000, 3, dt);
        slowTime = averageMs > 21 ? slowTime + dt : 0;
        if (slowTime < 1.5) return;
        qualityStep++;
        averageMs = 1000 / 60;
        slowTime = 0;
        resize();
      }

      function render(now: number) {
        const comparing = host.inert || (palace && host.dataset.inspecting === "true");
        if (comparing || now + 1 < nextFrame) {
          if (comparing) previous = nextFrame = 0;
          frame = requestAnimationFrame(render);
          return;
        }
        // Keep high-refresh displays from rendering duplicate 120 Hz passes.
        if (now - nextFrame > 1000 / 60) nextFrame = now;
        nextFrame += 1000 / 60;
        const step = previous ? (now - previous) / 1000 : 0;
        const dt = Math.min(0.1, step);
        previous = now;
        elapsed += dt;
        if (transition > 0 && !palace) {
          transition = Math.max(0, transition - step);
          const blend = transition ? 1 - Math.exp(-6 * step) : 1;
          if (model) night = applyLightingTransition(rig, model, preset, blend);
          else spatial.light(preset.preset, blend);
          invalidate();
        }
        flight?.(step);
        if (drift) {
          const phase = elapsed - driftStart;
          driftAngle.copy(driftOrigin);
          driftAngle.theta += 0.14 * Math.sin(phase * 0.37);
          driftAngle.phi += 0.05 * Math.sin(phase * 0.53);
          camera.position.setFromSpherical(driftAngle);
        }
        if (explorer.current) {
          adaptQuality(dt);
          explorer.current.update(dt, elapsed, night);
          if (!palace && explorer.current.moving && now - lastShadow >= (qualityStep ? 100 : 48)) {
            renderer.shadowMap.needsUpdate = true;
            lastShadow = now;
          }
          invalidate();
        } else controls.update(dt);
        if (palace) {
          try {
            const player = explorer.current;
            if (player) {
              const { x, z, y } = player.position;
              const location = palaceLocation(x, z, y);
              if (location !== currentPlace) {
                currentPlace = location;
                setPlace(location);
                setZone(location.startsWith("room-") || ["suite","salon","bath","balcony"].includes(location) ? "suite" : "estate");
              }
            } else {
              adaptQuality(dt);
              if (palaceMode === "suite" && mahe) {
                camera.position.x = T.MathUtils.clamp(camera.position.x, -14.72, -7.88);
                camera.position.y = T.MathUtils.clamp(camera.position.y, 4.34, 6.49);
                camera.position.z = T.MathUtils.clamp(camera.position.z, -1.98, 1.98);
                camera.lookAt(controls.target);
              } else if (palaceMode === "suite") {
                // Keep the orbit inside the room when it reaches a wall or ceiling.
                const z = controls.target.z;
                camera.position.x = T.MathUtils.clamp(camera.position.x, 39.75, 56.28);
                camera.position.y = T.MathUtils.clamp(camera.position.y, .58, 3.13);
                const [back, front] = z > 7.8 ? [8.36, 13.85] : z < -7.8 ? [-13.85, -8.34] : [-7.2, 7.2];
                camera.position.z = T.MathUtils.clamp(camera.position.z, back, front);
                camera.lookAt(controls.target);
              }
            }
            palace.update(reduced.matches ? 0 : elapsed, qualityStep, player?.position ?? controls.target, preset.preset, palaceMode === "estate");
            renderer.render(palace.scene, camera);
          } catch (error) {
            palaceFailed(error);
          }
        } else if (spatialMode) {
          const eye = photoCamera.position;
          if (eye.distanceToSquared(camera.position) > 1e-8) {
            eye.lerp(camera.position, reduced.matches ? 1 : 1 - Math.exp(-18 * dt));
            invalidate();
          }
          spatial.update(elapsed, dt, reduced.matches);
          if (dirty) renderer.render(spatial.scene, photoCamera);
        } else if (model) {
          if (!explorer.current && camera.position.y < 0.35) {
            camera.position.y = 0.35;
            camera.lookAt(controls.target);
          }
          sky.group.position.copy(camera.position);
          if (!reduced.matches && (model.waterMeshes.length || model.update)) {
            if (water) water.elapsed.value = elapsed;
            model.update?.(elapsed, dt, night);
            invalidate();
          }
          if (dirty || renderer.shadowMap.needsUpdate) {
            if (!explorer.current || (!loadingCinema && now - lastReflection >= 50 * qualityStep)) {
              water?.reflect(renderer, scene, camera, sky.group);
              lastReflection = now;
            }
            try {
              if (qualityStep < 3) cinema?.render(dt);
            } catch (error) {
              disableCinema(error);
            }
            if (!cinema || qualityStep === 3) renderer.render(scene, camera);
          }
        }
        dirty = false;
        frame = requestAnimationFrame(render);
      }

      schedule = () => {
        cancelAnimationFrame(frame);
        if (!visible || document.hidden) {
          resetInput();
          if (document.pointerLockElement === surface) document.exitPointerLock();
        }
        previous = nextFrame = slowTime = 0;
        averageMs = 1000 / 60;
        invalidate();
        if (visible && !document.hidden) frame = requestAnimationFrame(render);
      };
      const observer = new ResizeObserver(resize);
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      window.addEventListener("keydown", keydown, options);
      window.addEventListener("keyup", keyup, options);
      window.addEventListener("blur", resetInput, options);
      document.addEventListener("pointerlockchange", lockChange, options);
      document.addEventListener("pointerlockerror", lockError, options);
      document.addEventListener("mousemove", look, options);
      surface.addEventListener("pointerdown", grab, options);
      surface.addEventListener("pointermove", pan, options);
      surface.addEventListener("lostpointercapture", drop, options);
      surface.addEventListener("wheel", wheel, { ...options, passive: false });
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        listeners.abort();
        controls.removeEventListener("start", interrupt);
        controls.removeEventListener("change", invalidate);
        controls.dispose();
        releaseArchitecture();
        for (const avatar of avatars.cache.values()) avatar.dispose();
        avatars.cache.clear();
        cinema?.dispose();
        spatial.dispose();
        library?.dispose();
        sky.dispose();
        sun.dispose();
        // Three polls renderer material properties until parallel compilation finishes.
        void Promise.allSettled(compiling).then(() => {
          renderer.dispose();
          if (!surface.isConnected) renderer.forceContextLoss();
        });
        engine.current = null;
      };
      changeMode(entryMode, entryStop === "suite" ? "suite" : "estate", firstTraveler, entryStop);
      if (!palaceRequest) setStatus("ready");
      observer.observe(host);
      controls.addEventListener("start", interrupt);
      controls.addEventListener("change", invalidate);
      engine.current = {
        changeMode,
        select(key) {
          view(home);
          void spatial.select(key, reduced.matches);
        },
        view,
        orbit,
        light(time) {
          preset = TIME_OF_DAY_PRESETS[time];
          transition = reduced.matches ? Number.EPSILON : 1.1;
        },
      };
      schedule();
    }

    function visibility() {
      if (visible && !document.hidden && !initialized) {
        initialized = true;
        start().catch((error) => {
          if (cancelled) return;
          console.error("Could not load the architectural studio", error);
          cleanup?.();
          cleanup = undefined;
          schedule = undefined;
          setStatus("unavailable");
        });
      }
      schedule?.();
    }
    const intersection =
      !modal && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            visibility();
          })
        : undefined;
    if (intersection) intersection.observe(surface);
    else visible = true;
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      cancelled = true;
      intersection?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      cleanup?.();
    };
  }, [spec, stay.slug, entryMode, entryStop, firstTraveler, modal, inspect, isPalace, mahe, palaceLocation, palaceStops, palaceViews, togglePerspective]);

  useEffect(() => {
    if (!modal && !expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [modal, expanded]);

  useEffect(() => {
    if (modal) return;
    function sync() {
      setExpanded(document.fullscreenElement === root.current);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || document.pointerLockElement) return;
      setExpanded(false);
    }
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, [modal]);

  async function fullscreen() {
    if (document.fullscreenElement === root.current) await document.exitFullscreen();
    else if (expanded) setExpanded(false);
    else {
      try {
        await root.current!.requestFullscreen();
      } catch {
        setExpanded(true);
      }
    }
  }

  function chooseTime(next: TimeOfDayPreset) {
    if (next === time) return;
    setTime(next);
    engine.current?.light(next);
  }

  function scrub(event: PointerEvent<HTMLDivElement>) {
    const bar = event.currentTarget;
    if (!bar.hasPointerCapture(event.pointerId)) return;
    const { left, width } = bar.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) * times.length) / width);
    chooseTime(times[Math.max(0, Math.min(times.length - 1, index))]);
  }

  function switchTo(next: View3DMode) {
    if (next === mode) return;
    const fromSuite = mode === "suite" || (mode === "spatial" && vantage === "suite");
    const fromPool = mode === "spatial" && vantage === (mahe ? "hero" : "courtyard");
    const startAt = fromSuite ? "suite" : fromPool ? "pool" : "jetty";
    if (next === "explore" && isPalace) setPlace(startAt);
    engine.current?.changeMode(next, zone, character, startAt);
    setDrawer(false);
    setActive(undefined);
    setMode(next);
    setVantage("hero");
    setPhoto(undefined);
  }

  async function toggleLock() {
    const surface = canvas.current!;
    if (document.pointerLockElement === surface) return document.exitPointerLock();
    surface.focus({ preventScroll: true });
    try {
      setLockFailed(false);
      await surface.requestPointerLock();
    } catch {
      setLockFailed(true);
    }
  }

  function dismiss() {
    setPhoto(undefined);
    setDiscovery(undefined);
    setMapOpen(false);
    canvas.current?.focus({ preventScroll: true });
  }
  function visitPalace(stop: PalaceStop) {
    dismiss();
    setPlace(stop);
    engine.current?.changeMode("explore", zone, character, stop);
  }
  function travel(spot: CameraHotspot3D) {
    explorer.current?.visit(spot);
    dismiss();
  }

  function steer(event: PointerEvent<HTMLDivElement>) {
    const pad = event.currentTarget;
    if (!pad.hasPointerCapture(event.pointerId)) return;
    const { left, top, width } = pad.getBoundingClientRect();
    const x = event.clientX - left - width / 2, y = event.clientY - top - width / 2;
    const length = Math.max(width / 3, Math.hypot(x, y));
    pad.style.setProperty("--x", `${x / length * 32}%`);
    pad.style.setProperty("--y", `${y / length * 32}%`);
    explorer.current?.setVirtualMove(x / length, y / length);
  }

  const ready = status === "ready";
  const spatial = mode === "spatial";
  const suite = mode === "suite" || (spatial && vantage === "suite");
  const exitLabel = modal ? "Close studio" : expanded ? "Exit fullscreen" : "Fullscreen";
  const ExitIcon = modal ? X : expanded ? Minimize : Maximize;

  return (
    <div
      ref={root}
      className={`rs-studio ${className ?? ""}`}
      inert={paused}
      data-expanded={modal || expanded}
      data-playing={playing}
      data-palace={inPalace}
      data-clear-view={clearView}
      data-inspecting={!!discovery || mapOpen || (inPalace && !!reference)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) explorer.current?.clearInput();
      }}
      onKeyDown={(event) => {
        if (clearView && event.key === "Escape" && !locked) {
          event.preventDefault();
          setHideTools(false);
          return;
        }
        if (event.key !== "Escape" || !(mapOpen || discovery || locked || (inPalace && reference))) return;
        event.preventDefault();
        if (locked) document.exitPointerLock();
        else dismiss();
      }}
      role="region"
      aria-label={`${stay.name} architectural studio`}
    >
      <style>{styles}</style>
      {isPalace && entryMode === "explore" && !ready && (
        <link rel="preload" as="fetch" href={`/models/avatars/${firstTraveler}.vrm`} crossOrigin="anonymous" />
      )}
      <canvas
        ref={canvas}
        tabIndex={0}
        onDoubleClick={playing ? toggleLock : undefined}
        aria-label={inPalace
          ? "Walk with WASD or arrow keys. Drag to look around and press V for eye level."
          : playing
          ? "Move with WASD or arrows, Shift to sprint, Space to jump, E to inspect. Drag to look or double-click to lock the mouse."
          : spatial
          ? "Drag or use the arrow keys to explore the illustration. Scroll or pinch to zoom."
          : "Drag to orbit, scroll to zoom, right-drag or use WASD to pan. Arrow keys orbit."}
      />
      {inPalace && reference && (
        <img className="rs-source" src={reference.url} alt={reference.alt} onClick={dismiss} />
      )}
      {!ready && (
        <div className="rs-status" role="status">
          {isPalace && entryMode === "explore" ? (
            <>
              <img src={photos[entryStop === "pool" && !mahe ? 1 : entryStop === "suite" ? 2 : 0]?.url} alt="" />
              <span>{status === "loading" ? "Opening the walk…" : "Illustration · 3D unavailable"}</span>
            </>
          ) : status === "loading" ? "Preparing the model…" : "3D view unavailable. This device needs WebGL 2."}
        </div>
      )}
      {ready && spatial && photoStatus !== "ready" && (
        <div className="rs-status" role="status">
          {photoStatus === "loading" ? "Opening the view…" : "Illustration unavailable. Choose another view."}
        </div>
      )}
      <div className="rs-head">
        {ready && !spec.photoOnly && (
          <div className="rs-glass rs-modes" role="group" aria-label="Model">
            {(Object.keys(modes) as View3DMode[]).map((key) => (
              <button key={key} type="button" aria-pressed={key === mode} onClick={() => switchTo(key)}>
                {key === "explore" && <Gamepad2 />}
                {mahe && key === "suite" ? "360° Room" : modes[key]}
              </button>
            ))}
          </div>
        )}
        {ready && playing && (
          <div className="rs-glass rs-controls">
            <span><kbd>WASD</kbd> Move · <kbd>Shift</kbd> Sprint · <kbd>Space</kbd> Jump
              {inPalace ? <> · <kbd>V</kbd> View</> : <> · <kbd>E</kbd> Inspect</>}
            </span>
            <button type="button" aria-pressed={locked} onClick={toggleLock}
              title={locked ? "Release mouse (Esc)" : "Lock mouse for free look, or drag the view"}>
              <Mouse />{locked ? "Esc · Unlock" : lockFailed ? "Drag to look" : "Mouse Look"}
            </button>
          </div>
        )}
        <div className="rs-glass rs-tools">
          {ready && playing && (
            <>
              {inPalace && !reference && !mapOpen && (
                <button type="button" className="rs-visibility" title={clearView ? "Show controls" : "Hide controls"}
                  aria-label={clearView ? "Show controls" : "Hide controls"}
                  onClick={() => setHideTools(!clearView)}>
                  {clearView ? <Eye /> : <EyeOff />}
                </button>
              )}
              {inPalace && !reference && (
                <button type="button" aria-pressed={firstPerson} onClick={togglePerspective}
                  title="Toggle eye level (V)" aria-label="Eye level">
                  <Focus /><span>{firstPerson ? "Third person" : "Eye level"}</span>
                </button>
              )}
              <button type="button" title="Visit a landmark" aria-label="Visit a landmark"
                aria-expanded={mapOpen}
                onClick={() => {
                  explorer.current?.clearInput();
                  setPhoto(undefined);
                  setDiscovery(undefined);
                  setMapOpen(!mapOpen);
                }}>
                <MapPin />{inPalace && <span>Places & rooms</span>}
              </button>
              <button type="button" title="Return to arrival" aria-label="Return to arrival"
                onClick={() => {
                  dismiss();
                  if (inPalace) visitPalace(entryStop);
                  else explorer.current?.visit();
                }}>
                <RotateCcw />
              </button>
            </>
          )}
          {ready && !playing && (
            <>
              <button
                type="button"
                title={orbit ? "Pause auto-orbit" : "Auto-orbit"}
                aria-label="Auto-orbit"
                aria-pressed={orbit}
                onClick={() => engine.current?.orbit(!orbit)}
              >
                <Orbit />
              </button>
              <button
                type="button"
                title="Reset view"
                aria-label="Reset view"
                onClick={() => {
                  setActive(undefined);
                  engine.current?.view(spatial ? home : palaceReady ? (suite ? palaceViews.suite : palaceViews.estate) : mode === "estate" ? spec.estateCamera : spec.suiteCamera);
                }}
              >
                <RotateCcw />
              </button>
            </>
          )}
          <button
            type="button"
            title={exitLabel}
            aria-label={exitLabel}
            onClick={modal ? onClose : fullscreen}
          >
            <ExitIcon />
          </button>
        </div>
      </div>
      {ready && playing && (
        <>
          <div className="rs-players">
            <div className="rs-glass rs-characters" role="group" aria-label="Choose a traveler">
              {ANIME_CHARACTERS.map(({ id, name, role, palette, badge }) => (
                <button key={id} type="button" title={`${role} · ${badge}`} aria-pressed={character === id}
                  onClick={() => {
                    if (palaceStatus === "loading") engine.current?.changeMode("explore", zone, id, place);
                    explorer.current?.changeCharacter(id);
                    setCharacter(id);
                    dismiss();
                  }}>
                  <i style={{ backgroundColor: palette }} />{name}
                </button>
              ))}
            </div>
            <div className="rs-glass rs-zones" role="group" aria-label="Explore property">
              {(["estate", "suite"] as const).map((key) => (
                <button key={key} type="button" aria-pressed={zone === key && !(inPalace && place === "pool")}
                  title={key === "suite" ? "Enter Signature Suite" : "Step Outside to Estate"}
                  onClick={() => {
                    if (zone === key && palaceStatus === "idle") return;
                    setPhoto(undefined);
                    if (isPalace) visitPalace(key === "suite" ? "suite" : "jetty");
                    else engine.current?.changeMode("explore", key, character);
                    setZone(key);
                  }}>
                  {key === "estate" ? (isPalace ? "Estate" : "Estate Grounds") : (mahe ? "Room" : isPalace ? "Suite" : "Inside Suite")}
                </button>
              ))}
              {isPalace && (
                <button type="button" aria-pressed={inPalace && place === "pool"} aria-busy={palaceStatus === "loading"}
                  title="Walk the illustrated pool terrace"
                  onClick={() => visitPalace("pool")}>
                  <Waves />Pool walk
                </button>
              )}
            </div>
            {palaceStatus === "loading" ? <span className="rs-streaming" role="status">Opening the walk…</span>
              : palaceStatus === "failed" ? <span className="rs-streaming" role="status">Walk unavailable. Choose a mode to retry.</span>
              : streaming && <span className="rs-streaming" role="status">Loading traveler…</span>}
          </div>
          {mapOpen && (
            <div className="rs-glass rs-destinations" role="group" aria-label="Visit a landmark">
              {inPalace && (
                <select aria-label="Visit a guest room" value={place.startsWith("room-") || (mahe && place === "suite") ? place : ""}
                  onChange={e => visitPalace(e.target.value)}>
                  <option value="" disabled>Guest rooms</option>
                  {tour.rooms.map(room => <option key={room.id} value={room.id}>{room.label}</option>)}
                </select>
              )}
              {inPalace ? Object.keys(tour.landmarks).map((stop) => (
                <button key={stop} type="button" aria-current={place === stop ? "location" : undefined} onClick={() => visitPalace(stop)}>
                  <MapPin />{palaceStops[stop].label}
                </button>
              )) : hotspots.map((spot) => (
                <button key={spot.id} type="button" onClick={() => travel(spot)}>
                  <MapPin />{spot.label}
                </button>
              ))}
              <button type="button" onClick={dismiss}><X />Close</button>
            </div>
          )}
          {discovery && (
            <article className="rs-glass rs-discovery" aria-label={discovery.label}>
              {landmarkPhoto && !missing.includes(landmarkPhoto.url) && (
                <img src={landmarkPhoto.url} alt={landmarkPhoto.alt}
                  onError={() => setMissing((urls) => [...urls, landmarkPhoto.url])} />
              )}
              <div>
                <small>{zone === "suite" ? stay.signatureSuite.name : stay.name}</small>
                <h3>{discovery.label}</h3>
                <p>{discovery.caption}</p>
                {nextSpot && (
                  <button type="button" onClick={() => travel(nextSpot)}>
                    <MapPin />Visit {nextSpot.label}
                  </button>
                )}
              </div>
              <button type="button" autoFocus className="rs-glass" aria-label="Close discovery" onClick={dismiss}><X /></button>
            </article>
          )}
          {!mapOpen && !discovery && !reference && (
            <div className="rs-play-area">
              <div className="rs-stick" aria-label="Drag to move" role="group"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  steer(event);
                }}
                onPointerMove={steer}
                onLostPointerCapture={(event) => {
                  event.currentTarget.style.removeProperty("--x");
                  event.currentTarget.style.removeProperty("--y");
                  explorer.current?.setVirtualMove(0, 0);
                }}>
                <i />
              </div>
              <div aria-live="polite" className="rs-prompt">
                {nearby && (
                  <button type="button" className="rs-glass rs-inspect" onClick={inspect}>
                    <kbd>E</kbd> Inspect · {nearby.label}
                  </button>
                )}
              </div>
              <button type="button" className="rs-glass rs-jump" onPointerDown={(event) => {
                event.preventDefault();
                explorer.current?.triggerJump();
              }} onClick={(event) => {
                if (!event.detail) explorer.current?.triggerJump();
              }}>
                <ArrowUp /> Jump
              </button>
            </div>
          )}
        </>
      )}
      <div className="rs-foot">
        {!playing && (
          <div className="rs-view" aria-live="polite">
            <div>{selected?.label ?? (suite ? stay.signatureSuite.name : stay.name)}</div>
            {selected && <p>{selected.caption}</p>}
          </div>
        )}
        {ready && spatial && (
          <div className="rs-glass rs-spots rs-vantages" role="group" aria-label="Illustrated views">
            {(Object.keys(viewpoints) as Viewpoint[]).map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={vantage === key}
                onClick={() => {
                  if (key === vantage && photoStatus !== "missing") return;
                  setVantage(key);
                  engine.current?.select(key);
                  setPhoto(undefined);
                }}
              >
                {spec.photoOnly || mahe ? { hero: "Setting", courtyard: "Details", suite: "Room" }[key] : viewpoints[key]}
              </button>
            ))}
          </div>
        )}
        {ready && !playing && !spatial && hotspots.length > 0 && (
          <div className="rs-glass rs-spots" role="group" aria-label="Architectural viewpoints">
            {hotspots.map((spot) => (
              <button
                type="button"
                key={spot.id}
                aria-pressed={active === spot.id}
                onClick={() => {
                  setActive(spot.id);
                  engine.current?.view(spot);
                  if (reference) setPhoto(spot.referenceImageIndex);
                }}
              >
                <Focus />
                {spot.label}
              </button>
            ))}
          </div>
        )}
        <div className="rs-row">
          {inPalace ? (
            <div className="rs-pool-note">
              <div aria-live="polite">
                <strong>{palaceStops[place].label}</strong>
                <span>{reference ? "Illustration" : (place.startsWith("room-") || mahe && place === "suite") ? "Illustrative room and view" : "Architectural interpretation"}</span>
              </div>
              <button type="button" className="rs-glass" aria-pressed={!!reference}
                onClick={() => {
                  explorer.current?.clearInput();
                  setMapOpen(false);
                  setPhoto(reference ? undefined : zone === "suite" ? 2 : mahe ? (place === "gallery" ? 1 : 0) : place === "pool" ? 1 : 0);
                }}>
                {reference ? <><Gamepad2 />Resume walk</> : <><Images />Illustration</>}
              </button>
            </div>
          ) : ready && (
            <div
              className="rs-glass rs-times"
              role="group"
              aria-label="Time of day"
              onPointerDown={(event) => {
                if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={scrub}
              onPointerUp={scrub}
            >
              {times.map((key) => {
                const Icon = icons[key];
                const { label, clockTime } = TIME_OF_DAY_PRESETS[key];
                return (
                  <button key={key} type="button" aria-pressed={key === time} onClick={() => chooseTime(key)}>
                    <Icon />
                    <span>
                      {label}
                      <time>{clockTime}</time>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {!playing && photos.length > 0 && (
            <div className="rs-photos">
              <button
                type="button"
                className="rs-glass rs-compare"
                aria-label="Illustrations"
                title="Illustrations"
                aria-expanded={drawer}
                onClick={() => {
                  setDrawer(!drawer);
                  setPhoto(undefined);
                }}
              >
                <Images />
                <span>Illustrations</span>
              </button>
              {drawer && (
                <div className="rs-glass rs-drawer">
                  {reference && (
                    <figure>
                      {missing.includes(reference.url) ? (
                        <div className="rs-missing">Illustration unavailable</div>
                      ) : (
                        <img src={reference.url} alt={reference.alt} />
                      )}
                      <figcaption>{reference.caption}</figcaption>
                      <button
                        type="button"
                        className="rs-glass"
                        aria-label="Close illustration"
                        onClick={() => setPhoto(undefined)}
                      >
                        <X />
                      </button>
                    </figure>
                  )}
                  <div className="rs-strip">
                    {photos.map((image, i) => (
                      <button
                        type="button"
                        key={image.url}
                        aria-label={image.alt}
                        aria-pressed={photo === i}
                        onClick={() => setPhoto(i === photo ? undefined : i)}
                      >
                        {missing.includes(image.url) ? (
                          image.category
                        ) : (
                          <img
                            src={image.url}
                            alt=""
                            loading="lazy"
                            onError={() => setMissing((urls) => [...urls, image.url])}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Stay3DStudio(props: Stay3DStudioProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [dismissed, setDismissed] = useState<string>();
  const closed = props.variant === "modal" && dismissed === props.stay.slug;
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, [props.variant, closed]);

  if (closed) return null;
  const close = props.onClose ?? (() => setDismissed(props.stay.slug));
  const studio = (
    <Studio key={`${props.stay.slug}-${props.initialMode}-${props.variant}`} {...props} onClose={close} />
  );
  if (props.variant !== "modal") return studio;
  return (
    <dialog
      ref={dialog}
      aria-label={`${props.stay.name} studio`}
      onCancel={(event) => {
        event.preventDefault();
        const dismiss = dialog.current?.querySelector<HTMLButtonElement>(".rs-discovery > button,.rs-destinations button:last-child");
        if (dismiss) dismiss.click();
        else if (document.pointerLockElement) document.exitPointerLock();
        else close();
      }}
      style={{ padding: 0, border: 0, background: "transparent" }}
    >
      {studio}
    </dialog>
  );
}

export default Stay3DStudio;

const styles = `
.rs-studio {
  --gold:#f4d6a0; --edge:clamp(12px,2.3vw,32px);
  position:relative; isolation:isolate; overflow:hidden; container:studio / size;
  height:clamp(510px,72svh,850px); width:100%; background:#172227; color:#fffaf0;
  font:14px/1.25 var(--font-sans,system-ui,sans-serif);
}
.rs-studio[data-expanded=true] { position:fixed; inset:0; width:100%; height:100dvh; z-index:1000; border-radius:0 }
.rs-studio canvas,.rs-studio::before,.rs-status { position:absolute; inset:0; width:100%; height:100% }
.rs-studio canvas { cursor:grab; outline-offset:-3px; outline-color:var(--gold) }
.rs-studio canvas:active { cursor:grabbing }
.rs-studio canvas:focus:not(:focus-visible) { outline:none }
.rs-studio::before { content:""; z-index:1; pointer-events:none; background:linear-gradient(transparent 53%,rgba(10,14,18,.1) 62%,rgba(8,13,17,.72)) }
.rs-status { display:grid; place-items:center; background:#192225; font:italic 20px var(--font-serif,Georgia,serif); text-align:center }
.rs-status img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:.58 }
.rs-status span { position:relative; font-size:clamp(24px,3cqw,40px); text-shadow:0 1px 8px #0009 }
.rs-head,.rs-foot { position:absolute; left:var(--edge); right:var(--edge); display:flex; gap:12px; z-index:2; pointer-events:none }
.rs-head { top:max(var(--edge),env(safe-area-inset-top)); align-items:flex-start }
.rs-foot { bottom:max(var(--edge),env(safe-area-inset-bottom)); flex-direction:column; align-items:flex-start }
.rs-studio .rs-glass { display:flex; align-items:center; padding:4px; pointer-events:auto; border:1px solid #ffffff30; border-radius:32px; background:#0b1015b8; backdrop-filter:blur(20px) saturate(125%); box-shadow:0 5px 20px #0001 }
.rs-studio button { appearance:none; display:flex; align-items:center; justify-content:center; gap:7px; border:none; color:inherit; background:transparent; border-radius:28px; padding:0 14px; height:38px; font:inherit; font-size:13px; white-space:nowrap; cursor:pointer; transition:background .18s,color .18s }
.rs-studio button:hover { background:#ffffff19 }
.rs-studio button[aria-pressed=true],.rs-studio button[aria-expanded=true] { background:var(--gold); color:#211a10 }
.rs-studio button:focus-visible { outline:2px solid white; outline-offset:-3px; box-shadow:inset 0 0 0 4px #0e1215 }
.rs-studio svg { width:17px; height:17px; stroke-width:1.55; flex:none }
.rs-tools,.rs-photos { margin-left:auto }
.rs-tools button,.rs-drawer figure button { width:38px; padding:0 }
.rs-view { text-shadow:0 1px 12px #0009; max-width:min(640px,100%) }
.rs-view div { font:normal clamp(24px,3.2cqw,42px)/1.1 var(--font-serif,Georgia,serif); letter-spacing:-.025em }
.rs-view p { font-size:14px; margin:5px 0 0; line-height:1.4 }
.rs-spots,.rs-strip { max-width:100%; overflow-x:auto; scrollbar-width:none }
.rs-spots button { height:32px; font-size:12px }
.rs-spots svg { width:14px; color:var(--gold) }
.rs-spots [aria-pressed=true] svg { color:inherit }
.rs-row { display:flex; width:100%; gap:10px; align-items:flex-end }
.rs-times { touch-action:none; user-select:none; width:min(430px,100%) }
.rs-times button { height:46px; flex:1; padding:0; text-align:left }
.rs-times time { display:block; font:10px/1.4 var(--font-mono,ui-monospace,monospace); opacity:.78; letter-spacing:.05em }
.rs-photos { position:relative }
.rs-photos .rs-compare { height:48px; padding:0 17px }
.rs-photos .rs-drawer { position:absolute; bottom:calc(100% + 12px); right:0; width:min(360px,100cqw - 2 * var(--edge)); display:block; border-radius:18px; padding:8px }
.rs-strip { display:flex; gap:6px }
.rs-strip button { height:clamp(40px,10cqh,72px); padding:0; flex:1 0 26%; border-radius:10px; overflow:hidden }
.rs-strip button[aria-pressed=true] { outline:2px solid var(--gold); outline-offset:1px }
.rs-strip img { width:100%; height:100%; object-fit:cover }
.rs-drawer figure { position:relative; margin:0 }
.rs-missing { padding:24px 46px 24px 6px }
.rs-strip button { text-transform:capitalize }
.rs-drawer figure img { width:100%; max-height:42cqh; object-fit:contain; border-radius:12px }
.rs-drawer figcaption { padding:10px 4px; font:15px/1.25 Georgia,serif }
.rs-drawer figure button { position:absolute; right:6px; top:6px; justify-content:center }
/* Keep the walking view and the sight line from the traveler to the beacon clear. */
.rs-studio[data-playing=true]::before { background:linear-gradient(#0b101544, transparent 28%,transparent 75%,#0b10154d) }
.rs-studio[data-playing=true] .rs-row { justify-content:center }
.rs-controls { margin-left:auto; gap:12px; font-size:12px }
.rs-controls span { margin-left:12px; color:#f6efe2 }
.rs-controls + .rs-tools { margin-left:0 }
.rs-controls button { font-size:12px; background:#ffffff13 }
.rs-studio kbd { font:600 11px var(--font-mono,monospace); color:var(--gold) }
.rs-players,.rs-play-area { position:absolute; left:var(--edge); right:var(--edge); z-index:2; display:flex; pointer-events:none; align-items:center; gap:9px }
.rs-players { top:calc(max(var(--edge),env(safe-area-inset-top)) + 56px); flex-wrap:wrap }
.rs-players button { font-size:12px; height:32px; padding:0 11px }
.rs-streaming { border-radius:20px; background:#0b101592; padding:6px 10px; font-size:11px; color:#fff5e3 }
.rs-zones svg { color:var(--gold) }
.rs-zones [aria-pressed=true] svg { color:inherit }
.rs-studio[data-palace=true]::before { background:linear-gradient(#0b101544,transparent 30%,transparent 68%,#091621a6) }
.rs-studio[data-clear-view=true] :is(.rs-players,.rs-foot,.rs-modes,.rs-controls,.rs-tools button:not(.rs-visibility)) { display:none }
.rs-studio[data-clear-view=true]::before { background:none }
.rs-studio[data-clear-view=true] .rs-head .rs-tools { margin-left:auto; top:0; opacity:.55 }
.rs-studio[data-clear-view=true] .rs-tools:is(:hover,:focus-within) { opacity:1 }
.rs-source { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; background:#172227; cursor:zoom-out }
.rs-pool-note { width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; text-shadow:0 1px 6px #07162099 }
.rs-pool-note strong { display:block; font:500 clamp(20px,3cqw,32px)/1.1 var(--font-serif,Georgia,serif) }
.rs-pool-note span { font-size:12px }
.rs-pool-note .rs-glass { height:42px; padding:0 14px; font-size:12px }
.rs-pool-note button:hover:not([aria-pressed=true]) { background:#172227 }
.rs-characters i { width:10px; height:10px; transform:rotate(45deg); border-radius:3px; background-image:linear-gradient(135deg,#fff9,transparent 47%,#0004 50%,transparent 90%); box-shadow:0 0 0 1px #fff5 }
.rs-play-area { bottom:calc(max(var(--edge),env(safe-area-inset-bottom)) + 68px); justify-content:center }
.rs-prompt { min-width:0; max-width:100%; margin:auto }
.rs-prompt .rs-inspect { margin:auto; height:auto; min-height:42px; padding:8px 16px; border-color:#f4d6a0ae; color:#ffe7bd; white-space:normal; line-height:1.35; animation:rs-glint 2.5s ease-in-out infinite }
.rs-inspect kbd { background:var(--gold); color:#211a10; border-radius:5px; padding:3px 6px }
@keyframes rs-glint { 50% { box-shadow:0 0 0 4px #ffdd941c,0 0 18px #ffcb6c55 } }
.rs-stick,.rs-play-area .rs-jump { display:none; pointer-events:auto; touch-action:none; user-select:none; -webkit-user-select:none; flex:none }
.rs-studio .rs-discovery,.rs-studio .rs-destinations { position:absolute; right:var(--edge); z-index:3; border-radius:20px; padding:6px; background:#0b1015ea; overflow:auto }
.rs-studio .rs-destinations { top:calc(max(var(--edge),env(safe-area-inset-top)) + 56px); flex-direction:column; align-items:stretch; max-height:calc(100% - 94px); max-width:calc(100% - 2 * var(--edge)) }
.rs-destinations select { appearance:auto; background:#273032; color:var(--gold); font:inherit; font-size:13px; border:1px solid #fff2; padding:11px 9px; border-radius:14px; cursor:pointer; flex:none }
.rs-destinations button { justify-content:flex-start; white-space:normal; text-align:left; flex:none }
.rs-destinations [aria-current] { color:var(--gold); background:#fff1 }
.rs-tools button:has(span) { width:auto; padding:0 12px }
@container studio (max-width:1190px) {
  .rs-tools button:has(span) { width:34px; padding:0 }
  .rs-tools button span { display:none }
}
.rs-destinations svg,.rs-discovery small { color:var(--gold) }
.rs-studio .rs-discovery { top:52%; transform:translateY(-50%); display:block; width:min(330px,100% - 2 * var(--edge)); max-height:calc(100% - 40px) }
.rs-discovery img { display:block; width:100%; height:min(26cqh,202px); object-fit:cover; border-radius:15px }
.rs-discovery div { padding:16px }
.rs-discovery small { display:block; padding-right:18px }
.rs-discovery h3 { font:normal 27px/1.05 var(--font-serif,Georgia,serif); margin:7px 0 }
.rs-discovery p { font-size:14px; color:#ece8df; line-height:1.45; margin:0 }
.rs-discovery div button { padding:0; margin-top:10px; height:auto; min-height:32px; color:var(--gold); text-align:left; white-space:normal }
.rs-discovery > button { position:absolute; right:12px; top:12px; height:34px; width:34px }
@container studio (max-width:1140px) {
  .rs-controls span { display:none }
}
@container studio (max-width:810px) {
  .rs-studio .rs-controls { display:none }
  .rs-head { gap:6px }
  .rs-modes button { padding:0 10px }
}
@media (pointer:coarse) {
  .rs-stick,.rs-play-area .rs-jump { display:flex }
  .rs-studio .rs-controls { display:none }
  .rs-studio .rs-tools { margin-left:auto }
  .rs-inspect kbd { display:none }
}
@container studio (max-width:760px) {
  .rs-stick,.rs-play-area .rs-jump { display:flex }
}
.rs-stick { position:relative; width:clamp(70px,12cqw,100px); aspect-ratio:1; align-items:center; justify-content:center; border-radius:50%; background:#0b10155c; border:1px solid #fff9; box-shadow:inset 0 0 0 7px #ffffff0d }
.rs-stick i { position:relative; left:var(--x,0); top:var(--y,0); width:38%; aspect-ratio:1; background:#fff5daab; border:1px solid #fff; box-shadow:0 3px 12px #0004; border-radius:50%; pointer-events:none }
.rs-play-area .rs-jump { flex-direction:column; width:62px; height:62px; gap:1px; font-size:12px; background:#0b10158c; border-color:#fff9 }
@container studio (max-width:700px) {
  .rs-compare span { display:none }
  .rs-photos .rs-compare { width:46px; height:46px; justify-content:center; padding:0 }
  .rs-tools button { width:34px }
  .rs-studio .rs-tools { margin-left:auto }
  .rs-players { gap:6px }
  .rs-players button { padding:0 8px; font-size:11px; gap:5px }
  .rs-modes svg { display:none }
  .rs-modes button,.rs-spots button { padding:0 10px; font-size:12px }
  .rs-times button { font-size:12px; gap:4px }
}
@container studio (max-width:530px) {
  .rs-head { flex-wrap:wrap; gap:8px }
  .rs-tools { margin-left:auto }
  .rs-modes { width:100%; max-width:100% }
  .rs-modes button { flex:1 }
  .rs-players { top:calc(max(var(--edge),env(safe-area-inset-top)) + 50px); flex-direction:column; align-items:flex-start; gap:6px }
  .rs-characters { width:100% }
  .rs-characters button { flex:1 }
  .rs-players button { height:30px; padding:0 7px }
  .rs-studio[data-palace=true] .rs-tools button { width:31px; padding:0 }
  .rs-zones svg { width:14px }
  .rs-pool-note .rs-glass { padding:0 10px }
  .rs-studio[data-playing=true] .rs-tools { position:absolute; top:96px; right:0; z-index:1 }
  .rs-studio[data-playing=true] .rs-head { z-index:3 }
  .rs-studio .rs-destinations { z-index:4; top:calc(max(var(--edge),env(safe-area-inset-top)) + 148px); max-height:calc(100% - 190px) }
  .rs-studio .rs-discovery { z-index:4 }
  .rs-studio[data-playing=true] .rs-times button { height:34px; flex-direction:row }
  .rs-studio[data-playing=true] time,.rs-inspect kbd { display:none }
  .rs-play-area { bottom:calc(max(var(--edge),env(safe-area-inset-bottom)) + 54px); gap:5px }
  .rs-prompt .rs-inspect { font-size:11px; padding:6px 10px }
  .rs-vantages button { padding:0 clamp(5px,2cqw,10px); font-size:clamp(10px,3cqw,12px) }
  .rs-modes button { padding:0 3px; font-size:clamp(10px,3cqw,12px) }
  .rs-tools button,.rs-modes button { height:34px }
  .rs-times button { flex-direction:column; height:56px; gap:2px; text-align:center; font-size:11px }
  .rs-times svg { width:15px; height:15px }
  .rs-row { align-items:center; gap:6px }
  .rs-view p { font-size:12px }
  .rs-drawer figure img { max-height:32cqh }
  .rs-spots:not(.rs-vantages) button { font-size:11px }
}
@container studio (max-width:349px) {
  .rs-zones button { padding:0 5px }
  .rs-studio[data-palace=true] .rs-tools button { width:26px; padding:0 }
  .rs-studio[data-palace=true] .rs-tools { gap:0; padding:3px }
  .rs-studio[data-palace=true] .rs-zones button { padding:0 4px }
  .rs-zones svg { display:none }
}
@container studio (max-height:430px) {
  .rs-view div { font-size:18px }
  .rs-studio[data-playing=true] .rs-times button { height:30px }
  .rs-studio[data-playing=true] .rs-times time { display:none }
  .rs-studio[data-playing=true] .rs-times { width:min(365px,100%) }
  .rs-play-area { bottom:calc(var(--edge) + 46px) }
  .rs-stick { width:65px }
  .rs-players { top:calc(max(var(--edge),env(safe-area-inset-top)) + 52px) }
  .rs-players button { height:26px }
  .rs-discovery h3 { font-size:20px }
  .rs-vantages button { height:29px }
  .rs-view p { font-size:12px }
  .rs-foot { gap:5px }
  .rs-drawer figure img { max-height:28cqh }
  .rs-drawer figcaption { font-size:12px; padding:4px }
}
@media (prefers-reduced-motion:reduce) { .rs-studio button { transition:none } .rs-prompt .rs-inspect { animation:none } }
`;
