import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Material = THREE.MeshStandardMaterial;
type Point = [number, number, number];
type Studio = ReturnType<typeof studio>;
const pi = Math.PI;
const sides = [-1, 1];

function studio(T: typeof THREE, m: MaterialLibrary) {
  const group = new T.Group();
  const nightLights: THREE.Light[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const nightEmissiveMaterials = [m.lanternGlow];
  const motions: ((time: number, night: number) => void)[] = [];
  const glow = m.lanternGlow;
  const ink = new T.MeshStandardMaterial({ color: 0x292327, roughness: 0.55 });
  const walnut = m.teakWood.clone();
  walnut.color.setHex(0x583526);
  const windows = new T.MeshStandardMaterial({ color: 0x49302a, emissive: 0x9a4a19 });
  nightEmissiveMaterials.push(windows);

  // Batch repeated masonry, furniture and foliage by geometry and finish.
  const parts = new Map<THREE.BufferGeometry, Map<Material, THREE.Matrix4[]>>();
  const cube = new T.BoxGeometry();
  const tubes = new Map<string, THREE.BufferGeometry>();
  const pose = new T.Object3D();
  let frame = new T.Matrix4();
  function local(x: number, y: number, z: number, yaw: number, draw: () => void) {
    const outer = frame;
    frame = outer.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
    draw();
    frame = outer;
  }
  function put(g: THREE.BufferGeometry, mat: Material, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, yaw = 0, pitch = 0, roll = 0) {
    let finishes = parts.get(g);
    if (!finishes) parts.set(g, finishes = new Map());
    let transforms = finishes.get(mat);
    if (!transforms) finishes.set(mat, transforms = []);
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(pitch, yaw, roll, "YXZ");
    pose.updateMatrix();
    transforms.push(new T.Matrix4().multiplyMatrices(frame, pose.matrix));
  }
  function box(mat: Material, x: number, y: number, z: number, w: number, h: number, d: number,
    yaw = 0, pitch = 0, roll = 0) {
    put(cube, mat, x, y, z, w, h, d, yaw, pitch, roll);
  }
  function column(mat: Material, x: number, y: number, z: number, r: number, h: number,
    taper = 1, n = 8, roll = 0) {
    const key = taper + "/" + n;
    let g = tubes.get(key);
    if (!g) tubes.set(key, g = new T.CylinderGeometry(taper, 1, 1, n));
    put(g, mat, x, y, z, r, h, r, 0, 0, roll);
  }
  function lathe(profile: number[][], segments = 16) {
    return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), segments);
  }
  function surface(nx: number, ny: number, point: (u: number, v: number) => Point) {
    const g = new T.PlaneGeometry(1, 1, nx, ny);
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, ...point((i % (nx + 1)) / nx, Math.floor(i / (nx + 1)) / ny));
    }
    g.computeVertexNormals();
    return g;
  }
  function lamp(x: number, y: number, z: number, power: number, range: number, color = 0xffb762) {
    const light = new T.PointLight(color, power, range);
    light.position.set(x, y, z).applyMatrix4(frame);
    group.add(light);
    nightLights.push(light);
    return light;
  }
  function pool(x: number, y: number, z: number, w: number, d: number, rim: Material, tint: number) {
    box(rim, x, y - 0.1, z, w + 0.38, 0.19, d + 0.38);
    const water = m.waterPool.clone();
    water.color.setHex(tint);
    water.emissive.setHex(tint).multiplyScalar(0.115);
    nightEmissiveMaterials.push(water);
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-pi / 2), water);
    mesh.position.set(x, y, z).applyMatrix4(frame);
    mesh.quaternion.setFromRotationMatrix(frame);
    mesh.receiveShadow = true;
    group.add(mesh);
    waterMeshes.push(mesh);
    motions.push(t => { water.normalScale.y = 0.53 + 0.08 * Math.sin(t * 0.74 + x); });
  }

  // Staggered slots or diamond perforations. Alpha testing keeps the sun shadow perforated too.
  function lattice(base: Material, across: number, high: number, slots = false) {
    const a = new Uint8Array(64 * 64 * 2);
    for (let i = 0; i < 64 * 64; i++) {
      const u = (i % 64 + 0.5) / 64, v = (Math.floor(i / 64) + 0.5) / 64;
      const x = Math.abs((u + (v < 0.5 ? 0.5 : 0)) % 1 - 0.5);
      const y = Math.abs(v * 2 % 1 - 0.5);
      const hole = slots ? x < 0.19 && y < 0.36 : x + 0.5 * y < 0.24;
      a[2 * i + 1] = hole ? 0 : 255;
    }
    // Three samples alpha maps on the green channel.
    const map = new T.DataTexture(a, 64, 64, T.RGFormat);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(across, high);
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    const mat = base.clone();
    mat.alphaMap = map;
    mat.alphaTest = 0.5;
    mat.side = T.DoubleSide;
    return mat;
  }
  const panel = new T.PlaneGeometry();
  function screen(mat: Material, edge: Material, x: number, y: number, z: number, w: number, h: number, angle = 0) {
    local(x, y, z, angle, () => {
      put(panel, mat, 0, 0, 0, w, h);
      for (const s of sides) {
        box(edge, s * w / 2, 0, 0, 0.045, h, 0.065);
        box(edge, 0, s * h / 2, 0, w, 0.055, 0.065);
      }
    });
  }

  // Continuous open soffit with pointed or nine-cusped intrados and a projecting moulding.
  const spans = new Map<boolean, THREE.BufferGeometry[]>();
  function arch(mat: Material, x: number, spring: number, z: number, width: number, rise: number,
    depth: number, cusped = false, trim = mat) {
    let pieces = spans.get(cusped);
    if (!pieces) {
      const n = cusped ? 36 : 12;
      const edge = (u: number) => {
        const t = (u - 0.5) * pi;
        return Math.cos(t) * (1 - 0.24 * Math.abs(Math.sin(t))) +
          (cusped ? 0.085 * Math.abs(Math.sin(9 * pi * u)) : 0);
      };
      const X = (u: number) => 0.5 * Math.sin((u - 0.5) * pi);
      pieces = [
        surface(n, 1, (u, v) => [X(u), v ? edge(u) : 1.2, 0.5]),
        surface(n, 1, (u, v) => [X(1 - u), v ? edge(u) : 1.2, -0.5]),
        surface(n, 1, (u, v) => [X(u), edge(u), 0.5 - v]),
        surface(n, 1, (u, v) => [X(u), edge(u) + (1 - v) * 0.083, 0.515]),
      ];
      spans.set(cusped, pieces);
    }
    pieces.forEach((g, i) => put(g, i === 3 ? trim : mat, x, spring, z, width, rise, depth));
  }
  function arcade(mat: Material, count: number, pitch: number, spring: number, rise: number,
    cusped = false, trim = mat, size = 0.28) {
    for (let i = 0; i <= count; i++) {
      const x = (i - count / 2) * pitch;
      box(mat, x, (spring + 1.2 * rise) / 2, 0, size, spring + 1.2 * rise, size);
      for (const y of [0.13, spring - 0.08]) box(trim, x, y, 0, size * 1.5, 0.18, size * 1.5);
      if (i < count) arch(mat, x + pitch / 2, spring, 0, pitch - size, rise, size, cusped, trim);
    }
  }
  const lotus = lathe([[1, 0], [1, 0.18], [0.94, 0.43], [0.78, 0.68], [0.49, 0.87], [0.15, 1], [0, 1.08]]);
  function dome(mat: Material, x: number, y: number, z: number, r: number, h: number) {
    column(mat, x, y, z, r * 1.06, 0.16, 1, 16);
    put(lotus, mat, x, y, z, r, h, r);
    column(m.brassGold, x, y + h * 1.04, z, r * 0.16, 0.14, 0.64);
    column(m.brassGold, x, y + h * 1.19, z, r * 0.066, h * 0.35, 0.08);
  }
  const rock = new T.DodecahedronGeometry(1);
  function tree(x: number, y: number, z: number, h: number) {
    column(walnut, x, y + h * 0.4, z, h * 0.039, h * 0.8, 0.45, 6);
    for (let i = 0; i < 3; i++) {
      const t = i * 2.1 + x;
      put(rock, i ? m.foliageDeep : m.foliagePalm, x + h * 0.15 * Math.cos(t),
        y + h * (0.88 - i * 0.1), z + h * 0.15 * Math.sin(t), h * 0.24, h * 0.3, h * 0.25, t, t);
    }
  }
  const leaf = surface(2, 5, (u, v) => [
    (u - 0.5) * (0.05 + Math.sin(v * pi) * 0.33),
    1.7 * v - 2.1 * v * v - Math.abs(u - 0.5) * 0.15, v,
  ]);
  const fronds = m.foliagePalm.clone();
  fronds.side = T.DoubleSide;
  function palm(x: number, y: number, z: number, h: number) {
    column(walnut, x, y + h / 2, z, h * 0.024, h, 0.68);
    column(m.thatch, x, y + h - 0.14, z, h * 0.039, 0.45, 0.72);
    const r = 0.32 * h;
    for (let j = 0; j < 11; j++) {
      put(leaf, fronds, x, y + h, z, r, r, r, j * 2.4 + z, -0.085 * (j % 5));
    }
  }
  function finish(): BuiltSceneResult {
    parts.forEach((finishes, g) => finishes.forEach((transforms, mat) => {
      const mesh = new T.InstancedMesh(g, mat, transforms.length);
      transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.receiveShadow = true;
      mesh.castShadow = mat !== glow && mat !== windows;
      group.add(mesh);
    }));
    return {
      group, nightLights, nightEmissiveMaterials, waterMeshes,
      update(elapsed, _dt, night) { for (const animate of motions) animate(elapsed, night); },
    };
  }
  return { T, m, group, motions, glow, ink, walnut, windows, rock, local, put, box, column, lathe,
    surface, lamp, pool, lattice, screen, arch, arcade, dome, tree, palm, finish };
}

function daybed(s: Studio, x: number, y: number, z: number, angle = 0) {
  const { box, m } = s;
  s.local(x, y, z, angle, () => {
    box(s.walnut, 0, 0.12, 0, 0.77, 0.22, 1.96);
    box(m.linenIvory, 0, 0.29, 0.35, 0.76, 0.13, 1.26);
    box(m.linenIvory, 0, 0.46, -0.61, 0.76, 0.13, 0.78, 0, 0.5);
  });
}

function bed(s: Studio, base: Material, runner: Material, accent: Material) {
  const { box, m, column, glow, walnut } = s;
  const cushion = new s.T.SphereGeometry(1, 18, 12);
  const pos = cushion.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    for (let c = 0; c < 3; c++) {
      const a = pos.getComponent(i, c);
      pos.setComponent(i, c, Math.sign(a) * Math.abs(a) ** 0.45);
    }
  }
  cushion.computeVertexNormals();
  box(base, 0, 0.19, 0, 2.62, 0.38, 2.6);
  box(base, 0, 0.86, -1.23, 2.62, 1.2, 0.12);
  s.put(cushion, m.linenIvory, 0, 0.51, 0, 1.23, 0.22, 1.25);
  box(runner, 0, 0.74, 0.78, 2.47, 0.045, 0.52);
  for (const a of sides) {
    box(runner, a * 1.225, 0.58, 0.78, 0.035, 0.34, 0.52);
    s.put(cushion, m.linenIvory, a * 0.56, 0.97, -0.89, 0.55, 0.36, 0.19, 0, -0.25);
    s.put(cushion, accent, a * 0.49, 0.88, -0.56, 0.39, 0.22, 0.15, a * -0.12, -0.12);
    box(walnut, a * 1.62, 0.31, -0.94, 0.54, 0.62, 0.57);
    box(m.brassGold, a * 1.62, 0.48, -0.645, 0.12, 0.025, 0.04);
    column(m.brassGold, a * 1.62, 0.86, -0.94, 0.034, 0.48);
    column(glow, a * 1.62, 1.18, -0.94, 0.215, 0.27, 0.55, 12);
  }
  s.lamp(0, 1.92, -0.32, 4, 5);
}

function soak(s: Studio, stone: Material, x: number, z: number) {
  const { put, lathe, column, box, m } = s;
  const tub = lathe([[0, 0], [0.89, 0], [0.96, 0.1], [1, 0.62], [0.98, 0.69],
    [0.86, 0.69], [0.81, 0.61], [0.73, 0.22], [0.58, 0.14], [0, 0.14]], 40);
  put(tub, stone, x, 0, z, 1.09, 1, 0.58);
  column(m.brassGold, x + 1.16, 0.48, z, 0.035, 0.96);
  box(m.brassGold, x + 1.03, 0.95, z, 0.32, 0.055, 0.055);
  for (const side of sides) column(m.brassGold, x + 1.16, 0.75, z + side * 0.1, 0.055, 0.1);
}

function salon(s: Studio, x: number, z: number, fabric: Material) {
  const { m, box, column, put, walnut } = s;
  const brass = m.brassGold;
  const stand = s.lathe([[0.34, 0], [0.34, 0.055], [0.18, 0.11], [0.09, 0.21],
    [0.09, 0.32], [0.27, 0.43], [0.5, 0.46], [0.5, 0.51], [0, 0.51]], 24);
  const jug = s.lathe([[0.07, 0], [0.12, 0.09], [0.1, 0.17], [0.05, 0.21], [0.045, 0.29],
    [0.072, 0.32], [0.059, 0.33], [0.038, 0.28]], 16);
  put(stand, walnut, x, 0, z);
  column(brass, x, 0.53, z, 0.36, 0.03, 1, 32);
  put(jug, brass, x, 0.55, z - 0.09);
  for (const a of sides) {
    column(m.marbleWhite, x + a * 0.19, 0.61, z + 0.12, 0.051, 0.13, 1.32, 16);
    s.local(x + a * 1.22, 0, z, -a * 1.24, () => {
      box(walnut, 0, 0.33, 0, 0.82, 0.11, 0.8);
      box(fabric, 0, 0.46, 0, 0.76, 0.16, 0.76);
      box(fabric, 0, 0.74, -0.36, 0.74, 0.62, 0.17, 0, -0.16);
      for (const b of sides) {
        box(walnut, b * 0.4, 0.67, 0, 0.08, 0.07, 0.88);
        for (const c of sides) {
          column(walnut, b * 0.37, 0.34, c * 0.33, 0.045, 0.68);
          column(brass, b * 0.37, 0.067, c * 0.33, 0.051, 0.13);
        }
      }
    });
  }
}

function amanbaghEstate(s: Studio) {
  const { m, box, local, arcade, pool, dome, tree, put, rock, palm, lamp, windows } = s;
  const pink = m.sandstonePink, cream = m.marbleCream;
  const jali = s.lattice(pink, 8, 2);
  box(m.foliageDeep, 0, -0.37, 1.5, 35, 0.7, 34);
  box(cream, 0, 0.1, 6.5, 12.8, 0.26, 22);
  pool(0, 0.28, 7.8, 5, 16.5, m.marbleEmerald, 0x116d60);
  for (let i = -4; i <= 4; i++) {
    put(rock, i % 2 ? m.foliagePalm : m.foliageDeep, i * 5, -1, -17 - Math.cos(i) * 2,
      7, 6 + Math.sin(i * 3.7) * 2, 5, i);
  }
  box(pink, 0, 1, -12, 34, 2, 0.42);
  for (const a of sides) {
    for (let j = 0; j < 7; j++) {
      box(m.foliagePalm, a * 6.46, 0.27, 0.43 + j * 2.33, 0.53, 0.55, 2.22);
      box(pink, a * 6.46, 0.09, 0.43 + j * 2.33, 0.68, 0.2, 2.32);
    }
  }
  box(pink, 0, 0.38, -6.8, 19.4, 0.83, 7.8);
  box(pink, 0, 3.65, -7.85, 18.6, 5.9, 5.1);
  for (let i = 0; i < 4; i++) box(cream, 0, 0.29 + i * 0.14, -2.13 - i * 0.26, 7 - i * 0.26, 0.16, 0.32);
  local(0, 0.8, -3.3, 0, () => arcade(pink, 9, 2, 2.28, 1.23, false, cream, 0.36));
  for (let i = -4; i <= 4; i++) {
    box(windows, i * 2, 2.31, -5.26, 1.44, 3.02, 0.1);
    box(s.walnut, i * 2, 2.31, -5.18, 0.07, 3.02, 0.1);
    s.screen(jali, pink, i * 2, 5.22, -3.27, 1.87, 0.67);
    box(pink, i * 2 + 0.96, 5.2, -3.27, 0.15, 0.77, 0.2);
    box(windows, i * 2, 5.82, -5.25, 0.87, 1.21, 0.12);
  }
  box(cream, 0, 4.67, -6.57, 19.5, 0.25, 7.65);
  box(pink, 0, 4.88, -6.57, 19, 0.17, 7.2);
  box(cream, 0, 6.68, -7.82, 19.1, 0.2, 5.55);
  box(pink, 0, 7.03, -7.5, 5.5, 0.63, 5.5);
  dome(pink, 0, 7.37, -7.5, 2.52, 1.81);
  lamp(0, 3.4, -3.9, 19, 8);
  for (const a of sides) {
    dome(pink, a * 7.3, 6.88, -7.6, 1.54, 1.36);
    lamp(a * 7, 2.1, -3, 10, 6);
    box(pink, a * 16.8, 0.97, 2.2, 0.36, 2, 28.6);
    for (let i = 0; i < 6; i++) {
      const z = 1.4 + i * 2.56;
      daybed(s, a * 4.02, 0.235, z, -a * pi / 2);
      if (i % 2 === 0) {
        palm(a * 5.65, 0.23, z, 6.8 + Math.sin(i + a) * 1.1);
        box(s.glow, a * 2.87, 0.39, z, 0.16, 0.23, 0.16);
      }
    }
    for (let i = 0; i < 2; i++) {
      const z = i * 9 + 1;
      local(a * 11.9, 0, z, -a * pi / 2, () => {
        box(cream, 0, 0.08, 0, 8.4, 0.2, 8.7);
        box(pink, 0, 1.52, -1.89, 7.3, 3.05, 4.7);
        box(cream, 0, 3.08, -1.7, 7.76, 0.17, 5.4);
        dome(pink, 0, 3.21, -1.7, 1.88, 1.54);
        for (const b of sides) {
          box(pink, b * 4.18, 0.74, 0, 0.23, 1.5, 8.7);
          box(windows, b * 1.48, 1.37, 0.51, 2.54, 2.38, 0.12);
        }
        box(pink, 0, 0.67, 4.3, 8.4, 1.36, 0.19);
        pool(0, 0.21, 2.45, 4.8, 2.21, m.marbleEmerald, 0x126958);
      });
      tree(a * 7.21, 0, z - 3.5, 4.21 + i);
      tree(a * 15.83, 0, z + 3.5, 4.45 + i);
    }
    tree(a * 12.6, 0, -7, a < 0 ? 4.2 : 7.5);
  }
}

function amanbaghSuite(s: Studio) {
  const { m, box, local, column, screen, lamp } = s;
  const pink = m.sandstonePink, cream = m.marbleCream;
  const wood = s.lattice(s.walnut, 4, 13);
  box(cream, 0, -0.15, -1.6, 9.6, 0.3, 10.8);
  box(pink, 0, 1.26, -6.95, 9.6, 2.54, 0.2);
  for (const a of sides) {
    box(pink, a * 4.7, 1.28, -4.5, 0.2, 2.56, 4.92);
    box(cream, a * 4.7, 2.57, -4.5, 0.28, 0.09, 5);
    box(m.foliageDeep, a * 3.31, 0.22, -6.23, 2.5, 0.47, 0.72);
  }
  s.pool(0, 0.075, -4.64, 4.38, 2.66, m.marbleEmerald, 0x0c776a);
  s.palm(2.91, 0, -5.44, 4.32);
  lamp(1.35, 0.87, -5.78, 4, 4);
  box(pink, -2.83, 2.02, -2.42, 3.94, 4.04, 0.31);
  local(1.86, 0, -2.42, 0, () => s.arcade(pink, 2, 2.76, 2.64, 1.16, false, cream));
  for (const x of [-4.22, -1.28, 4.09]) screen(wood, s.walnut, x, 1.56, -2.19, 0.66, 3.12);
  for (const a of sides) {
    screen(wood, s.walnut, 0.11 + a * 0.28, 1.41, -2.15, 0.61, 2.82, a * 0.6);
    column(cream, -2.64 + a * 1.64, 1.5, -1.88, 0.119, 3);
  }
  s.arch(pink, -2.64, 2.98, -1.88, 3.2, 0.88, 0.24, true, cream);
  box(pink, -2.67, 4.09, 0.38, 4.26, 0.22, 6.11);
  box(pink, 4.255, 4.09, 0.38, 1.09, 0.22, 6.11);
  box(pink, 1.59, 4.09, 2.76, 4.26, 0.22, 1.35);
  box(pink, 1.59, 4.09, -2.43, 4.26, 0.22, 0.5);
  const spandrel = s.surface(64, 1, (u, v) => {
    const x = Math.cos(u * 2 * pi), z = Math.sin(u * 2 * pi);
    const r = v ? 2.13 / Math.max(Math.abs(x), Math.abs(z)) : 2.13;
    return [x * r, 0, z * r];
  });
  const shell = pink.clone();
  shell.side = s.T.DoubleSide;
  const vault = s.lathe([[1, 0], [1, 0.1], [0.92, 0.39], [0.7, 0.72], [0.36, 0.94], [0, 1]], 40);
  s.put(spandrel, shell, 1.59, 4.01, -0.05);
  for (const x of [-4.54, 4.54]) {
    column(cream, x, 2.02, 3.11, 0.15, 4.04, 0.82, 16);
    for (const y of [0.15, 3.85]) box(pink, x, y, 3.11, 0.46, 0.3, 0.46);
  }
  box(cream, 0, 3.96, 3.11, 9.6, 0.19, 0.43);
  box(pink, -4.69, 1.99, -0.99, 0.22, 3.98, 3.05);
  box(m.thatch, -2.48, 0.021, 0.49, 3.57, 0.04, 3.98);
  box(s.walnut, -2.49, 0.26, 1.53, 2.03, 0.1, 0.62);
  box(m.linenIvory, -2.49, 0.38, 1.53, 1.96, 0.15, 0.59);
  for (const a of sides) box(s.walnut, -2.49 + a * 0.79, 0.15, 1.53, 0.09, 0.26, 0.55);
  local(-2.61, 0, -0.36, 0, () => bed(s, pink, m.linenIvory, m.linenIvory));
  soak(s, m.marbleEmerald, 1.51, -1.48);
  s.put(vault, shell, 1.59, 4.01, -0.05, 2.13, 1.28, 2.13);
  box(cream, 1.62, 0.027, -1.25, 2.97, 0.048, 1.83);
  salon(s, 1.68, 1.44, m.linenIvory);
  const urn = s.lathe([[0.17, 0], [0.21, 0.07], [0.31, 0.31], [0.29, 0.41], [0.2, 0.51],
    [0.23, 0.56], [0.19, 0.56], [0.15, 0.48]], 24);
  for (const x of [-3.05, 3.05]) {
    s.put(urn, m.terracotta, x, 0, -3.18);
    for (let i = 0; i < 8; i++) {
      s.put(s.rock, i % 2 ? m.foliagePalm : m.foliageDeep, x + 0.18 * Math.sin(i), 0.67,
        -3.18 + 0.18 * Math.cos(i), 0.11, 0.31, 0.12, i, 0.71);
    }
  }
  column(m.brassGold, 1.59, 4.88, -0.05, 0.02, 0.79);
  for (const a of sides) {
    column(m.brassGold, 1.59, 4.31 + a * 0.2, -0.05, 0.19, 0.09, 0.81, 12);
  }
  column(s.glow, 1.59, 4.31, -0.05, 0.14, 0.36, 1, 12);
  lamp(1.87, 2.74, -0.61, 6, 5);
}


// A shallow saddle between two king posts with a concave fall to the guyed corners.
function fly(s: Studio, w: number, d: number, height: number, rise: number) {
  const { m, put, column, box, ink } = s;
  const canvas = m.canvasCream.clone();
  canvas.side = s.T.DoubleSide;
  const roof = s.surface(16, 10, (u, v) => {
    const x = Math.abs(2 * u - 1), z = Math.abs(2 * v - 1);
    const fall = Math.max(0, (x - 0.375) / 0.625, z);
    const tension = 1 - 0.18 * Math.max(0, 1 - (x / 0.375) ** 2);
    return [u - 0.5, tension * (1 - fall) ** 1.55 - 0.055 * (1 - x * x) * z, v - 0.5];
  });
  put(roof, canvas, 0, height, 0, w, rise, d);
  put(roof, canvas, 0, height - 0.2, 0, w * 0.93, rise * 0.98, d * 0.92);
  for (const a of sides) {
    column(ink, a * w * 0.1875, height + rise + 0.07, 0, 0.057, 0.2, 0.25);
    box(ink, 0, height - 0.15, a * d * 0.456, w * 0.92, 0.064, 0.067);
    for (const b of sides) {
      const x = a * w * 0.45, z = b * d * 0.45;
      column(ink, x, height / 2, z, 0.051, height);
      for (const y of [0.22, height - 0.24]) column(s.walnut, x, y, z, 0.069, 0.32);
    }
  }
}

function kopjes(s: Studio, suite = false) {
  const { m, put, rock } = s;
  const pale = m.graniteDark.clone();
  pale.color.setHex(0x897869);
  const boulder = new s.T.IcosahedronGeometry(1, 1);
  const pos = boulder.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    pos.setXYZ(i, x + y * 0.16, Math.tanh(y * 1.72) + 0.09 * Math.sin(z * 6 + x * 2), z + 0.13 * x * y);
  }
  boulder.computeVertexNormals();
  const scale = suite ? 0.62 : 1;
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.56 * scale, z = (suite ? -13 : -16) + Math.cos(i * 1.4) * 2;
    const h = (7.6 + 3.5 * Math.cos(i * 1.36 + 1.8) + 1.2 * Math.sin(i)) * scale;
    put(boulder, m.graniteDark, x, h * 0.26 - 1, z, 5 * scale, h * 0.66, 4.9 * scale, i, 0, 0.22 * Math.sin(i));
    put(boulder, pale, x + 0.6, h * 0.8 - 1.1, z, 3.2 * scale, h * 0.34, 3.65 * scale, i, 0.12, -0.19);
    for (let j = 0; j < 4; j++) {
      const r = (0.91 + Math.cos(j * 3 + i) * 0.48) * scale;
      put(rock, j % 2 ? m.graniteDark : pale, x + (j - 2) * scale * 1.63, r - 1, z + 4 * scale,
        2.2 * r, 1.69 * r, 1.86 * r, x + j, 0.33, j);
    }
  }
}

function jawaiEstate(s: Studio) {
  const { m, box, column, put, rock, local, lamp, ink, walnut } = s;
  box(m.sandDesert, 0, -0.53, -4, 39, 0.94, 31);
  kopjes(s);
  for (let i = 0; i < 32; i++) {
    const x = (i % 2 ? 1 : -1) * (12 + Math.cos(i * 4) * 2.7);
    const z = i * 0.57 - 9.31, r = (x < 0 && z > 1 ? 0.41 : 1) * (1.15 + Math.sin(i * 0.79));
    put(rock, m.graniteDark, x, r * 0.3, z, r * 1.41, r, r * 1.23, i, 0.32);
    put(rock, m.foliagePalm, x - 1, 0.12, z + 1.3, 0.84, 0.5, 0.89, i);
    if (i % 5 === 0 && z < 1) s.tree(x, 0, z, 3.48);
  }
  function camp(x: number, z: number, yaw: number, w: number) {
    local(x, 0.78, z, yaw, () => {
      box(m.graniteDark, 0, -0.54, 0, w, 0.83, 5.31);
      box(walnut, 0, -0.09, 0.24, w + 0.3, 0.18, 5.9);
      fly(s, w, 5.6, 2.64, 1.45);
      box(m.canvasCream, 0, 1.14, -0.71, w * 0.82, 2.28, 3.23);
      for (const a of sides) {
        box(walnut, a * w * 0.23, 1.27, -2.35, w * 0.24, 1.25, 0.08);
        box(s.windows, a * w * 0.23, 1.27, -2.41, w * 0.215, 1.12, 0.06);
        for (const b of sides) box(ink, a * w * 0.23 + b * 0.24, 1.27, -2.45, 0.045, 1.14, 0.05);
      }
      box(ink, 0, 1.15, 0.92, w * 0.38, 2.31, 0.1);
      box(s.windows, 0, 1.12, 0.98, w * 0.34, 2.21, 0.05);
      box(ink, 0, 1.14, 1.04, 0.08, 2.28, 0.08);
      column(m.canvasCream, 0, 2.28, 1.1, 0.112, w * 0.52, 1, 8, pi / 2);
      for (const a of sides) {
        box(walnut, a * w * 0.3, 1.22, 0.94, w * 0.14, 1.33, 0.08);
        box(s.windows, a * w * 0.3, 1.22, 0.99, w * 0.12, 1.16, 0.03);
        column(s.glow, a * w * 0.4, 0.19, 2.57, 0.105, 0.36);
      }
    });
  }
  camp(-6.35, -6.85, 0, 7.8);
  camp(1.97, -6.94, 0, 8.37);
  camp(8.8, -2.28, -1.06, 6.4);
  camp(9.13, 5.06, -1.87, 6.67);
  box(m.graniteDark, -6, 0.3, 0, 6.53, 0.78, 8.78);
  box(walnut, -6, 0.71, 0, 6.61, 0.1, 8.81);
  s.pool(-6, 0.82, 0, 3.76, 7.81, m.graniteDark, 0x205363);
  for (const a of sides) {
    const x = -6 + a * 2.63;
    for (const z of [-2.35, 1.38]) daybed(s, x, 0.78, z);
    column(walnut, x, 1.81, -0.46, 0.045, 2.1);
    column(m.linenIvory, x, 2.79, -0.46, 1.38, 0.5, 0.04, 10);
  }
  box(m.graniteDark, 1.32, 0.31, 1.8, 8.52, 0.78, 11.6);
  box(walnut, 1.32, 0.72, 1.8, 8.6, 0.14, 11.72);
  for (const z of [-1.9, 1.7, 5.28]) {
    column(m.linenIvory, 3.57, 1.21, z, 0.83, 0.79, 1, 12);
    column(s.glow, 3.57, 1.74, z, 0.088, 0.26);
    for (let j = 0; j < 4; j++) {
      const t = j * pi / 2;
      local(3.57 + 1.14 * Math.sin(t), 0.8, z + 1.14 * Math.cos(t), t, () => {
        box(ink, 0, 0.22, 0, 0.43, 0.44, 0.39);
        box(m.velvetCrimson, 0, 0.65, 0.21, 0.46, 0.53, 0.065);
      });
    }
  }
  column(ink, 0, 0.89, 3, 1.02, 0.18, 1, 16);
  for (let i = 0; i < 16; i++) {
    const t = i * pi / 8;
    box(m.graniteDark, Math.sin(t), 1.01, 3 + Math.cos(t), 0.37, 0.38, 0.3, t);
    if (i % 2 && i !== 5) box(m.cedarWood, 2.12 * Math.sin(t), 1.01, 3 + 2.12 * Math.cos(t), 1.15, 0.44, 0.52, t);
  }
  const fire = lamp(0, 1.66, 3, 9, 6, 0xff8b2e);
  const flame = new s.T.ConeGeometry(0.21, 1, 6);
  for (let j = 0; j < 7; j++) {
    const ember = new s.T.Mesh(flame, s.glow);
    ember.position.set(0.4 * Math.sin(j * 2.4), 1.31, 3 + 0.4 * Math.cos(j * 2.4));
    ember.rotation.z = Math.sin(j) * 0.33;
    s.group.add(ember);
    s.motions.push(t => { ember.scale.y = 0.71 + 0.24 * Math.sin(t * (7 + j) + j); });
  }
  s.motions.push((t, n) => { fire.intensity = (1 + 8 * n * n) * (1 + 0.09 * Math.sin(12 * t) + 0.07 * Math.sin(19 * t)); });
  lamp(-5.5, 2.64, -3.32, 11, 7);
  lamp(5.1, 2.23, 0.9, 12, 7);
}

function jawaiSuite(s: Studio) {
  const { m, box, local, column, walnut, ink } = s;
  kopjes(s, true);
  box(m.sandDesert, 0, -1.19, -6.43, 25, 0.46, 17);
  box(m.graniteDark, 0, -0.64, -1.5, 9.59, 0.88, 10.8);
  box(walnut, 0, -0.12, -1.5, 10, 0.24, 11.6);
  for (let i = 0; i < 12; i++) box(m.teakWood, 0, 0.012, -7.1 + i * 0.37, 9.92, 0.024, 0.352);
  fly(s, 10.36, 7.03, 3.47, 1.81);
  box(m.canvasCream, -2.61, 1.6, -2.72, 4.4, 3.2, 0.18);
  box(ink, -2.63, 1.67, -2.57, 3, 2.62, 0.15);
  box(m.velvetCrimson, -2.49, 0.026, -0.05, 3.81, 0.052, 4.6);
  for (let i = 0; i < 11; i++) box(m.linenIvory, -2.49, 0.06, 1.53 + i * 0.059, 3.72, 0.012, i % 3 ? 0.012 : 0.043);
  local(-2.88, 0.06, -1.18, 0, () => {
    bed(s, ink, m.velvetCrimson, m.velvetCrimson);
    const gauze = m.linenIvory.clone();
    gauze.transparent = true;
    gauze.opacity = 0.64;
    gauze.depthWrite = false;
    gauze.side = s.T.DoubleSide;
    const curtain = s.surface(12, 10, (u, v) => [
      (u - 0.5) * (0.11 + 0.92 * (1 - v) ** 4 + 0.44 * v ** 7) + 0.47 * (1 - v) ** 2,
      (1 - v) * 2.65, 0.06 * Math.sin(u * 10 * pi) + 0.14 * v ** 5,
    ]);
    for (const a of sides) {
      box(m.linenIvory, a * 1.27, 2.69, 0, 0.1, 0.18, 2.6);
      box(m.linenIvory, 0, 2.69, a * 1.26, 2.59, 0.18, 0.1);
      for (const b of sides) {
        column(ink, a * 1.26, 1.37, b * 1.26, 0.035, 2.75);
        s.put(curtain, gauze, a * 1.26, 0.02, b * 1.26, 1, 1, 1, a > 0 ? pi : 0);
      }
    }
    box(m.velvetCrimson, 0, 0.33, 1.63, 1.84, 0.6, 0.51);
    for (const a of sides) box(ink, a * 0.68, 0.34, 1.63, 0.059, 0.61, 0.53);
  });
  soak(s, m.linenIvory, 3.43, -1.59);
  box(m.canvasCream, 4.72, 1.5, -1.32, 0.14, 3, 3.46);
  box(ink, 4.61, 1.81, -1.43, 0.07, 1.9, 1.44);
  box(m.glassClear, 4.56, 1.81, -1.43, 0.07, 1.71, 1.26);
  for (const a of sides) {
    box(ink, 2.82 + a * 0.25, 0.24, 2.42, 0.044, 0.48, 0.44);
    box(ink, 2.82 + a * 0.25, 0.76, 2.61, 0.044, 0.56, 0.044);
  }
  box(walnut, 2.82, 0.5, 2.42, 0.57, 0.1, 0.51);
  box(walnut, 2.82, 0.91, 2.61, 0.57, 0.19, 0.067);
  box(walnut, 2.81, 0.8, 1.63, 1.94, 0.1, 0.71);
  for (const a of sides) {
    box(ink, 2.81 + 0.81 * a, 0.39, 1.63, 0.057, 0.78, 0.6);
    daybed(s, 2.25 + a * 0.78, 0.025, -5.1, pi);
    column(s.glow, 2.25 + a * 1.58, 0.29, -5.9, 0.129, 0.52);
  }
  box(m.linenIvory, 2.66, 0.86, 1.54, 0.58, 0.018, 0.37);
  column(ink, 3.53, 1.06, 1.58, 0.025, 0.48);
  column(s.glow, 3.53, 1.33, 1.58, 0.195, 0.22, 0.54);
  s.lamp(2.8, 1.82, 0.89, 4, 5);
  s.lamp(1.9, 1.44, -5, 3, 5);
  const fan = new s.T.Group();
  fan.position.set(0, 3.09, 0.81);
  column(ink, 0, 3.68, 0.81, 0.036, 1.18);
  const blade = new s.T.BoxGeometry(1.13, 0.045, 0.19).translate(0.54, 0, 0);
  for (let i = 0; i < 3; i++) {
    const wing = new s.T.Mesh(blade, ink);
    wing.rotation.y = i * 2 * pi / 3;
    fan.add(wing);
  }
  s.group.add(fan);
  s.motions.push(t => { fan.rotation.y = t * 0.65; });
}

function suryagarhEstate(s: Studio) {
  const { m, box, local, column, lamp, glow, windows } = s;
  const gold = m.sandstoneGold, trim = m.marbleCream;
  const dunes = s.surface(48, 32, (u, v) => {
    const x = (u - 0.5) * 50, z = (v - 0.5) * 44;
    const wave = Math.sin(x * 0.46 + z * 0.66 + 1.6 * Math.sin(x * 0.29));
    const outer = Math.min(1, Math.max(0, (Math.abs(x) - 11) / 6, (-z - 8) / 5));
    return [x, -0.28 + outer * (0.94 + 0.89 * wave + 0.31 * Math.cos(z * 0.87)), z];
  });
  s.put(dunes, m.sandDesert, 0, 0, 0);
  box(gold, 0, 0.07, 0, 23.3, 0.74, 16.8);
  box(trim, 0, 0.51, 0, 15.3, 0.19, 10.1);
  for (let i = 0; i < 4; i++) {
    const span = 3.8 + i * 0.72;
    for (const a of sides) {
      box(gold, a * span / 2, 0.68 + i * 0.09, 0, 0.38, 0.16, span + 0.37);
      box(gold, 0, 0.68 + i * 0.09, a * span / 2, span - 0.38, 0.16, 0.38);
    }
  }
  s.pool(0, 0.72, 0, 3.46, 3.46, m.marbleCream, 0x278886);
  const jali = s.lattice(gold, 6, 7);
  function wing(width: number, bays: number, h: number) {
    box(gold, 0, h / 2, 0, width, h, 2.92);
    for (const y of [0.23, 2.93, h - 0.29, h]) box(gold, 0, y, 0, width + 0.16, 0.16, 3.27);
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * width;
      box(windows, x, 1.52, 1.478, 1.24, 2.22, 0.056);
      s.arch(gold, x, 1.93, 1.61, 1.25, 0.69, 0.22);
      for (const a of sides) box(gold, x + a * 0.71, 1.44, 1.59, 0.2, 2.63, 0.25);
      box(windows, x, 4.14, 1.49, 0.97, 1.42, 0.08);
      s.screen(jali, gold, x, 4.14, 1.64, 1.06, 1.5);
      box(gold, x, 4.98, 1.64, 1.42, 0.13, 0.68);
      box(gold, x, 3.46, 1.62, 1.3, 0.18, 0.55);
    }
    for (let i = 0; i < bays * 3; i++) {
      box(gold, (i + 0.5) * width / (bays * 3) - width / 2, h + 0.22, 1.31, 0.46, 0.4, 0.36);
    }
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * width;
      box(windows, x, 1.84, -1.49, 1.49, 2.42, 0.08);
      box(windows, x, 4.39, -1.49, 1.14, 1.35, 0.08);
      s.screen(jali, gold, x, 4.39, -1.6, 1.2, 1.41, pi);
      box(gold, x, 5.13, -1.65, 1.49, 0.14, 0.62);
    }
    local(0, 0.61, -2.29, pi, () => s.arcade(gold, bays, width / bays, 1.67, 0.78, false, trim));
    box(gold, 0, 3.28, -1.89, width, 0.18, 1.63);
  }
  local(0, 0, -7.21, pi, () => wing(20, 8, 6.46));
  for (const a of sides) {
    local(10.11 * a, 0, 0, a * pi / 2, () => wing(13.6, 5, 5.96));
    local(6.35 * a, 0, 6.64, 0, () => wing(8.2, 3, 5.61));
    for (const b of sides) {
      local(a * 10.33, 0, b * 7.12, 0, () => {
        column(gold, 0, 3.09, 0, 1.94, 6.58, 0.84, 12);
        for (const y of [0.52, 3, 6.29]) column(gold, 0, y, 0, 2.04 - y * 0.046, 0.22, 1, 12);
        for (let i = 0; i < 8; i++) {
          const t = i * pi / 4;
          column(gold, Math.sin(t), 7.1, Math.cos(t), 0.126, 1.51);
        }
        column(glow, 0, 7.12, 0, 0.19, 0.71);
        column(gold, 0, 7.91, 0, 1.52, 0.22, 1, 12);
        s.dome(gold, 0, 8.07, 0, 1.25, 1.13);
      });
    }
    box(gold, 1.87 * a, 3.09, 8.22, 1.28, 6.18, 2.27);
    for (const y of [0.54, 3.88, 6.07]) box(gold, 1.87 * a, y, 8.22, 1.53, 0.2, 2.51);
    lamp(2.99 * a, 1.09, 9.31, 18, 8);
  }
  s.arch(gold, 0, 2.83, 8.22, 2.5, 1.47, 2.27, true, trim);
  box(gold, 0, 5.39, 8.22, 2.51, 1.61, 2.27);
  box(gold, 0, 6.23, 8.22, 5.25, 0.26, 2.51);
  box(windows, 0, 5.39, 9.39, 1.98, 1.21, 0.08);
  s.screen(jali, trim, 0, 5.39, 9.48, 2.04, 1.24);
  box(gold, 0, 0.06, 13.28, 10.42, 0.71, 10.22);
  s.pool(0, 0.48, 13.53, 1.75, 8.4, gold, 0x275563);
  for (const a of sides) {
    for (let i = 0; i < 9; i++) {
      column(s.walnut, a * 1.23, 0.67, 9.6 + i, 0.07, 0.51);
      column(glow, a * 1.23, 1.02, 9.6 + i, 0.095, 0.26, 0.22);
    }
    lamp(5.21 * a, 2.41, -2.78, 13, 7);
  }
  lamp(0, 3.04, 7.15, 12, 5);
}

function suryagarhSuite(s: Studio) {
  const { m, box, local, column, lamp, screen, walnut } = s;
  const gold = m.sandstoneGold, cream = m.marbleCream;
  const pierced = s.lattice(gold, 6, 14);
  box(gold, 0, -0.21, -1.45, 10, 0.42, 11.3);
  box(cream, 0, 0.015, 1.04, 9.85, 0.03, 6.17);
  box(gold, 0, 1.22, -7, 10, 2.51, 0.2);
  for (const a of sides) {
    box(gold, a * 4.86, 1.24, -4.59, 0.28, 2.48, 4.93);
    box(cream, 2.16, 0.1, -4.11 + 1.61 * a, 4.29, 0.19, 0.22);
  }
  s.pool(2.16, 0.17, -4.11, 3.87, 2.92, gold, 0x158388);
  s.tree(-0.53, 0, -5.77, 3.19);
  box(gold, -2.77, 2, -2.38, 4.51, 4, 0.32);
  box(walnut, -2.52, 2.32, -2.18, 1.88, 1.92, 0.08);
  box(s.windows, -2.52, 2.32, -2.12, 1.73, 1.76, 0.08);
  screen(pierced, gold, -2.52, 2.32, -2.05, 1.79, 1.83);
  for (const x of [-4.42, -0.66, 4.44]) screen(pierced, gold, x, 1.77, -1.92, 0.91, 3.5);
  local(-2.49, 0.033, -0.47, 0, () => {
    bed(s, walnut, m.cedarWood, m.thatch);
    box(m.thatch, 0, 0.018, 2.24, 2.36, 0.03, 3.34);
    box(walnut, 0, 0.43, 1.74, 2.06, 0.76, 0.72);
    box(m.teakWood, 0, 0.85, 1.74, 2.14, 0.13, 0.81);
    for (const a of sides) {
      box(m.brassGold, a * 0.79, 0.486, 1.74, 0.09, 0.875, 0.83);
      for (let j = 0; j < 7; j++) column(m.brassGold, a * 0.79, 0.17 + 0.099 * j, 2.17, 0.023, 0.04);
    }
    box(m.brassGold, 0, 0.68, 2.12, 0.21, 0.22, 0.07);
  });
  const flute = s.lathe([[0.29, 0], [0.29, 0.22], [0.23, 0.28], [0.23, 0.47], [0.16, 0.56],
    [0.147, 2.47], [0.2, 2.52], [0.2, 2.63], [0.28, 2.72], [0.28, 2.81]], 16);
  for (const z of [-1.79, 2.39]) {
    for (const x of [-4.62, -0.48, 4.62]) {
      s.put(flute, gold, x, 0, z);
      for (let j = 0; j < 12; j++) {
        const t = j * pi / 6;
        column(gold, x + Math.sin(t) * 0.15, 1.54, z + Math.cos(t) * 0.15, 0.027, 1.93, 0.84, 5);
      }
      box(gold, x, 3.38, z, 0.46, 1.22, 0.43);
      box(cream, x, 2.77, z, 0.72, 0.16, 0.68);
    }
    s.arch(gold, -2.55, 2.8, z, 3.69, 1, 0.43, true, cream);
    s.arch(gold, 2.07, 2.8, z, 4.66, 1, 0.43, true, cream);
    box(gold, 0, 4.03, z, 10, 0.16, 0.74);
  }
  for (let i = 0; i < 9; i++) box(walnut, i * 0.58 - 4.62, 4.14, 0.23, 0.16, 0.22, 4.82);
  box(m.cedarWood, -2.36, 4.29, 0.21, 5, 0.14, 4.96);
  salon(s, 2.04, 0.89, m.thatch);
  box(gold, -4.91, 0.24, 0.26, 0.19, 0.48, 4.65);
  box(gold, -4.91, 3.52, 0.26, 0.19, 0.96, 4.65);
  for (let j = 0; j < 3; j++) {
    screen(pierced, gold, -4.74, 1.79, -0.99 + j * 1.28, 1.21, 2.5, pi / 2);
  }
  lamp(2.26, 1.58, -5.61, 7, 6);
  lamp(-0.9, 2.53, 1.41, 5, 5);
}

function mehrangarh(s: Studio, suite: boolean) {
  const { m, local, box, column, put, rock, windows, lamp } = s;
  const stone = m.sandstoneRed, gold = m.sandstoneGold;
  const basalt = m.graniteDark.clone();
  basalt.color.setHex(0x885641);
  const k = suite ? 0.68 : 1;
  const foot = suite ? -5.9 : -0.4;
  const z = suite ? -18 : -20;
  for (let i = -4; i <= (suite ? 9 : 4); i++) {
    const x = (i * 3.46 - (suite ? 6 : 0)) * k;
    const front = z + k * (1.41 * Math.sin(i * 0.92) + i * 0.45);
    const h = 10.88 + 1.42 * Math.sin(i * 1.38) - Math.min(16, i * i) * 0.23;
    const base = foot + h * k;
    const tall = (5.28 + Math.cos(i * 1.6)) * k;
    put(rock, basalt, x, foot + h * k * 0.31, front, 5.14 * k, h * k * 0.89, 5.8 * k, i, 0.13);
    for (let j = 0; j < 5; j++) {
      put(rock, j % 2 ? basalt : m.graniteDark, x + Math.sin(i + j) * k,
        foot + k * h * (0.14 + j * 0.172), front + (3.89 - j * 0.43) * k, 3.63 * k, 2.35 * k, 3.1 * k, i + j, 0.06, 0.13);
    }
    local(x, base, front, 0, () => {
      box(stone, 0, tall / 2 - k, 0, 4.05 * k, tall + 2 * k, 5 * k);
      column(stone, 1.18 * k, tall * 0.4, 2.01 * k, 1.39 * k, tall * 1.28, 0.8, 12);
      for (const y of [tall * 0.68, tall]) {
        column(gold, 1.18 * k, y, 2.01 * k, 1.22 * k, 0.15 * k, 1, 12);
        box(gold, 0, y, 0, 4.21 * k, 0.11 * k, 5.18 * k);
      }
      for (let j = 0; j < 6; j++) {
        box(stone, (j - 2.5) * 0.61 * k, tall + 0.21 * k, 2.27 * k, 0.39 * k, 0.46 * k, 0.43 * k);
      }
      box(gold, -0.91 * k, tall * 0.73, 2.91 * k, 1.19 * k, 1.57 * k, 1.04 * k);
      box(gold, -0.91 * k, tall * 0.73 + 0.9 * k, 2.91 * k, 1.59 * k, 0.19 * k, 1.33 * k);
      for (let j = -1; j <= 1; j++) box(windows, (-0.91 + 0.34 * j) * k, tall * 0.74, 3.45 * k, 0.19 * k, 0.91 * k, 0.07 * k);
      if (i === 0 || i === -1 || i === 2) {
        box(gold, 0, tall + 0.76 * k, -0.6 * k, 3.38 * k, 1.64 * k, 2.89 * k);
        for (let j = -2; j <= 2; j++) box(windows, j * 0.53 * k, tall + 0.68 * k, 0.86 * k, 0.24 * k, 0.76 * k, 0.08 * k);
        box(stone, 0, tall + 1.7 * k, -0.6 * k, 3.82 * k, 0.18 * k, 3.27 * k);
      }
      if (i === -2 || i === 1 || i === 4) lamp(0, 0, 6.37 * k, 76 * k * k, 12.5 * k, 0xff9f42);
    });
  }
}

function raasEstate(s: Studio) {
  const { m, box, local, lamp, glow, windows, screen } = s;
  const red = m.sandstoneRed, cream = m.marbleCream;
  const fins = s.lattice(red, 7, 7, true);
  mehrangarh(s, false);
  box(m.foliageDeep, 0, -0.46, -2.64, 25, 0.86, 26.6);
  box(m.foliagePalm, -1.5, 0.037, -0.91, 15, 0.14, 19.8);
  box(cream, -2.36, 0.17, 2.15, 7.77, 0.24, 13.41);
  s.pool(-2, 0.352, 2, 4.39, 11.31, m.graniteDark, 0x12a2b7);
  function haveli(count: number) {
    const width = count * 2.26;
    box(red, 0, 2.35, -1.99, width + 0.22, 4.71, 2.74);
    box(red, 0, 0.28, -1.12, width + 0.54, 0.57, 4.96);
    local(0, 0.57, 0.12, 0, () => s.arcade(red, count, 2.26, 1.69, 0.86, true, m.sandstonePink));
    box(red, 0, 3.98, -0.21, width + 0.28, 1.42, 1.1);
    for (const y of [3.34, 4.67]) box(red, 0, y, -1.29, width + 0.72, 0.17, 4.57);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 2.26;
      box(windows, x, 1.86, -0.57, 1.97, 2.62, 0.11);
      box(glow, x, 0.36, 1.39, 0.13, 0.13, 0.09);
      box(windows, x, 3.98, 0.37, 0.95, 1.01, 0.08);
      box(red, x, 3.63, 0.73, 1.39, 0.46, 0.14);
      for (const a of sides) box(red, x + a * 0.59, 4, 0.71, 0.12, 1.32, 0.15);
      box(red, x, 4.58, 0.75, 1.49, 0.13, 0.77);
    }
  }
  local(-2.68, 0, -5.61, 0, () => haveli(5));
  local(-7.91, 0, -2.04, pi / 2, () => {
    haveli(3);
    local(0, 0.57, -3.88, pi, () => s.arcade(red, 3, 2.26, 1.69, 0.86, true, m.sandstonePink));
    for (const x of [-2.26, 0, 2.26]) {
      box(windows, x, 1.81, -3.41, 1.74, 2.4, 0.11);
      box(windows, x, 4, -3.41, 1.13, 0.84, 0.11);
    }
    box(red, 0, 3.4, -3.72, 7.1, 0.2, 1.36);
  });
  local(4.24, 0, -0.87, -pi / 2, () => {
    box(s.ink, 0, 1.06, -2.79, 10.91, 2.16, 3.41);
    for (let j = -5; j <= 5; j++) {
      box(windows, j, 0.98, -4.53, 0.83, 1.7, 0.086);
      box(red, j + 0.48, 0.98, -4.62, 0.14, 1.92, 0.32);
    }
    for (let level = 0; level < 3; level++) {
      const y = 1.94 + level * 1.88;
      box(red, 0, y + 0.92, -2.42, 12.41, 1.85, 3.99);
      box(red, 0, y, -2.3, 12.74, 0.15, 5.38);
      for (let i = 0; i < 12; i++) {
        const x = i - 5.5;
        const angle = (i + level) % 5 < 2 ? 0.68 : 0.1;
        box(windows, x, y + 0.94, -4.45, 0.94, 1.72, 0.08);
        screen(fins, red, x, y + 0.94, -4.95, 1 / Math.cos(angle), 1.78, pi + (i % 2 ? angle : -angle));
        box(windows, x, y + 0.94, -0.41, 0.94, 1.72, 0.06);
        screen(fins, red, x, y + 0.94, 0.12, 1 / Math.cos(angle), 1.78, i % 2 ? angle : -angle);
      }
      for (const a of sides) {
        local(a * 6.24, y + 0.94, -2.08, a * pi / 2, () => {
          for (let i = 0; i < 4; i++) {
            box(windows, i - 1.5, 0, 0.04, 0.95, 1.72, 0.06);
            screen(fins, red, i - 1.5, 0, 0.28, 1.01, 1.78, i % 2 ? 0.18 : -0.18);
          }
        });
      }
    }
    box(red, 0, 7.61, -2.3, 12.9, 0.19, 5.48);
  });
  for (let i = 0; i < 3; i++) {
    const z = -2.03 + i * 2.47;
    daybed(s, -5.23, 0.31, z, pi / 2);
    box(m.canvasCream, -5.23, 2.23, z, 2.33, 0.1, 2.38);
    for (const a of sides) box(s.walnut, -5.23 + a * 1.09, 1.25, z - 1.11, 0.065, 2, 0.065);
    box(glow, 0.49, 0.42, z, 0.14, 0.29, 0.14);
  }
  for (const [x, z, h] of [[-10, 4, 2.2], [-7, 8.8, 2.8], [-10, -6, 6], [2.3, -5, 5.6], [2.71, 5.71, 3.54], [9.9, 7.3, 3.6], [10, -7, 6.3]]) s.tree(x, 0, z, h);
  lamp(-3, 1.21, -4.11, 16, 7);
  lamp(2.83, 2.12, 0.28, 13, 8);
}

function raasSuite(s: Studio) {
  const { m, local, box, lamp, walnut, screen } = s;
  const red = m.sandstoneRed;
  const stone = m.graniteDark.clone();
  stone.color.setHex(0x262626);
  stone.roughness = 0.27;
  const shutters = s.lattice(red, 6, 12, true);
  mehrangarh(s, true);
  box(stone, 0, -0.16, -0.71, 10, 0.32, 9.33);
  for (let i = 0; i < 8; i++) box(walnut, 0, 0.028, -5.18 + i * 0.36, 9.91, 0.054, 0.347);
  for (let i = -8; i <= 8; i++) box(s.ink, 0.58 * i, 0.51, -5.28, 0.031, 1.02, 0.031);
  box(walnut, 0, 1.06, -5.28, 9.96, 0.09, 0.084);
  box(m.plasterIvory, -3.01, 1.92, -2.32, 3.98, 3.84, 0.31);
  box(walnut, -2.83, 1.66, -2.11, 3.66, 3.32, 0.16);
  for (let j = 0; j < 18; j++) box(m.teakWood, -4.47 + j * 0.194, 2.03, -2, 0.092, 2.25, 0.077);
  local(-2.83, 0, -0.61, 0, () => {
    bed(s, walnut, m.plasterIvory, m.linenIvory);
    box(walnut, 0, 0.19, 1.96, 2.78, 0.38, 1.14);
    box(m.linenIvory, 0, 0.46, 1.96, 2.58, 0.26, 1.01);
    box(m.linenIvory, 0, 0.81, 1.54, 2.57, 0.61, 0.29);
    for (const a of sides) box(m.plasterIvory, a * 0.61, 0.8, 1.81, 0.58, 0.51, 0.24, a * 0.09, -0.22);
  });
  for (const x of [-0.95, 4.74]) {
    box(red, x, 1.84, -2.29, 0.38, 3.68, 0.41);
    for (const y of [0.21, 2.68]) box(m.sandstonePink, x, y, -2.29, 0.58, 0.23, 0.62);
  }
  s.arch(red, 1.9, 2.72, -2.29, 5.32, 0.91, 0.39, true, m.sandstonePink);
  for (const a of sides) {
    for (let i = 0; i < 4; i++) {
      screen(shutters, red, 1.9 + a * (2.44 - i * 0.39), 1.43, -2.19, 0.79, 2.81, (i % 2 ? 1 : -1) * 1.056);
    }
  }
  box(m.plasterIvory, 0, 3.91, -2.32, 10, 0.22, 0.62);
  box(walnut, -2.48, 3.84, 0.39, 5.08, 0.21, 5.69);
  for (let j = 0; j < 7; j++) {
    box(m.teakWood, -4.88 + j * 0.79, 3.7, 0.39, 0.068, 0.09, 5.65);
    box(m.teakWood, -2.48, 3.7, -2 + j * 0.82, 5, 0.09, 0.068);
  }
  box(m.plasterIvory, -4.92, 1.85, -0.11, 0.19, 3.69, 4.5);
  box(red, -4.79, 1.62, -0.22, 0.18, 2.76, 1.71);
  screen(shutters, red, -4.65, 1.62, -0.22, 1.41, 2.46, pi / 2);
  daybed(s, 3.41, 0.06, -3.96, -pi / 2);
  salon(s, 1.93, 1.42, m.linenIvory);
  const lantern = lamp(2.9, 1.56, -3.47, 5, 5);
  for (const a of sides) {
    box(walnut, 1.88 + a * 2.31, 0.32, -4.84, 0.29, 0.56, 0.29);
    box(s.glow, 1.88 + a * 2.31, 0.47, -4.84, 0.3, 0.18, 0.3);
  }
  s.motions.push((t, n) => { lantern.intensity = n * n * (5 + 0.2 * Math.sin(3.5 * t) + 0.12 * Math.cos(5 * t)); });
}

function build(draw: (s: Studio) => void): PropertySceneBuilder["buildEstate"] {
  return (T, m) => {
    const s = studio(T, m);
    draw(s);
    return s.finish();
  };
}

export const DESERT_OASIS_BUILDERS: PropertySceneBuilder[] = [
  { id: "amanbagh", buildEstate: build(amanbaghEstate), buildSuite: build(amanbaghSuite) },
  { id: "sujan-jawai", buildEstate: build(jawaiEstate), buildSuite: build(jawaiSuite) },
  { id: "suryagarh", buildEstate: build(suryagarhEstate), buildSuite: build(suryagarhSuite) },
  { id: "raas-jodhpur", buildEstate: build(raasEstate), buildSuite: build(raasSuite) },
];
