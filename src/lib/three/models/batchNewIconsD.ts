import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Engine = typeof THREE;
type Mat = THREE.MeshStandardMaterial;
type Group = THREE.Group;
type Point = [number, number, number];
type Workshop = ReturnType<typeof workshop>;
const { PI, sin, cos, abs } = Math;
const tau = 2 * PI;
const sides = [-1, 1];

function workshop(T: Engine, m: MaterialLibrary) {
  const group = new T.Group(), fixed = new T.Group();
  const waterMeshes: THREE.Mesh[] = [], nightLights: THREE.PointLight[] = [];
  const motion: ((time: number) => void)[] = [];
  const gold = m.brassGold, ivory = m.plasterIvory, glow = m.lanternGlow;
  function tint(base: Mat, color: number, reversible = false) {
    const mat = base.clone();
    mat.color.setHex(color);
    if (reversible) mat.side = T.DoubleSide;
    return mat;
  }
  const wood = tint(m.teakWood, 0x57301e, true);
  const shade = tint(ivory, 0x33201d);
  const pane = tint(m.lanternGlow, 0x503d30);
  pane.emissive.setHex(0xd28139);
  const nightEmissiveMaterials = [glow, pane];
  const ochre = tint(m.sandDesert, 0xd7a464, true);
  const lawn = tint(m.foliagePalm, 0x809458);
  const straw = tint(m.thatch, 0x986738, true);
  const silk = tint(m.linenIvory, 0xfff0d2, true);
  const canvas = tint(m.canvasCream, 0xe4cda2, true);
  const cube = new T.BoxGeometry(), plane = new T.PlaneGeometry();
  const rock = new T.IcosahedronGeometry(1), gem = new T.OctahedronGeometry();
  const orb = new T.SphereGeometry(1, 10, 6), pole = new T.CylinderGeometry(1, 1, 1, 8);
  const cone = new T.ConeGeometry(1, 1, 10);
  function at(parent: Group, x: number, y: number, z: number, angle = 0, scale = 1) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = angle;
    g.scale.setScalar(scale);
    parent.add(g);
    return g;
  }
  function part(parent: Group, geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, yaw = 0, pitch = 0, roll = 0) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(pitch, yaw, roll, "YXZ");
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function box(p: Group, mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number,
    yaw = 0, pitch = 0, roll = 0) {
    return part(p, cube, mat, x, y, z, w, h, d, yaw, pitch, roll);
  }
  function beam(p: Group, mat: Mat, a: Point, b: Point, w: number, d = w) {
    const v = new T.Vector3(...a), u = new T.Vector3(...b);
    const mid = v.clone().lerp(u, 0.5);
    box(p, mat, mid.x, mid.y, mid.z, w, u.distanceTo(v), d)
      .quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), u.sub(v).normalize());
  }
  function turn(profile: number[][], n = 16) {
    return new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), n);
  }
  function patch(cols: number, rows: number, sample: (u: number, v: number) => Point) {
    const geo = new T.PlaneGeometry(1, 1, cols, rows);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      geo.attributes.position.setXYZ(j * (cols + 1) + i, ...sample(i / cols, j / rows));
    }
    geo.computeVertexNormals();
    return geo;
  }
  function cut(points: number[][]) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  }
  function arch(lobes: number, filled: boolean) {
    const n = lobes ? lobes * 4 : 12;
    const outline = Array.from({ length: n + 1 }, (_, i) => {
      const a = PI * i / n, r = 1 + 0.09 * abs(sin(a * lobes));
      return [-0.5 * cos(a) * r, sin(a) * r];
    });
    return cut([[-0.5, filled ? -2 : 1.2], ...outline, [0.5, filled ? -2 : 1.2]]);
  }
  const niche = arch(0, true);
  function lamp(p: Group, x: number, y: number, z: number, r = 0.105) {
    part(p, pole, glow, x, y, z, r, 2.35 * r, r);
    part(p, cone, gold, x, y + 1.62 * r, z, 1.42 * r, r, 1.42 * r);
    box(p, gold, x, y - 1.24 * r, z, 2.2 * r, 0.23 * r, 2.2 * r);
  }
  function light(x: number, y: number, z: number, intensity = 18) {
    const l = new T.PointLight(0xffb15d, intensity, 11);
    l.position.set(x, y, z);
    nightLights.push(l);
    group.add(l);
    return l;
  }
  function water(mat: Mat, x: number, y: number, z: number, w: number, d: number, geo: THREE.BufferGeometry = plane) {
    const mesh = part(group, geo, mat, x, y, z, w, d, 1, 0, -PI / 2);
    mesh.receiveShadow = true;
    waterMeshes.push(mesh);
    return mesh;
  }
  function pool(x: number, y: number, z: number, w: number, d: number, rim: Mat,
    infinity = false, mat: Mat = m.waterPool) {
    box(fixed, m.marbleEmerald, x, y - 0.23, z, w, 0.36, d);
    for (const s of sides) {
      box(fixed, rim, x + s * (w / 2 + 0.105), y - 0.04, z, 0.21, 0.22, d + 0.42);
      box(fixed, rim, x, y - (infinity && s > 0 ? 0.12 : 0.04), z + s * (d / 2 + 0.105), w, 0.22, 0.21);
    }
    water(mat, x, y, z, w, d);
  }
  // Keep all permanent footing on the root for the explorer's terrain index.
  function batch(source: Group, target: Group) {
    const sets = new Map<string, THREE.Mesh<THREE.BufferGeometry, Mat>[]>();
    source.updateMatrixWorld();
    source.traverse(obj => {
      if (!(obj instanceof T.Mesh)) return;
      const key = obj.geometry.id + "/" + obj.material.id;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key)!.push(obj);
    });
    for (const pieces of sets.values()) {
      const { geometry, material } = pieces[0];
      const mesh = new T.InstancedMesh(geometry, material, pieces.length);
      pieces.forEach((piece, i) => mesh.setMatrixAt(i, piece.matrixWorld));
      mesh.castShadow = !nightEmissiveMaterials.includes(material) && !material.transparent;
      mesh.receiveShadow = mesh.castShadow;
      target.add(mesh);
    }
    source.clear();
  }
  function finish(): BuiltSceneResult {
    batch(fixed, group);
    return { group, nightLights, nightEmissiveMaterials, waterMeshes,
      update: motion.length ? time => { for (const animate of motion) animate(time); } : undefined };
  }
  return { T, m, group, fixed, motion, wood, shade, ochre, ivory, straw, silk, canvas, gold, glow, pane, lawn,
    rock, gem, orb, pole, cone, plane, niche, tint, at, part, box, beam, turn, patch, cut, arch,
    lamp, light, water, pool, batch, finish };
}

function garden(w: Workshop) {
  const { m, fixed, beam, part, rock, wood, lawn, patch, tint, at } = w;
  const leaf = patch(2, 6, (u, v) => [(u - 0.5) * Math.pow(sin(PI * v), 0.65) * 0.64,
    1.9 * v - 2.36 * v * v - abs(u - 0.5) * 0.16, 2.1 * v]);
  const green = [tint(m.foliagePalm, 0x638e36, true), tint(m.foliageDeep, 0x285b35, true)];
  function palm(x: number, y: number, z: number, s = 1, sway = false) {
    const lean = 0.82 * sin(7 * x + z);
    beam(fixed, wood, [x, y, z], [x + lean * 0.72, y + 2.2 * s, z], 0.18 * s);
    beam(fixed, m.cedarWood, [x + lean * 0.72, y + 2.15 * s, z], [x + lean, y + 4.15 * s, z], 0.135 * s);
    const crown = at(sway ? w.group : fixed, x + lean, y + 4.15 * s, z, x, s);
    const leaves = sway ? new w.T.Group() : crown;
    for (let i = 0; i < 10; i++) {
      part(leaves, leaf, green[i % 2], 0, 0, 0, 1, 1, i % 2 ? 0.83 : 1, i * 2.4, 0.32 * sin(i * 7) - 0.06);
    }
    for (let i = -1; i <= 1; i++) part(leaves, rock, lawn, i * 0.13, -0.13, 0, 0.11, 0.18, 0.11);
    if (sway) {
      w.batch(leaves, crown);
      w.motion.push(t => { crown.rotation.z = 0.075 * sin(1.34 * t + x) + 0.03 * sin(t * 2.8 + z); });
    }
  }
  function tree(x: number, y: number, z: number, h: number, slender = false) {
    beam(fixed, wood, [x, y, z], [x + 0.13, y + h * 0.72, z], h * 0.05);
    for (let i = 0; i < 4; i++) {
      const a = x + i * 2.4, r = h * (slender ? 0.09 : 0.23);
      part(fixed, rock, [m.foliageDeep, lawn, m.foliagePine, m.foliagePalm][i],
        x + sin(a) * r * 0.7, y + (0.62 + 0.06 * i) * h, z + cos(a) * r * 0.7,
        r, h * (slender ? 0.39 : 0.225), r, a, 0.12);
    }
  }
  function border(x: number, y: number, z: number, count: number, spacing: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 4.6 + z;
      part(fixed, rock, i % 2 ? m.foliageDeep : m.foliagePalm,
        x + i * spacing, y, z + 0.22 * sin(a), spacing, 0.33 + 0.2 * cos(a), 0.5, a);
    }
  }
  return { palm, tree, border };
}

function hills(w: Workshop, snowy = false) {
  const { fixed, part, rock, tint, m } = w;
  const stone = tint(m.sandDesert, 0x997956);
  const ridges = new Map<number, THREE.PlaneGeometry[]>();
  for (let i = -6; i <= 6; i++) {
    const h = (snowy ? 16 : 5) * (0.82 + 0.24 * sin(i * 7.7));
    const x = i * 8, z = -35 - 5 * cos(i * 3);
    if (snowy) {
      const variation = abs(i) % 3;
      let ridge = ridges.get(variation);
      if (!ridge) {
        const point = (u: number, v: number): Point => {
          const a = u * tau, r = v * (1 + 0.17 * sin(5 * a + variation) + 0.15 * cos(3 * a));
          return [r * sin(a) + 0.21 * v, 1 - v + 0.05 * sin(3 * a) * v, r * cos(a)];
        };
        const cap = (u: number) => 0.13 + 0.083 * cos(3 * u * tau + variation) + 0.039 * cos(u * tau * 7);
        ridge = [w.patch(16, 2, (u, v) => point(u, cap(u) + v * (1 - cap(u)))),
          w.patch(16, 1, (u, v) => point(u, v * cap(u)))];
        ridges.set(variation, ridge);
      }
      part(fixed, ridge[0], stone, x, -1, z, 16, h, 12, i);
      part(fixed, ridge[1], m.snowBright, x, -1, z, 16, h, 12, i);
    } else part(fixed, rock, i % 2 ? m.foliagePine : m.foliageDeep, x, -1, z, 12, h, 8, i);
  }
}

function gompa(w: Workshop, x: number, z: number, scale: number) {
  const { fixed, m, at, part, box, rock, ivory, shade, pane, gold, cone, tint } = w;
  const ridge = at(fixed, x, 0, z, 0, scale);
  const red = tint(m.velvetCrimson, 0x9e3023);
  box(fixed, w.ochre, 0, -2.2, -30, 108, 2.15, 40);
  for (let i = -5; i <= 5; i++) {
    part(ridge, rock, i % 2 ? w.ochre : m.sandDesert, 2.7 * i, -0.5, -2 + sin(i),
      5.4, 11.2 - abs(i) * 1.52, 9 - abs(i) * 0.72, i);
  }
  // Each storey retreats into the ridge, with offset lower monks' quarters.
  for (let i = 0; i < 12; i++) {
    const width = 14.4 - i * 0.92, front = 7.9 - i * 0.75, y = 0.95 + i * 0.94;
    const hall = at(ridge, 0.72 * sin(i * 1.9), y, front);
    const crimson = i === 8 || i === 10;
    box(hall, crimson ? red : ivory, 0, -0.12, -1.85, width, 1.32, 3.7);
    box(hall, i > 6 ? red : shade, 0, 0.49, -1.85, width + 0.24, 0.15, 3.95);
    box(hall, ivory, 0, 0.59, -1.85, width + 0.12, 0.07, 3.84);
    const n = Math.floor(width / 0.84);
    for (let j = 0; j < n; j++) {
      const u = (j - (n - 1) / 2) * 0.84;
      box(hall, j % 4 === 1 ? pane : shade, u, 0.04, 0.018, crimson ? 0.53 : 0.31, 0.42, 0.05);
      box(hall, crimson ? gold : red, u, 0.29, 0.045, 0.57, 0.085, 0.12);
    }
    for (const s of sides) {
      box(hall, shade, s * width / 2, 0.04, -0.92, 0.06, 0.43, 0.35);
      if (i < 8) {
        const u = s * (width / 2 + 1.35);
        box(hall, ivory, u, -0.52, -1.1, 2.75, 1.9, 2.5);
        box(hall, red, u, 0.42, -1.1, 2.88, 0.15, 2.65);
        for (const v of [-0.72, 0, 0.72]) box(hall, shade, u + v, -0.08, 0.17, 0.32, 0.43, 0.08);
      }
    }
    if (i === 11) for (const u of [-1.7, -0.67, 0.67, 1.7]) {
      part(hall, w.pole, gold, u, 0.94, -0.5, 0.17, 0.64, 0.17);
      part(hall, cone, gold, u, 1.54, -0.5, 0.29, 0.75, 0.29);
    }
  }
  hills(w, true);
}

function flysheet(w: Workshop, p: Group, scale: number) {
  const { at, part, patch, silk, m, beam, wood } = w;
  const roof = at(p, 0, 0, 0, 0, scale);
  const face = patch(8, 4, (u, v) => [(u - 0.5) * 4.5 * v,
    1.56 * (1 - v) ** 1.7 + 0.16 * cos(PI * 4 * u) * v ** 4, 2.25 * v]);
  for (let i = 0; i < 4; i++) {
    if (scale > 1 && i === 0) continue;
    const edge = at(roof, 0, 0, 0, i * PI / 2);
    for (let j = 0; j < 3; j++) {
      const s = 1 - j * 0.105;
      part(edge, face, j === 1 ? w.canvas : silk, 0, j * 0.14, 0, s, s, s);
    }
    beam(edge, wood, [-2.22, 0.09, 2.22], [2.22, 0.09, 2.22], 0.055);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 1.11;
      part(edge, w.plane, m.canvasCream, x, -0.045, 2.218, 1.115, 0.29, 1);
    }
  }
}

function chamba(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { fixed, at, box, part, beam, wood, lawn, silk, pane, light, lamp } = w;
  const { tree, border } = garden(w);
  box(fixed, lawn, 0, -0.43, -1, 43, 0.84, 32);
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24;
    part(fixed, w.rock, i % 2 ? lawn : m.sandDesert, 19 * sin(a), -0.55,
      14 * cos(a), 4.5, 1.15 + 0.5 * cos(3 * a), 3.65, a);
  }
  gompa(w, 0, -18, 1);
  w.water(m.waterLake, -2, 0.035, 7.7, 22, 5.6, new T.CircleGeometry(0.5, 48));
  for (let i = 0; i < 52; i++) {
    const a = i * tau / 52;
    part(fixed, w.rock, i % 3 ? m.graniteDark : m.sandDesert,
      -2 + 11 * cos(a), 0.035, 7.7 + 2.8 * sin(a), 0.59, 0.18 + 0.13 * cos(i * 4), 0.38, a);
  }
  for (const [x, z, angle] of [[0.45, 1.3, 0], [-4.6, 1.3, 0], [6.1, -1.5, -0.28],
    [-10, -2, 0.29], [0, -5, 0.11], [11, -5.2, -0.36]]) {
    const tent = at(fixed, x, 0.24, z, angle);
    box(tent, m.cedarWood, 0, -0.13, 0.35, 4.82, 0.26, 5.5);
    flysheet(w, at(tent, 0, 2.28, 0), 1);
    for (const s of sides) {
      for (const t of sides) {
        box(tent, wood, 2.17 * s, 1.22, 2.17 * t, 0.078, 2.44, 0.078);
        beam(tent, m.canvasCream, [2.2 * s, 2.35, 2.2 * t], [2.4 * s, 0, 2.7 * t], 0.023);
      }
      if (x !== -4.6) {
        box(tent, silk, s * 1.94, 1.17, 0, 0.07, 2.34, 3.9);
        box(tent, pane, s * 1.99, 1.21, 0, 0.05, 1.08, 1.68);
        box(tent, silk, s * 1.36, 1.13, 1.94, 1.2, 2.26, 0.09);
        box(tent, pane, s * 1.36, 1.24, 2, 0.86, 1.1, 0.05);
        box(tent, wood, s * 1.36, 1.24, 2.04, 0.045, 1.1, 0.04);
      }
      lamp(tent, s * 1.96, 1.73, 2.18);
    }
    box(tent, silk, 0, 1.15, -1.94, 3.91, 2.3, 0.08);
    if (x === -4.6) {
      box(tent, wood, 0, 0.4, 0, 0.48, 0.8, 2.6);
      box(tent, m.linenIvory, 0, 0.82, 0, 1.24, 0.09, 3.1);
      for (let i = -1; i <= 1; i++) {
        lamp(tent, 0, 1.03, i);
        for (const s of sides) {
          box(tent, wood, s, 0.23, i, 0.57, 0.46, 0.57);
          box(tent, m.velvetCrimson, s * 1.25, 0.7, i, 0.08, 0.64, 0.57);
        }
      }
    } else box(tent, m.linenIvory, 0, 0.235, -0.94, 2.1, 0.47, 1.83);
  }
  box(fixed, m.teakWood, -2.08, 0.1, 4.54, 10, 0.22, 0.94);
  for (let i = 0; i < 31; i++) tree(-17 + i * 1.15, 0, -9 - sin(i * 3), 3.8 + 1.4 * cos(i * 7), true);
  for (const x of [-14, -12, 10, 12, 14]) tree(x, 0, 5 + 2 * sin(x), 4.4);
  border(-10, 0, 10.45, 23, 0.74);
  light(0.5, 1.94, 3.2); light(-4.6, 2.2, 1.9); light(6, 1.95, 0); light(0, 10, -14, 55);
  return w.finish();
}


function boat(w: Workshop, x: number, z: number, royal: boolean) {
  const { T, group, m, at, part, wood, gold, box, lamp, patch, batch } = w;
  const craft = at(group, x, -0.03, z, royal ? -0.33 : PI / 2);
  const p = new T.Group();
  const hull = patch(24, 10, (u, v) => {
    const t = u * 2 - 1, a = PI * v;
    return [t * 2.38, 0.34 + 0.42 * t ** 6 - 0.55 * sin(a), cos(a) * 0.81 * (1 - t ** 4)];
  });
  part(p, hull, wood, 0, 0, 0);
  box(p, m.cedarWood, 0, 0.28, 0, 3.55, 0.12, 1.11);
  for (const s of sides) {
    for (let i = -6; i < 6; i++) {
      const rim = (t: number): Point => [t * 2.38, 0.34 + 0.42 * t ** 6, s * 0.81 * (1 - t ** 4)];
      w.beam(p, royal ? gold : m.cedarWood, rim(i / 6), rim((i + 1) / 6), 0.064);
    }
    for (const t of sides) box(p, royal ? gold : wood, 1.24 * s, 0.99, 0.57 * t, 0.066, 1.32, 0.066);
    lamp(p, 1.84 * s, 0.62, 0);
  }
  for (let i = -1; i <= 1; i++) box(p, royal ? m.velvetCrimson : wood, i, 0.495, 0, 0.46, 0.19, 1.25);
  const canopy = patch(6, 10, (u, v) => [(u - 0.5) * 3.22, 1.58 + 0.36 * sin(PI * v), (v - 0.5) * 1.61]);
  part(p, canopy, royal ? w.silk : w.tint(m.canvasCream, 0x888756, true), 0, 0, 0);
  for (const s of sides) box(p, royal ? gold : wood, 0, 1.55, 0.8 * s, 3.24, 0.105, 0.055);
  batch(p, craft);
  w.motion.push(t => {
    craft.position.y = 0.052 * sin(t * 1.15) - 0.03;
    craft.rotation.x = 0.046 * sin(1.34 * t);
    craft.rotation.z = 0.022 * sin(0.89 * t + 1.2);
  });
}

function kabini(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { fixed, at, part, box, wood, straw, turn, lamp, light, pane, pool, lawn } = w;
  const { tree, palm, border } = garden(w);
  w.water(m.waterLake, 0, -0.08, 0, 105, 88);
  box(fixed, lawn, -8, -0.3, -10.5, 25, 0.66, 21);
  box(fixed, lawn, -11.4, -0.28, 2.1, 15.2, 0.6, 4.4);
  const base = new T.CylinderGeometry(2.15, 2.2, 0.14, 24);
  const body = new T.CylinderGeometry(1.85, 1.97, 2.33, 28, 1, true, 0.39, tau - 0.78);
  const plaster = w.tint(m.sandCoral, 0xf4d7a7, true);
  const thatch = turn([[2.5, -0.2], [2.55, 0], [1.48, 0.91], [1.54, 0.96], [0.61, 2], [0.08, 2.84], [0, 2.9]], 24);
  const trim = turn([[2.54, -0.19], [2.6, -0.1], [2.5, 0.045]], 24);
  for (const [x, z] of [[-2, -2.42], [-9.3, -0.6], [1.45, -8.35], [-5.6, -9.5], [-13, -7]]) {
    const hut = at(fixed, x, 0.05, z, -0.28 * sin(x));
    part(hut, body, plaster, 0, 1.165, 0);
    part(hut, base, m.teakWood, 0, 0.015, 0);
    box(hut, m.linenIvory, 0, 0.35, -1.11, 1.86, 0.52, 0.83);
    for (const s of sides) box(hut, wood, s * 0.66, 1.16, 1.96, 0.088, 2.32, 0.11);
    part(hut, thatch, straw, 0, 2.48, 0);
    part(hut, trim, m.thatch, 0, 2.48, 0);
    part(hut, w.pole, wood, 0, 5.32, 0, 0.08, 0.58, 0.08);
    for (let i = 1; i < 10; i++) {
      const bay = at(hut, 0, 0, 0, i * tau / 10);
      box(bay, wood, 0, 1.18, 1.91, 0.91, 1.88, 0.105);
      box(bay, pane, 0, 1.18, 1.98, 0.77, 1.73, 0.05);
      box(bay, wood, 0, 1.18, 2.02, 0.045, 1.73, 0.04);
      box(bay, wood, 0.56, 1.2, 2.11, 0.1, 2.4, 0.1);
    }
    lamp(hut, 0.84, 1.68, 2.28);
    pool(x - 3.29, 0.115, z + 0.36, 1.85, 2.95, m.graniteDark);
    box(fixed, w.ochre, x - 4.46, 0.61, z + 0.36, 0.19, 1.2, 3.6);
  }
  box(fixed, m.marbleCream, -0.05, -0.09, 2.42, 8.8, 0.45, 5.32);
  pool(0, 0.19, 2.43, 5.68, 3.51, m.marbleWhite, true);
  for (const s of sides) {
    box(fixed, wood, s * 3.58, 0.26, 2.4, 0.72, 0.24, 1.9);
    box(fixed, m.linenIvory, s * 3.58, 0.41, 2.4, 0.7, 0.09, 1.92);
    part(fixed, w.pole, wood, s * 3.6, 1.2, 0.94, 0.047, 2.4, 0.047);
    part(fixed, w.cone, m.thatch, s * 3.6, 2.49, 0.94, 1.11, 0.67, 1.11);
  }
  box(fixed, m.teakWood, 6.87, 0.016, -2, 6.5, 0.32, 1.68);
  for (let i = 0; i < 4; i++) for (const s of sides) {
    box(fixed, wood, 4.77 + i * 1.72, 0.26, -2 + s * 0.81, 0.14, 1.05, 0.14);
    lamp(fixed, 4.77 + i * 1.72, 0.93, -2 + s * 0.81);
  }
  boat(w, 11.17, -2, false);
  for (let i = 0; i < 52; i++) tree(-19 + i % 26, 0, -13 - 4 * Math.floor(i / 26) + sin(i), 5.6 + 2.1 * cos(4 * i));
  for (const [x, z] of [[-13, 3], [-7, 3.6], [3.8, -4.3], [-4, -6], [-12, -4]]) palm(x, 0, z, 1.26);
  border(-18, 0.18, 4, 18, 0.72);
  for (let i = 0; i < 18; i++) {
    tree(-16.5 + 1.5 * sin(i * 3), 0, 3 - i * 1.21, 4.7 + 1.7 * cos(i));
    part(fixed, w.rock, i % 2 ? lawn : m.foliagePalm, 3.91, 0.23, -5.16 - 0.73 * i, 0.76, 0.69, 0.73, i);
  }
  for (let i = 0; i < 16; i++) {
    const x = -12.6 + i * 0.52;
    box(fixed, m.sandCoral, x, 0.055, 2.67 + 0.24 * cos(x), 0.48, 0.09, 1.1, 0.12 * sin(x));
  }
  hills(w);
  light(-2, 1.7, 0); light(0, 1.1, 4); light(8, 1.6, -2); light(-7, 1.9, 0);
  return w.finish();
}

function mihir(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { fixed, box, part, turn, at, lamp, light, ochre, pane, niche, shade, rock } = w;
  const { tree } = garden(w);
  box(fixed, m.sandDesert, 0, -0.4, 0, 74, 0.8, 68);
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4, r = 16 + 7 * sin(i * 5) ** 2;
    if (abs(sin(a)) < 0.41 && cos(a) < 0) continue;
    part(fixed, rock, i % 2 ? ochre : m.sandDesert, r * sin(a), -0.44, r * cos(a), 6.3, 1.6, 4.3, a);
    if (i % 3 === 0) tree(0.78 * r * sin(a), 0, 0.78 * r * cos(a), 2.8);
  }
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4;
    const x = 11.8 * sin(a), z = 10.82 * cos(a);
    if (z < 0 && abs(x) < 3) continue;
    if (i % 3 === 1) tree(x, 0, z, 2.83 + sin(i));
    for (let j = 0; j < 4; j++) part(fixed, rock, j % 2 ? w.lawn : m.foliageDeep,
      x + 0.57 * sin(2 * j), 0.21, z + 0.46 * cos(2 * j), 0.46, 0.53 + 0.21 * sin(i + j), 0.41, j);
  }
  const tower = turn([[1.08, 0], [1, 0.19], [0.92, 0.84], [0.96, 0.86], [0.97, 0.89],
    [0.94, 0.92], [0.94, 0.985], [0.9, 1], [0, 1]], 28);
  const tooth = w.cut([[-0.5, 0], [-0.5, 0.57], [-0.39, 0.82], [0, 1], [0.39, 0.82], [0.5, 0.57], [0.5, 0]]);
  function bastion(x: number, z: number, r: number, h: number) {
    const p = at(fixed, x, 0, z);
    part(p, tower, ochre, 0, 0, 0, r, h, r);
    const count = Math.round(r * 10);
    for (let i = 0; i < count; i++) {
      const bay = at(p, 0, 0, 0, i * tau / count);
      part(bay, tooth, ochre, 0, h - 0.045, r * 0.86, 0.49, 0.41, 0.24);
      if (i % 3 === 0) {
        part(bay, niche, shade, 0, h * 0.72, 0.951 * r, 0.69, 0.4, 0.15);
        part(bay, niche, pane, 0, h * 0.72, 0.992 * r, 0.51, 0.33, 0.075);
        box(bay, m.sandstoneGold, 0, h * 0.72 - 0.79, r, 0.84, 0.13, 0.36);
      }
    }
  }
  const court = new T.CylinderGeometry(1, 1.06, 1, 48);
  part(fixed, court, ochre, 0, 2.44, -3.65, 6.62, 4.88, 3.72);
  part(fixed, court, m.sandCoral, 0, 4.89, -3.65, 6.64, 0.095, 3.72);
  for (const [x, z, r, h] of [[-6, -3, 2, 6.2], [-3.77, -5.5, 2.1, 7.3], [5.72, -3.5, 2.38, 5.85],
    [4.93, 0, 1.62, 4.46], [2.27, -0.41, 1.65, 6.6], [-1.42, -0.83, 1.19, 5.42]]) bastion(x, z, r, h);
  for (let i = 0; i < 64; i++) {
    const a = i * tau / 64;
    if (a > 2.55 && a < 3.82) continue;
    const edge = at(fixed, 6.43 * sin(a), 4.92, -3.65 + 3.58 * cos(a), Math.atan2(3.58 * sin(a), 6.43 * cos(a)));
    part(edge, tooth, ochre, 0, -0.02, 0, 0.35 + 0.23 * abs(cos(a)), 0.47, 0.21);
  }
  // A continuous flight from the rear garden to the sunset salon.
  for (let i = 1; i <= 23; i++) {
    const h = i * 4.94 / 23;
    box(fixed, m.sandstoneGold, 0, h / 2, -15.15 + 0.34 * i, 2.25, h, 0.35);
  }
  box(fixed, m.sandstoneGold, 0, 4.81, -7.21, 2.25, 0.26, 0.47);
  const arch = w.arch(0, false);
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      part(fixed, tooth, ochre, -3.76 + s * 1.1, 9.76, -6.46 + 0.48 * i, 0.4, 0.32, 0.22, PI / 2);
      part(fixed, tooth, ochre, -4.72 + 0.48 * i, 9.76, -5.5 + s * 1.1, 0.4, 0.32, 0.22);
    }
    box(fixed, ochre, -3.76 + s * 0.96, 8.46, -5.5, 0.26, 2.32, 2.15);
    part(fixed, arch, ochre, -3.76, 8.88, -5.5 + s, 1.76, 0.61, 0.23);
    box(fixed, w.wood, s * 1.97, 5.2, -3.25, 0.76, 0.51, 2.8);
    box(fixed, m.velvetCrimson, s * 1.97, 5.52, -3.25, 0.79, 0.16, 2.76);
    for (const z of [-1.48, -4.92]) lamp(fixed, s * 1.58, 5.21, z, 0.18);
  }
  tree(-8.39, 0.13, 1.16, 4.16);
  for (const x of [-8.08, -0.53]) {
    for (let i = 0; i < 3; i++) {
      box(fixed, m.sandstoneGold, x, 0.47, 2.23 + 1.46 * i, 0.37, 0.58, 0.37);
      lamp(fixed, x, 0.94, 2.23 + 1.46 * i, 0.135);
    }
  }
  box(fixed, m.sandstoneGold, -3.76, 9.68, -5.5, 2.57, 0.19, 2.59);
  part(fixed, niche, shade, 0.1, 1.95, 0.11, 1.8, 0.99, 0.29);
  part(fixed, niche, w.wood, 0.1, 1.86, 0.28, 1.52, 0.93, 0.09);
  box(fixed, m.sandstoneGold, -3.4, 0.09, 3.52, 10.6, 0.18, 5.84);
  w.pool(-4.3, 0.26, 3.54, 6.4, 3.49, m.sandCoral, true);
  for (let i = 0; i < 4; i++) {
    box(fixed, w.wood, -6.8 + 1.74 * i, 0.34, 5.94, 1.45, 0.32, 0.63);
    box(fixed, m.linenIvory, -6.8 + 1.74 * i, 0.56, 5.94, 1.46, 0.14, 0.64);
  }
  light(0, 2.55, 1.3); light(-4, 1.38, 5.45); light(0, 6.19, -3.5); light(-4, 8.5, -5);
  return w.finish();
}


function chhatris(w: Workshop) {
  const { fixed, m, at, turn, box, part, gold, ivory, lamp, cone } = w;
  const dome = turn([[0, 0], [0.89, 0], [0.92, 0.15], [1, 0.28], [1.02, 0.49],
    [0.95, 0.72], [0.76, 0.94], [0.41, 1.12], [0.16, 1.3], [0, 1.52]], 16);
  const collar = turn([[0.86, 0], [0.99, 0.06], [0.97, 0.14], [0.86, 0.2]], 12);
  return (x: number, y: number, z: number, scale: number, gilded = false) => {
    const p = at(fixed, x, y, z, 0, scale);
    for (const s of sides) for (const t of sides) {
      box(p, m.sandstoneGold, s * 0.78, 0.91, t * 0.78, 0.165, 1.82, 0.165);
      box(p, ivory, s * 0.78, 1.68, t * 0.78, 0.35, 0.2, 0.35);
    }
    box(p, m.marbleCream, 0, 1.86, 0, 2.31, 0.18, 2.31);
    part(p, dome, gilded ? gold : m.marbleCream, 0, 1.98, 0);
    part(p, collar, gold, 0, 1.94, 0);
    part(p, cone, gold, 0, 3.59, 0, 0.14, 0.74, 0.14);
    lamp(p, 0, 1.52, 0, 0.14);
  };
}

function leela(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { fixed, box, part, at, lamp, light, pane, gold, ivory, shade } = w;
  const pavilion = chhatris(w);
  const { palm, border } = garden(w);
  w.water(m.waterLake, 0, -0.06, 0, 111, 92);
  hills(w);
  box(fixed, m.sandstoneGold, 0, -0.39, -2.9, 22.4, 0.96, 10.5);
  box(fixed, m.marbleCream, 0, 0.1, -2.9, 22.65, 0.15, 10.65);
  const arch = w.arch(3, false);
  for (const i of [-1, 0, 1]) {
    const wing = at(fixed, 6.42 * i, 0.18, i ? -2.42 : -1.68, -i * 0.092);
    const h = i ? 5.48 : 6.02;
    box(wing, m.sandstoneGold, 0, h / 2, 0, 6.45, h, 4.28);
    for (const s of sides) {
      const facade = at(wing, 0, 0, s * 2.15, s === 1 ? 0 : PI);
      for (let j = 0; j < 3; j++) {
        const y = h / 3 * j;
        box(facade, ivory, 0, y + h / 3, 0, 6.58, 0.145, 0.62);
        for (let k = -2; k <= 2; k++) {
          const bay = at(facade, k * 1.26, y, 0);
          box(bay, shade, 0, 0.9, 0, 1.05, 1.57, 0.08);
          box(bay, pane, 0, 0.88, 0.052, 0.85, 1.39, 0.04);
          if (s > 0) box(bay, gold, 0, 0.95, 0.09, 0.05, 1.51, 0.056);
          if (s > 0 && (j === 0 || k % 2 === 0)) {
            part(bay, arch, ivory, 0, 1.13, 0.26, 1.11, 0.5, 0.24);
            box(bay, m.marbleCream, 0.6, 0.87, 0.26, 0.16, 1.74, 0.24);
          }
          if (j && k % 2 === 0 && (s > 0 || k === 0)) {
            box(bay, ivory, 0, 0.14, 0.37, 1.32, 0.14, 0.85);
            box(bay, m.sandstoneGold, 0, 0.37, 0.73, 1.24, 0.38, 0.12);
            box(bay, gold, 0, 0.59, 0.73, 1.29, 0.068, 0.15);
            for (const t of sides) box(bay, ivory, t * 0.56, 0.94, 0.68, 0.088, 1.62, 0.088);
            box(bay, ivory, 0, 1.71, 0.43, 1.34, 0.105, 0.86, 0, 0.13);
          }
        }
      }
    }
    box(wing, m.marbleCream, 0, h + 0.095, 0, 6.73, 0.18, 4.82);
    if (i) {
      for (const s of sides) {
        const x = 6.42 * i + s * 2.48;
        pavilion(x, 5.82, -1.02, 0.87, s === i);
        part(fixed, new T.CylinderGeometry(1, 1.17, 5.6, 12), m.sandCoral, x, 2.96, -1.02);
      }
      for (let j = -1; j <= 1; j++) for (let k = 0; k < 3; k++) {
        box(wing, pane, 3.24 * i, 1 + 1.76 * k, j * 1.25, 0.1, 1.08, 0.8);
      }
    }
  }
  box(fixed, m.marbleCream, 0, 3.37, 1.21, 4.42, 0.21, 1.73);
  for (const s of sides) {
    box(fixed, m.sandstoneGold, 1.96 * s, 1.69, 1.77, 0.26, 3.14, 0.26);
    box(fixed, gold, 1.96 * s, 3.08, 1.77, 0.43, 0.17, 0.43);
    lamp(fixed, 1.96 * s, 3.67, 1.77, 0.14);
  }
  pavilion(0, 6.36, -0.35, 1.35, true);
  for (const s of sides) {
    pavilion(s * 2.32, 6.36, -1.08, 0.59);
    pavilion(s * 9.94, 0.17, 1.15, 1.02);
    for (let j = 0; j < 3; j++) palm(s * (9.55 + 0.9 * cos(j * 3)), 0.16, -1.2 - 2.7 * j, 1.17);
  }
  box(fixed, m.marbleCream, -4.86, -0.15, 4.01, 7.24, 0.59, 4.86);
  const tileWater = w.tint(m.waterPool, 0x278292);
  tileWater.opacity = 0.55;
  w.pool(-4.8, 0.2, 4.06, 4.66, 3.59, ivory, true, tileWater);
  for (let i = 0; i < 13; i++) for (let j = i % 2; j < 10; j += 2) {
    part(fixed, w.plane, m.marbleWhite, -4.8 + (i - 6) * 0.358, 0.157, 4.06 + (j - 4.5) * 0.359,
      0.358, 0.359, 1, 0, -PI / 2);
  }
  for (const x of [-7.79, -1.81]) pavilion(x, 0.14, 5.42, 0.67);
  box(fixed, m.marbleCream, 5.16, -0.24, 3.51, 8.3, 0.72, 3.99);
  box(fixed, w.lawn, 5.19, 0.12, 3.61, 7.85, 0.08, 3.39);
  border(1.78, 0.26, 5, 13, 0.56);
  for (const x of [2.19, 5.14, 8.09]) palm(x, 0.19, 3.15, 0.88);
  box(fixed, m.teakWood, 0, -0.09, 5.57, 2.17, 0.48, 7.16);
  pavilion(0, 0.15, 4.19, 1.32, true);
  for (const s of sides) for (let i = 0; i < 4; i++) {
    box(fixed, m.sandstoneGold, s, 0.46, 5.61 + i * 1.12, 0.21, 0.8, 0.21);
    lamp(fixed, s, 1.03, 5.61 + i * 1.12);
  }
  boat(w, 0, 10.38, true);
  light(0, 1.83, 8.8); light(0, 2.24, 3.4); light(-4.8, 1.76, 4); light(6.6, 3.9, 1.65);
  return w.finish();
}

// The transverse arch flares up again along the keel at both open ends.
function kettuvallam(w: Workshop, p: Group, width: number, depth: number, rise: number, interior = false) {
  const { part, patch, wood, straw, beam, m } = w;
  function surface(u: number, v: number): Point {
    const a = (u - 0.5) * 2.44, t = 2 * v - 1;
    return [width * 0.53 * sin(a), rise * ((cos(a) - 0.34) * 1.5 + 0.4 * t ** 4), depth * t * 0.5];
  }
  part(p, patch(20, 10, surface), interior ? wood : straw, 0, 0, 0);
  const rib = patch(20, 1, (u, v) => {
    const [x, y] = surface(u, 0.5);
    return [x, y - (interior ? 0.065 : -0.04), (v - 0.5) * (interior ? 0.14 : 0.064)];
  });
  const n = interior ? 10 : 8, ribMat = interior ? w.tint(m.cedarWood, 0xb57843, true) : wood;
  for (let i = 0; i <= n; i++) {
    const t = i * 2 / n - 1;
    part(p, rib, ribMat, 0, rise * 0.4 * t ** 4, t * depth / 2);
  }
  for (const s of sides) {
    const end = w.at(p, 0, rise * 0.4, s * depth * 0.5);
    for (let i = 0; i < 14; i++) beam(end, wood, surface(i / 14, 0.5), surface((i + 1) / 14, 0.5), 0.11);
    for (let i = 0; i < 10; i++) beam(p, interior ? m.cedarWood : wood,
      surface((s + 1) / 2, i / 10), surface((s + 1) / 2, (i + 1) / 10), 0.115);
  }
}

function bekal(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { fixed, at, part, box, beam, light, lamp, wood, ivory, pane } = w;
  const { palm, border } = garden(w);
  w.water(m.waterOcean, 0, -0.14, -31, 110, 48);
  box(fixed, m.sandCoral, 0, -0.46, 4.44, 43, 0.92, 24.9);
  const canal = new T.Shape();
  for (let i = 0; i <= 64; i++) {
    const x = (i > 32 ? 64 - i : i) * 1.24 - 19.84;
    const y = -2 - 1.22 * sin(0.38 * x) - 0.44 * sin(0.85 * x) + (i > 32 ? 1 : -1) * (1.82 + 0.4 * cos(x));
    if (i) canal.lineTo(x, y);
    else canal.moveTo(x, y);
  }
  w.water(m.waterLake, 0, 0.045, 0, 1, 1, new T.ShapeGeometry(canal));
  const portico = w.arch(0, false);
  for (const [x, z, yaw] of [[-3.06, -2.61, 0.09], [-9.46, -3, 0.13], [-15.78, -3.4, 0.18],
    [10.72, -3.55, -0.16], [-15.8, 8.76, 2.28], [16.4, 8.3, -2.33]]) {
    const villa = at(fixed, x, 0.13, z, yaw);
    box(villa, m.teakWood, 0, -0.08, 0, 5.59, 0.19, 5.55);
    box(villa, ivory, 0, 1.39, -0.63, 4.44, 2.79, 3.54);
    box(villa, wood, 0, 1.44, -2.43, 3.36, 1.83, 0.137);
    for (let i = -2; i <= 2; i++) box(villa, pane, i * 0.62, 1.44, -2.51, 0.54, 1.55, 0.056);
    box(villa, pane, 0, 1.26, 1.17, 3.5, 2.44, 0.075);
    for (let i = -3; i <= 3; i++) box(villa, wood, i * 0.56, 1.26, 1.23, 0.069, 2.47, 0.1);
    for (const s of sides) {
      box(villa, ivory, s * 2.05, 1.41, 2.22, 0.39, 2.82, 0.39);
      lamp(villa, s * 1.68, 1.69, 2.23, 0.14);
      part(villa, portico, ivory, s * 2.05, 1.74, 1.66, 1.16, 0.87, 0.37, PI / 2);
      for (const t of sides) box(villa, wood, 2.24 * s, 1.42, -0.68 + t, 0.12, 1.42, 1.31);
    }
    part(villa, portico, ivory, 0, 1.58, 2.23, 3.93, 1.02, 0.37);
    box(villa, ivory, 0, 2.86, 0, 4.73, 0.21, 5.09);
    kettuvallam(w, at(villa, 0, 2.93, 0), 5.49, 5.68, 1.96);
  }
  const bridgeY = (t: number) => 0.15 + 0.83 * sin(PI * t);
  for (let i = 0; i < 18; i++) {
    const z = -1.6 + i * 0.4, a = bridgeY(i / 18), b = bridgeY((i + 1) / 18);
    box(fixed, i % 2 ? wood : m.teakWood, 0, (a + b) / 2 - 0.09, z + 0.2, 1.78, 0.18,
      Math.hypot(0.4, b - a) + 0.014, 0, Math.atan2(a - b, 0.4));
    for (const s of sides) {
      beam(fixed, wood, [s * 0.87, a + 0.83, z], [s * 0.87, b + 0.83, z + 0.4], 0.074);
      if (i % 3 === 0) box(fixed, wood, s * 0.87, a + 0.41, z, 0.085, 0.93, 0.085);
    }
  }
  for (const s of sides) {
    box(fixed, wood, s * 0.87, 0.56, 5.6, 0.085, 0.93, 0.085);
    lamp(fixed, s * 0.87, 1.18, 5.6);
    lamp(fixed, s * 0.87, 1.99, 2);
  }
  for (let i = 0; i < 11; i++) box(fixed, m.graniteDark, 0, 0.08, 6 + i * 0.73, 1.86, 0.17, 0.67);
  box(fixed, m.teakWood, 4.41, 0.06, -4.16, 6, 0.19, 5.83);
  w.pool(4.36, 0.19, -4.14, 4.56, 4.31, m.marbleCream);
  for (const [x, z] of [[-16, 1], [-12, -4], [-6, -1], [-4, 4.6], [3.6, -0.62], [7, -1.9],
    [9, -6], [13, 2.1], [5.7, 6.92], [-12, 7], [14, 9], [-6, -6]]) palm(x, 0, z, 1.05 + 0.21 * sin(x), x === -4 || x === 7);
  for (const x of [-12, -7.8, 9, 13.42]) palm(x, 0, 8.9 + 2 * cos(x), 0.84);
  for (let i = 0; i < 23; i++) {
    const x = i * 1.81 - 20;
    if (x < 2 || x > 7) part(fixed, w.rock, m.sandDesert, x, -0.14, -7.34, 1.68, 0.48, 1.02, 0.3 * sin(x));
  }
  border(-15, 0.1, 5.64, 18, 0.63);
  border(2, 0.1, 6.28, 21, 0.58);
  light(-2, 1.8, -0.68); light(0, 2.41, 2); light(4, 1.36, -4); light(8, 2, 6.4);
  return w.finish();
}


type Suite = "tent" | "forest" | "desert" | "royal" | "lagoon";

function textiles(w: Workshop, style: Suite) {
  const { m, fixed, at, box, part, gold, silk, wood, turn, orb, patch } = w;
  const royal = style === "royal", desert = style === "desert", tent = style === "tent";
  const indigo = w.tint(m.velvetCrimson, 0x273b44);
  const saffron = w.tint(m.velvetCrimson, 0xe3a338);
  const trim = desert || royal ? gold : saffron;
  const red = w.tint(m.velvetCrimson, royal ? 0x981a30 : 0xad4332, true);
  const fabric = desert || royal ? red : silk;
  const rug = at(fixed, -1.49, 0.012, 1.44, PI / 2);
  box(rug, red, 0, 0, 0, 3.62, 0.022, 5.31);
  for (const s of sides) {
    for (const [i, mat] of [silk, indigo, saffron].entries()) {
      box(rug, mat, (1.76 - i * 0.085) * s, 0.015, 0, 0.055, 0.007, 5.2);
      box(rug, mat, 0, 0.015, (2.59 - i * 0.085) * s, 3.48 - i * 0.17, 0.007, 0.052);
    }
    for (let j = -9; j <= 9; j++) {
      box(rug, j % 2 ? silk : saffron, s * 1.41, 0.017, j * 0.25, 0.13, 0.012, 0.13, PI / 4);
    }
    for (let j = -19; j <= 19; j++) box(rug, silk, j * 0.088, -0.004, s * 2.7, 0.043, 0.011, 0.14);
  }
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    const medallion = at(rug, j * 0.78, 0.02, i * 0.92, PI / 4);
    box(medallion, saffron, 0, 0, 0, 0.53, 0.006, 0.53);
    box(medallion, indigo, 0, 0.005, 0, 0.44, 0.006, 0.44);
    box(medallion, silk, 0, 0.01, 0, 0.22, 0.006, 0.22, PI / 4);
  }

  const bed = at(fixed, -2.96, 0.035, 1.38, PI / 2);
  box(bed, wood, 0, 0.32, 0, 2.24, 0.35, 2.69);
  box(bed, m.linenIvory, 0, 0.617, 0, 2.18, 0.29, 2.57);
  box(bed, wood, 0, 0.99, -1.31, 2.23, 1.36, 0.145);
  box(bed, tent ? red : fabric, 0, 1.21, -1.23, 2.06, 0.81, 0.055);
  box(bed, desert ? saffron : red, 0, 0.78, 0.79, 2.21, 0.055, 0.64);
  for (const s of sides) {
    box(bed, trim, 0, 0.814, 0.79 + s * 0.247, 2.21, 0.014, 0.042);
    box(bed, desert ? saffron : red, s * 1.107, 0.58, 0.79, 0.034, 0.41, 0.64);
    part(bed, orb, silk, 0.51 * s, 1.034, -0.92, 0.52, 0.317, 0.158, 0, -0.29);
    part(bed, orb, red, s * 0.39, 0.949, -0.62, 0.3, 0.256, 0.128, 0, -0.33, s * 0.12);
    box(bed, trim, s * 0.39, 0.97, -0.496, 0.105, 0.105, 0.012, 0, 0, PI / 4);
    const table = at(bed, s * 1.51, 0, -0.87);
    box(table, wood, 0, 0.327, 0, 0.62, 0.62, 0.64);
    box(table, gold, 0, 0.45, 0.34, 0.12, 0.048, 0.055);
    part(table, w.pole, gold, 0, 0.854, 0, 0.046, 0.45, 0.046);
    part(table, new w.T.CylinderGeometry(0.14, 0.25, 0.31, 12), w.glow, 0, 1.16, 0);
  }
  if (style === "lagoon") return;
  const spindle = turn([[0.082, 0], [0.082, 0.41], [0.048, 0.54], [0.07, 0.62], [0.04, 0.83],
    [0.042, 1.92], [0.08, 2.05], [0.044, 2.14], [0.067, 2.26], [0.067, 2.34]], 10);
  const tie = patch(16, 10, (u, v) => [(u - 0.5) * (0.13 + 0.52 * (2 * v - 1) ** 2),
    2.32 - 2.19 * v, 0.04 * cos(8 * PI * u) + 0.07 * sin(v * tau)]);
  for (const s of sides) {
    for (const t of sides) {
      part(bed, spindle, wood, s * 1.11, 0, t * 1.32);
      part(bed, orb, gold, s * 1.11, 2.39, t * 1.32, 0.078, 0.123, 0.078);
      part(bed, tie, fabric, 1.11 * s, 0, 1.33 * t, 1, 1, 1, s * 0.41);
      box(bed, gold, 1.11 * s, 1.23, 1.33 * t, 0.19, 0.07, 0.18);
    }
    box(bed, wood, s * 1.11, 2.29, 0, 0.085, 0.115, 2.72);
    box(bed, wood, 0, 2.29, s * 1.33, 2.29, 0.115, 0.084);
    if (tent) w.beam(bed, silk, [s * 1.12, 2.32, 1.35], [-s * 1.11, 1.13, 1.37], 0.19, 0.042);
  }
  const swag = patch(20, 8, (u, v) => [2.22 * (u - 0.5), 2.32 - 0.18 * sin(v * PI) - 0.035 * cos(u * 12 * PI), 2.64 * (v - 0.5)]);
  part(bed, swag, fabric, 0, 0, 0);
  for (let i = -7; i <= 7; i++) part(bed, w.gem, trim, i * 0.14, 2.158, 1.33, 0.042, 0.093, 0.042);
}

function chandelier(w: Workshop, height: number, scale = 1) {
  const { at, fixed, gold, box, part, beam, lamp, turn, gem } = w;
  const p = at(fixed, -0.29, 2.93, 1.09, 0, scale);
  const length = (height - 2.93) / scale;
  box(p, gold, 0, length / 2, 0, 0.04, length, 0.04);
  const ring = turn([[0.56, 0.01], [0.65, 0.036], [0.65, 0.128], [0.57, 0.14], [0.56, 0.01]], 24);
  part(p, ring, gold, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const arm = at(p, 0, 0, 0, tau * i / 12);
    if (i % 2 === 0) {
      beam(arm, gold, [0, 0.75, 0], [0, 0.07, 0.58], 0.03);
      lamp(arm, 0, 0.29, 0.61, 0.09);
    }
    part(arm, gem, w.glow, 0, -0.08, 0.6, 0.041, 0.16, 0.041);
  }
  lamp(p, 0, -0.03, 0, 0.172);
}

function lounge(w: Workshop, royal: boolean) {
  const { m, at, fixed, box, part, wood, gold, orb } = w;
  const p = at(fixed, 3.21, 0, 1.8, -PI / 2);
  const cloth = royal ? m.velvetCrimson : m.canvasCream;
  box(p, wood, 0, 0.21, 0, 2.34, 0.32, 0.99);
  box(p, cloth, 0, 0.51, 0, 2.29, 0.27, 1);
  box(p, cloth, 0, 0.81, -0.44, 2.36, 0.81, 0.26, 0, -0.08);
  for (const s of sides) {
    box(p, wood, s * 1.12, 0.59, 0, 0.14, 0.62, 1.04);
    part(p, orb, cloth, s * 1.11, 0.91, 0, 0.141, 0.135, 0.53);
    part(p, orb, royal ? m.canvasCream : m.velvetCrimson, s * 0.73, 0.87, -0.15, 0.32, 0.32, 0.14, 0, -0.3, s * 0.3);
  }
  box(p, wood, 0, 0.25, 1.22, 1.49, 0.47, 0.7);
  box(p, gold, 0, 0.49, 1.22, 1.61, 0.045, 0.82);
  box(p, m.marbleEmerald, 0, 0.52, 1.22, 1.52, 0.03, 0.74);
  const urn = w.turn([[0.08, 0], [0.105, 0.042], [0.175, 0.19], [0.169, 0.26], [0.08, 0.36], [0.094, 0.43]]);
  part(p, urn, gold, 0, 0.53, 1.22);
  for (const s of sides) part(p, w.pole, m.marbleWhite, s * 0.42, 0.62, 1.22, 0.101, 0.17, 0.101);
}

function courtyard(w: Workshop, style: Suite) {
  const { m, fixed, box, part, lamp, wood, ochre, ivory, rock, at, niche, tint } = w;
  const { palm, tree, border } = garden(w);
  const royal = style === "royal", desert = style === "desert", lagoon = style === "lagoon";
  const stone = royal ? m.marbleCream : desert ? m.sandCoral : lagoon ? m.graniteDark : m.sandstoneGold;
  box(fixed, stone, 0, -0.21, -4.28, 10.2, 0.39, 5.79);
  const z = royal ? -3.86 : -3.58;
  const water = tint(m.waterPool, lagoon ? 0x138d74 : desert ? 0x258793 : 0x23acb4);
  water.emissive.setHex(0x053c3d);
  w.pool(0, 0.052, z, royal ? 5.46 : 4.59, 2.96, royal ? m.marbleWhite : ivory, false, water);
  for (const s of sides) {
    const x = 3.51 * s;
    box(fixed, wood, x, 0.19, -3.86, 0.91, 0.28, 2.21);
    box(fixed, m.linenIvory, x, 0.38, -3.69, 0.88, 0.14, 1.84);
    box(fixed, m.linenIvory, x, 0.64, -4.79, 0.88, 0.135, 0.83, 0, 0.67);
    box(fixed, m.velvetCrimson, x, 0.472, -3.31, 0.89, 0.054, 0.39);
    lamp(fixed, s * 2.88, 0.27, -5.65, 0.18);
    if (!royal) {
      box(fixed, lagoon ? ivory : ochre, s * 5, 1.19, -4.37, 0.28, 2.42, 5.81);
      box(fixed, stone, s * 5, 2.43, -4.37, 0.39, 0.13, 5.87);
      for (let i = 0; i < 3; i++) {
        const alcove = at(fixed, s * 4.84, 1.45, -2.79 - i * 1.52, -s * PI / 2);
        part(alcove, niche, w.shade, 0, 0, 0, 0.73, 0.35, 0.081);
        box(alcove, stone, 0, -0.7, 0, 0.9, 0.094, 0.49);
        lamp(alcove, 0, -0.48, 0.144);
      }
    }
  }
  if (royal) {
    w.water(m.waterLake, 0, -0.38, -23, 86, 47);
    hills(w);
    const kiosk = chhatris(w);
    for (const s of sides) kiosk(s * 4.29, 0, -6.19, 0.81);
    for (let i = -12; i <= 12; i++) box(fixed, ivory, i * 0.3, 0.37, -7, 0.105, 0.78, 0.105);
    box(fixed, m.marbleWhite, 0, 0.8, -7, 7.54, 0.13, 0.22);
    for (let i = -2; i <= 2; i++) {
      box(fixed, ivory, 3.2 * i, 0.32, -22, 3.34, 1.96 + 0.52 * cos(i * 3), 3.9);
      kiosk(3.2 * i, 1.3 + 0.26 * cos(i * 3), -21, 0.76);
    }
  } else {
    box(fixed, lagoon ? ivory : ochre, 0, 0.78, -7.05, 10.16, 1.61, 0.29);
    box(fixed, stone, 0, 1.58, -7.05, 10.32, 0.12, 0.42);
    if (desert) {
      box(fixed, m.sandDesert, 0, -0.58, -12, 63, 0.77, 31);
      for (let i = -6; i <= 6; i++) part(fixed, rock, ochre, i * 4, -0.5, -17 - sin(i), 6.1, 2.6 + sin(i * 4), 4, i);
      for (const s of sides) {
        part(fixed, new w.T.CylinderGeometry(0.61, 0.77, 2.81, 24), ochre, s * 4.58, 1.39, -6.62);
        tree(s * 3.65, 0, -6.43, 3.84);
      }
    } else {
      box(fixed, w.lawn, 0, -0.61, -10, 38, 0.92, 23);
      for (let i = 0; i < 18; i++) tree(i * 1.57 - 14, -0.24, -11.5 + sin(i), 4.3 + 1.8 * cos(5 * i));
      for (const x of [-4.16, -2.54, 2.79, 4.37]) palm(x, 0, -6.43, 0.96 + 0.18 * sin(x), lagoon && x === 2.79);
      border(-4.53, 0.16, -6.55, 18, 0.54);
    }
  }
}


function tentSalon(w: Workshop) {
  const { m, fixed, at, box, part, beam, gold, wood, silk, patch, lamp } = w;
  flysheet(w, at(fixed, 0, 3.92, 1.28), 2.33);
  chandelier(w, 7.3);
  box(fixed, m.cedarWood, 0, -0.21, -4.22, 10.44, 0.39, 5.6);
  const curtain = patch(24, 10, (u, v) => [3.1 + u * (0.49 + 1.37 * (2 * v - 1) ** 2) + 0.53 * sin(v * PI),
    3.81 - 3.8 * v, 0.12 * sin(14 * PI * u)]);
  for (const s of sides) {
    part(fixed, curtain, silk, 0, 0, -1.29, 1, 1, 1, s > 0 ? 0 : PI);
    box(fixed, silk, s * 5, 1.98, -0.78, 0.091, 3.96, 1.36);
    box(fixed, wood, s * 3, 1.97, -1.43, 0.11, 3.94, 0.11);
    box(fixed, wood, s * 5, 0.91, -4.31, 0.124, 0.11, 5.45);
    for (let i = 0; i < 10; i++) box(fixed, wood, s * 5, 0.46, -1.84 - i * 0.55, 0.074, 0.93, 0.074);
    for (let i = 0; i < 2; i++) box(fixed, wood, s * 5, 2, -1.43 + 1.12 * i, 0.085, 4, 0.085);
    box(fixed, wood, s * 2.53, 0.93, -6.88, 5.12, 0.12, 0.14);
    for (let i = 0; i < 10; i++) box(fixed, wood, s * (0.14 + i * 0.54), 0.46, -6.88, 0.075, 0.93, 0.075);
    lamp(fixed, s * 4.96, 1.24, -6.88, 0.18);
  }
  box(fixed, wood, 0, 3.77, -1.44, 10.28, 0.14, 0.17);
  const trunk = at(fixed, -1.09, 0.05, 1.39, PI / 2);
  box(trunk, m.cedarWood, 0, 0.274, 0, 1.58, 0.54, 0.62);
  box(trunk, wood, 0, 0.55, 0, 1.61, 0.064, 0.66);
  box(trunk, gold, 0, 0.42, 0.33, 0.18, 0.18, 0.05);
  const desk = at(fixed, 3.36, 0, 1.05, -PI / 2);
  for (const s of sides) {
    box(trunk, wood, s * 0.55, 0.304, 0, 0.106, 0.62, 0.68);
    for (let i = 0; i < 4; i++) part(trunk, w.gem, gold, s * 0.55, 0.12 + i * 0.137, 0.35, 0.027, 0.027, 0.027);
    for (const t of sides) beam(desk, wood, [s * 0.82, 0, t * 0.39], [s * 0.82, 0.88, -t * 0.39], 0.073);
  }
  box(desk, wood, 0, 0.91, 0, 2.19, 0.115, 0.96);
  box(desk, m.linenIvory, 0, 0.99, 0.14, 0.68, 0.023, 0.42, 0.27);
  lamp(desk, -0.81, 1.19, -0.21, 0.15);
  box(desk, wood, 0, 0.29, 1.1, 0.62, 0.55, 0.63);
  box(desk, m.velvetCrimson, 0, 0.89, 1.36, 0.61, 0.69, 0.105);
  box(fixed, w.lawn, 0, -1.02, -11.2, 54, 0.51, 25);
  const { tree } = garden(w);
  for (const s of sides) for (let i = 0; i < 8; i++) tree(2 + s * (5 + i), -0.8, -10 + sin(i), 3.71 + cos(i), true);
  gompa(w, 5.54, -15.4, 0.62);
}

function earthSalon(w: Workshop, desert: boolean) {
  const { T, m, fixed, at, part, box, wood, beam, ochre, lamp, niche, turn, patch } = w;
  const plaster = w.tint(m.plasterIvory, desert ? 0xe0ad76 : 0xedcca0, true);
  const r = 5.11, z = 1.65;
  for (const s of sides) {
    const arc = patch(28, 1, (u, v) => {
      const a = -0.94 + (s < 0 ? 1.25 : 0.95) * u;
      return [s * r * cos(a), v * 3.68, r * sin(a)];
    });
    part(fixed, arc, plaster, 0, 0, z);
    for (let i = 0; i < (s < 0 ? 4 : 3); i++) {
      const a = -0.8 + i * 0.304;
      const bay = at(fixed, s * 4.97 * cos(a), 1.73, z + 4.97 * sin(a), -s * (PI / 2 + a));
      part(bay, niche, ochre, 0, 0, 0, 1.08, 0.49, 0.22);
      part(bay, niche, w.shade, 0, 0, 0.11, 0.88, 0.42, 0.06);
      box(bay, ochre, 0, -0.83, 0.2, 1.05, 0.11, 0.47);
      lamp(bay, 0, -0.58, 0.29, 0.14);
    }
  }
  if (desert) {
    box(fixed, plaster, 0, 3.78, 1.1, 10.31, 0.25, 7.43);
    for (let i = -2; i <= 2; i++) box(fixed, wood, i * 2.04, 3.6, 1.11, 0.17, 0.21, 7.49);
    part(fixed, w.arch(0, false), plaster, 0, 2.43, -2.43, 6.06, 1.08, 0.32);
    chandelier(w, 3.68, 0.74);
    const shade = turn([[0.29, 0], [0.24, 0.069], [0.17, 0.32], [0.12, 0.45], [0, 0.45]], 16);
    for (const s of sides) {
      const stand = at(fixed, s * 2.63, 0, -5.74);
      part(stand, turn([[0.24, 0], [0.28, 0.08], [0.15, 0.15], [0.07, 0.22], [0.052, 0.97],
        [0.13, 1.09], [0.086, 1.24]], 20), w.gold, 0, 0, 0);
      part(stand, shade, w.glow, 0, 1.22, 0);
      for (let i = 0; i < 12; i++) {
        const arm = at(stand, 0, 0, 0, i * tau / 12);
        part(arm, w.gem, w.gold, 0, 1.17, 0.27, 0.035, 0.095, 0.035);
      }
    }
    const hearth = at(fixed, 3.64, 0, -1.32, -0.87);
    const hood = turn([[0.86, 0], [0.83, 0.32], [0.74, 0.93], [0.75, 1.32], [0.68, 1.57],
      [0.45, 1.94], [0.33, 2.43], [0.31, 3.65]], 24);
    part(hearth, hood, ochre, 0, 0, 0);
    part(hearth, niche, w.shade, 0, 0.92, 0.674, 1.18, 0.39, 0.33);
    box(hearth, m.sandstoneGold, 0, 0.11, 0.72, 1.62, 0.22, 0.99);
    for (const s of sides) box(hearth, wood, 0, 0.29, 0.94, 0.88, 0.14, 0.12, s * 0.37);
    const fire = at(w.group, 3.64, 0.32, -1.32, -0.87);
    for (let i = -3; i <= 3; i++) {
      const flame = part(fire, w.gem, w.glow, i * 0.112, 0.2, 0.96 + 0.05 * cos(i), 0.127, 0.26, 0.125);
      w.motion.push(t => {
        flame.scale.y = 0.24 + 0.089 * sin(8.3 * t + i * 3) + 0.05 * sin(13.1 * t + i);
        flame.position.y = flame.scale.y * 0.81;
        flame.rotation.z = 0.16 * cos(6 * t + i);
      });
    }
    const light = w.light(2.7, 0.88, -0.45, 8);
    light.color.setHex(0xff7022);
    w.motion.push(t => { light.position.y = 0.82 + 0.061 * sin(12.2 * t) + 0.046 * sin(8.3 * t); });
  } else {
    part(fixed, turn([[5.68, 0], [5.72, 0.18], [3.59, 1.11], [0.26, 3.22], [0, 3.26]], 48), w.straw, 0, 3.56, z);
    for (let i = 0; i < 24; i++) {
      const rib = at(fixed, 0, 3.51, z, i * tau / 24);
      beam(rib, wood, [0, 0, 5.65], [0, 1.03, 3.56], 0.118);
      beam(rib, wood, [0, 1.03, 3.56], [0, 3.22, 0], 0.118);
    }
    for (let i = 0; i < 7; i++) {
      const radius = 5.56 - i * 0.76;
      part(fixed, new T.TorusGeometry(radius, 0.051, 5, 40), m.cedarWood,
        0, 3.57 + i * 0.35 + Math.max(0, i - 3) * 0.13, z, 1, 1, 1, 0, PI / 2);
    }
    for (const s of sides) for (const x of [2.87, 3.25]) box(fixed, wood, x * s, 1.81, -2.28, 0.143, 3.63, 0.145);
    box(fixed, wood, 0, 3.44, -2.28, 6.83, 0.21, 0.22);
    chandelier(w, 6.45, 0.89);
  }
  lounge(w, false);
}

function palaceSalon(w: Workshop) {
  const { m, fixed, at, box, turn, gold, part, ivory, lamp } = w;
  const silver = w.tint(gold, 0xdeebf4);
  silver.roughness = 0.24;
  const arch = w.arch(7, false);
  const pillar = turn([[0.24, 0], [0.24, 0.22], [0.18, 0.27], [0.21, 0.38], [0.14, 0.46],
    [0.109, 2.43], [0.17, 2.52], [0.17, 2.71], [0.25, 2.8], [0.25, 2.92]], 16);
  box(fixed, ivory, 0, 4.09, 1.37, 10.48, 0.26, 6.53);
  for (let i = 0; i < 5; i++) {
    const r = 0.49 + i * 0.247;
    part(fixed, new w.T.TorusGeometry(r, 0.047, 6, 40), i % 2 ? gold : silver, -0.29, 3.95, 1.09, 1, 1, 1, 0, PI / 2);
  }
  for (const s of sides) {
    box(fixed, m.sandstoneGold, s * 5, 2, -0.11, 0.34, 4, 3.31);
    for (const x of [2.22, 4.92]) {
      part(fixed, pillar, m.marbleCream, s * x, 0, -1.61);
      box(fixed, gold, s * x, 2.86, -1.61, 0.56, 0.114, 0.52);
    }
    for (const z of [-0.51, 0.99]) {
      const mirror = at(fixed, s * 4.78, 2.11, z, -s * PI / 2);
      part(mirror, w.niche, gold, 0, 0, 0, 1.4, 0.81, 0.111);
      part(mirror, w.niche, silver, 0, 0, 0.08, 1.23, 0.75, 0.092);
      lamp(mirror, 0, -0.44, 0.32, 0.17);
    }
  }
  for (const i of [-1, 0, 1]) {
    const width = i ? 2.74 : 4.44;
    const portico = at(fixed, 3.57 * i, 2.8, -1.61);
    part(portico, arch, m.marbleCream, 0, 0, 0, width, 0.98, 0.48);
    for (let j = 0; j <= 42; j++) {
      const a = j * PI / 42, r = 1.038 + 0.09 * abs(sin(a * 7));
      box(portico, j % 2 ? silver : gold, width * 0.5 * r * cos(a), 0.98 * r * sin(a), 0.252,
        0.079, 0.079, 0.032, 0, 0, a + PI / 4);
    }
  }
  chandelier(w, 3.99, 1.28);
  lounge(w, true);
}

function lagoonSalon(w: Workshop) {
  const { fixed, at, box, part, wood, gold, m, beam, ivory } = w;
  kettuvallam(w, at(fixed, 0, 3.49, 1.11), 10.62, 7, 2.79, true);
  chandelier(w, 6.28, 0.8);
  for (const s of sides) {
    box(fixed, ivory, 5 * s, 1.81, s < 0 ? 0.44 : 0.06, 0.23, 3.62, s < 0 ? 4.45 : 3.69);
    for (let i = 0; i < 4; i++) box(fixed, wood, s * (2.49 + 0.74 * i), 1.81, -1.68, 0.115, 3.62, 0.15);
    box(fixed, wood, s * 4.83, 3.45, 1.11, 0.27, 0.25, 6.98);
  }
  box(fixed, wood, 0, 3.49, -1.68, 10.14, 0.28, 0.3);
  const ink = w.tint(m.teakWood, 0x855839);
  // Chitra Pothi profile, crown, earrings and the surrounding lotus tendrils.
  for (const s of sides) {
    const mural = at(fixed, 4.86 * s, 1.26, s < 0 ? 0.58 : 0.14, -s * PI / 2);
    const outline = [[-0.61, 0], [-0.25, 0.17], [-0.3, 0.43], [-0.62, 0.69], [-0.7, 1.08],
      [-0.53, 1.47], [0.24, 1.5], [0.47, 1.29], [0.41, 1.14], [0.62, 0.92], [0.45, 0.88],
      [0.48, 0.78], [0.39, 0.72], [0.42, 0.59], [0.29, 0.52], [0.1, 0.54], [0.09, 0.21], [0.65, 0]];
    for (let i = 1; i < outline.length; i++) {
      const [x, y] = outline[i - 1], [u, v] = outline[i];
      beam(mural, ink, [x, y, 0.04], [u, v, 0.04], 0.031);
    }
    const loop = new w.T.TorusGeometry(1, 0.083, 4, 14);
    part(mural, loop, ink, 0.19, 1.12, 0.04, 0.193, 0.077, 0.09, 0, 0, -0.14);
    part(mural, w.rock, ink, 0.28, 1.1, 0.04, 0.056, 0.057, 0.015);
    part(mural, loop, ink, -0.38, 0.61, 0.04, 0.166, 0.23, 0.064);
    for (let i = -4; i <= 4; i++) {
      part(mural, loop, ink, 0.15 * i - 0.12, 1.65, 0.04, 0.086, 0.38 - 0.051 * abs(i), 0.06, 0, 0, -i * 0.16);
    }
    for (const t of sides) for (let i = 0; i < 5; i++) {
      part(mural, loop, ink, t * (1.16 + 0.17 * sin(i * 2)), 0.22 + i * 0.38, 0.04,
        0.14, 0.24, 0.08, 0, 0, t * 0.63);
    }
  }
  const swing = at(fixed, 3.45, 0, -0.83, -0.32);
  box(swing, wood, 0, 0.47, 0, 2.21, 0.14, 0.87);
  box(swing, m.canvasCream, 0, 0.61, 0, 2, 0.15, 0.79);
  box(swing, wood, 0, 1.07, 0.39, 2.12, 0.115, 0.106);
  for (let i = -5; i <= 5; i++) box(swing, wood, i * 0.18, 0.83, 0.39, 0.057, 0.53, 0.065);
  for (const s of sides) for (const t of sides) {
    beam(swing, gold, [s, 0.47, t * 0.35], [s * 0.83, 3.46, 0], 0.041);
  }
  box(fixed, wood, 3.41, 3.47, -0.86, 2.48, 0.21, 0.18, -0.32);
  for (const x of [2.59, 4.21]) box(fixed, wood, x, 3.57, -0.92, 0.16, 0.17, 1.82);
}

function suite(style: Suite): PropertySceneBuilder["buildSuite"] {
  return (T, m) => {
    const w = workshop(T, m);
    const floor = { tent: m.teakWood, desert: m.sandCoral, forest: m.cedarWood, royal: m.marbleCream, lagoon: m.terracotta };
    // Open the near side of the salon for both diagonal camera presets.
    w.box(w.fixed, floor[style], 0, -0.16, 1.66, 10.4, 0.32, 6.39);
    textiles(w, style);
    if (style !== "tent") courtyard(w, style);
    switch (style) {
      case "tent": tentSalon(w); break;
      case "desert": earthSalon(w, true); break;
      case "forest": earthSalon(w, false); break;
      case "royal": palaceSalon(w); break;
      case "lagoon": lagoonSalon(w); break;
    }
    w.light(-0.29, 2.78, 1.09, 16);
    w.light(-3.83, 1.47, 2.86, 7);
    w.light(0.84, 1.52, -4.38, 13);
    return w.finish();
  };
}

export const NEW_ICONS_D_BUILDERS: PropertySceneBuilder[] = [
  { id: "chamba-camp-thiksey", buildEstate: chamba, buildSuite: suite("tent") },
  { id: "evolve-back-kabini", buildEstate: kabini, buildSuite: suite("forest") },
  { id: "mihir-garh", buildEstate: mihir, buildSuite: suite("desert") },
  { id: "leela-palace-udaipur", buildEstate: leela, buildSuite: suite("royal") },
  { id: "taj-bekal", buildEstate: bekal, buildSuite: suite("lagoon") },
];
