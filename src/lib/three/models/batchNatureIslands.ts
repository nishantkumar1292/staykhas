import type * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type XYZ = [number, number, number];
type Finish = THREE.MeshStandardMaterial;
type Workshop = ReturnType<typeof workshop>;
const sides = [-1, 1];
const { PI, sin, cos } = Math;
const tau = 2 * PI;

function workshop(T: typeof THREE, m: MaterialLibrary) {
  const group = new T.Group();
  const waterMeshes: THREE.Mesh[] = [];
  const nightLights: THREE.Light[] = [];
  const motion: NonNullable<BuiltSceneResult["update"]>[] = [];
  let seed = 392;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tint = (base: Finish, hex: number) => {
    const mat = base.clone();
    mat.color.setHex(hex);
    return mat;
  };
  const walnut = tint(m.teakWood, 0x572f24);
  const moss = tint(m.foliagePalm, 0x799452);
  const jade = tint(m.linenIvory, 0x21756a);
  const sheets = new Map<Finish, Finish>();
  const cube = new T.BoxGeometry();
  const crown = new T.IcosahedronGeometry();
  const round = new T.SphereGeometry(1, 10, 6);
  const up = new T.Vector3(0, 1, 0);
  const fixed = new T.Group();
  let parent = fixed;
  function at(x: number, y: number, z: number, yaw: number, build: () => void, moving = false) {
    const previous = parent;
    parent = new T.Group();
    (moving ? group : previous).add(parent);
    parent.position.set(x, y, z);
    parent.rotation.y = yaw;
    build();
    const result = parent;
    parent = previous;
    return result;
  }
  function mesh(geo: THREE.BufferGeometry, mat: Finish, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    parent.add(obj);
    return obj;
  }
  const box = (mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number) =>
    mesh(cube, mat, x, y, z, w, h, d);
  const oval = (mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number) =>
    mesh(round, mat, x, y, z, w, h, d);
  const bush = (mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number) =>
    mesh(crown, mat, x, y, z, w, h, d);
  function drum(mat: Finish, x: number, y: number, z: number, top: number, base: number, h: number, n = 10) {
    return mesh(new T.CylinderGeometry(top, base, h, n), mat, x, y, z);
  }
  function beam(mat: Finish, a: XYZ, b: XYZ, width: number, depth = width) {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a));
    const bar = box(mat, a[0] + delta.x / 2, a[1] + delta.y / 2, a[2] + delta.z / 2, width, delta.length(), depth);
    bar.quaternion.setFromUnitVectors(up, delta.normalize());
    return bar;
  }

  // Parametric strips keep the roof grain and ripple UVs continuous around curves.
  function sheet(mat: Finish, cols: number, rows: number, point: (u: number, v: number) => XYZ) {
    let finish = mat.side === T.DoubleSide ? mat : sheets.get(mat);
    if (!finish) {
      finish = mat.clone();
      finish.side = T.DoubleSide;
      sheets.set(mat, finish);
    }
    const geo = new T.PlaneGeometry(1, 1, cols, rows);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, ...point((i % (cols + 1)) / cols, Math.floor(i / (cols + 1)) / rows));
    }
    geo.computeVertexNormals();
    return mesh(geo, finish);
  }
  function water(surface: THREE.Mesh) {
    surface.receiveShadow = true;
    waterMeshes.push(surface);
    return surface;
  }
  function pool(x: number, y: number, z: number, w: number, d: number, stone = m.marbleCream) {
    box(stone, x, y - 0.19, z, w + 0.26, 0.34, d + 0.26);
    return water(mesh(new T.PlaneGeometry(w, d), m.waterPool, x, y, z)).rotateX(-PI / 2);
  }
  function lamp(x: number, y: number, z: number, intensity = 10, range = 8) {
    const light = new T.PointLight(0xffaa59, intensity, range);
    light.position.set(x, y, z);
    group.add(light);
    nightLights.push(light);
    return light;
  }
  function pillar(x: number, z: number, h: number, r = 0.15) {
    box(walnut, x, h / 2, z, r, h, r);
    for (const y of [0.14, h - 0.18]) {
      box(m.teakWood, x, y, z, r * 1.55, 0.24, r * 1.55);
      box(m.brassGold, x, y + 0.08, z, r * 1.62, 0.035, r * 1.62);
    }
  }
  function palm(x: number, y: number, z: number, h: number, lean: number, azimuth = random() * tau) {
    at(x, y, z, azimuth, () => {
      const r = h * 0.023;
      for (let i = 0; i < 3; i++) {
        const trunk = (t: number): XYZ => [lean * t * (1.65 - 0.65 * t), t * h, 0];
        beam(m.cedarWood, trunk(i / 3), trunk((i + 1) / 3), r * (2.3 - 0.25 * i));
      }
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4, length = h * (0.29 + random() * 0.17), droop = i % 3;
        sheet(i % 3 ? m.foliagePalm : m.foliageDeep, 2, 4, (u, v) => {
          const width = (u - 0.5) * length * (0.24 * sin(PI * v) + 0.012);
          return [
            lean + length * v * cos(a) - width * sin(a),
            h + length * (0.31 * sin(v * PI) + (0.25 - 0.29 * droop) * v) - Math.abs(width) * 0.75,
            length * v * sin(a) + width * cos(a),
          ];
        });
      }
      bush(m.foliageDeep, lean, h - r, 0, 3 * r, 3 * r, 3 * r);
    });
  }
  function grove(x: number, y: number, z: number, h: number) {
    const r = 0.26 * h;
    beam(walnut, [x, y, z], [x, y + h * 0.93, z], h * 0.047);
    for (const s of sides) {
      beam(walnut, [x, y + 0.47 * h, z], [x + s * r * 0.82, y + h * 0.78, z], h * 0.03);
      bush(m.foliageDeep, x + s * r * 0.8, y + h * 0.8, z, r, r * 0.92, r);
    }
    bush(random() > 0.5 ? m.foliagePalm : m.foliageDeep, x, y + h, z + r / 3, r * 1.2, r, r);
  }
  function lily(x: number, y: number, z: number, size: number, flower: boolean) {
    mesh(new T.CircleGeometry(size, 9, 0.33, 5.98), m.foliagePalm, x, y + 0.016, z).rotateX(-PI / 2).rotateZ(random() * tau);
    if (!flower) return;
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      bush(m.sandstonePink, x + size * 0.24 * cos(a), y + size * 0.29, z + size * 0.24 * sin(a),
        size * 0.24, size * 0.4, size * 0.24);
    }
    bush(m.lanternGlow, x, y + size * 0.4, z, size * 0.2, size * 0.3, size * 0.2);
  }
  // Bake static joinery, foliage and terrain by finish. Moving parts and water stay addressable.
  function finish(): BuiltSceneResult {
    fixed.updateMatrixWorld();
    const batches = new Map<Finish, THREE.BufferGeometry[]>();
    fixed.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const geo = obj.geometry as THREE.BufferGeometry;
      const mat = obj.material as Finish;
      if (waterMeshes.includes(obj)) {
        obj.applyMatrix4(obj.parent!.matrixWorld);
        return;
      }
      if (!batches.has(mat)) batches.set(mat, []);
      batches.get(mat)!.push((geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(obj.matrixWorld));
    });
    for (const surface of waterMeshes) group.add(surface);
    for (const [mat, parts] of batches) {
      const batch = new T.Mesh(mergeGeometries(parts), mat);
      batch.castShadow = !mat.transparent && mat !== m.lanternGlow;
      batch.receiveShadow = true;
      group.add(batch);
    }
    return {
      group, waterMeshes, nightLights, nightEmissiveMaterials: [m.lanternGlow],
      update: (t, dt, night) => { for (const animate of motion) animate(t, dt, night); },
    };
  }
  return { T, m, group, motion, random, tint, walnut, moss, jade, at, box, mesh, oval, bush, drum, beam,
    sheet, water, pool, lamp, pillar, palm, grove, lily, finish };
}

function planting(w: Workshop, x: number, y: number, z: number, scale: number, bloom = false) {
  const { m, sheet, random } = w;
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = scale * (0.42 + random() * 0.56);
    sheet(i % 3 ? m.foliagePalm : w.moss, 2, 3, (u, v) => {
      const d = r * v, width = (u - 0.5) * r * (0.48 * sin(v * PI) + 0.01);
      return [x + d * cos(a) + width * sin(a), y + r * (v * (i % 3 ? 0.8 : 1.4) + 0.32 * sin(v * PI)) - Math.abs(width) * 0.55,
        z + d * sin(a) - width * cos(a)];
    });
  }
  if (bloom) {
    for (let i = 0; i < 4; i++) {
      const r = scale * 0.127;
      w.bush(i % 2 ? m.velvetCrimson : m.sandstonePink, x + 2 * r * sin(i * 2), y + 6 * r, z + 2 * r * cos(i * 2), r, r, r);
    }
  }
}

function apharwat(w: Workshop, suite = false) {
  const { T, m, group, sheet, random, drum, motion } = w;
  const rock = w.tint(m.graniteDark, 0x72829a);
  for (let row = 0; row < 2; row++) {
    const heights = Array.from({ length: 51 }, (_, i) =>
      (suite ? 6 : 9) + 3 * row + 2 * sin(i * 0.79 + row * 3) + 1.5 * cos(i * 0.39) + random() * 3);
    const ridge = (u: number, v: number): XYZ => {
      const i = Math.round(u * 50);
      return [(u - 0.5) * 80 + sin(i) * v, heights[i] * v - (1 - v) * 2,
        -12 - row * 9 - v * 12 + 1.5 * sin(i * 3.4 + row) + cos(i * 0.7)];
    };
    sheet(rock, 50, 2, (u, v) => ridge(u, v * 0.84));
    sheet(m.snowBright, 50, 3, (u, v) => {
      const p = ridge(u, v + (1 - v) * (0.59 + 0.16 * sin(135 * u)));
      p[2] += 0.09;
      return p;
    });
  }
  const base = suite ? -1.7 : -0.55;
  w.oval(m.snowBright, 0, base, -13, 25, 1.6, 10);
  for (let i = 0; i < (suite ? 27 : 42); i++) {
    const flank = i < 12;
    const x = flank ? (i % 2 ? -1 : 1) * ((suite ? 5 : 10) + 4 * random()) : random() * 34 - 17;
    const z = flank ? random() * 12 - (suite ? 17 : 6) : -8 - random() * 9;
    const h = (suite ? 2.8 : 3.7) + random() * 4;
    const y = base + 0.22;
    drum(w.walnut, x, y + h * 0.24, z, 0.07, 0.15, h * 0.6, 5);
    for (let j = 0; j < 3; j++) {
      const cy = y + h * (0.41 + 0.21 * j), r = h * (0.22 - j * 0.037);
      drum(m.foliagePine, x, cy, z, 0, r, 0.48 * h, 7);
      drum(m.snowBright, x, cy + 0.065 * h, z, 0, r * 0.86, 0.43 * h, 7);
    }
  }
  const flakes = new Float32Array((suite ? 230 : 520) * 3);
  for (let i = 0; i < flakes.length; i += 3) {
    flakes[i] = 36 * random() - 18;
    flakes[i + 1] = 15 * random();
    flakes[i + 2] = suite ? -7 - random() * 13 : 11 - random() * 30;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(flakes, 3));
  const snow = new T.Points(geo, new T.PointsMaterial({
    color: 0xffffff, size: 0.065, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  group.add(snow);
  motion.push((t, dt) => {
    snow.position.x = sin(t * 0.38) * 0.85;
    for (let i = 1; i < flakes.length; i += 3) {
      flakes[i] = (flakes[i] + 15 - dt * (0.44 + (i % 7) * 0.06)) % 15;
    }
    geo.attributes.position.needsUpdate = true;
  });
}

function lodge(w: Workshop) {
  const { m, oval, box, beam, at, walnut, sheet, pool, lamp, motion } = w;
  apharwat(w);
  oval(m.snowBright, 0, -1.3, 0, 18, 2.4, 13);
  oval(m.snowBright, -3, 0.2, -2, 14, 2, 8.6);
  oval(m.snowBright, -6, 0.15, 4, 7.6, 1.45, 5);
  for (let i = -2; i <= 2; i++) {
    const front = i % 2 === 0 ? 0 : -0.75;
    at(i * 3.5 - 2, 2, front, 0, () => {
      box(m.graniteDark, 0, -0.62, 0, 3.5, 2.3, 4.5);
      box(m.cedarWood, 0, 2.1, 0, 3.5, 3.5, 4.25);
      for (const s of sides) {
        sheet(walnut, 1, 1, (u, v) => [(u - 0.5) * (3.49 - 3.48 * v), 3.8 + 1.97 * v, s * 2.14]);
        beam(walnut, [0, 5.92, 0], [2 * s, 3.53, 0], 0.22, 5.45);
        beam(m.snowBright, [0, 6.11, 0], [2.04 * s, 3.69, 0], 0.24, 5.55);
        beam(m.cedarWood, [0, 5.7, 2.27], [1.7 * s, 3.71, 2.27], 0.13);
        box(m.lanternGlow, s * 0.3, 4.38, 2.16, 0.48, 0.63, 0.06);
        box(walnut, s * 1.56, 2.05, 2.56, 0.14, 3.65, 0.16);
        for (const y of [0.55, 2.17]) {
          box(m.lanternGlow, s * 0.71, y + 0.69, 2.14, 1.11, 1.17, 0.045);
          box(walnut, s * 0.71, y + 0.69, 2.18, 0.065, 1.26, 0.06);
          box(walnut, 0, y + 0.08, s * 2.36, 3.48, 0.18, 0.84);
          box(m.cedarWood, 0, y + 0.68, s * 2.73, 3.48, 0.09, 0.12);
          for (let k = -4; k <= 4; k++) box(walnut, k * 0.37, y + 0.39, s * 2.73, 0.065, 0.54, 0.07);
          if (i === 2 * s) {
            for (const z of [-1.25, 0, 1.25]) {
              box(m.lanternGlow, Math.sign(i) * 1.76, y + 0.7, z, 0.045, 1, 0.82);
            }
          }
        }
      }
      if (i % 2 === 0) {
        box(m.graniteDark, 1.1, 5.3, -1, 0.59, 2.7, 0.68);
        box(m.snowBright, 1.1, 6.7, -1, 0.76, 0.17, 0.84);
      }
    });
  }
  for (let i = 0; i < 12; i++) {
    const x = -2 - 0.62 * i, z = 5.06 + 0.32 * i;
    box(m.graniteDark, x, 1.55 - i * i * 0.01, z, 0.66, 0.21, 1.31).rotation.y = 0.42;
    if (i % 3 === 0) {
      box(walnut, x, 1.73 - i * i * 0.01, z + 0.71, 0.16, 0.75, 0.16);
      box(m.lanternGlow, x, 2.16 - i * i * 0.01, z + 0.71, 0.21, 0.16, 0.21);
    }
  }
  for (let i = 0; i < 6; i++) box(m.graniteDark, -2, 2.58 - i * 0.18, 2.9 + i * 0.35, 2.9, 0.34, 0.45);
  box(m.graniteDark, 4, 1.82, 4.65, 7.8, 0.57, 4.65);
  pool(4, 2.18, 4.7, 6, 3.12);
  for (const s of sides) {
    box(m.glassClear, 4 + s * 3.68, 3.52, 4.65, 0.035, 2.8, 4.4);
    for (const x of [1, 7]) box(m.graniteDark, x, 0.65, 4.65 + s * 1.6, 0.53, 2.15, 0.58);
  }
  box(m.glassClear, 4, 3.52, 6.84, 7.3, 2.8, 0.045);
  for (let i = 0; i <= 6; i++) {
    const x = 0.32 + i * 7.36 / 6;
    box(walnut, x, 3.52, 6.88, 0.1, 2.9, 0.11);
    box(m.cedarWood, x, 4.91, 4.6, 0.17, 0.23, 5);
    box(m.lanternGlow, x, 4.76, 6.5, 0.14, 0.08, 0.14);
  }
  box(walnut, 4, 5.1, 4.6, 8.01, 0.22, 5.08);
  box(m.snowBright, 4, 5.27, 4.6, 8.07, 0.18, 5.14);
  lamp(4, 3.65, 5.76, 24);
  lamp(-3.5, 4.5, 3.9, 17);
  const mist = w.tint(m.linenIvory, 0xdff9ff);
  Object.assign(mist, { transparent: true, opacity: 0.085, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const steam = at(1.8 + i * 1.08, 2.46, 4.48 + sin(i), 0, () => oval(mist, 0, 0, 0, 0.82, 0.22, 0.62), true);
    motion.push((t) => {
      steam.position.y = 2.62 + 0.21 * sin(t * 0.78 + i * 3);
      steam.scale.x = 1 + 0.29 * sin(t + i);
    });
  }
}

// A flared hip with a kicked ridge in Kerala, a rounded, deep straw skirt in Coorg.
function hip(w: Workshop, x: number, y: number, z: number, a: number, b: number, h: number, straw: boolean) {
  const { m, sheet, box, beam, walnut } = w;
  const roof = straw ? m.thatch : m.terracotta;
  const outline = (side: number, u: number, v: number): XYZ => {
    const f = u * 2 - 1;
    const dx = [f, 1, -f, -1][side], dz = [1, -f, -1, f][side];
    const taper = straw ? v ** 1.55 : v;
    return [
      x + a * dx * (1 - taper * (straw ? 0.69 : 0.45)),
      y + h * (straw ? v : v ** 1.32 + 0.15 * v * dx ** 6),
      z + b * dz * (1 - taper * 0.985),
    ];
  };
  for (let side = 0; side < 4; side++) {
    sheet(roof, straw ? 2 : 6, 5, (u, v) => outline(side, u, v));
    const start = outline(side, 0, 0), end = outline(side, 1, 0);
    beam(straw ? m.thatch : walnut, start, end, straw ? 0.29 : 0.15);
    if (!straw) {
      for (let i = 0; i < 3; i++) {
        beam(m.terracotta, outline(side, 0, i / 3), outline(side, 0, (i + 1) / 3), 0.12);
      }
    }
  }
  box(walnut, x, y - 0.1, z, a * 1.92, 0.13, b * 1.91);
  box(roof, x, y + h, z, a * (straw ? 0.69 : 1.07), 0.14, 0.17);
  if (!straw) {
    for (const s of sides) {
      beam(walnut, [x + s * a * 0.38, y + h, z], [x + s * a * 0.64, y + h * 1.25, z], 0.105);
      beam(walnut, [x, y + h * 0.94, z + 0.23 * b], [x + s * a * 0.35, y + h * 0.27, z + b * 0.72], 0.13);
      sheet(walnut, 1, 1, (u, v) => [x + s * a * u * 0.35 * (1 - v),
        y + h * (0.27 + 0.67 * v), z + b * (0.72 - 0.49 * v)]);
    }
    for (let i = -2; i <= 2; i++) box(m.cedarWood, x + i * a * 0.074, y + h * 0.46, z + b * 0.61, 0.045, h * 0.28, 0.07);
  }
}

function veranda(w: Workshop, straw: boolean) {
  const { m, box, walnut } = w;
  box(m.graniteDark, 0, -0.21, 0, 5.15, 0.43, 4.35);
  box(m.plasterIvory, 0, 1.15, -0.4, 4.6, 2.28, 3.03);
  box(m.teakWood, 0, 0.09, 1.61, 5.2, 0.18, 1.22);
  for (const x of [-2.25, -0.85, 0.85, 2.25]) w.pillar(x, 2, 2.4, 0.13);
  for (const x of [-1.39, 0, 1.39]) {
    box(walnut, x, 1.17, 1.13, 1.23, 1.99, 0.14);
    box(m.lanternGlow, x, 1.22, 1.21, 1.03, 1.64, 0.05);
    box(walnut, x, 1.21, 1.25, 0.07, 1.75, 0.04);
    box(walnut, x, 1.57, 1.26, 1.12, 0.06, 0.045);
  }
  for (const s of sides) {
    box(m.teakWood, s * 2.31, 1.25, -0.42, 0.09, 1.6, 1.59);
    for (let i = -1; i <= 1; i++) box(m.lanternGlow, s * 2.37, 1.25, -0.42 + i * 0.48, 0.05, 1.3, 0.35);
  }
  hip(w, 0, 2.48, 0, 2.93, 2.48, straw ? 2.58 : 1.48, straw);
  for (const x of [-1.4, 0, 1.4]) {
    box(walnut, x, 1.19, -1.94, 1.22, 1.62, 0.1);
    for (const s of sides) box(m.lanternGlow, x + s * 0.28, 1.2, -2.01, 0.45, 1.35, 0.05);
  }
  box(m.cedarWood, 0, 0.34, -2.02, 4.73, 0.14, 0.19);
  if (!straw) {
    box(m.teakWood, 0, 3.74, -0.3, 3.33, 0.94, 2.38);
    for (let i = -2; i <= 2; i++) box(m.lanternGlow, i * 0.55, 3.98, 0.92, 0.44, 0.45, 0.08);
    hip(w, 0, 4.34, -0.3, 2.09, 1.73, 1.1, false);
  }
}

function backwaters(w: Workshop) {
  const { T, m, at, box, sheet, palm, bush, random, water, motion, walnut, moss } = w;
  water(w.mesh(new T.CircleGeometry(100, 64), m.waterLake, 0, -0.09, 0)).rotateX(-PI / 2);
  const bend = (x: number) => 2 + 1.45 * sin(x * 0.41);
  const strip = (mat: Finish, level: number, width: number) =>
    sheet(mat, 56, 1, (u, v) => {
      const x = u * 25 - 11;
      return [x, level, bend(x) + (v - 0.5) * width];
    });
  box(m.sandstoneRed, 1.5, -0.37, 0, 25, 1.05, 19);
  box(moss, 1.5, 0.18, 0, 25, 0.09, 18.97);
  strip(m.marbleCream, 0.27, 3.95);
  water(strip(m.waterPool, 0.3, 3.55));
  for (const [x, s] of [[-7, -1], [0, -1], [7, -1], [-5.7, 1], [10.9, 1]]) {
    const z = bend(x) + s * 4.12;
    at(x, 0.47, z, (s === 1 ? PI : 0) - Math.atan(0.59 * cos(x * 0.41)), () => {
      veranda(w, false);
      for (let i = 0; i < 3; i++) box(m.teakWood, 0, 0.11 - i * 0.11, 2.33 + i * 0.31, 2.74, 0.16, 0.34);
    });
  }
  for (const [x, z] of [[-10, -6], [-9, 6], [-4, -6], [-3, -1.7], [3.6, -1.4], [5, -7.4], [10, -6], [13.5, -1.1], [-1.8, 8], [13.9, 9.1]]) {
    palm(x, 0.21, z, 5.9 + random() * 3.2, 1.8);
  }
  for (let i = 0; i < 104; i++) {
    const x = random() * 24 - 10.5, z = random() * 18 - 9;
    if (Math.abs(z - bend(x)) < 2.45 || (z > 5 && x > 1 && x < 8)) continue;
    bush(i % 3 ? m.foliageDeep : m.foliagePalm, x, 0.52, z, 0.79, 0.38 + random() * 0.6, 0.72);
  }
  box(m.teakWood, 4.2, 0.27, 7.53, 7.25, 0.14, 4.22);
  w.pool(4.2, 0.43, 7.7, 6.4, 3.4);
  for (let i = 0; i < 20; i++) {
    const x = -10.6 + i * 1.25;
    planting(w, x, 0.22, bend(x) + (i % 2 ? -2.18 : 2.18), 0.48 + random() * 0.52, i % 3 === 0);
  }
  for (const x of [-9.7, 12.8]) box(m.sandstoneRed, x, 0.59, -6.2, 0.34, 0.8, 5.8);
  for (let i = 0; i < 24; i++) {
    const x = i * 3 - 35;
    if (i % 2) palm(x, 0, -29, 4.6 + random() * 2.5, 1.7);
    bush(m.foliageDeep, x, 0, -29 + 2 * sin(i), 4, 1 + random() * 2.5, 3.8);
  }

  const boat = at(-15.1, 0, -5.1, -0.87, () => {
    sheet(walnut, 20, 6, (u, v) => {
      const t = u * 2 - 1;
      return [t * 4.2, 0.44 + 0.75 * t ** 6 - 0.72 * sin(v * PI), (1 - t ** 4) * cos(v * PI)];
    });
    box(m.cedarWood, 0, 0.37, 0, 5.9, 0.18, 1.58);
    box(m.lanternGlow, -0.43, 0.96, 0, 4.23, 0.85, 1.32);
    sheet(m.thatch, 10, 10, (u, v) => [(u - 0.59) * 4.91, 1.2 + sin(PI * v) * 0.93, cos(PI * v)]);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.69 - 0.44;
      box(walnut, x, 0.88, 0, 0.1, 0.99, 1.53);
      sheet(walnut, 1, 10, (u, v) => [x + u * 0.065, 1.2 + sin(PI * v) * 0.97, 1.04 * cos(PI * v)]);
    }
  }, true);
  motion.push((t) => {
    boat.position.z = -5.1 + sin(0.12 * t) * 2.2;
    boat.position.x = -15.1 + sin(0.12 * t) * 1.1;
    boat.position.y = sin(t * 0.85) * 0.055;
    boat.rotation.x = 0.024 * sin(t * 0.61);
  });
  w.lamp(0, 2.78, 0.1, 14);
  w.lamp(-5, 2.33, 2.5, 13);
}

function coffeeHills(w: Workshop) {
  const { T, m, at, box, oval, bush, random, grove, pool, moss, lily, walnut } = w;
  oval(moss, 0, -1.96, 0, 18, 2.03, 14);
  for (let i = 0; i < 14; i++) {
    const x = i * 4.5 - 29;
    if (x > 5) continue;
    oval(i % 2 ? m.foliageDeep : m.foliagePalm, x, -2.3, -20 - 5 * sin(i), 10, 5 + random() * 6, 8);
  }
  const pond = w.water(w.mesh(new T.CircleGeometry(1, 64), m.waterLake, 2, 0.2, -2, 4.9, 3.8, 1));
  pond.rotation.x = -PI / 2;
  oval(m.sandstoneGold, 2, -0.46, -2, 5.31, 0.62, 4.21);
  for (let i = 0; i < 36; i++) {
    const a = random() * tau, r = 0.45 + 0.45 * random();
    lily(2 + 4.7 * cos(a) * r, 0.2, -2 + 3.58 * sin(a) * r, 0.14 + random() * 0.25, i % 6 === 0);
  }
  for (const [x, y, z, angle] of [[-8, 1.4, -6.2, 0.32], [0, 1, -10.3, -0.08], [10.5, 0.69, -4.9, -0.92], [12.2, 0.48, 3.7, -1.82], [-4.1, 0.57, 9.8, 2.79]]) {
    oval(m.foliagePalm, x, -1.32, z, 6.5, y + 1.59, 5.18);
    at(x, y + 0.26, z, angle, () => {
      veranda(w, true);
      box(m.teakWood, 0, -0.12, 3.38, 5.13, 0.26, 2.6);
      for (const s of sides) box(m.graniteDark, 2.22 * s, -1.02, 4.42, 0.28, 1.71, 0.28);
      pool(0, 0.15, 3.43, 3.99, 2.18);
      for (const s of sides) box(m.sandstonePink, s * 2.48, 0.59, 3.4, 0.21, 1.45, 2.57);
    });
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 0.22;
    bush(i % 2 ? m.foliagePalm : moss, 2 + 5.3 * cos(a), 0.02, -2 + 4.02 * sin(a), 0.73, 0.51, 0.72);
  }
  for (let i = 0; i < 19; i++) {
    const a = i * tau / 19;
    planting(w, 2 + 5.12 * cos(a), 0.16, -2 + 4.04 * sin(a), 0.66, i % 4 === 0);
  }
  for (let i = 0; i < 15; i++) {
    const x = 8.55 - i * 0.86, z = 5.36 + 0.75 * sin(i * 0.42);
    box(m.sandstoneGold, x, -0.24, z, 0.77, 1.04, 1.23).rotation.y = cos(i * 0.42) * 0.33;
    if (i % 3 === 0) {
      box(walnut, x, 0.51, z - 0.71, 0.2, 0.76, 0.2);
      box(m.lanternGlow, x, 0.93, z - 0.71, 0.24, 0.18, 0.24);
    }
  }
  box(m.teakWood, -4.9, 1.44, 0, 6.12, 0.5, 3.6);
  pool(-4.65, 1.8, 0, 5.5, 3.09, m.graniteDark);
  for (const s of sides) for (const x of [-6.8, -3.2]) box(m.graniteDark, x, 0.35, s * 1.29, 0.42, 1.9, 0.42);
  for (let i = 0; i < 41; i++) {
    const a = i * 2.4;
    const x = 14.5 * cos(a), z = 12.1 * sin(a);
    if (z > 1 || (z < -4 && x > 3)) continue;
    grove(x, -1.4, z, 5 + 4.6 * random());
  }
  for (let i = 0; i < 168; i++) {
    const a = random() * tau, r = 0.49 + 0.46 * random();
    const x = 15.4 * r * cos(a), z = 12 * r * sin(a);
    bush(i % 3 ? m.foliageDeep : m.foliagePalm, x, 0.04, z, 0.89, 0.54 + random() * 0.7, 0.76);
  }
  for (const x of [-15, -12, -9, 10, 13, 16]) {
    grove(x, -1.48, 2.1, 4.6);
    for (let i = 0; i < 6; i++) {
      const z = i * 1.36 - 3;
      bush(m.foliageDeep, x + sin(i), -0.37, z, 1.61, 1.12, 1.05);
    }
  }
  const haze = w.tint(m.linenIvory, 0xe7f1e9);
  Object.assign(haze, { transparent: true, opacity: 0.085, depthWrite: false });
  for (const s of sides) {
    const mist = at(0, 4, -15, 0, () => oval(haze, 0, 0, 0, 11, 0.8, 2.6), true);
    w.motion.push(t => { mist.position.x = s * 9 + 3 * sin(t * 0.09); });
  }
  w.lamp(-4, 3.3, 0.6, 13);
  w.lamp(4.5, 2.28, 4.2, 14);
}

function shore(w: Workshop, suite = false) {
  const { T, m, at, sheet, motion } = w;
  const s = suite ? -1 : 1, y = suite ? -1.3 : 0;
  const coast = (x: number) => 5.5 + 6.4 * (1 - cos(x * 0.079)) + (suite ? 6 : 0);
  sheet(m.sandCoral, 80, 2, (u, v) => {
    const x = (u - 0.5) * 64;
    return [x, y + 0.31 - 0.4 * v ** 3, s * (coast(x) - 22 + 23 * v)];
  });
  const sea = w.tint(m.waterOcean, 0xffffff);
  sea.vertexColors = true;
  sea.transparent = true;
  sea.opacity = 0.91;
  const depths = [0, 1.3, 4, 10, 21, 52, 127];
  const colors = [0xb0ede1, 0x58dcd5, 0x13bdca, 0x1199ba, 0x116491, 0x173f7d, 0x0c3970];
  const ocean = w.water(sheet(sea, 112, 6, (u, v) => {
    const x = (u - 0.5) * 154;
    return [x, y, s * (coast(x) - 1.26 + depths[Math.round(v * 6)])];
  }));
  const vertexColors = new Float32Array(ocean.geometry.attributes.position.count * 3);
  const color = new T.Color();
  for (let i = 0; i < vertexColors.length / 3; i++) {
    color.set(colors[Math.floor(i / 113)]).multiplyScalar(0.96 + 0.08 * sin(i * 1.6)).toArray(vertexColors, 3 * i);
  }
  ocean.geometry.setAttribute("color", new T.BufferAttribute(vertexColors, 3));
  for (let i = 0; i < 3; i++) {
    const foam = w.tint(m.linenIvory, 0xdffffa);
    Object.assign(foam, { transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide });
    const line = at(0, y + 0.028, 0, 0, () => {
      sheet(foam, 100, 1, (u, v) => {
        const x = (u - 0.5) * 48;
        return [x, 0, s * (coast(x) + 0.13 * sin(x * 1.6 + i) + v * (0.09 + 0.075 * cos(x * 3)))];
      });
    }, true);
    line.renderOrder = 2;
    motion.push((t) => {
      const a = (t * 0.13 + i / 3) % 1;
      line.position.z = s * (3.8 - 4.3 * a);
      line.scale.x = 1 + a * 0.018;
      foam.opacity = 0.55 * sin(PI * a);
    });
  }
}

function shell(w: Workshop, a: number, b: number, y: number, rise: number, suite: boolean) {
  const { m, beam, walnut, sheet, box } = w;
  const arc = (u: number, z: number): XYZ =>
    [a * (2 * u - 1), y + rise * (1 - (2 * u - 1) ** 2), z];
  sheet(suite ? m.thatch : m.cedarWood, 16, 4, (u, v) => arc(u, b * (2 * v - 1)));
  const n = suite ? 8 : 3;
  for (let i = 0; i <= n; i++) {
    const z = b * (2 * i / n - 1);
    for (let j = 0; j < 12; j++) beam(walnut, arc(j / 12, z), arc((j + 1) / 12, z), 0.12, 0.15);
  }
  for (let i = 0; i <= 10; i++) {
    const [x, h] = arc(i / 10, 0);
    box(suite ? m.cedarWood : walnut, x, h - 0.024, 0, 0.067, 0.1, b * 2);
  }
}

function loungers(w: Workshop, x: number, z: number, y: number, umbrella: boolean) {
  const { m, box, drum, walnut } = w;
  for (const s of sides) {
    box(walnut, x + s * 0.61, y + 0.17, z, 0.86, 0.22, 1.95);
    box(m.linenIvory, x + s * 0.61, y + 0.32, z + 0.3, 0.83, 0.12, 1.33);
    box(m.linenIvory, x + s * 0.61, y + 0.53, z - 0.63, 0.83, 0.12, 0.76).rotation.x = 0.57;
    box(w.jade, x + s * 0.61, y + 0.4, z + 0.58, 0.65, 0.04, 0.26);
  }
  if (!umbrella) return;
  drum(walnut, x, y + 1.21, z - 0.66, 0.04, 0.045, 2.42);
  drum(m.linenIvory, x, y + 2.36, z - 0.66, 0.09, 1.53, 0.5, 10);
  drum(m.brassGold, x, y + 2.67, z - 0.66, 0.05, 0.07, 0.15);
}

function havelock(w: Workshop) {
  const { m, box, beam, at, walnut, bush, random, palm, grove } = w;
  shore(w);
  w.oval(w.moss, 1, -0.88, -6.7, 20, 1.72, 8.8);
  for (const [x, z, angle] of [[-10.7, -4.9, 0.28], [-4.2, -7.8, 0.17], [2.4, -4.44, 0.12], [9.8, -2.5, -0.25], [13, -9.38, -0.38]]) {
    at(x, 0.26, z, angle, () => {
      for (const s of sides) {
        for (const dx of [-2.45, -0.83, 0.83, 2.45]) {
          box(walnut, dx, 0.72, s * 2.07, 0.15, 1.64, 0.15);
          beam(m.cedarWood, [dx, 0.66, s * 2.07], [dx + 0.55, 1.43, s * 2.07], 0.076);
        }
        box(m.teakWood, s * 2.17, 2.68, -0.35, 0.15, 2.29, 3.61);
        box(m.cedarWood, s * 2.75, 2.07, 0, 0.08, 0.08, 5.25);
      }
      box(m.teakWood, 0, 1.5, 0, 5.68, 0.22, 5.32);
      box(walnut, 0, 2.62, -2.13, 4.35, 2.24, 0.19);
      box(m.lanternGlow, 0, 2.58, -1.98, 3.68, 1.57, 0.05);
      box(m.glassClear, 0, 2.65, 1.23, 4.3, 2.22, 0.05);
      w.sheet(m.cedarWood, 10, 1, (u, v) => {
        const x = (u - 0.5) * 4.44;
        return [x, 3.75 + v * (0.73 - 1.39 * (x / 3.18) ** 2), 1.23];
      });
      for (let i = -3; i <= 3; i++) {
        box(m.cedarWood, i * 0.72, 2.69, 1.26, 0.09, 2.3, 0.13);
        box(m.plasterIvory, i * 0.91, 1.96, 2.6, 0.055, 0.75, 0.055);
      }
      box(m.plasterIvory, 0, 2.33, 2.6, 5.59, 0.06, 0.06);
      box(m.linenIvory, 0, 1.95, 0, 2.4, 0.5, 1.85);
      for (const s of sides) box(m.plasterIvory, s * 2.66, 2.55, 2.46, 0.08, 1.98, 0.08);
      shell(w, 3.18, 2.94, 3.09, 1.39, false);
    });
  }
  box(m.teakWood, -4, 0.37, 1.52, 14.4, 0.29, 5.87);
  w.pool(-4, 0.61, 2.57, 13.7, 3.29);
  for (const x of [-9, -5, -1]) loungers(w, x, -0.23, 0.53, true);
  for (let i = 0; i < 17; i++) {
    const x = i * 1.87 - 14;
    planting(w, x, 0.31, x > 3 ? 1.6 + 0.72 * sin(i) : -1.55, 0.58 + random() * 0.57);
  }
  for (let i = 0; i < 25; i++) grove(random() * 35 - 17, 0.25, -10.5 - 4 * random(), 4.6 + random() * 5.6);
  for (const [x, z] of [[-13, 0], [-7.4, -3], [-2, -3], [0.1, -1], [5.8, -0.84], [7.6, 3.5], [13.7, 2.14], [15.5, -3], [11, -6.3], [3, -10], [-13, -9]]) {
    palm(x, 0.18, z, 6 + random() * 3.75, 1.9, -PI / 2);
  }
  for (let i = 0; i < 78; i++) {
    const x = random() * 31 - 14.5;
    bush(i % 2 ? m.foliagePalm : m.foliageDeep, x, 0.48, -random() * 8 - (x > 4 ? -1 : 2), 0.86, 0.88, 0.86);
  }
  w.lamp(2.6, 3.43, -3.9, 14);
  w.lamp(-5.8, 2.05, 0.4, 12);
}

function cushion(w: Workshop, mat: Finish, x: number, y: number, z: number, width: number, h: number, d: number) {
  return w.mesh(new RoundedBoxGeometry(width, h, d, 1, 0.11), mat, x, y, z);
}

function bed(w: Workshop, x: number, z: number, style: "walnut" | "malabar" | "rosewood" | "bamboo") {
  const { m, at, box, drum, walnut, sheet, jade } = w;
  const chalet = style === "walnut", kerala = style === "malabar", island = style === "bamboo";
  const runner = chalet ? m.velvetCrimson : kerala ? jade : island ? m.canvasCream : m.terracotta;
  const sheer = w.tint(m.linenIvory, 0xfff7e9);
  Object.assign(sheer, { transparent: true, opacity: 0.73, depthWrite: false });
  at(x, 0, z, 0, () => {
    box(runner, 0, 0.022, 0.18, 3.62, 0.038, 3.95);
    box(m.canvasCream, 0, 0.046, 0.18, 3.46, 0.018, 3.77);
    for (let i = -8; i <= 8; i++) {
      box(runner, i * 0.192, 0.061, 1.93, 0.093, 0.009, 0.093).rotation.y = PI / 4;
    }
    box(walnut, 0, 0.33, 0, 2.72, 0.33, 2.9);
    box(walnut, 0, 0.84, -1.39, 2.76, 1.49, 0.14);
    for (let i = -7; i <= 7; i++) {
      box(kerala ? m.cedarWood : runner, i * 0.174, 1.17, -1.31, 0.142, 0.69, 0.05);
      box(m.brassGold, i * 0.174, 1.4, -1.272, 0.085, 0.085, 0.03).rotation.z = PI / 4;
    }
    cushion(w, m.linenIvory, 0, 0.649, 0, 2.68, 0.39, 2.87);
    cushion(w, m.linenIvory, 0, 0.82, 0.31, 2.76, 0.19, 2.31);
    cushion(w, runner, 0, 0.93, 0.93, 2.79, 0.085, 0.66);
    for (const s of sides) {
      cushion(w, m.linenIvory, s * 0.62, 1.09, -0.94, 1.15, 0.61, 0.32).rotation.x = -0.31;
      cushion(w, kerala ? m.sandstoneGold : runner, s * 0.52, 1.11, -0.66, 0.53, 0.5, 0.22).rotation.z = s * 0.16;
      box(m.brassGold, 0, 0.977, 0.93 + s * 0.24, 2.72, 0.012, 0.025);
      box(runner, s * 1.38, 0.69, 0.93, 0.06, 0.53, 0.64);
      box(walnut, s * 1.84, 0.39, -1.03, 0.69, 0.66, 0.69);
      box(m.teakWood, s * 1.84, 0.59, -0.68, 0.61, 0.18, 0.04);
      drum(m.brassGold, s * 1.84, 0.99, -1.03, 0.037, 0.09, 0.56);
      drum(m.lanternGlow, s * 1.84, 1.4, -1.03, 0.18, 0.32, 0.36, 14);
      if (chalet) continue;
      box(walnut, 0, 2.94, s * 1.46, 2.94, 0.093, 0.095);
      box(walnut, 1.39 * s, 2.94, 0, 0.095, 0.093, 2.9);
      for (const end of sides) {
        const px = 1.39 * s, pz = 1.46 * end;
        drum(walnut, px, 1.56, pz, 0.047, 0.073, 3.06);
        for (const y of [0.32, 0.97, 2.86]) drum(m.brassGold, px, y, pz, 0.085, 0.092, 0.079);
        if (kerala) continue;
        sheet(sheer, 12, 10, (u, v) => {
          const spread = 0.08 + 0.71 * v ** 3 + 0.3 * Math.exp(-((v * 6) ** 2));
          return [px - s * (u - 0.13) * spread, 0.09 + 2.82 * v,
            pz + end * (0.08 + 0.048 * sin(u * 24) + 0.13 * sin(v * PI * 1.4))];
        });
        box(m.brassGold, px - 0.04 * s, 0.98, pz + 0.21 * end, 0.23, 0.074, 0.14);
      }
    }
    if (style === "rosewood") {
      box(walnut, 0, 0.81, 1.46, 2.75, 0.085, 0.09);
      for (let i = -6; i <= 6; i++) box(walnut, 0.205 * i, 0.63, 1.46, 0.053, 0.46, 0.056);
    }
  });
}

function room(w: Workshop, depth = 6) {
  const { m, box, walnut } = w;
  box(walnut, 0, -0.24, 3 - depth / 2, 10, 0.39, depth);
  for (let i = 0; i < 25; i++) {
    box(i % 5 ? m.teakWood : m.cedarWood, 0, -0.026, 3 - (i + 0.5) * depth / 25, 9.98, 0.052, depth / 25 - 0.009);
  }
  box(m.brassGold, 0, -0.19, 3.01, 10, 0.026, 0.033);
}

function lounge(w: Workshop, x: number, z: number, color: Finish) {
  const { m, box, walnut, drum } = w;
  box(walnut, x, 0.2, z, 2.48, 0.31, 0.96);
  cushion(w, m.canvasCream, x, 0.43, z, 2.42, 0.22, 0.92);
  cushion(w, m.linenIvory, x, 0.81, z - 0.41, 2.46, 0.78, 0.23).rotation.x = -0.16;
  for (const s of sides) {
    box(walnut, x + s * 1.23, 0.47, z, 0.1, 0.66, 1);
    cushion(w, color, x + s * 0.84, 0.8, z - 0.11, 0.55, 0.52, 0.26).rotation.z = s * 0.24;
  }
  drum(walnut, x, 0.21, z + 1.32, 0.16, 0.33, 0.41);
  drum(m.marbleCream, x, 0.47, z + 1.32, 0.61, 0.59, 0.1, 20);
  drum(m.brassGold, x, 0.57, z + 1.32, 0.23, 0.13, 0.1, 14);
}

function chalet(w: Workshop) {
  const { T, m, at, box, beam, walnut, lamp, motion } = w;
  apharwat(w, true);
  room(w, 9);
  bed(w, 2.41, 0.04, "walnut");
  lounge(w, -3.19, -0.08, m.velvetCrimson);
  box(m.plasterIvory, -4.96, 2.12, -3.15, 0.18, 4.26, 5.7);
  box(m.cedarWood, 0, 4.38, -1.6, 10.38, 0.29, 9.69);
  for (let i = -3; i <= 3; i++) box(walnut, i * 1.56, 4.13, -1.56, 0.16, 0.28, 9.51);
  for (let i = -2; i <= 2; i++) {
    for (let j = -1; j <= 1; j++) {
      const x = i * 1.56, z = -1.4 + j * 2.61;
      for (const s of sides) for (const end of sides) {
        beam(m.cedarWood, [x, 4.06, z + s * 1.28], [x + end * 0.76, 4.06, z], 0.085);
      }
      box(m.brassGold, x, 4.09, z, 0.37, 0.08, 0.37).rotation.y = PI / 4;
    }
  }
  box(m.glassClear, 0, 2.02, -5.92, 9.87, 4.08, 0.055);
  for (let i = -3; i <= 3; i++) box(walnut, i * 1.62, 2.08, -5.9, 0.13, 4.23, 0.16);
  box(m.cedarWood, 0, -0.13, -7.05, 10, 0.25, 2.29);
  for (let i = -12; i <= 12; i++) box(walnut, i * 0.41, 0.51, -8.09, 0.075, 1.08, 0.08);
  box(m.cedarWood, 0, 1.05, -8.09, 10, 0.129, 0.18);
  box(m.snowBright, 0, 1.15, -8.09, 10, 0.085, 0.21);
  at(-2.06, 0, -2.36, 0.52, () => {
    box(m.graniteDark, 0, 0.8, -0.34, 2.4, 1.6, 0.59);
    box(m.graniteDark, 0, 2.9, -0.34, 1.06, 2.6, 0.59);
    box(walnut, 0, 0.77, 0, 1.69, 1.29, 0.17);
    box(m.graniteDark, 0, 0.13, 0.15, 2.94, 0.26, 1.24);
    for (let row = 0; row < 14; row++) {
      const count = 3 + row % 2;
      for (let i = 0; i < count; i++) {
        if (row < 5 && i > 0 && i < count - 1) continue;
        const span = row < 5 ? 0.43 : (row === 5 ? 2.46 : 1.08) / count;
        const x = row < 5 ? (i ? 1 : -1) * 1.02 : (i - (count - 1) / 2) * span;
        box(m.graniteDark, x, 0.37 + row * 0.276, 0.16, span - 0.021, 0.257, 0.49 + 0.14 * w.random());
      }
    }
    box(walnut, 0, 1.64, 0.18, 2.9, 0.19, 0.91);
    for (const s of sides) beam(m.cedarWood, [-0.64, 0.33, 0.41 + s * 0.12], [0.64, 0.41, 0.41 - s * 0.12], 0.14);
  });
  const flame = w.tint(m.lanternGlow, 0xff7e18);
  flame.emissive.setHex(0xff550a);
  flame.emissiveIntensity = 3;
  for (let i = -3; i <= 3; i++) {
    const fire = at(-1.82 + i * 0.14, 0.41, -1.96 - i * 0.08, 0, () => {
      w.drum(i % 2 ? m.lanternGlow : flame, 0, 0.28, 0, 0.013, 0.135, 0.58, 7);
    }, true);
    motion.push((t) => { fire.scale.y = 0.88 + 0.28 * sin(13 * t + i) + 0.17 * sin(22 * t + 3 * i); });
  }
  const glow = new T.PointLight(0xff6e21, 4, 5);
  glow.position.set(-1.56, 0.89, -1.42);
  w.group.add(glow);
  motion.push((t, dt, night) => { glow.intensity = 3 + 2 * night + 0.5 * sin(t * 13) + 0.36 * sin(t * 21); });
  lamp(2.48, 2.63, -0.8, 12);
  lamp(-2.3, 2.7, 0.63, 9);
}

function rafters(w: Workshop, courtyard: boolean) {
  const { m, box, beam, walnut } = w;
  for (const s of sides) {
    const start = courtyard && s > 0 ? -0.66 : -3.28;
    const d = 3.12 - start;
    const mid = (3.12 + start) / 2;
    const top: XYZ = [0, 5.65, mid], eave: XYZ = [s * 5.28, 3.57, mid];
    beam(courtyard ? m.terracotta : m.thatch, top, eave, 0.24, d);
    beam(m.cedarWood, [0, 5.49, mid], [s * 5.25, 3.41, mid], 0.14, d);
    for (let j = 0; j <= 7; j++) {
      const z = start + d * j / 7;
      beam(walnut, [0, 5.36, z], [s * 5.25, 3.29, z], 0.17);
    }
    for (let i = 1; i <= 7; i++) box(m.teakWood, s * i * 0.65, 5.37 - i * 0.256, mid, 0.11, 0.1, d);
    box(walnut, s * 4.82, 3.45, mid, 0.22, 0.26, d);
  }
  box(walnut, 0, 5.29, 0, 0.25, 0.32, 6.64);
}

function pendant(w: Workshop, x: number, z: number, ceiling: number) {
  const { m, box, drum, at, motion } = w;
  const chain = at(x, ceiling, z, 0, () => {
    const h = ceiling - 2.13;
    box(m.brassGold, 0, -h / 2, 0, 0.023, h, 0.023);
    drum(m.brassGold, 0, -h, 0, 0.34, 0.19, 0.12, 16);
    drum(m.brassGold, 0, -h + 0.18, 0.004, 0.053, 0.15, 0.33);
    for (let i = 0; i < 6; i++) {
      w.bush(m.lanternGlow, 0.26 * cos(i * PI / 3), -h + 0.12, 0.26 * sin(i * PI / 3), 0.05, 0.115, 0.05);
    }
  }, true);
  motion.push(t => { chain.rotation.z = 0.019 * sin(t * 0.71 + x); });
}

function malabar(w: Workshop) {
  const { T, m, box, drum, palm, walnut, random, bush } = w;
  room(w);
  rafters(w, true);
  bed(w, -2.55, -0.17, "malabar");
  for (const x of [-4.8, -0.28, 4.77]) w.pillar(x, -2.88, 3.64, 0.21);
  box(walnut, -2.49, 3.54, -2.91, 5.1, 0.19, 0.28);
  box(walnut, -4.93, 1.73, -0.88, 0.17, 3.46, 4.27);
  for (let i = 0; i < 9; i++) {
    const x = -4.58 + i * 0.48;
    box(m.teakWood, x, 1.72, -2.88, 0.45, 3.38, 0.13);
    for (let j = 1; j < 6; j++) {
      box(j % 2 ? w.jade : m.terracotta, x, 0.19 + j * 0.51, -2.79, 0.21, 0.21, 0.05).rotation.z = PI / 4;
      box(m.brassGold, x, 0.19 + j * 0.51, -2.75, 0.095, 0.095, 0.035).rotation.z = PI / 4;
    }
  }
  for (const x of [0.09, 4.61]) {
    w.at(x, 0, -2.92, x < 1 ? -0.99 : 0.99, () => {
      box(m.teakWood, 0, 1.55, 0, 1.1, 3.1, 0.14);
      for (let i = 0; i < 3; i++) box(walnut, 0, 0.55 + 0.99 * i, 0.09, 0.88, 0.79, 0.086);
    });
  }
  pendant(w, -3.7, 1.57, 3.77);
  pendant(w, 0.68, 0.21, 5.08);
  w.at(3.26, 0, 1.1, -PI / 2, () => lounge(w, 0, 0, w.jade));
  box(m.graniteDark, 2.46, 0.04, -1.93, 4.63, 0.08, 2.12);
  box(m.sandstoneRed, 4.72, 1.21, -1.98, 0.19, 2.44, 2.03);
  box(m.brassGold, 4.56, 2.13, -1.95, 0.89, 0.072, 0.08);
  drum(m.brassGold, 4.14, 2.06, -1.95, 0.15, 0.23, 0.1, 14);
  drum(m.graniteDark, 1.8, 0.21, -2, 0.56, 0.69, 0.33, 18);
  drum(m.brassGold, 1.8, 0.49, -2, 0.79, 0.45, 0.32, 24);
  w.water(w.mesh(new T.CircleGeometry(0.715, 24), m.waterLake, 1.8, 0.659, -2)).rotateX(-PI / 2);
  w.lily(1.7, 0.66, -1.91, 0.23, true);
  for (let i = 0; i < 6; i++) planting(w, 3.23 + i * 0.19, 0.09, -2.51, 0.51 + random() * 0.38, i % 2 === 0);
  palm(3.7, 0.05, -2.3, 3.73, 0.56, 2.43);
  box(m.teakWood, 0, 0.084, -3.49, 10, 0.16, 0.98);
  w.water(w.sheet(m.waterPool, 42, 1, (u, v) => {
    const x = u * 34 - 17;
    return [x, 0.14, -5.41 + (v - 0.5) * 3.45 + 0.41 * sin(0.42 * x)];
  }));
  box(w.moss, 0, -0.29, -11.09, 36, 0.68, 8.98);
  for (let i = 0; i < 14; i++) w.grove(i * 2.6 - 17, -0.51, -12.2, 3.2 + random() * 2.6);
  for (let i = 0; i < 9; i++) palm(i * 3.6 - 14, 0, -8 - 3 * random(), 3 + random() * 4, 1.42);
  for (let i = 0; i < 46; i++) {
    bush(i % 2 ? m.foliagePalm : m.foliageDeep, random() * 24 - 12, 0.28, -7.5 - 2 * random(), 1, 0.9, 1);
  }
  w.lamp(-2, 2.32, 0, 12);
  w.lamp(1.52, 2.2, -1.65, 9);
}

function lilyVilla(w: Workshop) {
  const { m, box, walnut, random, grove, bush } = w;
  room(w);
  rafters(w, false);
  w.at(0.8, 0, -1.54, PI / 6, () => bed(w, 0, 0, "rosewood"));
  lounge(w, -3.1, -0.12, w.moss);
  for (const s of sides) {
    w.pillar(s * 4.81, -2.85, 3.52, 0.22);
    box(m.plasterIvory, s * 4.93, 1.72, -2.14, 0.15, 3.5, 1.65);
    box(m.sandstonePink, s * 4.78, 0.91, -5.04, 0.24, 2.33, 4.3);
    box(m.graniteDark, s * 4.78, 2.11, -5.04, 0.32, 0.12, 4.44);
    box(walnut, s * 4.58, 1.42, -4.73, 0.22, 0.36, 0.75);
    box(m.lanternGlow, s * 4.45, 1.42, -4.73, 0.05, 0.2, 0.59);
  }
  box(m.plasterIvory, -3.88, 1.72, -2.98, 1.75, 3.53, 0.18);
  box(m.teakWood, -3.56, 0, -4.99, 2.4, 0.18, 4.07);
  loungers(w, -3.5, -5.48, 0.09, false);
  w.pool(1.1, 0.2, -5.53, 6.68, 4.93, m.graniteDark);
  w.water(w.mesh(new w.T.PlaneGeometry(2, 3.71), m.waterLake, 3.36, 0.215, -5)).rotateX(-PI / 2);
  for (let i = 0; i < 18; i++) {
    w.lily(3.14 + random() * 1.07, 0.218, -3.46 - 3.18 * random(), 0.14 + random() * 0.14, i % 4 === 0);
  }
  for (let i = 0; i < 5; i++) box(m.marbleCream, 2.42, 0.24, -3.48 - 0.75 * i, 0.68, 0.16, 0.57);
  box(m.foliageDeep, 0, -1.9, -10, 34, 2, 6);
  for (let i = 0; i < 30; i++) grove(random() * 29 - 16, -1.44, -9 - 5 * random(), 3 + 5.4 * random());
  for (let i = 0; i < 40; i++) bush(i % 3 ? m.foliageDeep : w.moss, random() * 24 - 12, 0, -8.2, 1.13, 1.7, 1.17);
  for (let i = 0; i < 11; i++) planting(w, 4.39, 0.23, -3.31 - 0.32 * i, 0.52 + random() * 0.33);
  pendant(w, -2.72, -1.74, 4.23);
  w.lamp(0.1, 2.2, -0.4, 12);
  w.lamp(3.83, 1.57, -4.83, 8);
}

function lagoonVilla(w: Workshop) {
  const { m, at, box, palm, walnut } = w;
  room(w);
  shore(w, true);
  shell(w, 5.28, 3.47, 3.39, 2.19, true);
  bed(w, -1.71, -0.16, "bamboo");
  at(3.92, 0, 0.21, -PI / 2, () => lounge(w, 0, 0, w.jade));
  for (const s of sides) {
    for (const z of [-6.37, -2.83, 2.49]) box(walnut, 4.57 * s, -0.98, z, 0.25, 2.17, 0.25);
    box(m.teakWood, s * 4.98, 1.75, -1.51, 0.18, 3.53, 3.11);
    box(m.glassClear, s * 3.49, 1.7, -3, 2.83, 3.41, 0.04);
    for (const x of [2.08, 3.51, 4.92]) box(walnut, s * x, 1.76, -2.98, 0.087, 3.55, 0.12);
    box(m.cedarWood, 3.91 * s, 0.51, -6.7, 1.96, 0.076, 0.09);
    for (let i = 0; i < 6; i++) box(walnut, s * (3 + i * 0.38), 0.27, -6.7, 0.044, 0.53, 0.044);
    palm(s * 5.9, -1.1, -7.24, 5.96, -s * 2.1, 0);
    palm(s * 9, -1.1, -10, 6.51, -s * 1.3, 0);
    pendant(w, s * 3.65, -1.26, 4.42);
  }
  for (const s of sides) {
    w.drum(m.terracotta, 4.36 * s, 0.36, -2.21, 0.37, 0.23, 0.72, 12);
    planting(w, 4.36 * s, 0.68, -2.21, 1.07);
  }
  box(walnut, 0, 3.54, -2.99, 9.94, 0.18, 0.22);
  box(m.teakWood, 0, -0.15, -4.92, 10, 0.3, 3.87);
  w.pool(0, 0.39, -4.92, 5.85, 3.29, m.graniteDark);
  for (let i = 0; i < 3; i++) box(m.cedarWood, 0, 0.06 + 0.1 * i, -2.67 - i * 0.19, 2.7, 0.12, 0.21);
  at(3.95, 0.01, -5.23, PI, () => loungers(w, 0, 0, 0, false));
  w.lamp(-1.52, 2.61, 0, 11);
  w.lamp(3.53, 2.2, -2.71, 10);
}

function build(sculpt: (w: Workshop) => void): PropertySceneBuilder["buildEstate"] {
  return (T, mats) => {
    const w = workshop(T, mats);
    sculpt(w);
    return w.finish();
  };
}

export const NATURE_ISLAND_BUILDERS: PropertySceneBuilder[] = [
  { id: "khyber-gulmarg", buildEstate: build(lodge), buildSuite: build(chalet) },
  { id: "kumarakom-lake-resort", buildEstate: build(backwaters), buildSuite: build(malabar) },
  { id: "evolve-back-coorg", buildEstate: build(coffeeHills), buildSuite: build(lilyVilla) },
  { id: "taj-exotica-andamans", buildEstate: build(havelock), buildSuite: build(lagoonVilla) },
];
