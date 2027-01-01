import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Engine = typeof THREE;
type Mat = THREE.MeshStandardMaterial;
type Group = THREE.Group;
type XYZ = [number, number, number];
const { sin, cos, PI } = Math;
const sides = [-1, 1];
const circle = PI * 2;

function studio(T: Engine, m: MaterialLibrary) {
  const group = new T.Group(), fixed = new T.Group();
  const nightLights: THREE.PointLight[] = [], waterMeshes: THREE.Mesh[] = [];
  const glow = m.lanternGlow, brass = m.brassGold, stone = m.sandstoneGold;
  const timber = m.teakWood, ivory = m.plasterIvory;
  function tint(base: Mat, color: number) {
    const mat = base.clone();
    mat.color.setHex(color);
    return mat;
  }
  const dark = tint(timber, 0x472521), shade = tint(ivory, 0x342527);
  const pane = tint(m.glassClear, 0x35404a);
  pane.transparent = false;
  pane.depthWrite = true;
  pane.opacity = 1;
  pane.emissive.setHex(0xba6329);
  const nightEmissiveMaterials = [glow];
  function at(p: Group, x: number, y: number, z: number, yaw = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    p.add(g);
    return g;
  }
  function light(x: number, y: number, z: number, power = 18, radius = 10) {
    const lamp = new T.PointLight(0xffb462, power, radius);
    lamp.position.set(x, y, z);
    group.add(lamp);
    nightLights.push(lamp);
  }
  const cube = new T.BoxGeometry(), orb = new T.SphereGeometry(1, 10, 6);
  const rock = new T.IcosahedronGeometry(1), drop = new T.OctahedronGeometry(1);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 8);
  const taper = new T.CylinderGeometry(0.66, 1, 1, 8);
  const cone = new T.ConeGeometry(1, 1, 8);
  const sheet = new T.PlaneGeometry();
  function mesh(p: Group, geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number,
    w: number, h: number, d: number) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.castShadow = mat !== glow && !mat.transparent;
    obj.receiveShadow = mat !== glow;
    p.add(obj);
    return obj;
  }
  function box(p: Group, mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number) {
    return mesh(p, cube, mat, x, y, z, w, h, d);
  }
  function round(p: Group, mat: Mat, x: number, y: number, z: number, r: number, h: number, geo: THREE.BufferGeometry = cylinder) {
    return mesh(p, geo, mat, x, y, z, r, h, r);
  }
  function beam(p: Group, mat: Mat, a: XYZ, b: XYZ, width: number, depth = width) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const obj = box(p, mat, mid.x, mid.y, mid.z, width, start.distanceTo(end), depth);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
    return obj;
  }
  function profile(points: number[][], n = 12) {
    return new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n);
  }
  function relief(points: number[][], bevel = 0) {
    const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(path, { depth: 1, bevelEnabled: !!bevel, bevelSize: bevel,
      bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, -0.5);
  }
  function lintel(cusps: number) {
    const points = [[-0.5, 1.12]];
    const n = cusps ? cusps * 2 : 12;
    for (let i = 0; i <= n; i++) {
      const a = i * PI / n, r = cusps && i % 2 ? 1.09 : 1;
      points.push([-0.5 * cos(a) * r, sin(a) * r]);
    }
    return relief([...points, [0.5, 1.12]]);
  }
  const arch = lintel(0), cusp = lintel(7);
  const pediment = relief([[-0.5, 0], [0.5, 0], [0, 1]], 0.012);
  function water(mat: Mat, x: number, y: number, z: number, w: number, d: number, disk = false) {
    const surface = mesh(group, disk ? new T.CircleGeometry(0.5, 36) : sheet, mat, x, y, z, w, d, 1);
    surface.rotation.x = -PI / 2;
    surface.castShadow = false;
    waterMeshes.push(surface);
  }
  function pool(x: number, y: number, z: number, w: number, d: number, rim: Mat, mat: Mat = m.waterPool, infinity = false) {
    box(fixed, m.marbleEmerald, x, y - 0.13, z, w, 0.18, d);
    for (const s of sides) {
      box(fixed, rim, x + s * (w / 2 + 0.12), y - 0.08, z, 0.24, 0.29, d + 0.48);
      box(fixed, rim, x, y - (infinity && s === 1 ? 0.16 : 0.08), z + s * (d / 2 + 0.12), w, 0.29, 0.24);
    }
    water(mat, x, y, z, w, d);
  }
  function lantern(p: Group, x: number, y: number, z: number, r = 0.12) {
    round(p, glow, x, y, z, r, r * 2.2);
    round(p, brass, x, y + r * 1.45, z, r * 1.42, r, cone);
    box(p, brass, x, y - r * 1.18, z, r * 2.2, r * 0.22, r * 2.2);
  }
  function rail(p: Group, mat: Mat, x: number, y: number, z: number, w: number, h: number, count: number, turned = false) {
    for (const t of [0.08, 0.94]) box(p, mat, x, y + h * t, z, w, h * 0.15, h * 0.26);
    for (let i = 0; i <= count; i++) {
      const u = x + (i / count - 0.5) * (w - h * 0.2);
      box(p, mat, u, y + h * 0.5, z, h * 0.105, h * 0.8, h * 0.105);
      if (turned) mesh(p, drop, mat, u, y + h * 0.43, z, h * 0.14, h * 0.25, h * 0.14);
    }
  }
  function windowBay(p: Group, x: number, y: number, z: number, w: number, h: number, mat: Mat, scallop = false) {
    box(p, shade, x, y + h / 2, z, w, h, 0.08);
    box(p, pane, x, y + h * 0.47, z + 0.048, w * 0.73, h * 0.84, 0.03);
    mesh(p, scallop ? cusp : arch, mat, x, y + h * 0.68, z + 0.09, w, h * 0.29, 0.19);
    box(p, mat, x, y, z + 0.08, w * 1.17, 0.09, 0.26);
  }

  // Batch repeated masonry and fittings in local space so a whole boat can still move.
  function batch(source: Group, target: Group) {
    const batches = new Map<string, THREE.Mesh[]>();
    source.updateMatrixWorld();
    source.traverse(obj => {
      if (!(obj instanceof T.Mesh)) return;
      const key = obj.geometry.id + "/" + obj.material.id;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key)!.push(obj);
    });
    for (const parts of batches.values()) {
      const first = parts[0];
      if (first.material === pane) nightEmissiveMaterials.push(pane);
      const result = new T.InstancedMesh(first.geometry, first.material, parts.length);
      parts.forEach((part, i) => result.setMatrixAt(i, part.matrixWorld));
      result.castShadow = first.castShadow;
      result.receiveShadow = first.receiveShadow;
      target.add(result);
    }
    source.clear();
  }
  function finish(update?: BuiltSceneResult["update"]): BuiltSceneResult {
    batch(fixed, group);
    return { group, nightLights, nightEmissiveMaterials, waterMeshes, update };
  }
  return { T, m, group, fixed, nightEmissiveMaterials, glow, brass, stone, timber, ivory, dark, shade, pane, tint, at, light,
    orb, rock, drop, taper, cone, sheet, mesh, box, round, beam, profile, relief, arch, cusp, pediment,
    water, pool, lantern, rail, windowBay, batch, finish };
}

type Studio = ReturnType<typeof studio>;

function tree(a: Studio, x: number, y: number, z: number, h: number, banyan = false) {
  const { fixed, m, at, dark, beam, mesh, rock } = a;
  const trunk = at(fixed, x, y, z, x + z);
  trunk.scale.setScalar(h);
  beam(trunk, dark, [0, 0, 0], [0.04, 0.73, 0], 0.083);
  for (let i = 0; i < 8; i++) {
    const branch = at(trunk, 0, 0, 0, i * 2.4);
    const l = (0.17 + (i % 4) * 0.069) * (banyan ? 1.5 : 1);
    const top = 1.08 - l * 0.48 + sin(i * 3) * 0.1;
    beam(branch, dark, [0, 0.38 + 0.04 * (i % 4), 0], [l, top, 0], 0.046);
    if (banyan) beam(branch, dark, [l * 0.78, 0, 0.03], [l * 0.81, top - 0.06, 0], 0.016);
    mesh(branch, rock, i % 3 ? m.foliageDeep : m.foliagePalm, l, top, 0, 0.32, 0.24, 0.29).rotation.z = i;
    mesh(branch, rock, m.foliagePine, l, top - 0.11, 0, 0.23, 0.17, 0.27);
  }
}

function palm(a: Studio, x: number, y: number, z: number, h: number, lean: number) {
  const { fixed, m, at, beam, mesh, drop } = a;
  const p = at(fixed, x, y, z, sin(x * 3) * 0.6);
  p.scale.setScalar(h);
  beam(p, m.teakWood, [0, 0, 0], [lean * 0.76, 0.55, 0], 0.045);
  beam(p, m.cedarWood, [lean * 0.76, 0.54, 0], [lean, 1, 0], 0.033);
  for (let i = 0; i < 11; i++) {
    const crown = at(p, lean, 1, 0, i * 2.4 + h);
    crown.rotation.z = i * 0.071 - 0.34;
    for (let j = 0; j < 4; j++) {
      const u = j * 0.1 + 0.05;
      const leaf = mesh(crown, drop, i % 2 ? m.foliagePalm : m.foliageDeep,
        u, 1.13 * u - 3.7 * u * u, 0, 0.102, 0.015, 0.075 - 0.009 * j);
      leaf.rotation.z = Math.atan(1.13 - 7.4 * u);
    }
  }
}

function spire(a: Studio, p: Group, x: number, y: number, z: number, size: number) {
  const { m, at, box, round, cone, brass, stone, profile, windowBay } = a;
  const g = at(p, x, y, z), basalt = m.graniteDark;
  g.scale.setScalar(size);
  box(g, basalt, 0, 0.75, 0, 2.3, 1.5, 2.3);
  for (let i = 0; i < 4; i++) {
    const side = at(g, 0, 0, 0, i * PI / 2);
    windowBay(side, 0, 0.05, 1.16, 0.77, 1.32, basalt, true);
    for (const s of sides) box(side, stone, s * 0.75, 0.76, 1.17, 0.1, 1.42, 0.11);
  }
  box(g, basalt, 0, 1.53, 0, 2.68, 0.18, 2.68);
  const ribs = profile([[1.3, 0], [1.23, 0.48], [1.04, 1.32], [0.72, 2.12], [0.27, 2.92]], 12);
  for (let i = 0; i < 2; i++) round(g, basalt, 0, 1.59, 0, 1, 1, ribs).rotation.y = i * PI / 12;
  for (let j = 0; j < 6; j++) {
    const r = 1.38 - j * 0.1 - j * j * 0.021;
    round(g, basalt, 0, 1.76 + j * 0.53, 0, r, 0.115);
  }
  round(g, stone, 0, 4.53, 0, 0.36, 0.19);
  round(g, brass, 0, 4.96, 0, 0.15, 0.75, cone);
}

function ghat(a: Studio, height: number, basalt: Mat) {
  const { fixed, m, box, water, lantern } = a;
  water(m.waterLake, 0, 0, 11, 88, 64);
  for (let i = 0; i < 21; i++) {
    const y = height * (1 - i / 21), z = 2.06 + i * 0.265;
    box(fixed, i % 7 ? basalt : m.sandstoneGold, 0, y / 2 - 0.04, z, 19 + i * 0.18, y, 0.39);
    if (i % 7 === 0) {
      for (const x of [-8.5, -3.6, 3.6, 8.5]) {
        box(fixed, basalt, x, y + 0.1, z + 0.38, 0.67, 0.86, 1.08);
        lantern(fixed, x, y + 0.72, z + 0.38, 0.16);
      }
    }
  }
}

function riverTraffic(a: Studio, bajra: boolean) {
  const { T, group, m, batch, at, box, lantern, relief, mesh, drop, glow, brass, dark } = a;
  const hull = relief([[-2.35, 0.53], [-1.72, -0.1], [1.65, -0.1], [2.35, 0.58], [1.25, 0.31], [-1.4, 0.31]]);
  const boats = (bajra ? [-6, 0.5, 7] : [-2.8]).map((x, i) => {
    const boat = at(group, x, 0, 9 + i % 2 * 2.4, i * 0.35 - 0.29);
    const deck = new T.Group();
    mesh(deck, hull, dark, 0, 0, 0, 1, 1, 0.91);
    box(deck, m.cedarWood, 0, 0.32, 0, 3.4, 0.055, 0.86);
    for (const s of sides) {
      box(deck, m.sandstoneRed, 0, 0.34, s * 0.45, 3.33, 0.07, 0.06);
      for (const u of sides) box(deck, dark, s * 0.94, 0.75, u * 0.4, 0.055, 0.82, 0.055);
      lantern(deck, s * 1.55, 0.49, 0, 0.105);
      box(deck, bajra ? m.canvasCream : m.velvetCrimson, 0, 1.22, s * 0.26, 2.35, 0.085, 0.58).rotation.x = s * 0.31;
    }
    batch(deck, boat);
    return boat;
  });
  const diyas = at(group, 0, 0, 0), tray = new T.Group();
  for (let i = 0; i < (bajra ? 49 : 13); i++) {
    const x = 10 * sin(i * 4.6), z = 8.25 + (i % 9) * 0.76 + sin(i);
    mesh(tray, drop, brass, x, 0.025, z, 0.157, 0.07, 0.157);
    mesh(tray, drop, glow, x, 0.16, z, 0.071, 0.14, 0.071);
  }
  batch(tray, diyas);
  return (t: number) => {
    boats.forEach((boat, i) => {
      boat.position.y = 0.039 * sin(t * 1.37 + i * 2);
      boat.rotation.x = 0.039 * sin(t * 0.92 + i);
      if (!bajra) boat.position.x = -2.8 + 3.4 * sin(t * 0.13);
    });
    diyas.position.x = 0.84 * sin(t * 0.27);
    diyas.position.z = 0.18 * cos(t * 0.4);
  };
}

function fortEstate(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { fixed, stone, ivory, glow, at, box, round, mesh, rock, light, pool, windowBay, lantern, arch, tint, finish } = a;
  const basalt = m.graniteDark, ochre = tint(stone, 0xb78558), flowers = tint(m.velvetCrimson, 0xe73578);
  ghat(a, 2.03, basalt);
  box(fixed, basalt, 0, 1.95, -2.6, 19, 4, 9.3);
  box(fixed, ochre, 0, 2.54, 1.26, 17, 3.1, 1.7);
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) < 2) continue;
    windowBay(fixed, i * 0.95, 2.35, 2.12, 0.53, 1.18, ochre);
  }
  for (const s of sides) {
    box(fixed, stone, s * 4.8, 3.91, 2.17, 6.8, 0.17, 0.42);
    box(fixed, ochre, s * 5, 4.36, 1.65, 7.2, 0.64, 0.58);
    for (let i = 0; i < 14; i++) box(fixed, ochre, s * (1.81 + i * 0.5), 4.8, 1.65, 0.29, 0.32, 0.54);
    const tower = at(fixed, s * 8.22, 0, 1.67);
    round(tower, ochre, 0, 2.78, 0, 1.51, 5.65, new T.CylinderGeometry(0.84, 1, 1, 16));
    for (let i = 0; i < 4; i++) round(tower, basalt, 0, 2.26 + i * 1.12, 0, 1.54 - i * 0.035, 0.12);
    for (let i = 0; i < 14; i++) {
      const rim = at(tower, 0, 5.72, 0, i * circle / 14);
      box(rim, ochre, 0, 0, 1.13, 0.36, 0.48, 0.38);
      if (i % 2 === 0) box(rim, a.shade, 0, -0.71, 1.33, 0.11, 0.4, 0.08);
    }
    box(fixed, ochre, s * 9.27, 4.22, -3.4, 0.47, 0.72, 7.3);
    for (let i = 0; i < 10; i++) box(fixed, ochre, s * 9.27, 4.66, -6.7 + i * 0.73, 0.46, 0.31, 0.43);
  }
  box(fixed, ochre, 0, 4.04, 1.71, 3.04, 4.1, 1.52);
  windowBay(fixed, 0, 2.05, 2.53, 1.64, 3.26, basalt, true);
  for (const s of sides) {
    box(fixed, stone, s * 1.19, 4.18, 2.48, 0.34, 4.33, 0.48);
    lantern(fixed, s * 1.18, 4.36, 2.85, 0.16);
  }
  box(fixed, stone, 0, 6.18, 1.72, 3.55, 0.21, 2.05);
  for (let i = -3; i <= 3; i++) box(fixed, ochre, i * 0.45, 6.41, 1.7, 0.29, 0.29, 1.76);
  spire(a, fixed, -3, 4.05, -1.92, 1.29);
  spire(a, fixed, -5.62, 4.05, -0.63, 0.72);
  spire(a, fixed, -1.22, 4, -4.8, 0.62);

  // The low garden wall keeps the north-east pool view open.
  box(fixed, m.foliagePalm, 4.24, 3.99, -2.9, 9.25, 0.12, 7.56);
  const emerald = tint(m.waterPool, 0x178976);
  pool(2.24, 4.21, -2.1, 4.2, 2.87, m.marbleCream, emerald);
  box(fixed, ochre, 0, 4.26, -7.06, 18.8, 0.65, 0.34);
  for (let i = -8; i <= 8; i++) {
    const rear = at(fixed, i, 0, -7.27, PI);
    windowBay(rear, 0, 1.52, 0, 0.58, 1.68, basalt);
    if (i % 3 === 0) lantern(rear, 0, 4.79, 0, 0.15);
  }
  for (const s of sides) {
    const flank = at(fixed, s * 9.52, 0, -3.34, s * PI / 2);
    for (let i = -2; i <= 2; i++) windowBay(flank, i * 1.41, 1.42, 0, 0.78, 1.83, basalt);
    box(flank, ochre, 0, 3.76, 0, 7.68, 0.16, 0.34);
  }
  for (const x of [-7.8, -4.8]) {
    box(fixed, ivory, x, 5.23, -5.54, 2.85, 2.5, 2.24);
    box(fixed, basalt, x, 6.53, -5.54, 3.2, 0.22, 2.65);
    for (let j = -1; j <= 1; j++) {
      box(fixed, a.pane, x + j * 0.82, 5.04, -4.39, 0.61, 1.68, 0.07);
      mesh(fixed, arch, ivory, x + j * 0.82, 5.49, -4.24, 0.65, 0.44, 0.31);
    }
  }
  for (const [x, z, h] of [[-8, -2.11, 3.5], [-3.4, -5.3, 4.6], [0.55, -5.55, 3], [6.63, -0.12, 4.12], [8.38, -2.24, 2.47]]) {
    tree(a, x, 4, z, h);
  }
  for (let i = 0; i < 33; i++) {
    const x = 2.6 + 3.67 * cos(i * 0.39), z = -2.04 + 2.72 * sin(i * 0.39);
    if (x > 3.7 && z < -2.2) continue;
    mesh(fixed, rock, m.foliageDeep, x, 4.19, z, 0.53, 0.4 + 0.19 * sin(i), 0.51);
    mesh(fixed, rock, flowers, x + 0.17, 4.46 + 0.19 * sin(i), z, 0.29, 0.21, 0.34);
  }
  for (const x of [-4.5, 4.5]) box(fixed, glow, x, 4.06, 2.23, 5.5, 0.04, 0.055);
  light(0, 4.1, 4.1, 32);
  light(-3.8, 6.2, 0.18, 26);
  light(3.2, 5.24, -2.67, 14);
  return finish(riverTraffic(a, false));
}

function skyline(a: Studio, distance: number, bottom: number) {
  const { fixed, box, glow, shade, m } = a;
  const stars = glow.clone();
  a.nightEmissiveMaterials.push(stars);
  box(fixed, shade, 0, bottom - 0.74, -distance, 92, 1.55, 8.1);
  for (let i = -36; i <= 36; i++) {
    const h = 0.68 + 3.8 * Math.abs(sin(i * 8.14) ** 5), z = -distance - 3 * cos(i);
    const x = i * 1.24;
    box(fixed, i % 2 ? shade : m.graniteDark, x, bottom + h / 2, z, 1.32, h, 1.6);
    for (let j = 0; j < 3; j++) {
      box(fixed, (i + j) % 3 ? glow : stars, x + 0.39 * (j - 1), bottom + h * (0.55 + 0.27 * sin(i + j)), z + 0.82, 0.14, 0.13, 0.05);
    }
  }
  return (t: number, _dt: number, night: number) => {
    stars.emissiveIntensity = 0.08 + night * (2.82 + 0.56 * sin(t * 1.8) + 0.28 * cos(t * 3.7));
  };
}

function palaceEstate(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { fixed, at, box, round, mesh, light, brass, pane, rail, lantern, arch, pediment, profile, water, pool, finish } = a;
  const white = m.marbleWhite, cream = m.marbleCream;
  const twinkle = skyline(a, 23, -3);
  mesh(fixed, new T.CylinderGeometry(0.71, 1, 1, 32), m.foliageDeep, 0, -3.43, 0, 18.2, 4.16, 15.7);
  box(fixed, m.graniteDark, 0, -0.91, 0.4, 25, 4.3, 21);
  box(fixed, m.foliageDeep, 0, -3.39, -7, 34, 2.3, 32);
  for (let i = -8; i <= 8; i++) {
    const x = i * 1.64;
    mesh(fixed, a.rock, i % 2 ? m.foliageDeep : m.foliagePalm, x, -1.05, 11.54 + cos(i), 1.86, 0.93, 1.66);
  }
  box(fixed, cream, 0, 1.56, 0.4, 25.5, 1.26, 21.3);
  box(fixed, m.foliagePalm, 0, 2.22, 0.4, 25.8, 0.16, 21.5);
  box(fixed, white, 0, 2.17, 11.24, 26.3, 0.19, 0.43);
  for (let i = -7; i <= 7; i++) {
    windowArcade(i * 1.63, 11.03, 0);
    if (i !== 0) windowArcade(12.51 * Math.sign(i), Math.abs(i) * 2.59 - 10.32, Math.sign(i) * PI / 2);
  }
  function windowArcade(x: number, z: number, yaw: number) {
    const bay = at(fixed, x, -0.45, z, yaw);
    a.windowBay(bay, 0, 0, 0, 0.94, 2.21, cream);
    box(bay, cream, 0.72, 1.13, 0, 0.19, 2.65, 0.25);
  }
  box(fixed, cream, 0, 2.33, 4, 4.76, 0.1, 14.4);
  pool(0, 2.53, -2.27, 5.68, 3.22, white);
  const flute = new T.CylinderGeometry(0.9, 1, 1, 20, 1, true);
  const pos = flute.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    if ((i % 21) % 2 === 0) continue;
    pos.setXYZ(i, pos.getX(i) * 0.86, pos.getY(i), pos.getZ(i) * 0.86);
  }
  flute.computeVertexNormals();
  function column(p: Group, x: number, y: number, z: number, h: number, r: number) {
    round(p, white, x, y + h / 2, z, r, h * 0.91, flute);
    for (const s of sides) {
      box(p, white, x, y + h * (0.5 + s * 0.473), z, r * 2.83, h * 0.077, r * 2.83);
      round(p, cream, x, y + h * (0.5 + s * 0.411), z, r * 1.27, h * 0.068, a.taper);
    }
  }
  function crown(p: Group, w: number, z: number, top: number) {
    box(p, white, 0, top, z, w, 0.29, 0.61);
    mesh(p, pediment, white, 0, top + 0.12, z, w, w * 0.204, 0.51);
    mesh(p, pediment, cream, 0, top + 0.23, z + 0.24, w * 0.79, w * 0.15, 0.14);
    round(p, brass, 0, top + w * 0.092, z + 0.35, w * 0.048, 0.075).rotation.x = PI / 2;
  }
  // A through-loggia frames the pool between the portico and rear residential block.
  box(fixed, cream, 0, 5.07, -5.55, 10.8, 5.6, 2.74);
  box(fixed, white, 0, 7.9, -5.55, 11.36, 0.28, 3.13);
  for (let i = -4; i <= 4; i++) {
    for (const y of [2.73, 5.41]) a.windowBay(fixed, i * 1.16, y, -4.14, 0.82, 1.96, cream);
  }
  rail(fixed, white, 0, 8.04, -4.17, 10.84, 0.56, 36);
  for (let j = 0; j < 8; j++) box(fixed, white, 0, 2.41 + j * 0.082, 2.16 - j * 0.225, 7.25 - j * 0.12, 0.17, 0.41);
  box(fixed, cream, 0, 2.71, 0.09, 6.52, 0.77, 1.27);
  for (const s of sides) {
    for (const x of [0.75, 1.85, 2.96]) column(fixed, s * x, 3.08, 0.44, 4.1, 0.17);
    box(fixed, cream, s * 4.32, 4.81, -2.11, 2.34, 5.04, 4.25);
    for (let i = 0; i < 3; i++) {
      const side = at(fixed, s * 3.12, 2.64, -0.8 - i * 1.26, -s * PI / 2);
      a.windowBay(side, 0, 0, 0, 0.84, 3.94, white);
    }
  }
  box(fixed, white, 0, 7.29, -0.16, 10.96, 0.34, 1.93);
  crown(fixed, 6.96, 0.61, 7.39);
  const cap = profile([[1, 0], [0.98, 0.29], [0.87, 0.54], [0.61, 0.81], [0.12, 1]], 12);
  for (const s of sides) {
    // Each bay faces the centre of the forecourt along a circular arc.
    for (let i = 0; i < 6; i++) {
      const theta = (i + 0.5) * PI / 12;
      const p = at(fixed, s * (4.94 + 5.13 * sin(theta)), 2.3, 4.37 - 5.13 * cos(theta), -s * theta);
      box(p, cream, 0, 1.86, -0.49, 1.72, 3.72, 2.08);
      box(p, pane, 0, 1.67, 0.58, 0.89, 2.73, 0.1);
      box(p, white, 0, 3.74, -0.18, 1.83, 0.31, 3.09);
      box(p, white, -s * 0.54, 1.72, 1.11, 0.19, 3.44, 0.26);
      mesh(p, arch, white, 0, 2.67, 1.11, 1.12, 0.83, 0.28);
      rail(p, white, 0, 3.88, 1.03, 1.14, 0.45, 3);
    }
    const pavilion = at(fixed, s * 9.89, 2.3, 5.56);
    box(pavilion, cream, 0, 2.09, -0.41, 3.8, 4.18, 3.29);
    for (let i = -1; i <= 1; i++) a.windowBay(pavilion, i * 1.14, 0.36, 1.26, 0.81, 3.3, white);
    for (let i = 0; i < 4; i++) column(pavilion, (i - 1.5) * 1.12, 0, 1.83, 4.05, 0.135);
    box(pavilion, white, 0, 4.16, 0, 4.24, 0.25, 4.36);
    crown(pavilion, 4.24, 1.92, 4.22);
    for (const z of [-5.8, 4.9]) {
      const x = s * (z < 0 ? 4.67 : 10.32), y = z < 0 ? 8 : 6.57;
      box(fixed, white, x, y + 0.51, z, 1.18, 1.11, 1.18);
      a.windowBay(fixed, x, y + 0.08, z + 0.6, 0.55, 0.79, white);
      box(fixed, white, x, y + 1.1, z, 1.43, 0.13, 1.43);
      round(fixed, cream, x, y + 1.15, z, 0.66, 0.79, cap);
      round(fixed, brass, x, y + 2, z, 0.095, 0.37, a.cone);
    }
    for (let i = 0; i < 4; i++) {
      palm(a, s * 6.58, 2.3, 1.59 + 2.79 * i, 3.89 + 0.44 * cos(i), s * 0.046);
      lantern(fixed, s * 2.75, 2.72, 3.48 + 2.36 * i, 0.17);
    }
    for (const x of [3.31, 5.44]) box(fixed, m.foliageDeep, s * x, 2.56, 6.41, 0.42, 0.53, 8.78);
    for (const z of [2.24, 6.41, 10.58]) box(fixed, m.foliageDeep, s * 4.39, 2.56, z, 2.04, 0.53, 0.43);
    rail(fixed, white, s * 7.65, 2.29, 10.99, 9.93, 0.63, 22);
    light(s * 7.94, 4.35, 5.62, 24);
  }
  round(fixed, white, 0, 2.55, 6.45, 2.16, 0.34, new T.CylinderGeometry(1, 1, 1, 36));
  water(m.waterPool, 0, 2.74, 6.45, 3.91, 3.91, true);
  round(fixed, cream, 0, 3.16, 6.45, 0.27, 0.88, a.taper);
  round(fixed, white, 0, 3.53, 6.45, 0.81, 0.42, profile([[0.31, 0], [0.92, 0.66], [1, 1], [0, 1]], 20));
  water(m.waterPool, 0, 3.96, 6.45, 1.47, 1.47, true);
  round(fixed, brass, 0, 4.14, 6.45, 0.16, 0.54, a.orb);
  light(0, 5.23, 2.27, 39);
  light(0, 4.46, -2.81, 24);
  return finish(twinkle);
}

function brijramaEstate(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { fixed, at, box, round, mesh, beam, light, windowBay, lantern, rail, tint, stone, pane, cusp, finish } = a;
  const chunar = tint(stone, 0xbc825e), rose = tint(stone, 0xe4a876), trim = m.marbleCream;
  ghat(a, 1.87, chunar);
  box(fixed, chunar, 0, 1.57, -2.47, 18.9, 3.25, 8.91);
  box(fixed, chunar, 0, 5.93, 0.89, 15.3, 5.93, 2.26);
  for (const s of sides) {
    box(fixed, rose, s * 5.06, 2.91, 2.12, 6.72, 0.29, 0.46);
    for (let j = 0; j < 4; j++) {
      const x = s * (1.51 + j * 1.46);
      box(fixed, rose, x, 3.76, 2.08, 0.39, 3.93, 0.59);
      box(fixed, stone, x, 5.31, 2.34, 0.61, 0.28, 0.63);
    }
    const turret = at(fixed, s * 6.89, 1.83, 2.06, PI / 8);
    round(turret, chunar, 0, 3.62, 0, 1.02, 7.26);
    for (const y of [0.36, 3.51, 5.31, 7.23, 8.64]) round(turret, stone, 0, y, 0, 1.35, 0.21);
    round(turret, a.shade, 0, 7.92, 0, 0.95, 1.27);
    for (let i = 0; i < 8; i++) {
      const face = at(turret, 0, 0, 0, i * PI / 4);
      box(face, rose, 0, 7.96, 1.15, 0.14, 1.31, 0.15);
      box(face, pane, 0, 6.28, 0.98, 0.39, 1.09, 0.075);
    }
    round(turret, chunar, 0, 8.94, 0, 1.17, 0.6, a.taper);
    round(turret, a.brass, 0, 9.42, 0, 0.11, 0.45, a.cone);
    for (let j = 0; j < 3; j++) {
      const side = at(fixed, s * 6.22, 3.17, -1.19 - 2.1 * j, s * PI / 2);
      const h = s === 1 && j > 0 ? 0.42 : 5.41 - j * 1.12;
      box(side, chunar, 0, h / 2, -0.91, 2.1, h, 2.86);
      box(side, stone, 0, h, -0.91, 2.19, 0.21, 3.15);
      if (h > 1.08) windowBay(side, 0, 0.46, 0.53, 1.19, h - 1.08, rose, true);
      else rail(side, stone, 0, h, 0.39, 2.04, 0.57, 6);
    }
  }
  for (let i = -5; i <= 5; i++) {
    for (const y of [5.65, 7.44]) {
      windowBay(fixed, i * 1.09, y, 2.08, 0.79, 1.31, rose, true);
      box(fixed, stone, i * 1.09 + 0.52, y + 0.68, 2.28, 0.12, 1.51, 0.33);
    }
  }
  for (const y of [5.54, 7.26, 8.99]) {
    box(fixed, rose, 0, y, 1.22, 13.2, 0.23, 3.51);
    box(fixed, stone, 0, y + 0.13, 2.82, 13.35, 0.085, 0.42);
  }
  rail(fixed, chunar, 0, 9.12, 2.52, 12.55, 0.65, 35);
  box(fixed, rose, 0, 6.44, 2.61, 1.86, 9.21, 1.18);
  windowBay(fixed, 0, 1.87, 3.21, 1.15, 2.88, stone, true);
  for (const y of [5.62, 7.56, 9.56]) windowBay(fixed, 0, y, 3.21, 0.64, 1.18, stone, true);
  for (let j = 0; j < 5; j++) box(fixed, chunar, 0, 11.12 + j * 0.23, 2.61, 2.43 - j * 0.4, 0.28, 1.87 - j * 0.28);
  round(fixed, a.brass, 0, 12.44, 2.61, 0.12, 0.46, a.cone);

  // Three inward-facing galleries, with a low rear parapet below the glass lantern.
  box(fixed, trim, 0, 3.23, -3.62, 9.36, 0.12, 6.37);
  box(fixed, m.velvetCrimson, 0, 3.32, -3.06, 4.19, 0.065, 2.76);
  for (const s of sides) {
    const wall = at(fixed, s * 9.46, 0, -2.47, s * PI / 2);
    for (let j = -2; j <= 2; j++) windowBay(wall, j * 1.59, 0.61, 0, 0.91, 2.19, chunar, true);
    box(wall, stone, 0, 3.21, 0, 8.96, 0.18, 0.44);
    rail(wall, rose, 0, 3.29, 0, 8.85, 0.56, 21, true);
    for (let j = -2; j <= 2; j++) lantern(wall, j * 1.71, 4.02, 0);
    box(fixed, trim, s * 2.39, 3.4, -3.06, 0.31, 0.18, 3.36);
  }
  for (let j = 0; j < 3; j++) {
    const y = 3.3 + 1.77 * j;
    for (const s of sides) {
      const side = at(fixed, s * 3.52, y, -3.42, -s * PI / 2);
      box(side, trim, 0, 1.72, -0.46, 6.32, 0.18, 1.48);
      box(side, stone, 3.05, 0.83, 0, 0.19, 1.77, 0.24);
      for (let i = -2; i <= 2; i++) {
        mesh(side, cusp, trim, i * 1.22, 1.12, 0, 1.23, 0.54, 0.26);
        box(side, stone, i * 1.22 - 0.61, 0.68, 0, 0.15, 1.39, 0.18);
      }
      rail(side, rose, 0, 0, 0, 6.21, 0.48, 11);
      lantern(side, 0, 1.16, 0.14);
    }
    const inner = at(fixed, 0, y, -0.41, PI);
    box(inner, stone, 0, 1.73, 0.03, 7.24, 0.19, 0.88);
    for (let i = -2; i <= 2; i++) windowBay(inner, i * 1.36, 0.05, 0, 1.12, 1.53, trim, true);
  }
  for (const s of sides) {
    box(fixed, stone, s * 3.52, 5.91, -6.45, 0.25, 5.48, 0.28);
    for (const z of [-6.48, -3.46, -0.44]) beam(fixed, a.dark, [0, 9.78, z], [s * 3.8, 8.69, z], 0.11);
    box(fixed, m.glassClear, s * 1.9, 9.21, -3.46, 3.96, 0.038, 6.03).rotation.z = -s * 0.28;
    for (const z of [-5.84, -1.65]) tree(a, s * 2.99, 3.31, z, 1.37);
  }
  box(fixed, a.dark, 0, 9.77, -3.46, 0.14, 0.14, 6.23);
  light(0, 6, -3.41, 39);
  light(0, 4.11, 4.51, 36);
  for (const s of sides) light(s * 5.4, 6.71, 3.97, 25);
  return finish(riverTraffic(a, true));
}

function goaEstate(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { fixed, at, box, mesh, beam, water, light, pool, rock, dark, ivory, rail, lantern, windowBay, pediment, finish } = a;
  const tile = m.terracotta, red = m.sandstoneRed;
  water(m.waterOcean, 0, 0, 9, 94, 66);
  box(fixed, red, 0, 0.52, -0.98, 20.2, 1.33, 14.55);
  box(fixed, m.foliagePalm, 0, 1.23, -1, 20.33, 0.18, 14.68);
  for (let i = 0; i < 54; i++) {
    const s = i % 2 ? 1 : -1;
    const x = i < 34 ? (i - 16.5) * 0.64 : s * 10.42;
    const z = i < 34 ? 6.55 + sin(i) * 0.39 : 5.68 - (i - 34) * 0.69;
    mesh(fixed, rock, i % 3 ? m.graniteDark : red, x, 0.29, z, 0.7 + 0.29 * cos(i), 0.86, 0.81).rotation.y = i;
  }
  pool(0, 1.5, 4.11, 9.02, 4.2, red, m.waterPool, true);
  pool(7.43, 1.5, -2.62, 2.11, 7.94, ivory);
  function roof(p: Group, y: number, w: number, d: number, rise: number) {
    const pitch = Math.atan2(rise, w / 2), length = Math.hypot(rise, w / 2);
    for (const s of sides) {
      box(p, tile, s * w / 4, y + rise / 2, 0, length + 0.09, 0.16, d).rotation.z = -s * pitch;
      box(p, dark, s * w / 4, y + rise / 2 - 0.08, d / 2, length, 0.17, 0.15).rotation.z = -s * pitch;
      mesh(p, pediment, red, 0, y, s * (d / 2 - 0.46), w - 0.71, rise - 0.08, 0.19);
      for (let j = 0; j < 9; j++) {
        box(p, a.timber, s * w / 4, y + rise / 2 - 0.14, d * (j / 8 - 0.5), length, 0.08, 0.099).rotation.z = -s * pitch;
      }
    }
    box(p, tile, 0, y + rise + 0.05, 0, 0.23, 0.19, d + 0.22);
  }
  function villa(x: number, z: number, yaw: number, w: number, stories: number, mat: Mat) {
    const p = at(fixed, x, 1.32, z, yaw);
    box(p, mat, 0, stories * 1.16, 0, w, stories * 2.32, 3.48);
    box(p, red, 0, 0.11, 0.52, w + 0.55, 0.22, 5.11);
    for (let j = 0; j < stories; j++) {
      const level = at(p, 0, j * 2.32, 0);
      for (const u of [-1, 0, 1]) {
        windowBay(level, u * w * 0.31, 0.23, 1.75, w * 0.207, 1.84, mat);
        box(level, dark, u * w * 0.31, 1.11, 1.84, 0.055, 1.71, 0.102);
      }
      for (const s of sides) {
        const flank = at(level, s * w / 2, 0, 0, s * PI / 2);
        windowBay(flank, 0, 0.42, 0, 1.05, 1.45, mat);
      }
      if (j === 1) {
        box(level, dark, 0, 0, 2.29, w + 0.29, 0.13, 1.27);
        rail(level, a.timber, 0, 0, 2.78, w, 0.67, 19, true);
      }
      for (let k = 0; k < 4; k++) {
        const post = at(level, w * (k / 3 - 0.5), 0, 2.81);
        box(post, dark, 0, 1.16, 0, 0.14, 2.32, 0.14);
        for (const s of sides) beam(post, a.timber, [0, 1.56, 0], [0.49 * s, 2.09, 0], 0.085);
      }
      box(level, tile, 0, 2.23, 2.49, w + 0.89, 0.16, 1.91).rotation.x = 0.28;
      lantern(level, 0, 1.79, 2.65);
    }
    roof(p, stories * 2.32, w + 1.01, 5.57, w * 0.32);
    for (let j = -5; j <= 5; j++) {
      const h = (6 - Math.abs(j)) * 0.14;
      box(p, dark, j * 0.22, stories * 2.32 + 0.58 + h * 0.5 - Math.abs(j) * 0.06, 2.42, 0.12, h, 0.12);
    }
  }
  villa(-2.23, -2.27, 0, 5.82, 2, red);
  villa(-7.16, -2.27, 0.63, 3.82, 1, ivory);
  villa(1.21, -6.04, -0.1, 4.55, 1, ivory);
  const tower = at(fixed, 4.24, 1.32, -2.11, -0.21);
  box(tower, red, 0, 2.12, 0, 2.61, 4.24, 2.61);
  box(tower, dark, 0, 4.27, 0, 3.24, 0.19, 3.24);
  for (let i = 0; i < 4; i++) {
    const face = at(tower, 0, 0, 0, i * PI / 2);
    windowBay(face, 0, 1.56, 1.33, 0.99, 1.96, red);
    box(face, dark, 1.4, 5.19, 1.4, 0.18, 1.98, 0.18);
    rail(face, a.timber, 0, 4.31, 1.41, 2.91, 0.74, 9);
  }
  roof(tower, 6.11, 3.69, 3.84, 1.26);
  lantern(tower, 0, 5.61, 0, 0.31);
  for (const [x, z, h] of [[-8, -6, 5.32], [-4.1, -6.37, 6.19], [7.21, -6.68, 4.4], [8.74, 2.51, 3.15]]) {
    tree(a, x, 1.32, z, h, true);
  }
  for (const [x, z, h, lean] of [[-8.56, 4.76, 6.1, -0.37], [-5.71, 1.58, 6.78, 0.22], [-8, -3.41, 7.3, 0.14],
    [5.66, 1.87, 6.21, 0.27], [8.99, -1.91, 5.8, 0.38], [2.54, -4.21, 7.25, -0.42], [9.23, 5.2, 5.1, -0.25]]) {
    palm(a, x, 1.3, z, h, lean);
  }
  for (let i = 0; i < 36; i++) {
    const x = i < 18 ? -9.5 + i * 0.68 : 9.41 + 0.29 * sin(i);
    const z = i < 18 ? -6.91 + sin(i) * 0.32 : -5.94 + (i - 18) * 0.54;
    mesh(fixed, rock, m.foliageDeep, x, 1.66, z, 0.52, 0.61, 0.54);
    for (let j = 0; j < 5; j++) {
      const leaf = at(fixed, x, 1.89, z, circle * j / 5 + i);
      mesh(leaf, a.drop, m.foliagePalm, 0.32, 0.22, 0, 0.51, 0.091, 0.19).rotation.z = 0.72 + 0.42 * cos(i * j);
    }
  }
  for (const s of sides) {
    for (const z of [3.33, 4.97]) {
      const lounge = at(fixed, s * 6, 1.59, z, -s * PI / 2);
      box(lounge, dark, 0, -0.11, 0, 0.89, 0.19, 2.03);
      box(lounge, m.linenIvory, 0, 0.04, 0.31, 0.94, 0.12, 1.53);
      box(lounge, m.linenIvory, 0, 0.29, -0.77, 0.94, 0.13, 0.86).rotation.x = 0.65;
    }
    light(s * 3.7, 2.6, 1.31);
  }
  light(4.24, 6.69, -2.11);
  return finish();
}

type Suite = "narmada" | "nizam" | "maharaja" | "leela";

function fourPoster(a: Studio, suite: Suite, silk: Mat) {
  const { fixed, m, at, box, round, mesh, profile, orb, brass, dark, glow, taper } = a;
  const goa = suite === "leela", taj = suite === "nizam";
  const bed = at(fixed, -3.33, 0.065, -0.36, PI / 2);
  const post = profile([[0.94, 0], [0.94, 0.18], [0.68, 0.26], [0.73, 0.8], [1, 0.95],
    [0.52, 1.13], [0.68, 1.54], [0.41, 2.71], [0.86, 2.84], [0.87, 3.08]], 10);
  const fabric = m.linenIvory;
  box(bed, dark, 0, 0.44, 0, 2.78, 0.32, 3.37);
  box(bed, dark, 0, 0.98, -1.64, 2.72, 1.33, 0.16);
  box(bed, silk, 0, 1.16, -1.52, 2.41, 0.74, 0.13);
  box(bed, brass, 0, 1.64, -1.63, 2.64, 0.049, 0.19);
  box(bed, fabric, 0, 0.71, 0, 2.66, 0.31, 3.27);
  box(bed, fabric, 0, 0.87, 0.32, 2.76, 0.16, 2.65);
  box(bed, silk, 0, 0.966, 0.91, 2.81, 0.065, 0.87);
  const stripe = goa ? a.tint(fabric, 0x608993) : brass;
  for (const z of [0.56, 0.63, 1.18, 1.25]) box(bed, stripe, 0, 1.002, z, 2.81, 0.014, 0.024);
  for (const s of sides) {
    box(bed, fabric, s * 1.355, 0.62, 0.31, 0.067, 0.55, 2.57);
    box(bed, silk, s * 1.39, 0.61, 0.91, 0.064, 0.72, 0.87);
    mesh(bed, orb, fabric, 0.626 * s, 1.116, -1.08, 0.63, 0.234, 0.53).rotation.x = 0.23;
    mesh(bed, orb, silk, 0.592 * s, 1.137, -0.68, 0.389, 0.32, 0.185).rotation.x = -0.19;
    box(bed, dark, 1.354 * s, 3, 0, 0.114, 0.115, 3.47);
    box(bed, dark, 0, 3, 1.65 * s, 2.77, 0.115, 0.12);
    for (const u of sides) {
      const x = s * 1.354, z = u * 1.65;
      round(bed, dark, x, 0, z, 0.098, 1, post);
      round(bed, brass, x, 3.155, z, 0.078, 0.169, orb);
      if (goa && u > 0) continue;
      for (let i = 0; i < 4; i++) {
        const dx = s * (1.29 - 0.108 * i);
        a.beam(bed, silk, [dx, 2.92, z], [s * (1.32 - i * 0.043), 1.09, z], 0.132, 0.13 + 0.05 * (i % 2));
        a.beam(bed, silk, [s * (1.32 - i * 0.043), 1.09, z], [dx, 0.1, z], 0.12, 0.14);
      }
      box(bed, stripe, s * 1.27, 1.09, z, 0.36, 0.098, 0.23);
    }
    const side = at(bed, s * 1.97, 0, -1.19);
    box(side, dark, 0, 0.39, 0, 0.76, 0.76, 0.7);
    box(side, m.marbleCream, 0, 0.79, 0, 0.827, 0.067, 0.76);
    box(side, brass, 0, 0.56, 0.37, 0.15, 0.038, 0.07);
    round(side, brass, 0, 1.062, 0, 0.049, 0.49);
    round(side, goa ? m.marbleWhite : brass, 0, 0.989, 0, 0.152, 0.32, orb);
    round(side, glow, 0, 1.418, 0, 0.279, 0.41, taper);
  }
  box(bed, goa ? fabric : silk, 0, 3.064, 0, 2.82, 0.069, 3.44);
  for (let i = 0; i < 23; i++) {
    const x = (i - 11) * 0.124;
    box(bed, silk, x, 2.93, 1.71 + 0.028 * (i % 2), 0.128, 0.31 + 0.055 * cos(i), 0.082);
  }
  box(bed, stripe, 0, 2.769, 1.773, 2.84, 0.046, 0.041);
  if (taj || suite === "maharaja") a.rail(bed, dark, 0, 0.54, 1.669, 2.63, 0.51, 12, true);
}

function chandelier(a: Studio) {
  const { fixed, at, round, beam, mesh, orb, brass, glow, drop, m } = a;
  const chain = at(fixed, 0.66, 4.81, -0.6);
  round(chain, brass, 0, -0.91, 0, 0.042, 1.91);
  for (let tier = 0; tier < 3; tier++) {
    const r = [0.44, 0.93, 0.58][tier], y = -0.86 - tier * 0.47;
    round(chain, brass, 0, y, 0, 0.165, 0.25, orb);
    for (let i = 0; i < 10; i++) {
      const arm = at(chain, 0, y, 0, i * circle / 10 + 0.31 * tier);
      beam(arm, brass, [0, 0, 0], [r * 0.74, -0.16, 0], 0.029);
      beam(arm, brass, [r * 0.74, -0.16, 0], [r, 0.02, 0], 0.029);
      mesh(arm, drop, glow, r, 0.113, 0, 0.061, 0.159, 0.061);
      mesh(arm, drop, m.marbleWhite, r * 0.74, -0.291, 0, 0.066, 0.151, 0.066);
      for (let j = 1; j <= 5; j++) mesh(arm, drop, j % 2 ? brass : m.marbleWhite,
        j * r / 6, 0.48 * (1 - j / 6) ** 2, 0, 0.056, 0.074, 0.056);
    }
  }
  round(chain, glow, 0, -2, 0, 0.119, 0.31, orb);
  a.light(0.66, 2.79, -0.6, 13, 7);
}

function veranda(a: Studio, suite: Suite, centre: number, width: number, height: number) {
  const { fixed, m, at, box, round, beam, mesh, profile, arch, cusp, dark, ivory, brass, lantern, rail } = a;
  const goa = suite === "leela", taj = suite === "nizam", ganges = suite === "maharaja";
  const frame = goa ? dark : taj ? m.marbleWhite : ganges ? a.stone : m.sandstoneGold;
  const p = at(fixed, centre, 0, -3.72);
  const r = width / 2;
  const carving = profile([[1, 0], [1, 0.081], [0.68, 0.096], [0.89, 0.13], [0.7, 0.183],
    [0.5, 0.77], [0.84, 0.82], [0.65, 0.87], [1, 0.91], [1, 1]], 12);
  const post = goa || suite === "narmada" ? dark : frame;
  mesh(p, ganges ? cusp : arch, goa ? m.sandstoneRed : frame, 0, height - 1.42, 0.07, width, 1.12, 0.39);
  box(p, frame, 0, -0.14, -1.01, width + 0.48, 0.27, 2.48);
  box(p, frame, 0, height - 0.16, -1.06, width + 0.83, 0.22, 2.65);
  for (const s of sides) {
    const x = s * (r - 0.087);
    for (const z of [0.08, -2.06]) {
      round(p, post, x, 0, z, 0.191, height - 0.21, carving);
      box(p, post, x, height - 0.31, z, 0.51, 0.32, 0.51);
    }
    const side = at(p, x, 0, -1.02, PI / 2);
    rail(side, frame, 0, 0, 0, 2.09, 0.91, 7, true);
    lantern(p, x - s * 0.36, 2.51, -1.95, 0.134);
    beam(p, brass, [x - s * 0.36, 2.72, -1.95], [x - s * 0.36, height - 0.19, -1.95], 0.027);
    if (goa) {
      const shutter = at(p, s * (r + 0.39), 0, 0.52, s * 0.68);
      for (const edge of sides) box(shutter, dark, edge * 0.53, 1.67, 0, 0.089, 3.34, 0.121);
      for (let j = 0; j < 26; j++) box(shutter, a.timber, 0, 0.1 + j * 0.125, 0, 1.02, 0.085, 0.166).rotation.x = -0.53;
    } else if (ganges) {
      round(p, frame, s * r * 0.42, 0, -2.09, 0.128, height - 0.21, carving);
      mesh(p, cusp, frame, s * r * 0.71, height - 1.12, -2.09, r * 0.58, 0.86, 0.32);
      box(p, m.velvetCrimson, s * (r - 0.34), 0.53, -0.91, 0.78, 0.16, 1.63);
      box(p, frame, s * (r - 0.34), 0.24, -0.91, 0.79, 0.47, 1.65);
    }
  }
  if (ganges) mesh(p, cusp, frame, 0, height - 1.22, -2.09, r * 0.84, 0.92, 0.32);
  rail(p, frame, 0, 0, -2.11, width, 0.91, 19, true);
  if (taj) return skyline(a, 28, -3.37);
  a.water(goa ? m.waterOcean : m.waterLake, 0, -1.64, -35, 132, 66);
  if (goa) {
    palm(a, -5.46, -1.63, -8.28, 6.71, 0.28);
    palm(a, 5.74, -1.63, -9.14, 7.5, -0.25);
    for (const s of sides) {
      for (let j = 0; j < 10; j++) mesh(fixed, a.rock, m.foliagePine, s * (32 - j * 2), -1.68, -33 - j, 5.1, 2.63, 5.4);
      tree(a, s * 6.81, -1.63, -6.57, 4.24, true);
    }
  } else {
    for (const s of sides) {
      spire(a, fixed, s * 7.6, -1.64, -14.8, ganges ? 0.88 : 1.02);
      for (let j = 0; j < 3; j++) {
        const bank = at(fixed, s * (8 + j * 6), -1.64, -31 - 2 * j);
        const h = 1.6 + j * 0.74;
        box(bank, frame, 0, h / 2, 0, 5.96, h, 3.2);
        box(bank, m.graniteDark, 0, h, 0, 6.12, 0.17, 3.41);
        for (let i = -2; i <= 2; i++) box(bank, a.pane, i * 1.17, h - 0.69, 1.61, 0.5, 0.77, 0.06);
      }
    }
    for (let i = 0; i < 38; i++) {
      const x = 16 * sin(3.73 * i), z = -10 - (i % 8) * 2.12;
      mesh(fixed, a.drop, brass, x, -1.62, z, 0.28, 0.14, 0.28);
      mesh(fixed, a.drop, a.glow, x, -1.38, z, 0.095, 0.207, 0.095);
    }
  }
}

function suiteBuilder(suite: Suite): PropertySceneBuilder["buildSuite"] {
  return (T, m) => {
    const a = studio(T, m);
    const { fixed, dark, ivory, stone, brass, glow, at, box, mesh, round, light, beam, orb, drop, tint, finish } = a;
    const taj = suite === "nizam", goa = suite === "leela", ganges = suite === "maharaja";
    const centre = taj ? 1.43 : 0, width = goa ? 5.72 : 5.24, height = taj ? 4.94 : 4.34;
    const trim = taj ? m.marbleWhite : ganges ? stone : goa ? dark : m.marbleCream;
    const silk = taj ? tint(m.linenIvory, 0x50617a) : goa ? m.linenIvory : m.velvetCrimson;
    const floor = goa ? m.terracotta : taj ? m.cedarWood : ganges ? m.sandstonePink : m.marbleCream;
    const rug = goa ? m.canvasCream : taj ? m.marbleCream : m.velvetCrimson;
    box(fixed, dark, 0, -0.19, -0.27, 10.99, 0.33, 7.38);
    box(fixed, floor, 0, -0.024, -0.27, 10.91, 0.051, 7.33);
    if (goa || suite === "narmada") {
      const tile = tint(floor, goa ? 0xbc5941 : 0x76524a);
      for (let i = 0; i < 14; i++) {
        for (let j = 0; j < 9; j++) {
          if ((i + j) % 2 === 0) box(fixed, tile, (i - 6.5) * 0.778, 0.005, j * 0.81 - 3.49, 0.769, 0.009, 0.8);
        }
      }
    }
    box(fixed, rug, -1.69, 0.026, -0.3, 6.4, 0.039, 4.68);
    for (const s of sides) {
      for (const border of [0, 0.14]) {
        box(fixed, brass, -1.69, 0.048, -0.3 + s * (2.26 - border), 6.27 - border * 2, 0.008, 0.034);
        box(fixed, brass, -1.69 + s * (3.12 - border), 0.048, -0.3, 0.034, 0.008, 4.5 - border * 2);
      }
      for (let i = 0; i < 18; i++) {
        box(fixed, goa ? m.marbleEmerald : m.canvasCream, -4.44 + 0.32 * i, 0.053, -0.3 + s * 1.93, 0.156, 0.007, 0.156).rotation.y = PI / 4;
      }
    }
    // Open the near corner so the oblique suite cameras can see the bed and the view together.
    for (const s of sides) {
      const edge = centre + s * width / 2, w = 5.45 - s * edge;
      const rear = at(fixed, edge + s * w / 2, 0, -3.85);
      box(rear, ivory, 0, height / 2, 0, w, height, 0.31);
      box(rear, trim, 0, 0.32, 0.17, w, 0.64, 0.08);
      const length = s === -1 ? 6.22 : 2.63;
      const wall = at(fixed, 5.34 * s, 0, -3.7 + length / 2, -s * PI / 2);
      box(wall, ivory, 0, height / 2, 0, length, height, 0.24);
      box(wall, dark, 0, 0.39, 0.14, length, 0.78, 0.1);
      const pilaster = at(wall, s * (length / 2 - 0.18), 0, 0.18);
      box(pilaster, trim, 0, height / 2, 0, 0.31, height, 0.28);
      for (const y of [0.16, height - 0.3]) box(pilaster, trim, 0, y, 0, 0.52, 0.32, 0.41);
      if (taj) {
        for (let i = -2; i <= 2; i++) a.round(pilaster, trim, i * 0.062, height / 2, 0.14, 0.032, height - 0.68);
      }
      if (goa || taj) {
        // Framed palm and sailboat panels sit behind the headboard and on the return wall.
        for (let j = 0; j < (s === -1 ? 3 : 1); j++) {
          const art = at(wall, j * 1.49 - (s === -1 ? 1.5 : 0), 2.33, 0.14);
          box(art, dark, 0, 0, 0, 1.34, 1.79, 0.08);
          box(art, m.canvasCream, 0, 0, 0.051, 1.23, 1.68, 0.032);
          box(art, silk, 0, 0, 0.082, 1.04, 1.43, 0.032);
          box(art, m.marbleEmerald, 0, -0.39, 0.105, 1.04, 0.62, 0.018);
          round(art, stone, 0.24, 0.42, 0.121, 0.14, 0.012, orb).rotation.x = PI / 2;
          mesh(art, a.pediment, j % 2 ? m.sandstoneRed : m.cedarWood, -0.15, -0.22, 0.13, 0.49, 0.67, 0.026);
          box(art, dark, -0.12, -0.23, 0.132, 0.68, 0.082, 0.019);
        }
      } else {
        const recess = tint(ivory, ganges ? 0xb87860 : 0xc4aa8d);
        for (const [surface, n] of [[rear, 3], [wall, s < 0 ? 7 : 3]] as const) {
          for (let i = 0; i < n; i++) {
            const x = (i - (n - 1) / 2) * 0.78;
            box(surface, recess, x, 2.47, 0.174, 0.66, 1.22, 0.067);
            mesh(surface, ganges ? a.cusp : a.arch, ivory, x, 2.61, 0.24, 0.68, 0.44, 0.19);
            for (const u of sides) box(surface, ivory, x + u * 0.35, 2.38, 0.245, 0.09, 1.03, 0.18);
            box(surface, trim, x, 1.87, 0.244, 0.78, 0.083, 0.21);
            if (i % 2) a.lantern(surface, x, 2.09, 0.29);
          }
        }
      }
    }
    box(fixed, ivory, 0, height, -0.8, 10.97, 0.22, 6.48);
    for (let i = -6; i <= 6; i++) box(fixed, goa || taj ? a.timber : trim, i * 0.84, height - 0.17, -0.79, 0.14, 0.22, 6.52);
    for (let j = 0; j < 4; j++) box(fixed, goa || taj ? dark : trim, 0, height - 0.28, 2.27 - 2.03 * j, 10.99, 0.25, 0.21);
    if (ganges) {
      for (const s of sides) {
        const border = at(fixed, 3.99 * s, 3.52, -3.64);
        for (const y of [-0.2, 0.2]) box(border, stone, 0, y, 0, 2.68, 0.068, 0.12);
        for (let i = 0; i < 9; i++) {
          const rosette = at(border, (i - 4) * 0.289, 0, 0.04);
          for (let k = 0; k < 4; k++) {
            const petal = at(rosette, 0, 0, 0);
            petal.rotation.z = k * PI / 2 + PI / 4;
            mesh(petal, drop, m.sandstoneRed, 0.087, 0, 0, 0.084, 0.05, 0.02);
          }
        }
      }
      for (let i = -6; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          const pos = at(fixed, (i + 0.5) * 0.84, height - 0.12, 1.27 - j * 2.04);
          for (let k = 0; k < 6; k++) {
            const petal = at(pos, 0, 0, 0, k * PI / 3);
            mesh(petal, drop, m.sandstonePink, 0.165, 0, 0, 0.16, 0.021, 0.079);
          }
          round(pos, brass, 0, -0.012, 0, 0.067, 0.032);
        }
      }
    }
    const twinkle = veranda(a, suite, centre, width, height);
    fourPoster(a, suite, silk);
    if (taj) {
      chandelier(a);
      const desk = at(fixed, 3.51, 0, -0.96, -0.57);
      box(desk, dark, 0, 0.94, 0, 2.59, 0.15, 1.01);
      box(desk, m.marbleCream, 0, 1.02, 0, 2.47, 0.041, 0.95);
      for (const s of sides) {
        box(desk, dark, s * 0.91, 0.71, 0, 0.64, 0.36, 0.93);
        round(desk, brass, s * 0.91, 0.71, 0.49, 0.053, 0.113, orb);
        for (const u of sides) round(desk, dark, s * 1.08, 0.31, u * 0.33, 0.074, 0.62, a.taper);
      }
      round(desk, brass, 0.8, 1.29, 0, 0.056, 0.57);
      round(desk, glow, 0.8, 1.61, 0, 0.256, 0.36, a.taper);
      box(desk, m.canvasCream, -0.29, 1.061, 0.09, 0.77, 0.04, 0.48).rotation.y = -0.17;
    } else if (goa) {
      const lounger = at(fixed, -1.26, 0, -4.76, -0.62);
      for (const s of sides) {
        beam(lounger, dark, [s * 0.38, 0, -0.55], [s * 0.38, 0.57, 0.39], 0.068);
        beam(lounger, dark, [s * 0.38, 0, 0.53], [s * 0.38, 1.24, -0.53], 0.068);
      }
      for (let j = 0; j < 11; j++) {
        box(lounger, a.timber, 0, 0.41 + 0.081 * j, 0.134 - 0.067 * j, 0.84, 0.077, 0.072).rotation.x = -0.68;
      }
      box(lounger, m.linenIvory, 0, 0.456, 0.31, 0.86, 0.14, 0.61);
      const cobalt = tint(m.marbleWhite, 0x275786);
      for (const s of sides) {
        const pot = at(fixed, s * 4.67, 0, -2.95);
        round(pot, cobalt, 0, 0.36, 0, 0.36, 0.72, orb);
        round(pot, m.marbleWhite, 0, 0.62, 0, 0.27, 0.064);
        for (let i = 0; i < 13; i++) {
          const stem = at(pot, 0, 0.62, 0, 2.4 * i);
          mesh(stem, drop, i % 2 ? m.foliageDeep : m.foliagePalm, 0.24, 0.46, 0, 0.73, 0.057, 0.128).rotation.z = 0.63 + 0.06 * i;
        }
      }
      const jar = a.profile([[0.7, 0], [1, 0.17], [1, 0.66], [0.86, 0.87], [0.57, 0.93], [0.59, 1], [0, 1]], 16);
      for (let i = 0; i < 3; i++) {
        const p = at(fixed, -1.06, 0.06, -1.26 + i * 0.87);
        round(p, m.marbleWhite, 0, 0, 0, 0.34, 0.64, jar);
        for (const y of [0.12, 0.409]) round(p, cobalt, 0, y, 0, 0.347, 0.036);
        for (let k = 0; k < 12; k++) {
          const side = at(p, 0, 0.264, 0, k * PI / 6);
          mesh(side, drop, cobalt, 0, 0, 0.333, 0.065, 0.12, 0.022);
        }
      }
    } else {
      for (const s of sides) {
        const lamp = at(fixed, 3.74, 0, -1.14 + s * 1.37);
        round(lamp, brass, 0, 0.72, 0, 0.051, 1.44);
        round(lamp, brass, 0, 0.112, 0, 0.29, 0.22, a.taper);
        round(lamp, brass, 0, 1.44, 0, 0.264, 0.118);
        for (let j = 0; j < 5; j++) mesh(lamp, drop, glow, 0.21 * cos(j * circle / 5), 1.59, 0.21 * sin(j * circle / 5), 0.04, 0.116, 0.04);
      }
    }
    // Carved salon chair with splayed legs, padded arms and a low tea table.
    const chair = at(fixed, taj ? 2.74 : 3.43, 0, taj ? 0.21 : 1.06, -1.94);
    for (const s of sides) {
      for (const u of sides) beam(chair, dark, [s * 0.51, 0, u * 0.47], [s * 0.38, 0.64, u * 0.36], 0.083);
      box(chair, dark, s * 0.5, 0.76, 0, 0.105, 0.114, 0.95);
      box(chair, dark, s * 0.49, 0.59, 0.39, 0.087, 0.36, 0.098);
    }
    box(chair, dark, 0, 0.41, 0, 1.03, 0.16, 0.98);
    mesh(chair, orb, goa ? ivory : m.canvasCream, 0, 0.54, 0, 0.567, 0.155, 0.511);
    box(chair, dark, 0, 0.89, -0.49, 1.03, 0.91, 0.135).rotation.x = -0.16;
    mesh(chair, orb, silk, 0, 0.95, -0.39, 0.511, 0.551, 0.156).rotation.x = -0.16;
    if (!taj) {
      round(chair, dark, 0, 0.293, 1.31, 0.17, 0.58, a.taper);
      round(chair, dark, 0, 0.59, 1.31, 0.55, 0.094);
      round(chair, brass, 0, 0.67, 1.31, 0.26, 0.045);
      a.lantern(chair, 0, 0.804, 1.31, 0.082);
    }
    light(-3.94, 1.73, 1.59, 6, 5);
    light(-3.94, 1.73, -2.41, 6, 5);
    light(3.36, 2.03, -1.87, 8, 6);
    return finish(twinkle);
  };
}

export const NEW_ICONS_B_BUILDERS: PropertySceneBuilder[] = [
  { id: "ahilya-fort", buildEstate: fortEstate, buildSuite: suiteBuilder("narmada") },
  { id: "taj-falaknuma-palace", buildEstate: palaceEstate, buildSuite: suiteBuilder("nizam") },
  { id: "brijrama-palace", buildEstate: brijramaEstate, buildSuite: suiteBuilder("maharaja") },
  { id: "ahilya-by-the-sea", buildEstate: goaEstate, buildSuite: suiteBuilder("leela") },
];
