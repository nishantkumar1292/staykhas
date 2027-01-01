import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Engine = typeof THREE;
type Mat = THREE.MeshStandardMaterial;
type Parent = THREE.Group;
const { PI, sin, cos } = Math;
const sides = [-1, 1];

function studio(T: Engine, m: MaterialLibrary) {
  const group = new T.Group();
  const fixed = new T.Group();
  const nightLights: THREE.Light[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const nightEmissiveMaterials = [m.lanternGlow];
  const gold = m.brassGold, glow = m.lanternGlow, white = m.marbleWhite;
  const bronze = new T.MeshStandardMaterial({ color: 0x422524, roughness: 0.48 });
  const pane = new T.MeshStandardMaterial({ color: 0x493226, emissive: 0xff9035 });
  nightEmissiveMaterials.push(pane);

  function at(p: Parent, x: number, y: number, z: number, yaw = 0) {
    const g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    return g;
  }
  function light(x: number, y: number, z: number, intensity = 20) {
    const lamp = new T.PointLight(0xffac57, intensity, 11);
    lamp.position.set(x, y, z);
    nightLights.push(lamp);
    group.add(lamp);
  }
  function mesh(p: Parent, geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, cast = false) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.castShadow = cast;
    obj.receiveShadow = mat !== glow && mat !== pane;
    p.add(obj);
    return obj;
  }
  const cube = new T.BoxGeometry();
  const ball = new T.SphereGeometry(1, 10, 6);
  const leaf = new T.IcosahedronGeometry(1);
  const drum = new T.CylinderGeometry(1, 1, 1, 10);
  const taper = new T.CylinderGeometry(0.6, 1, 1, 8);
  const spike = new T.ConeGeometry(1, 1, 8);
  function box(p: Parent, mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, cast = false) {
    return mesh(p, cube, mat, x, y, z, w, h, d, cast);
  }
  function round(p: Parent, mat: Mat, x: number, y: number, z: number, r: number, h: number, geo: THREE.BufferGeometry = drum, cast = false) {
    return mesh(p, geo, mat, x, y, z, r, h, r, cast);
  }
  function lathe(points: number[][], n: number) {
    return new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n);
  }
  function water(x: number, y: number, z: number, w: number, d: number, lake = false, oval = false) {
    const geo = oval ? new T.CircleGeometry(0.5, 32) : new T.PlaneGeometry();
    if (lake) {
      const uv = geo.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 10);
    }
    const surface = mesh(group, geo, lake ? m.waterLake : m.waterPool, x, y, z, w, d);
    surface.rotation.x = -PI / 2;
    waterMeshes.push(surface);
    return surface;
  }

  // Bake the fixed architecture once. Water and moving parts keep independent transforms.
  function batchParts(source: Parent, target: Parent) {
    const batches = new Map<string, THREE.Mesh[]>();
    source.updateMatrixWorld();
    source.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const key = [obj.geometry.id, obj.material.id, obj.castShadow].join("/");
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key)!.push(obj);
    });
    for (const batch of batches.values()) {
      const first = batch[0];
      const instances = new T.InstancedMesh(first.geometry, first.material, batch.length);
      batch.forEach((part, i) => instances.setMatrixAt(i, part.matrixWorld));
      instances.castShadow = first.castShadow;
      instances.receiveShadow = first.receiveShadow;
      target.add(instances);
    }
    source.clear();
  }
  function finish(update: BuiltSceneResult["update"]): BuiltSceneResult {
    batchParts(fixed, group);
    return { group, nightLights, nightEmissiveMaterials, waterMeshes, update };
  }

  // Cut a cusped opening out of the lintel. The matching inset is used for glazed bays.
  const arch = new T.Shape();
  arch.moveTo(-0.5, 0);
  for (let i = 1; i <= 9; i++) {
    const a = i * PI / 9, mid = a - PI / 18;
    const r = i === 9 ? 1 : 0.93;
    arch.quadraticCurveTo(-0.54 * cos(mid), 1.03 * sin(mid), -0.5 * cos(a) * r, 0.96 * sin(a) * r);
  }
  arch.lineTo(0.5, 1.08);
  arch.lineTo(-0.5, 1.08);
  arch.closePath();
  const lintel = new T.ExtrudeGeometry(arch, { depth: 1, curveSegments: 3, bevelEnabled: false }).translate(0, 0, -0.5);
  const ogee = new T.Shape();
  ogee.moveTo(-0.5, 0);
  ogee.lineTo(-0.5, 0.63);
  ogee.bezierCurveTo(-0.5, 0.87, -0.16, 0.87, 0, 1);
  ogee.bezierCurveTo(0.16, 0.87, 0.5, 0.87, 0.5, 0.63);
  ogee.lineTo(0.5, 0);
  const glass = new T.ShapeGeometry(ogee, 4);
  function windowBay(p: Parent, x: number, y: number, z: number, w: number, h: number, trim: Mat = white, inset: Mat = pane) {
    mesh(p, glass, trim, x, y, z, w * 1.23, h * 1.11);
    mesh(p, glass, inset, x, y, z + 0.018, w, h);
    box(p, trim, x, y, z + 0.04, w * 1.42, h * 0.07, 0.16);
  }
  function arcade(p: Parent, mat: Mat, width: number, h: number, bays: number, rich = false) {
    const span = width / bays, r = Math.min(span, h) * (rich ? 0.046 : 0.064);
    const rise = Math.min(h * 0.37, span * 0.41), spring = h - rise;
    for (let i = 0; i <= bays; i++) {
      const x = -width / 2 + i * span;
      round(p, mat, x, spring / 2, 0, r, spring, drum, true);
      for (const y of [0.06 * h, spring - 0.04 * h]) {
        box(p, mat, x, y, 0, r * 3.2, 0.1 * h, r * 3.2);
        if (rich) round(p, gold, x, y + 0.05 * h, 0, r * 1.85, 0.028 * h);
      }
      if (rich) {
        for (let j = 0; j < 8; j++) {
          const a = PI * j / 4;
          box(p, mat, x + r * cos(a), spring / 2, r * sin(a), r * 0.22, spring * 0.77, r * 0.22);
        }
      }
      if (i === bays) break;
      mesh(p, lintel, mat, x + span / 2, spring, 0, span, rise, r * 2.6, true);
      if (rich) mesh(p, lintel, gold, x + span / 2, spring - 0.05, 0, span * 0.98, rise, r * 2.2);
    }
    box(p, mat, 0, h + 0.06, 0, width + 0.38, 0.16, r * 4.6, true);
  }
  const bulb = lathe([[0.78, 0], [0.97, 0.24], [1, 0.48], [0.91, 0.76], [0.71, 0.98], [0.34, 1.19], [0, 1.4]], 16);
  function dome(p: Parent, mat: Mat, x: number, y: number, z: number, r: number, ratio = 1) {
    round(p, mat, x, y, z, r, r * ratio, bulb, true);
    const tip = y + r * ratio * 1.32;
    round(p, gold, x, tip, z, r * 0.22, r * 0.17, taper);
    round(p, gold, x, tip + r * 0.27, z, r * 0.09, r * 0.55, spike);
  }
  function kiosk(p: Parent, mat: Mat, x: number, y: number, z: number, r: number, roof = mat) {
    const g = at(p, x, y, z);
    g.scale.setScalar(r);
    box(g, mat, 0, 0.06, 0, 2.2, 0.12, 2.2);
    for (const a of sides) for (const b of sides) {
      round(g, mat, a * 0.78, 0.81, b * 0.78, 0.11, 1.5, drum, true);
    }
    box(g, roof, 0, 1.57, 0, 2.36, 0.16, 2.36, true);
    box(g, gold, 0, 1.69, 0, 2.05, 0.08, 2.05);
    dome(g, roof, 0, 1.72, 0, 0.96, 0.8);
    round(g, glow, 0, 1.06, 0, 0.15, 0.49, taper);
  }
  function balcony(p: Parent, mat: Mat, x: number, y: number, z: number) {
    const g = at(p, x, y, z);
    box(g, mat, 0, 0, 0.4, 1.72, 0.14, 1.05, true);
    box(g, mat, 0, 0.21, 0.78, 1.57, 0.34, 0.16);
    box(g, mat, 0, 1.45, 0.41, 1.87, 0.16, 1.17, true);
    for (const s of sides) {
      box(g, mat, s * 0.69, 0.84, 0.78, 0.12, 1.14, 0.12);
      box(g, mat, s * 0.58, -0.23, 0.32, 0.17, 0.77, 0.19).rotation.x = PI / 4;
    }
  }
  function wing(p: Parent, wall: Mat, trim: Mat, width: number, depth: number, floors: number, bays: number, h = 2.2, exposedEnds = true) {
    const top = floors * h;
    box(p, wall, 0, top / 2, 0, width, top, depth, true);
    for (let j = 0; j < floors; j++) {
      if (exposedEnds) {
        for (const side of sides) {
          const end = at(p, side * (width / 2 + 0.02), j * h, 0, side * PI / 2);
          for (const a of sides) windowBay(end, a * depth * 0.23, h * 0.16, 0, depth * 0.24, h * 0.65, trim);
        }
      }
      box(p, trim, 0, (j + 1) * h, 0, width + 0.48, 0.18, depth + 0.52, true);
      for (const s of sides) {
        const face = at(p, 0, j * h, s * (depth / 2 + 0.02), s < 0 ? PI : 0);
        for (let i = 0; i < bays; i++) {
          windowBay(face, ((i + 0.5) / bays - 0.5) * width, h * 0.17, 0, width / bays * 0.49, h * 0.65, trim);
        }
      }
    }
    box(p, wall, 0, top + 0.21, 0, width + 0.1, 0.27, depth + 0.1);
  }
  function ridges(base: number) {
    const mist = new T.MeshStandardMaterial({ color: 0x697783, flatShading: true });
    for (let i = 0; i < 32; i++) {
      const a = i * PI / 16;
      mesh(fixed, leaf, mist, 103 * sin(a), base - 3, 103 * cos(a), 26, 10 + 5 * cos(7 * a), 24);
    }
  }
  function fountain(x: number, y: number, z: number, mat: Mat) {
    round(fixed, mat, x, y + 0.47, z, 0.16, 0.95, taper);
    for (const k of [0, 1]) {
      round(fixed, mat, x, y + 0.4 + k * 0.49, z, 0.55 - k * 0.25, 0.23, taper).rotation.x = PI;
    }
    round(fixed, glow, x, y + 1.11, z, 0.085, 0.19, taper);
  }
  return { group, fixed, m, T, white, gold, glow, bronze, pane, at, mesh, box, round, ball, leaf, drum, spike, taper,
    lathe, light, water, finish, batchParts, arcade, windowBay, glass, dome, kiosk, balcony, wing, ridges, fountain };
}
type Studio = ReturnType<typeof studio>;

function jagNiwas(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, group, white, gold, box, at, mesh, round, wing, water, arcade, kiosk, balcony } = s;
  const ivory = m.plasterIvory;
  water(0, 0, 0, 300, 300, true);
  s.ridges(0);
  box(p, white, 0, 0.22, 0, 22.6, 1.04, 16.8, true);
  box(p, m.marbleCream, 0, 0.75, 0, 23, 0.18, 17.1);
  for (const side of sides) {
    const front = at(p, 0, 0.84, side * 6.64, side < 0 ? PI : 0);
    wing(front, ivory, white, 15, 3.3, 2, 10, 1.75, false);
    for (const x of [-5.25, 5.25]) balcony(front, white, x, 1.78, 1.65);
    const flank = at(p, side * 9.3, 0.84, 0, side * PI / 2);
    wing(flank, ivory, white, 16.6, 3.7, 2, 9, 1.75, false);
    balcony(flank, white, 0, 1.78, 1.85);
    for (const roof of [front, flank]) {
      const edge = roof === front ? 1.53 : 1.72;
      box(roof, white, 0, 3.94, edge, 15.16, 0.29, 0.21);
      for (let j = -12; j <= 12; j++) {
        box(roof, white, j * 0.58, 4.17, edge, 0.34, 0.22, 0.19);
      }
    }
    arcade(at(p, side * 6.28, 0.84, 0, PI / 2), white, 9.8, 2.28, 5);
    box(p, white, side * 6.96, 3.23, 0, 1.83, 0.17, 10);
    for (const end of sides) {
      const x = 9.45 * side, z = 6.8 * end;
      box(p, white, x, 2.5, z, 3.28, 3.7, 3.28, true);
      kiosk(p, white, x, 4.35, z, 1.41);
      const face = at(p, x, 0.84, z + end * 1.66, end < 0 ? PI : 0);
      for (const y of [0.18, 1.95]) s.windowBay(face, 0, y, 0, 0.98, 1.32, m.marbleCream);
      balcony(face, white, 0, 1.77, 0);
    }
  }
  // The broad, shallow pool pavilion has a taller three-bay central crown.
  for (const a of sides) {
    arcade(at(p, 0, 0.84, a * 3.83), white, 12.56, 2.28, 7);
    box(p, white, 0, 3.23, a * 4.42, 12.9, 0.17, 1.6, true);
  }
  box(p, ivory, 0, 3.66, -4.38, 5.6, 0.78, 2.06);
  box(p, white, 0, 4.1, -4.38, 5.95, 0.17, 2.38, true);
  arcade(at(p, 0, 0.84, -3.18), white, 5.48, 2.99, 3);
  const crown = at(p, 0, 4.18, -4.38);
  crown.scale.set(2.46, 0.95, 1.05);
  s.dome(crown, white, 0, 0, 0, 1, 0.94);
  for (let i = -11; i <= 11; i++) {
    round(p, white, i * 0.24, 4.32, -3.37, 0.09, 0.28, s.spike);
  }
  box(p, white, 0, 0.91, 0, 10.8, 0.17, 6.2);
  water(0, 1, 0, 10.28, 5.72);
  for (let i = 0; i < 15; i++) {
    const x = 4.23 * cos(i * 2.4), z = 2.17 * sin(i * 2.4);
    round(p, m.foliagePalm, x, 1.015, z, 0.23, 0.018);
    if (i % 2) for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4;
      mesh(p, s.leaf, m.sandstonePink, x + 0.08 * sin(a), 1.08, z + 0.08 * cos(a), 0.074, 0.115, 0.074);
    }
  }
  s.fountain(0, 1, 0, white);
  for (const x of [-4.8, 4.8]) {
    round(p, s.glow, x, 2.5, -3.85, 0.15, 0.42);
    s.light(x, 2.26, -3.2, 14);
  }
  arcade(at(p, 0, 0.84, 9.35), white, 4.8, 2.04, 3);
  box(p, white, 0, 2.97, 8.97, 5.34, 0.2, 1.75);
  for (let i = 0; i < 5; i++) box(p, white, 0, 0.74 - 0.13 * i, 8.65 + i * 0.38, 5.4, 0.18, 0.48);
  for (let i = 0; i < 17; i++) box(p, m.teakWood, 0, 0.28, 10.61 + i * 0.24, 2.3, 0.13, 0.226);
  for (const side of sides) {
    for (const z of [10.6, 12.48, 14.43]) {
      round(p, s.bronze, side * 1.07, 0.31, z, 0.105, 1.15);
      round(p, s.glow, side * 1.07, 0.99, z, 0.1, 0.23);
    }
    s.light(side * 3, 1.7, 9.16, 26);
  }
  const boat = at(group, 2.86, 0.18, 12.37, 0.17);
  const hull = new T.Shape();
  hull.moveTo(0, -2.92);
  hull.quadraticCurveTo(1.64, 0, 0, 2.92);
  hull.quadraticCurveTo(-1.64, 0, 0, -2.92);
  const shell = new T.ExtrudeGeometry(hull, { depth: 0.2, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 1 });
  mesh(boat, shell, s.bronze, 0, -0.24, 0).rotation.x = -PI / 2;
  mesh(boat, shell, m.teakWood, 0, -0.15, 0, 0.9, 0.91, 1).rotation.x = -PI / 2;
  for (const a of sides) {
    for (const b of sides) box(boat, gold, a * 0.57, 0.63, b * 0.96, 0.05, 1.12, 0.05);
    box(boat, m.velvetCrimson, 0, 0.24, a * 0.82, 1.23, 0.16, 0.41);
  }
  mesh(boat, s.ball, m.canvasCream, 0, 1.18, 0, 0.92, 0.22, 1.68);
  return s.finish((t) => {
    boat.position.y = 0.18 + 0.05 * sin(t * 1.63);
    boat.rotation.z = 0.033 * sin(t * 1.32);
    boat.rotation.x = 0.019 * cos(t * 1.07);
  });
}

function tajMahal(s: Studio, x: number, y: number, z: number, scale: number) {
  const { fixed, m, T, at, box, round, dome, white, windowBay, mesh, leaf } = s;
  const p = at(fixed, x, y, z);
  p.scale.setScalar(scale);
  const stone = white.clone();
  stone.emissive.set(0xffe6cf);
  stone.emissiveIntensity = 0.3;
  const shade = new T.MeshStandardMaterial({ color: 0x958379 });
  box(p, stone, 0, 0.47, 0, 18, 0.94, 14);
  box(p, stone, 0, 3.14, 0, 10.6, 4.4, 7.6);
  box(p, stone, 0, 3.58, 3.97, 4.26, 5.28, 0.75);
  windowBay(p, 0, 1, 4.36, 3.14, 4.56, m.marbleCream, shade);
  round(p, stone, 0, 6.02, 0, 2.41, 1.56);
  dome(p, stone, 0, 6.75, 0, 2.86, 1.12);
  for (const a of sides) {
    for (const h of [1.16, 3.23]) for (const u of [2.93, 4.46]) {
      windowBay(p, u * a, h, 3.82, 1.06, 1.58, m.marbleCream, shade);
    }
    round(p, stone, a * 2.07, 3.98, 4.28, 0.13, 6.05);
    for (const b of sides) {
      round(p, stone, a * 3.78, 5.92, b * 2.68, 0.84, 1.2);
      dome(p, stone, a * 3.78, 6.51, b * 2.68, 0.97);
      const tower = at(p, a * 8.26, 0.92, b * 6.25);
      round(tower, stone, 0, 3.56, 0, 0.43, 7.12, s.taper);
      for (const h of [2.36, 4.78, 7.05]) round(tower, stone, 0, h, 0, 0.5, 0.17);
      round(tower, stone, 0, 7.56, 0, 0.32, 0.96);
      dome(tower, stone, 0, 8.02, 0, 0.48);
    }
  }
  for (let i = -20; i <= 20; i++) {
    mesh(p, leaf, i % 2 ? m.foliageDeep : m.foliagePine, i * 1.88, -0.75, 8.4 + sin(i * 4), 2.86, 2.4 + sin(i * 1.7), 2.8);
  }
}

function parterre(s: Studio, x: number, y: number, z: number, w: number, d: number) {
  const { m, box, round, fixed: p, leaf } = s;
  box(p, m.foliagePalm, x, y, z, w, 0.22, d);
  for (const a of sides) {
    box(p, m.foliageDeep, x + a * w * 0.46, y + 0.19, z, 0.31, 0.38, d);
    box(p, m.foliageDeep, x, y + 0.19, z + a * d * 0.46, w, 0.38, 0.31);
    for (const b of sides) {
      const u = x + a * (w / 2 - 0.52), v = z + b * (d / 2 - 0.56);
      box(p, m.teakWood, u, y + 0.43, v, 0.14, 0.72, 0.14);
      round(p, m.foliagePine, u, y + 1.2, v, 0.44, 1.13, leaf, true);
    }
    box(p, m.foliageDeep, x, y + 0.21, z, 0.26, 0.24, Math.hypot(w, d) * 0.81).rotation.y = a * Math.atan2(w, d);
  }
  round(p, m.foliageDeep, x, y + 0.35, z, 0.76, 0.52, leaf);
}

function amarvilas(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, box, round, white, gold, wing, arcade, kiosk, water } = s;
  const buff = m.sandstoneGold, cream = m.marbleCream;
  tajMahal(s, 0, 1.1, -42, 1.25);
  box(p, m.foliageDeep, 0, -0.73, -7, 116, 1, 104);
  box(p, m.sandstonePink, 0, -0.05, 0, 31, 0.38, 36);
  for (let i = 0; i < 3; i++) {
    const y = 0.2 + i * 0.22, z = 12.3 - i * 7.47;
    box(p, cream, 0, y - 0.16, z, 5.24, 0.36 + i * 0.18, 7.46);
    const level = y + 0.09 * i + 0.03;
    water(0, level, z, 3.36, 7.19);
    s.fountain(0, level, z, gold);
    for (const a of sides) {
      if (a > 0 || i !== 1) parterre(s, a * 5.97, 0.2, z, 5.7, 6.72);
      for (const b of sides) {
        const x = a * 2.13, v = z + b * 2.64;
        round(p, m.sandstoneRed, x, level + 0.34, v, 0.19, 0.72, s.taper);
        round(p, gold, x, level + 0.78, v, 0.27, 0.17, s.taper).rotation.x = PI;
        round(p, s.glow, x, level + 1.03, v, 0.15, 0.42, s.spike);
      }
    }
  }
  for (const a of sides) {
    const wall = at(p, a * 11.98, 0.14, -3.6, -a * PI / 2);
    wing(wall, buff, cream, 13.3, 4.24, 2, 7);
    arcade(at(wall, 0, 0, 3.46), cream, 13, 2.2, 7);
    box(wall, cream, 0, 2.31, 2.87, 13.6, 0.19, 1.9);
    wing(at(wall, 0, 4.88, 0), m.sandstonePink, cream, 7.2, 3.96, 1, 4, 1.82);
    kiosk(wall, cream, a * 5.16, 4.88, 0, 1.25);
    const rear = at(p, a * 7.41, 0.14, -9.4);
    wing(rear, buff, cream, 5.24, 2.46, 1, 3, 2.2, false);
    kiosk(rear, buff, -a * 1.36, 2.55, 0, 1.09, cream);
    for (let i = 0; i < 6; i++) {
      box(p, cream, a * 12, 0.19 + i * 0.12, 6.21 - i * 0.42, 5.66, 0.17 + i * 0.24, 0.45);
    }
    parterre(s, a * 12, 0.2, 10.53, 5.34, 6.24);
    s.light(a * 2.2, 1.69, 7.32, 19);
  }
  // An open west gallery keeps the pool legible from the low, oblique terrace view.
  box(p, white, -5.94, 0.24, 4.7, 6.34, 0.28, 6.96);
  water(-5.94, 0.39, 4.7, 5.73, 6.32);
  arcade(at(p, -6, 0.34, 1.66), cream, 6.1, 2.19, 4);
  box(p, cream, -6, 2.62, 0.88, 6.54, 0.21, 1.98, true);
  for (let i = 0; i < 4; i++) {
    box(p, white, -3.72 - 0.31 * i, 0.57 - i * 0.05, 6.61, 0.33, 0.12, 2.3);
    box(p, m.linenIvory, -9.74, 0.42, 2.57 + 1.42 * i, 1.66, 0.2, 0.81);
  }
  s.light(-6, 1.76, 2.3, 23);
  s.light(8.38, 1.8, -1.19);
  return s.finish((t, _, night) => {
    s.glow.emissiveIntensity = 0.36 + night * (3.2 + 0.29 * sin(8 * t) + 0.17 * sin(13 * t));
  });
}

function barwara(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, mesh, round, box, wing, kiosk, arcade, leaf, gold } = s;
  const stone = m.sandstoneGold, buff = m.sandDesert, cream = m.marbleCream;
  s.water(0, 0, 0, 290, 290, true);
  s.ridges(-1);
  mesh(p, new T.CylinderGeometry(1, 1.49, 1, 13), m.graniteDark, 0, 0.86, 0, 13.7, 2.28, 11.9);
  for (let i = 0; i < 43; i++) {
    const a = i * 2.4;
    const x = 15.4 * sin(a), z = 13 * cos(a);
    mesh(p, leaf, i % 4 ? m.graniteDark : buff, x, 0.33, z, 2.32, 1.53 + 0.56 * sin(i), 2.4);
    if (i % 3) continue;
    const tree = at(p, x, 1.17, z, a);
    round(tree, s.bronze, 0.2, 0.66, 0, 0.18, 1.82, s.taper).rotation.z = -0.36;
    round(tree, s.bronze, -0.06, 1.13, 0, 0.14, 1.2, s.taper).rotation.z = 0.74;
    for (const j of sides) mesh(tree, leaf, j > 0 ? m.foliageDeep : m.foliagePalm, j * 0.68, 1.82 + j * 0.21, 0, 1.62, 0.57, 1.19, true);
  }
  const battered = new T.CylinderGeometry(0.81, 1, 1, 16);
  function bastion(x: number, z: number, h: number) {
    const g = at(p, x, 1.04, z);
    round(g, stone, 0, h / 2, 0, 1.84, h, battered, true);
    for (const y of [h - 1.04, h - 0.13]) round(g, buff, 0, y, 0, 1.66, 0.2);
    for (let j = 0; j < 14; j++) {
      const a = j * PI / 7;
      const merlon = at(g, 1.39 * sin(a), h, 1.39 * cos(a), a);
      box(merlon, stone, 0, 0.19, 0, 0.41, 0.46, 0.37);
      if (j % 2) box(merlon, s.pane, 0, -0.61, 0.18, 0.11, 0.42, 0.05);
    }
  }
  function curtain(x: number, z: number, yaw: number, w: number, h: number) {
    const g = at(p, x, 1.29, z, yaw);
    box(g, stone, 0, h / 2, 0, w, h, 0.94, true);
    box(g, buff, 0, h - 0.21, 0, w, 0.24, 1.17);
    for (let i = 0; i < w - 0.44; i += 0.78) {
      box(g, stone, i - w / 2 + 0.4, h + 0.19, 0, 0.48, 0.51, 0.87);
    }
  }
  for (const a of sides) {
    curtain(10.35 * a, 0, PI / 2, 15.42, a > 0 ? 1.64 : 3.3);
    for (const b of sides) {
      bastion(a * 10.35, 7.68 * b, a > 0 && b < 0 ? 2.26 : 4.73);
      curtain(a * 5.17, 7.68 * b, 0, 10.35, a > 0 && b < 0 ? 1.58 : 3.18);
    }
  }
  box(p, buff, -4.34, 3.07, 0, 10.96, 2.17, 14.49, true);
  box(p, stone, 5.2, 3.07, 4.24, 8.72, 2.17, 5.88, true);
  for (let j = 0; j < 8; j++) {
    box(p, cream, 2.84, 2.12 + j * 0.27, -1.56 + j * 0.38, 2.24, 0.22, 0.47);
  }
  const gate = at(p, -1.8, 1.38, 8.42);
  box(gate, buff, 0, 1.78, 0, 4.57, 3.56, 0.84, true);
  s.windowBay(gate, 0, 0.09, 0.46, 2.13, 3, cream, s.bronze);
  for (const a of sides) {
    bastion(-1.8 + a * 3.28, 8.09, 4.14);
    box(gate, gold, 0.51 * a, 1.32, 0.51, 0.086, 2.08, 0.07);
  }
  for (let i = 0; i < 6; i++) box(gate, buff, 0, 0.13 - i * 0.19, 0.74 + i * 0.44, 3.11, 0.32, 0.48);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    mesh(p, leaf, i % 2 ? m.foliagePalm : m.foliageDeep, 16.2 * sin(a), 1.08, 14.5 * cos(a), 1.99, 0.84, 1.71);
  }
  const zenana = at(p, -4.24, 4.16, -4.64);
  wing(zenana, stone, cream, 10.76, 3.92, 2, 6, 2);
  for (const a of sides) {
    arcade(at(zenana, 0, a + 1, 3.21), cream, 10.5, 1.98, 6);
    box(zenana, stone, 0, a + 3.08, 2.64, 11.06, 0.22, 1.92, true);
    s.balcony(zenana, cream, 3.55 * a, 2, 3.23);
    kiosk(zenana, stone, 3.85 * a, 4.35, 0, 1.08, cream);
  }
  box(p, cream, -2.97, 4.2, 2.68, 4.28, 0.17, 4.21);
  s.water(-2.97, 4.31, 2.68, 3.69, 3.64);
  s.fountain(-2.97, 4.32, 2.68, cream);
  wing(at(p, -7.81, 4.16, 2.57, PI / 2), stone, cream, 7.31, 3.04, 1, 4);
  wing(at(p, 3.77, 4.16, 4.49), buff, stone, 9.17, 3.8, 1, 5);
  arcade(at(p, 3.82, 4.16, 2.05), cream, 9.16, 2.21, 5);
  box(p, cream, 3.77, 6.49, 2.27, 9.5, 0.19, 1.48);
  // Ribbed curvilinear shikharas, each with an amalaka and a kalasha.
  for (const a of sides) {
    const temple = at(p, 4.17 + a * 1.42, 6.72, 4.43, PI / 4);
    temple.scale.setScalar(a > 0 ? 0.88 : 1.07);
    box(temple, cream, 0, 0.53, 0, 1.82, 1.29, 1.82, true);
    for (let i = 0; i < 8; i++) {
      const r = 1.1 - 0.78 * (i / 8) ** 1.65;
      for (const angle of [0, PI / 4]) {
        box(temple, i % 2 ? stone : cream, 0, 1.23 + i * 0.31, 0, r * 1.68, 0.36, r * 1.68).rotation.y = angle;
      }
    }
    round(temple, cream, 0, 3.76, 0, 0.53, 0.23);
    round(temple, gold, 0, 4.19, 0, 0.22, 0.74, s.spike);
  }
  box(p, cream, 5.5, 2, -3.74, 8.73, 0.21, 6.56);
  s.water(5.62, 2.12, -3.94, 7.41, 5.81);
  for (let i = 0; i < 4; i++) {
    for (const a of sides) {
      box(p, buff, 5.64 + a * (3.83 - i * 0.31), 2.63 - i * 0.14, -4.04, 0.34, 0.27, 5.98 - 0.67 * i);
      box(p, cream, 5.64, 2.63 - i * 0.14, -4.04 + a * (3 - i * 0.32), 7.44 - 0.61 * i, 0.27, 0.36);
    }
  }
  arcade(at(p, 1.32, 2.13, -3.83, PI / 2), cream, 6.32, 2.43, 4);
  kiosk(p, cream, 1.21, 4.65, -1.9, 0.96);
  for (const a of sides) {
    s.light(-4.21 + a * 3.26, 5.57, -0.81, 23);
    s.light(5.11 + a * 2.42, 3.61, -1.52, 15);
    round(p, s.glow, 5.11 + a * 2.42, 3.02, -0.99, 0.14, 0.46);
  }
  return s.finish((t, _, night) => {
    s.glow.emissiveIntensity = 0.24 + night * (3.2 + 0.27 * sin(5.5 * t));
  });
}

function peacock(s: Studio, x: number, y: number, z: number, yaw: number) {
  const { at, mesh, leaf, round, m, gold } = s;
  const bird = at(s.fixed, x, y, z, yaw);
  for (let i = -4; i <= 4; i++) {
    const plume = at(bird, 0, 0.24, 0);
    plume.rotation.z = i * 0.31;
    mesh(plume, leaf, m.marbleEmerald, 0, 0.55, 0, 0.19, 0.62, 0.11);
    mesh(plume, leaf, gold, 0, 0.95, 0.064, 0.094, 0.13, 0.048);
    mesh(plume, leaf, m.foliagePine, 0, 0.96, 0.11, 0.05, 0.072, 0.028);
  }
  round(bird, m.marbleEmerald, 0, 0.41, 0.24, 0.19, 0.37, leaf);
  round(bird, m.marbleEmerald, 0, 0.73, 0.34, 0.084, 0.43, s.taper);
  round(bird, m.marbleEmerald, 0, 0.97, 0.36, 0.117, 0.11, leaf);
  round(bird, gold, 0, 0.96, 0.51, 0.045, 0.19, s.spike).rotation.x = PI / 2;
}

function rambagh(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, box, arcade, wing, white, kiosk, water, gold } = s;
  const buff = m.marbleCream;
  box(p, m.foliagePalm, 0, -0.35, 0, 88, 0.63, 85);
  box(p, m.sandstonePink, 0, 0.02, 9.82, 32, 0.12, 27.8);
  box(p, white, 0, 0.36, -2.73, 30, 0.94, 8.13, true);
  for (const a of sides) {
    const g = at(p, a * 8.14, 0.84, -3.83);
    wing(g, buff, white, 10.41, 4.72, 2, 6, 2.48, false);
    for (const h of [0, 2.48]) {
      arcade(at(g, 0, h, 4.38), white, 10.5, 2.43, 6);
      box(g, white, 0, h + 2.54, 3.46, 11.09, 0.18, 2.78, true);
      box(g, m.sandstoneRed, 0, h + 2.68, 4.68, 10.83, 0.1, 0.22);
      box(g, buff, 0, h + 3.12, 4.43, 10.5, 0.12, 0.26);
      for (let i = -14; i <= 14; i++) box(g, white, i * 0.36, h + 2.88, 4.43, 0.14, 0.48, 0.16);
    }
    const end = at(p, a * 13.72, 0.84, -1.81, a * PI / 2);
    wing(end, buff, white, 6.12, 3.21, 2, 4);
    kiosk(end, white, -2 * a, 4.75, 0, 1.09);
    kiosk(end, white, 2 * a, 4.75, 0, 1.09);
    for (let i = 0; i < 3; i++) {
      const z = 6.81 + i * 6.22;
      parterre(s, a * 6.38, 0.15, z, 6.72, 5.53);
      if (a > 0 || i) parterre(s, a * 12.98, 0.15, z, 4.16, 5.53);
    }
    for (let i = 0; i < 9; i++) {
      box(p, s.glow, a * 2.43, 0.21, 4.5 + i * 2.03, 0.21, 0.18, 0.21);
    }
    peacock(s, a * 2.48, 0.19, 8.87 + a * 2, -0.41 * a);
    s.light(a * 6, 2.37, 0.13, 32);
    s.light(a * 1.82, 2.43, 2.08, 26);
  }
  wing(at(p, 0, 0.84, -3.39), buff, white, 6.22, 5.44, 2, 3, 2.92, false);
  for (let i = 0; i < 6; i++) box(p, white, 0, 0.79 - i * 0.13, 1.53 + i * 0.37, 7.68, 0.19, 0.46);
  for (const h of [0.84, 3.76]) {
    arcade(at(p, 0, h, 1.86), white, 6.54, 2.84, 3, true);
    box(p, white, 0, h + 2.94, 0.54, 7.21, 0.18, 3.38, true);
    box(p, gold, 0, h + 3.07, 0.54, 6.97, 0.09, 3.12);
  }
  kiosk(p, white, 0, 7.04, -0.44, 2.02);
  for (const a of sides) kiosk(p, buff, a * 3.31, 6.19, -1.64, 0.91, white);
  box(p, white, 0, 0.12, 13, 4.47, 0.13, 18.15);
  for (const z of [6.97, 13, 19.03]) {
    water(0, 0.196, z, 1.79, 5.65);
    s.fountain(0, 0.2, z, white);
  }
  box(p, buff, -12.32, 0.41, 6.81, 6.18, 0.68, 6.26);
  water(-12.32, 0.76, 6.81, 5.72, 5.71);
  kiosk(p, white, -12.32, 0.77, 6.81, 1.46);
  return s.finish((t, _, night) => {
    s.glow.emissiveIntensity = 0.22 + night * (3.17 + 0.21 * sin(t * 3.2));
  });
}


// The salons are open cutaways, with the viewing side and its roof removed.
function salon(s: Studio, stone: Mat, floor: Mat, textile: Mat) {
  const { fixed: p, m, box, at, round, mesh, gold, bronze } = s;
  box(p, stone, 0, -0.25, -0.45, 12.16, 0.45, 10.42, true);
  box(p, floor, 0, -0.06, -0.45, 11.98, 0.12, 10.26);
  for (const a of sides) {
    box(p, gold, 0, -0.15, -0.45 + 5.22 * a, 12.14, 0.055, 0.04);
    box(p, m.marbleEmerald, a * 5.52, 0.006, -0.45, 0.09, 0.012, 9.48);
    box(p, m.marbleEmerald, 0, 0.006, -0.45 + 4.77 * a, 11.14, 0.012, 0.09);
    const side = at(p, a * 5.77, 0, -3.06, -a * PI / 2);
    box(side, stone, 0, 2.38, 0, 4.87, 4.76, 0.36, true);
    for (const y of [0.19, 4.43, 4.66]) {
      box(side, floor, 0, y, 0.14, 4.9, 0.19, 0.29);
      box(side, gold, 0, y + 0.12, 0.28, 4.91, 0.044, 0.055);
    }
    for (const i of sides) {
      const niche = at(side, i * 1.14, 0, 0.21);
      s.windowBay(niche, 0, 0.71, 0, 1.53, 2.99, gold, m.marbleEmerald);
      box(niche, bronze, 0, 1.82, 0.24, 0.084, 0.072, 0.43);
      round(niche, gold, 0, 1.85, 0.41, 0.21, 0.21, s.taper);
      round(niche, s.glow, 0, 2.18, 0.41, 0.159, 0.51);
      round(niche, gold, 0, 2.53, 0.41, 0.216, 0.23, s.spike);
      for (let j = 0; j < 4; j++) {
        box(niche, gold, 0.16 * sin(j * PI / 2), 2.16, 0.41 + 0.16 * cos(j * PI / 2), 0.027, 0.59, 0.027);
      }
    }
    s.light(4.52 * a, 2.31, -2.64, 7);
  }
  // A woven central medallion with a continuous lozenge border.
  const rug = at(p, 0, 0, 1.25);
  box(rug, textile, 0, 0.023, 0, 7.66, 0.038, 4.82);
  for (const a of sides) {
    for (const edge of [0.08, 0.39]) {
      box(rug, m.canvasCream, 0, 0.044, a * (2.41 - edge), 7.57, 0.01, 0.035);
      box(rug, m.canvasCream, a * (3.83 - edge), 0.045, 0, 0.035, 0.01, 4.71);
    }
    for (let i = -11; i <= 11; i++) {
      box(rug, m.sandstoneGold, i * 0.31, 0.047, a * 2.17, 0.127, 0.016, 0.127).rotation.y = PI / 4;
    }
    for (let i = -6; i <= 6; i++) {
      box(rug, m.sandstoneGold, 3.59 * a, 0.047, i * 0.31, 0.127, 0.016, 0.127).rotation.y = PI / 4;
    }
  }
  for (let i = 0; i < 16; i++) {
    const petal = at(rug, 0, 0, 0, i * PI / 8);
    mesh(petal, s.leaf, i % 2 ? m.sandstoneGold : m.canvasCream, 0, 0.05, 0.98, 0.23, 0.016, 0.64);
  }
  round(rug, m.marbleEmerald, 0, 0.057, 0, 0.51, 0.014);
  round(rug, m.sandstoneGold, 0, 0.067, 0, 0.34, 0.012);
}

function canopy(s: Studio, x: number, z: number, trim: Mat, runner: Mat, drapes = false) {
  const { m, at, box, mesh, ball, bronze, gold, round, white } = s;
  const p = at(s.fixed, x, 0, z);
  const gauze = drapes ? m.linenIvory.clone() : undefined;
  if (gauze) {
    gauze.transparent = true;
    gauze.opacity = 0.73;
  }
  const pillow = (mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number) =>
    mesh(p, ball, mat, x, y, z, w, h, d);
  box(p, bronze, 0, 0.39, 0, 3.48, 0.32, 3.72, true);
  box(p, gold, 0, 0.49, 0, 3.51, 0.042, 3.76);
  box(p, m.linenIvory, 0, 0.74, 0, 3.36, 0.47, 3.63, true);
  box(p, m.canvasCream, 0, 0.98, 0.41, 3.41, 0.13, 2.83);
  box(p, runner, 0, 1.061, 1.18, 3.5, 0.059, 0.9);
  box(p, bronze, 0, 1.46, -1.79, 3.52, 2.11, 0.22, true);
  box(p, trim, 0, 1.63, -1.64, 3.24, 1.54, 0.15);
  for (let i = -4; i <= 4; i++) {
    pillow(trim, i * 0.346, 1.75, -1.55, 0.219, 0.62, 0.112);
    for (const y of [1.54, 2.06]) pillow(gold, i * 0.346, y, -1.45, 0.037, 0.037, 0.032);
  }
  for (const a of sides) {
    box(p, gold, 0, 1.096, 1.18 + a * 0.34, 3.48, 0.02, 0.046);
    box(p, runner, a * 1.727, 0.83, 1.18, 0.064, 0.51, 0.9);
    pillow(m.linenIvory, a * 0.79, 1.26, -1.12, 0.83, 0.29, 0.49).rotation.x = 0.38;
    pillow(runner, a * 0.78, 1.36, -0.68, 0.46, 0.36, 0.21).rotation.x = -0.23;
    pillow(gold, a * 0.78, 1.36, -0.47, 0.047, 0.047, 0.03);
    for (const b of sides) {
      const post = at(p, a * 1.73, 0, b * 1.85);
      round(post, bronze, 0, 1.73, 0, 0.086, 3.43, s.drum, true);
      for (const y of [0.24, 0.68, 2.92, 3.27]) {
        round(post, gold, 0, y, 0, 0.119, 0.085);
        round(post, bronze, 0, y + 0.09, 0, 0.118, 0.11, s.taper);
      }
      round(post, gold, 0, 3.63, 0, 0.11, 0.19, ball);
      if (gauze) {
        for (let i = 0; i < 4; i++) {
          const veil = at(post, -a * (0.09 + 0.093 * i), 2.34, 0.09 * cos(i * 3));
          mesh(veil, s.taper, gauze, 0, 0, 0, 0.13, 2.07, 0.071).rotation.z = a * (i + 1) * 0.073;
          mesh(post, s.taper, gauze, -0.09 * a, 0.84, i * 0.035, 0.18, 1.13, 0.106);
        }
        round(post, gold, -0.1 * a, 1.37, 0, 0.17, 0.09);
      }
    }
    box(p, bronze, 0, 3.34, 1.85 * a, 3.63, 0.16, 0.142);
    box(p, bronze, 1.73 * a, 3.34, 0, 0.14, 0.16, 3.77);
    box(p, gold, 0, 3.36, 1.93 * a, 3.59, 0.047, 0.04);
  }
  box(p, m.linenIvory, 0, 3.38, 0, 3.36, 0.07, 3.62);
  for (const a of sides) {
    box(p, bronze, a * 1.11, 0.32, 2.39, 0.088, 0.54, 0.51);
    box(p, gold, a * 1.11, 0.13, 2.39, 0.12, 0.09, 0.57);
  }
  box(p, bronze, 0, 0.53, 2.39, 2.72, 0.13, 0.76);
  box(p, white, 0, 0.665, 2.39, 2.68, 0.16, 0.71);
}

function bath(s: Studio, x: number, z: number, yaw: number) {
  const { m, round, at, lathe, gold, white, box } = s;
  const g = at(s.fixed, x, 0, z, yaw);
  const tub = at(g, 0, 0, 0);
  tub.scale.set(1.26, 1, 0.76);
  const shell = lathe([[0, 0.06], [0.72, 0.06], [0.79, 0.12], [0.96, 0.66], [1, 0.81],
    [0.98, 0.89], [0.88, 0.89], [0.83, 0.79], [0.68, 0.23], [0, 0.23]], 32);
  round(tub, white, 0, 0, 0, 1, 1, shell, true);
  round(tub, gold, 0, 0.814, 0, 1.007, 0.039, lathe([[1, -0.5], [1, 0.5]], 32));
  s.water(x, 0.686, z, 1.98, 1.21, false, true).rotation.set(-PI / 2, yaw, 0, "YXZ");
  round(g, gold, -0.33, 0.61, -0.81, 0.049, 1.22);
  round(g, gold, -0.33, 1.2, -0.59, 0.05, 0.48).rotation.x = PI / 2;
  round(g, gold, -0.33, 1.14, -0.36, 0.058, 0.15);
  for (const i of sides) {
    box(g, m.linenIvory, i * 0.22, 0.093, 1.02, 0.41, 0.18, 0.37);
  }
}

function chandelier(s: Studio, x: number, z: number, count: number) {
  const { m, at, round, gold, glow, box, fixed: p } = s;
  const fixture = at(s.group, x, 3.65, z);
  const g = new s.T.Group();
  round(p, gold, x, 4.19, z, 0.036, 1.14);
  round(p, gold, x, 4.62, z, 0.39, 0.18, s.taper);
  round(g, gold, 0, 0, 0, 0.24, 0.33, s.ball);
  round(g, m.glassClear, 0, -0.4, 0, 0.129, 0.32, s.ball);
  for (let i = 0; i < count; i++) {
    const arm = at(g, 0, 0, 0, i * 2 * PI / count);
    box(arm, gold, 0, -0.04, 0.39, 0.043, 0.042, 0.79).rotation.x = 0.14;
    round(arm, gold, 0, 0, 0.74, 0.116, 0.16, s.taper).rotation.x = PI;
    round(arm, glow, 0, 0.197, 0.74, 0.074, 0.16, s.ball);
    round(arm, gold, 0, -0.22, 0.74, 0.017, 0.23);
    round(arm, m.glassClear, 0, -0.38, 0.74, 0.069, 0.17, s.leaf);
  }
  s.batchParts(g, fixture);
  s.light(x, 3.22, z, 15);
  return s.finish((t) => {
    fixture.rotation.y = 0.051 * sin(t * 0.66);
    fixture.rotation.z = 0.012 * sin(t * 0.93);
  });
}

function daybed(s: Studio, x: number, z: number, width: number, mat: Mat, yaw = 0) {
  const { m, box, at, mesh, bronze, gold, ball } = s;
  const p = at(s.fixed, x, 0, z, yaw);
  box(p, bronze, 0, 0.28, 0, width, 0.19, 1.05, true);
  box(p, mat, 0, 0.47, 0, width, 0.26, 1.04);
  box(p, mat, 0, 0.78, -0.48, width, 0.72, 0.21).rotation.x = -0.14;
  for (const a of sides) {
    box(p, bronze, a * (width / 2 - 0.13), 0.14, 0, 0.12, 0.27, 0.84);
    mesh(p, ball, m.canvasCream, a * (width / 2 - 0.26), 0.79, 0, 0.23, 0.23, 0.56);
    mesh(p, ball, gold, a * (width / 2 - 0.26), 0.79, 0.52, 0.069, 0.069, 0.04);
    mesh(p, ball, m.velvetCrimson, a * width * 0.22, 0.86, -0.19, 0.29, 0.31, 0.15).rotation.z = a * 0.19;
  }
}

function chandraPrakash(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, box, at, arcade, white, gold, round } = s;
  salon(s, m.plasterIvory, white, m.marbleEmerald);
  s.water(0, -0.88, 0, 282, 282, true);
  s.ridges(-2.4);
  box(p, white, -1.94, 2.39, -5.17, 7.76, 4.78, 0.44, true);
  const silver = new T.MeshStandardMaterial({ color: 0xcbd3ca, roughness: 0.095, metalness: 0.81 });
  for (const x of [-4.58, -2.83, -0.5, 1.21]) {
    const mirror = at(p, x, 0, -4.92);
    s.windowBay(mirror, 0, 0.51, 0, 1.19, 3.32, gold, silver);
    for (let i = -3; i <= 3; i++) {
      round(mirror, gold, i * 0.19, 4.03 - 0.058 * i ** 2, 0.084, 0.086, 0.29, s.leaf);
    }
  }
  for (const a of sides) {
    const g = at(p, 3.65 + a * 1.54, 0, -5.57, -a * PI / 4);
    arcade(g, white, 1.34, 4.4, 1, true);
    box(g, white, 0, 0.4, 0, 1.42, 0.8, 0.23);
  }
  box(p, white, 3.65, -0.15, -5.72, 4.03, 0.31, 1.63);
  arcade(at(p, 3.65, 0, -6.06), white, 2.14, 4.4, 1, true);
  box(p, gold, 3.65, 0.86, -6.06, 2.21, 0.094, 0.14);
  for (let j = -4; j <= 4; j++) round(p, white, 3.65 + j * 0.23, 0.43, -6.06, 0.063, 0.86);
  daybed(s, 3.63, -5.15, 2.76, m.marbleEmerald);
  arcade(at(p, -0.48, 0, -0.19), white, 4.43, 4.57, 1, true);
  arcade(at(p, -4.14, 0, -0.19), white, 2.82, 4.57, 1, true);
  arcade(at(p, 3.75, 0, -0.19), white, 3.48, 4.57, 1, true);
  const ruby = new T.MeshStandardMaterial({ color: 0x87213c, roughness: 0.16, metalness: 0.32 });
  for (let j = -8; j <= 8; j++) {
    const a = j * PI / 18;
    const jewel = box(p, j % 2 ? ruby : m.marbleEmerald, -0.48 + 1.93 * sin(a), 3.26 + 1.28 * cos(a), 0.09, 0.126, 0.126, 0.051);
    jewel.rotation.z = PI / 4;
  }
  for (const z of [-4.53, -0.2, 1.55]) {
    box(p, white, 0, 4.79, z, 11.9, 0.19, 0.48);
    box(p, gold, 0, 4.67, z, 11.76, 0.06, 0.5);
  }
  for (const x of [-5.62, -2.71, 1.77, 5.55]) box(p, white, x, 4.79, -1.39, 0.34, 0.21, 6.43);
  canopy(s, -0.5, -2.5, m.linenIvory, m.sandstoneGold);
  bath(s, -4.13, -2.72, 1.41);
  return chandelier(s, 0, 1.53, 8);
}

function kohinoor(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, box, gold, bronze, round, white, arcade } = s;
  salon(s, m.sandstonePink, m.marbleCream, m.velvetCrimson);
  tajMahal(s, -5.87, -1.24, -33.6, 0.67);
  box(p, m.foliageDeep, 0, -2.07, -18, 78, 0.72, 48);
  box(p, m.sandstoneGold, 0.59, -0.24, -6.52, 10.73, 0.46, 4.94);
  box(p, m.marbleCream, 0.59, 0.074, -6.52, 10.63, 0.14, 4.81);
  box(p, m.sandstoneGold, -3.81, 2.32, -4.58, 4.09, 4.65, 0.48, true);
  arcade(at(p, 1.93, 0.1, -4.57), m.sandstoneGold, 7.18, 4.47, 1, true);
  for (const a of sides) {
    const screen = at(p, 1.93 + a * 3.42, 0.16, -4.45, -a * 0.91);
    for (let j = 0; j <= 3; j++) {
      box(screen, bronze, -a * j * 0.46, 1.98, 0, 0.065, 3.96, 0.105);
    }
    for (let j = 0; j <= 6; j++) box(screen, m.teakWood, -a * 0.69, 0.66 * j, 0, 1.41, 0.067, 0.11);
    box(p, m.sandstoneGold, 0.59 + a * 5.21, 0.62, -6.54, 0.28, 1.12, 4.92);
    const lounger = at(p, 1.11 + a * 2.39, 0.16, -6.52, 0.28 * a);
    box(lounger, bronze, 0, 0.29, 0, 1.17, 0.09, 2.29);
    box(lounger, m.linenIvory, 0, 0.41, -0.38, 1.12, 0.17, 1.51);
    box(lounger, m.canvasCream, 0, 0.73, 0.67, 1.12, 0.17, 1.11).rotation.x = -0.71;
    for (const j of sides) {
      box(lounger, bronze, j * 0.49, 0.17, 0, 0.05, 0.34, 1.8);
      box(lounger, bronze, j * 0.57, 0.6, 0.12, 0.06, 0.07, 1.02);
    }
  }
  box(p, m.sandstoneGold, 0.59, 0.67, -8.83, 10.5, 1.02, 0.3);
  box(p, white, 0.59, 1.21, -8.83, 10.84, 0.12, 0.48);
  for (let i = -7; i <= 7; i++) {
    box(p, bronze, 0.59 + i * 0.65, 0.78, -8.66, 0.39, 0.39, 0.04).rotation.z = PI / 4;
    box(p, m.sandstoneGold, 0.59 + i * 0.65, 0.78, -8.62, 0.23, 0.23, 0.04).rotation.z = PI / 4;
  }
  round(p, bronze, 1.11, 0.59, -6.71, 0.094, 0.89, s.taper);
  round(p, gold, 1.11, 1.07, -6.71, 0.63, 0.084);
  for (const a of sides) {
    round(p, gold, 1.11 + a * 0.24, 1.23, -6.71, 0.024, 0.29);
    round(p, m.glassClear, 1.11 + a * 0.24, 1.43, -6.71, 0.089, 0.21, s.taper).rotation.x = PI;
  }
  for (let i = -5; i <= 5; i++) for (const a of sides) {
    const motif = at(p, i * 0.91, 0.016, a * 3.84);
    for (let j = 0; j < 6; j++) {
      const petal = at(motif, 0, 0, 0, j * PI / 3);
      s.mesh(petal, s.leaf, j % 2 ? m.marbleEmerald : m.sandstoneRed, 0, 0, 0.21, 0.077, 0.016, 0.139);
    }
  }
  canopy(s, -3.24, -2.28, m.sandstonePink, m.velvetCrimson);
  bath(s, 4.44, -1.78, 1.49);
  daybed(s, 2.6, 1.67, 2.58, m.linenIvory, -0.52);
  box(p, bronze, 0, 4.69, -4.49, 11.8, 0.19, 0.65);
  box(p, bronze, 0, 4.68, 0.35, 11.8, 0.2, 0.34);
  for (let i = -4; i <= 4; i++) box(p, m.teakWood, i * 1.36, 4.79, -2, 0.16, 0.14, 5.09);
  return chandelier(s, -0.28, 0.35, 6);
}

function raniRajkumari(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, box, arcade, gold, round } = s;
  salon(s, m.plasterIvory, m.teakWood, m.velvetCrimson);
  s.ridges(2);
  box(p, m.sandDesert, 0, -2.51, -20, 139, 1.9, 61);
  for (let i = -7; i <= 7; i++) {
    s.mesh(p, s.leaf, i % 2 ? m.sandstoneGold : m.sandDesert, i * 4.2, -2, -26 + sin(i) * 6, 8.3, 6 + 2 * sin(i * 2.8), 5);
  }
  for (const a of sides) {
    const bay = at(p, 2.75 * a, 0, -4.78, -0.17 * a);
    arcade(bay, m.sandstoneGold, 5.43, 4.49, 1);
    arcade(at(bay, 0, 0, -0.77), m.marbleCream, 4.46, 4.18, 1);
    box(bay, m.sandstoneGold, 0, 0.39, -0.34, 5.51, 0.78, 1.11);
    for (const b of sides) {
      box(bay, m.sandstoneGold, b * 2.34, 2.21, -0.46, 0.72, 4.38, 1.11, true).rotation.y = b * 0.22;
    }
    daybed(s, 2.77 * a, -4.43, 3.79, m.canvasCream, -0.17 * a);
    const rib = at(p, a * 2.79 + 0.57, 0, 0.48);
    arcade(rib, m.plasterIvory, 5.58 - a * 1.14, 4.58, 1);
    for (const z of [-3.28, -1.02]) box(p, m.sandstoneGold, a * 2.74, 4.71, z, 5.54, 0.22, 0.36);
    for (const x of [0.02, 1.43, 4.11, 5.48]) box(p, m.plasterIvory, a * x, 4.74, -2.4, 0.36, 0.26, 4.81);
  }
  const skylight = m.lanternGlow.clone();
  skylight.emissiveIntensity = 0.72;
  box(p, skylight, 2.77, 4.82, -2.15, 2.48, 0.045, 2.03);
  for (let i = -3; i <= 3; i++) box(p, gold, 2.77 + i * 0.34, 4.72, -2.15, 0.043, 0.055, 2.22);
  canopy(s, -2.86, -2.06, m.linenIvory, m.velvetCrimson, true);
  bath(s, 2.2, -2.5, -0.22);
  for (const x of [0.65, 3.84]) {
    round(p, gold, x, 0.34, -3.41, 0.22, 0.69, s.taper);
    round(p, s.glow, x, 0.82, -3.41, 0.12, 0.29);
  }
  s.light(2.21, 3.65, -2.44, 11);
  return chandelier(s, 0.67, 0.48, 5);
}

function suryavanshi(T: Engine, m: MaterialLibrary) {
  const s = studio(T, m);
  const { fixed: p, at, box, white, gold, bronze, arcade } = s;
  salon(s, m.marbleCream, white, m.velvetCrimson);
  box(p, m.foliagePalm, 0, -0.68, -17.6, 56, 0.82, 28);
  for (const a of sides) {
    for (let i = 0; i < 2; i++) parterre(s, 2.33 + a * 4.68, -0.21, -9.82 - i * 7.17, 6.49, 6.17);
    peacock(s, 2.31 + 1.19 * a, -0.19, -7.29 + a * 0.75, -0.32 * a);
  }
  box(p, m.marbleCream, -2.43, 2.36, -5.2, 6.89, 4.72, 0.49, true);
  for (let i = -5; i <= 0; i++) {
    box(p, bronze, i, 2.31, -4.91, 0.093, 4.52, 0.09);
    box(p, gold, i, 2.31, -4.84, 0.036, 4.52, 0.052);
  }
  arcade(at(p, 3.31, 0, -4.86), white, 4.58, 4.56, 1, true);
  for (const a of sides) {
    const door = at(p, 3.31 + a * 2.16, 0, -4.87, a * 1.16);
    for (const b of [0, 1]) box(door, bronze, -a * b * 1.26, 1.89, 0, 0.094, 3.79, 0.13);
    for (let i = 0; i <= 4; i++) box(door, gold, -a * 0.63, i * 0.94, 0, 1.31, 0.052, 0.11);
  }
  box(p, m.canvasCream, 0, 4.89, -1.34, 11.91, 0.16, 7.54);
  for (let i = -2; i <= 2; i++) {
    for (let j = -1; j <= 1; j++) {
      const panel = at(p, i * 2.34, 4.74, j * 2.45 - 1.34);
      box(panel, gold, 0, 0, 0, 2.23, 0.15, 2.29);
      box(panel, m.marbleCream, 0, -0.056, 0, 2.08, 0.11, 2.15);
      box(panel, gold, 0, -0.12, 0, 0.48, 0.056, 0.48).rotation.y = PI / 4;
    }
  }
  arcade(at(p, -0.85, 0, -0.12), white, 4.62, 4.49, 1, true);
  canopy(s, -0.86, -2.51, m.sandstoneGold, m.velvetCrimson);
  daybed(s, -4.26, -2.26, 2.86, m.velvetCrimson, PI / 2);
  daybed(s, 4.51, -1.62, 2.41, m.canvasCream, -PI / 2);
  for (const x of [-3.07, 1.33]) {
    s.round(p, bronze, x, 0.49, -3.66, 0.34, 0.97, s.taper);
    s.round(p, gold, x, 1, -3.66, 0.48, 0.09);
    s.round(p, bronze, x, 1.39, -3.66, 0.093, 0.76);
    s.round(p, s.glow, x, 1.81, -3.66, 0.38, 0.53, s.taper);
  }
  return chandelier(s, 0, 1.39, 10);
}

export const PALACE_BUILDERS: PropertySceneBuilder[] = [
  { id: "taj-lake-palace", buildEstate: jagNiwas, buildSuite: chandraPrakash },
  { id: "oberoi-amarvilas", buildEstate: amarvilas, buildSuite: kohinoor },
  { id: "six-senses-fort-barwara", buildEstate: barwara, buildSuite: raniRajkumari },
  { id: "rambagh-palace", buildEstate: rambagh, buildSuite: suryavanshi },
];
