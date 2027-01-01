import type * as THREE from "three";
import type { TimeOfDayPreset } from "@/types/stay";
import { skyGradient, type createAtmosphericSkyDome } from "./lighting";

export const viewpoints = { hero: "Exterior", courtyard: "Courtyard & Pool", suite: "Signature Suite" };
export type Viewpoint = keyof typeof viewpoints;
export const spatialHome = 10 / 0.88;

function fallbackDepth(T: typeof THREE) {
  const size = 128;
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) {
    const x = (i % size) / size - 0.5;
    const y = Math.floor(i / size) / size;
    const foreground = 1 - T.MathUtils.smoothstep(y, 0, 0.78);
    data[i] = 255 * (0.1 + 0.63 * foreground + 0.24 * Math.exp(-8 * (x * x + (y - 0.36) ** 2)));
  }
  const map = new T.DataTexture(data, size, size, T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const vertexShader = `
  uniform sampler2D depthMap;
  uniform vec2 crop;
  uniform float aspect, glide, layer;
  varying vec2 photoUv, frameUv;
  varying float depth;

  float sampleDepth(vec2 uv) {
    return textureLod(depthMap, uv, 1.7).r;
  }
  void main() {
    float radius = length(cameraPosition);
    // A portrait viewport can explore the cropped sides of a landscape photo.
    vec2 look = cameraPosition.xy / radius / vec2(.375, .242);
    photoUv = (uv - .5) * crop + .5 + .36 * (1. - crop) * look;
    frameUv = uv;
    vec2 stepUv = crop / vec2(224., 140.);
    float center = sampleDepth(photoUv);
    float dR = sampleDepth(photoUv + vec2(stepUv.x, 0.));
    float dL = sampleDepth(photoUv - vec2(stepUv.x, 0.));
    float dU = sampleDepth(photoUv + vec2(0., stepUv.y));
    float dD = sampleDepth(photoUv - vec2(0., stepUv.y));
    float cliff = abs(dR - dL) + abs(dU - dD);
    depth = mix(center, .25 * (dR + dL + dU + dD), .67 * smoothstep(.035, .28, cliff));

    // Use an off-axis frustum. A pixel stays on its original camera ray at rest,
    // and only its parallax changes when the eye moves. Pin the outer rim at all zooms.
    vec2 xy = position.xy / vec2(8., 5.);
    vec2 rim = 1. - abs(xy);
    float feather = smoothstep(0., .27, min(rim.x, rim.y));
    float z = ((depth - .43) * 1.28 + .23 * xy.x * xy.x) * feather;
    float zoom = 10. / radius;
    float w = cameraPosition.z - z;
    vec2 halfFrame = vec2(5. * max(.8, aspect), 5.);
    vec2 plane = xy * halfFrame * (1. - z / ${spatialHome.toFixed(6)});
    vec2 projected = (plane * cameraPosition.z - cameraPosition.xy * z) / halfFrame;
    gl_Position = vec4(projected * (zoom / .78 + glide), (-z * .1 - layer * .4) * w, w);
  }`;

const fragmentShader = `
  uniform sampler2D colorMap;
  uniform vec4 grade;
  uniform float alpha;
  varying vec2 photoUv, frameUv;
  varying float depth;
  void main() {
    vec3 c = texture2D(colorMap, photoUv).rgb;
    float luminance = dot(c, vec3(.2126, .7152, .0722));
    float highlights = smoothstep(.48, 1., luminance);
    float haze = (1. - depth) * (1. - highlights);
    float beam = max(0., 1. - abs(frameUv.x - .48 * frameUv.y + .16));
    vec3 dawn = c * vec3(1.04, .9, .88) + haze * vec3(.088, .042, .052);
    vec3 noon = c * vec3(1.01, 1.025, 1.05);
    vec3 gold = c * vec3(1.075, .96, .8) + vec3(1., .54, .19) * beam * beam * (.025 + .09 * luminance);
    vec3 blue = c * vec3(.28, .34, .61) + vec3(.013, .016, .054) * haze;
    float lamps = smoothstep(.015, .18, c.r - c.b) * smoothstep(.22, .82, c.r);
    vec3 twilight = mix(blue, c * vec3(1.18, .88, .53), lamps * .88);
    vec3 rgb = dawn * grade.x + noon * grade.y + gold * grade.z + twilight * grade.w;
    vec2 edge = abs(frameUv * 2. - 1.);
    rgb *= 1. - .14 * smoothstep(.4, 1.36, dot(edge, edge));
    gl_FragColor = vec4(rgb, alpha);
    #include <colorspace_fragment>
  }`;

type Sky = ReturnType<typeof createAtmosphericSkyDome>["uniforms"];

export function createSpatialDepthScene(
  T: typeof THREE,
  slug: string,
  anisotropy: number,
  invalidate: () => void,
  onStatus: (status: "loading" | "ready" | "missing") => void,
) {
  const scene = new T.Scene();
  scene.background = new T.Color("#172227");
  const geometry = new T.PlaneGeometry(16, 10, 224, 140);
  const loader = new T.TextureLoader();
  const resources = new Set<THREE.Texture | THREE.ShaderMaterial>();
  const photos = new Map<Viewpoint, Promise<THREE.Texture>>();
  let disposed = false;
  let aspect = 1;

  async function load(key: Viewpoint, depth = false) {
    const url = `/images/stays/${slug}/${key}${depth ? "-depth" : ""}.webp`;
    const map = await loader.loadAsync(url).catch((error) => {
      if (!depth) throw error;
      return fallbackDepth(T);
    });
    map.colorSpace = depth ? T.LinearSRGBColorSpace : T.SRGBColorSpace;
    if (!depth) map.anisotropy = Math.min(anisotropy, 8);
    if (disposed) map.dispose();
    else resources.add(map);
    return map;
  }

  function photo(key: Viewpoint) {
    if (!photos.has(key)) photos.set(key, load(key));
    return photos.get(key)!;
  }

  const grades = {
    dawn: new T.Vector4(1, 0, 0, 0), noon: new T.Vector4(0, 1, 0, 0),
    golden: new T.Vector4(0, 0, 1, 0), twilight: new T.Vector4(0, 0, 0, 1),
  };
  const grade = new T.Vector4();
  type Layer = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  const layers = new Map<Viewpoint, Promise<Layer | undefined>>();
  function fit(mesh: Layer) {
    const u = mesh.material.uniforms;
    const { width, height } = u.colorMap.value.image;
    const ratio = aspect * height / width;
    u.aspect.value = aspect;
    u.crop.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
  }

  function prepare(key: Viewpoint) {
    if (!layers.has(key)) {
      layers.set(key, Promise.all([photo(key), load(key, true)]).then(([colorMap, depthMap]) => {
        if (disposed) return;
        const material = new T.ShaderMaterial({
          uniforms: {
            colorMap: { value: colorMap }, depthMap: { value: depthMap },
            crop: { value: new T.Vector2() }, aspect: { value: aspect }, grade: { value: grade },
            alpha: { value: 1 }, glide: { value: 0 }, layer: { value: 0 },
          },
          vertexShader, fragmentShader, transparent: true, toneMapped: false,
          side: T.DoubleSide, forceSinglePass: true,
        });
        resources.add(material);
        const mesh = new T.Mesh(geometry, material);
        mesh.frustumCulled = false;
        return mesh;
      }).catch(() => undefined));
    }
    return layers.get(key)!;
  }

  let selected: Viewpoint;
  let current: Layer | undefined;
  let incoming: Layer | undefined;
  let progress = 0;
  function settle() {
    if (!incoming) return;
    current?.removeFromParent();
    current = incoming;
    incoming = undefined;
    current.renderOrder = 0;
    const u = current.material.uniforms;
    u.alpha.value = 1;
    u.layer.value = u.glide.value = 0;
  }

  async function select(key: Viewpoint, immediate = false) {
    selected = key;
    onStatus(current ? "ready" : "loading");
    const mesh = await prepare(key);
    if (disposed || selected !== key) return;
    if (!mesh) {
      photos.delete(key);
      layers.delete(key);
      onStatus("missing");
      return;
    }
    onStatus("ready");
    if (incoming === mesh && !immediate) return;
    settle();
    if (current === mesh) {
      invalidate();
      return;
    }
    fit(mesh);
    scene.add(mesh);
    incoming = mesh;
    incoming.renderOrder = 1;
    incoming.material.uniforms.layer.value = 1;
    progress = 0;
    if (!current || immediate) settle();
    invalidate();
    for (const name of Object.keys(viewpoints) as Viewpoint[]) void prepare(name);
  }

  const dust = new T.BufferGeometry();
  const points = new Float32Array(72 * 3);
  for (let i = 0; i < points.length; i++) points[i] = Math.random() * 2 - 1;
  dust.setAttribute("position", new T.BufferAttribute(points, 3));
  const motes = new T.Points(dust, new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    uniforms: { elapsed: { value: 0 }, grade: { value: grade } },
    vertexShader: `
      uniform float elapsed;
      varying float light;
      void main() {
        vec2 p = position.xy;
        p.x += .039 * sin(elapsed * .22 + position.z * 24.);
        p.y = mod(p.y + elapsed * (.009 + .004 * position.z) + 1., 2.) - 1.;
        light = .5 + .5 * sin(elapsed * .75 + position.z * 32.);
        gl_Position = vec4(p, 0., 1.);
        gl_PointSize = 3.2 + 1.7 * position.z;
      }`,
    fragmentShader: `
      varying float light;
      uniform vec4 grade;
      void main() {
        float falloff = 1. - smoothstep(.06, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(1., .87, .62, falloff * light * (.08 + .11 * grade.z));
      }`,
  }));
  motes.frustumCulled = false;
  motes.renderOrder = 2;
  scene.add(motes);

  function panorama(sky: Sky) {
    const cylinder = new T.Mesh(
      new T.CylinderGeometry(96, 96, 84, 96, 1, true),
      new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, transparent: true,
        uniforms: { ...sky, photo: { value: null } },
        vertexShader: `
          varying vec2 panoUv;
          varying vec3 ray;
          void main() {
            panoUv = uv;
            ray = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          ${skyGradient}
          uniform sampler2D photo;
          varying vec2 panoUv;
          varying vec3 ray;
          void main() {
            vec2 uv = vec2(abs(fract(panoUv.x * 2. + .25) * 2. - 1.), panoUv.y);
            vec3 color = texture2D(photo, uv, 1.).rgb;
            color *= mix(vec3(.7) + sunTint * .38, vec3(.15, .18, .34), night);
            float fade = 1. - smoothstep(.16, .49, abs(panoUv.y - .5));
            gl_FragColor = vec4(mix(skyColor(normalize(ray)), color, .82), fade);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    cylinder.visible = false;
    cylinder.renderOrder = -95;
    void photo("hero").then((map) => {
      if (disposed || !cylinder.parent) return;
      const { width, height } = map;
      cylinder.scale.y = (Math.PI * 96 * height) / (2 * 84 * width);
      cylinder.material.uniforms.photo.value = map;
      cylinder.visible = true;
      invalidate();
    }).catch(() => { /* The sky remains visible when the exterior photograph is missing. */ });
    return cylinder;
  }

  return {
    scene, select, panorama,
    light(time: TimeOfDayPreset, blend: number) {
      grade.lerp(grades[time], blend);
    },
    resize(ratio: number) {
      aspect = ratio;
      if (current) fit(current);
      if (incoming) fit(incoming);
    },
    update(elapsed: number, dt: number, reduced: boolean) {
      motes.visible = !!current && !reduced;
      motes.material.uniforms.elapsed.value = elapsed;
      if (incoming) {
        progress = reduced ? 1 : Math.min(1, progress + dt / 0.7);
        const t = T.MathUtils.smoothstep(progress, 0, 1);
        incoming.material.uniforms.alpha.value = t;
        incoming.material.uniforms.glide.value = .045 * (1 - t);
        if (progress === 1) settle();
        invalidate();
      }
      if (motes.visible) invalidate();
    },
    dispose() {
      disposed = true;
      for (const resource of resources) resource.dispose();
      resources.clear();
      photos.clear();
      layers.clear();
      geometry.dispose();
      dust.dispose();
      motes.material.dispose();
      scene.clear();
    },
  };
}
