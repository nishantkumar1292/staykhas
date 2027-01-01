import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Engine = typeof THREE;
type Mat = THREE.MeshStandardMaterial;
type Point = [number, number, number];
type Studio = ReturnType<typeof studio>;
const { sin, cos, PI, abs, hypot } = Math;
const sides = [-1, 1];
const tau = 2 * PI;

function studio(T: Engine, m: MaterialLibrary) {
  const group = new T.Group();
  const nightLights: THREE.PointLight[] = [], waterMeshes: THREE.Mesh[] = [];
  const glow = m.lanternGlow;
  const nightEmissiveMaterials = [glow];
  let seed = 123;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function tint(base: Mat, color: string, double = false) {
    const mat = base.clone();
    mat.color.set(color);
    if (double) mat.side = T.DoubleSide;
    return mat;
  }
  const pane = tint(glow, "#473431");
  pane.emissive.set("#bb672f");
  const wood = tint(m.teakWood, "#563223");
  const lawn = tint(m.foliagePalm, "#849750");
  const gold = m.brassGold, ivory = m.plasterIvory;
  const cube = new T.BoxGeometry();
  const orb = new T.SphereGeometry(1, 10, 6);
  const crown = new T.IcosahedronGeometry(1);
  const post = new T.CylinderGeometry(1, 1, 1, 10);
  const plane = new T.PlaneGeometry().rotateX(-PI / 2);
  const pose = new T.Object3D();
  const batches = new Map<string, { geo: THREE.BufferGeometry; mat: Mat; transforms: THREE.Matrix4[] }>();

  function part(geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, yaw = 0, pitch = 0, roll = 0) {
    const key = geo.id + "/" + mat.uuid;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geo, mat, transforms: [] };
      batches.set(key, batch);
    }
    pose.position.set(x, y, z);
    pose.rotation.set(pitch, yaw, roll, "YXZ");
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    batch.transforms.push(pose.matrix.clone());
  }
  function finish(update?: BuiltSceneResult["update"]): BuiltSceneResult {
    for (const { geo, mat, transforms } of batches.values()) {
      if (mat === pane && !nightEmissiveMaterials.includes(mat)) nightEmissiveMaterials.push(mat);
      const mesh = new T.InstancedMesh(geo, mat, transforms.length);
      transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = !mat.transparent && !nightEmissiveMaterials.includes(mat) && geo !== plane;
      mesh.receiveShadow = !nightEmissiveMaterials.includes(mat);
      group.add(mesh);
    }
    batches.clear();
    return { group, waterMeshes, nightLights, nightEmissiveMaterials, update };
  }
  function box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number,
    yaw = 0, pitch = 0, roll = 0) {
    part(cube, mat, x, y, z, w, h, d, yaw, pitch, roll);
  }
  function beam(mat: Mat, a: Point, b: Point, width: number, depth = width) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    box(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
      width, depth, hypot(dx, dy, dz), Math.atan2(dx, dz), -Math.atan2(dy, hypot(dx, dz)));
  }
  function lathe(points: number[][], n = 16) {
    return new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n);
  }
  function grid(cols: number, rows: number, sample: (u: number, v: number) => Point) {
    const geo = new T.PlaneGeometry(1, 1, cols, rows);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...sample(i % (cols + 1) / cols, Math.floor(i / (cols + 1)) / rows));
    geo.computeVertexNormals();
    return geo;
  }
  // A true opening with a continuous intrados, scaled to the bay between two piers.
  function arch(lobes = 0) {
    const outline = new T.Shape();
    outline.moveTo(-.5, 1);
    const count = lobes ? lobes * 4 : 14;
    for (let i = 0; i <= count; i++) {
      const a = i * PI / count, r = 1 - .1 * abs(sin(a * lobes));
      outline.lineTo(-.5 * r * cos(a), r * .89 * sin(a));
    }
    outline.lineTo(.5, 1);
    return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  }
  function light(x: number, y: number, z: number, power = 16) {
    const lamp = new T.PointLight(0xffb567, power, 11);
    lamp.position.set(x, y, z);
    group.add(lamp);
    nightLights.push(lamp);
    return lamp;
  }
  function lantern(x: number, y: number, z: number, h = 1.4) {
    box(wood, x, y + h / 2, z, .065, h, .065);
    box(glow, x, y + h, z, .18, .31, .18);
    for (const s of sides) box(gold, x, y + h + s * .16, z, .23, .055, .23);
  }
  function water(x: number, y: number, z: number, w: number, d: number, mat: Mat = m.waterPool, geo: THREE.BufferGeometry = plane) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, 1, d);
    group.add(mesh);
    waterMeshes.push(mesh);
    return mesh;
  }
  function pool(x: number, y: number, z: number, w: number, d: number, rim = m.marbleWhite) {
    box(m.marbleEmerald, x, y - .12, z, w, .22, d);
    for (const s of sides) {
      box(rim, x + s * (w / 2 + .08), y, z, .16, .16, d);
      box(rim, x, y, z + s * (d / 2 + .08), w + .32, .16, .16);
    }
    water(x, y, z, w, d);
  }
  // Top landing at (x,z). Positive run descends toward the front.
  function stairs(mat: Mat, x: number, z: number, w: number, top: number, bottom: number, run: number) {
    const n = Math.ceil((top - bottom) / .2);
    for (let i = 0; i < n; i++) {
      const h = (top - bottom) * (1 - i / n);
      box(mat, x, bottom + h / 2, z + run * (i + .5) / n, w, h, abs(run) / n);
    }
  }
  function rail(mat: Mat, x: number, y: number, z: number, length: number, alongZ = false, h = .92) {
    const dx = alongZ ? 0 : length, dz = alongZ ? length : 0;
    const n = Math.ceil(length / .43);
    for (let i = 0; i <= n; i++) box(mat, x + dx * (i / n - .5), y + h / 2, z + dz * (i / n - .5), .055, h, .055);
    for (const level of [.14, h]) box(mat, x, y + level, z, dx || .09, .077, dz || .09);
  }
  function tree(x: number, y: number, z: number, h: number) {
    box(wood, x, y + h * .32, z, .07 * h, .64 * h, .07 * h);
    for (let i = 0; i < 3; i++) {
      const a = rand() * tau;
      part(crown, [m.foliageDeep, m.foliagePalm, lawn][i], x + cos(a) * h * .16, y + h * (.63 + i * .085),
        z + sin(a) * h * .16, h * .36, h * .29, h * .33, a);
    }
  }
  const frond = grid(2, 5, (u, v) => [(u - .5) * .16 * sin(v * PI), .11 * sin(v * PI) - v * v * .12 - abs(u - .5) * .04, v * .46]);
  const leaf = tint(m.foliagePalm, "#537239", true);
  function palm(x: number, y: number, z: number, h: number) {
    part(post, m.cedarWood, x, y + h / 2, z, .1, h, .1);
    for (let i = 0; i < 9; i++) part(frond, leaf, x, y + h, z, h, h, h, i * tau / 9, -.27 * (i % 3));
  }
  function chair(x: number, y: number, z: number, mat: Mat, yaw = 0) {
    const back = (d: number) => [x - d * sin(yaw), z - d * cos(yaw)];
    box(wood, x, y + .19, z, .78, .29, .79, yaw);
    box(mat, x, y + .39, z, .8, .18, .82, yaw);
    box(mat, back(.37)[0], y + .72, back(.37)[1], .8, .75, .14, yaw, -.13);
    for (const s of sides) box(wood, x + s * .4 * cos(yaw), y + .54, z - s * .4 * sin(yaw), .07, .1, .76, yaw);
  }
  return { T, m, group, ivory, wood, gold, pane, glow, lawn, rand, tint, box, beam, lathe, grid, arch,
    part, orb, crown, plane, post, light, lantern, water, pool, stairs, rail, tree, palm, chair, finish };
}

function hills(a: Studio, forest = false) {
  const { grid, part, rand, tint, m } = a;
  for (let j = 0; j < 3; j++) {
    const ridge = grid(48, 6, (u, v) => {
      const x = 90 * u - 45;
      const crest = 4 + 2 * j + 1.2 * sin(x * .37 + j) + 1.7 * cos(.19 * x - j * 2) + rand() * .9;
      return [x, crest - v * (crest + 6), -25 - j * 7 + v * 8 + sin(x * .3) + rand()];
    });
    part(ridge, tint(m.foliageDeep, (forest ? ["#305440", "#466865", "#678083"] : ["#7c804e", "#a69870", "#b59a7c"])[j], true), 0, 0, 0);
  }
}

function skyline(a: Studio, blue = false) {
  const { m, rand, tint, box } = a;
  const walls = [m.sandCoral, m.sandstonePink, tint(m.plasterIvory, blue ? "#7399b1" : "#cf935f")];
  for (let i = 0; i < 72; i++) {
    const x = rand() * 52 - 26, z = -13 - rand() * 13, h = rand() * 3.2;
    box(walls[i % 3], x, h - 3, z, 1.5 + rand() * 2, 5, 2.8);
    box(m.marbleCream, x, h - .46, z, 1.85, .12, 2.92);
  }
}

// Offset ridgelines and alternating rock spurs give the snow face depth from the veranda.
function himalaya(a: Studio) {
  const { part, grid, rand, tint, m } = a;
  const summits = [6, 9, 7, 11, 8, 12, 10, 14, 11, 10, 16, 13, 14, 9, 12, 8, 11, 7, 9];
  const rock = tint(m.foliagePine, "#68728a", true);
  const rose = tint(m.snowBright, "#ffe2d4", true);
  const ice = tint(m.snowBright, "#d2dfef", true);
  const faces = new Map([[rock, [] as number[]], [rose, [] as number[]], [ice, [] as number[]]]);
  for (let i = 0; i < summits.length - 1; i++) {
    const x = (i - 10) * 4;
    const sample = (u: number, v: number): Point => {
      const height = summits[i] * (1 - u) + summits[i + 1] * u;
      return [x + u * 4 + v * sin(i + u) * 1.4, height - v * 20, -29 + 2 * cos((i + u) * 2.4) + v * 9];
    };
    const snowline = Array.from({ length: 7 }, (_, n) => n === 0 || n === 6 ? .2 : .12 + .16 * rand() + .075 * sin(n * 2));
    for (const snow of [true, false]) {
      const face = grid(6, 5, (u, v) => {
        const seam = snowline[Math.round(u * 6)];
        const p = sample(u, snow ? v * seam : seam + v * (1 - seam));
        if (u && u < 1 && v && v < 1) p[2] += rand() * 1.45;
        return p;
      });
      const mat = snow ? (summits[i] < summits[i + 1] ? rose : ice) : rock;
      faces.get(mat)!.push(...face.toNonIndexed().attributes.position.array);
    }
  }
  for (const [mat, points] of faces) {
    const geo = new a.T.BufferGeometry();
    geo.setAttribute("position", new a.T.Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    part(geo, mat, 0, 0, 0);
  }
  part(grid(64, 8, (u, v) => [u * 80 - 44, 1.2 + 1.7 * sin(u * 24) - v * 12 + rand() * .6, -19 + v * 9]),
    m.foliagePine, 0, 0, 0);
}

function vanyavilas(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, post, lathe, grid, gold, tint, pane, ivory, tree, lantern, rand } = a;
  const stone = m.sandstoneGold;
  hills(a);
  box(a.lawn, 0, -.57, 0, 42, 1, 32);
  box(m.sandDesert, 0, -.03, 5.9, 20, .12, 1.6);
  box(m.sandDesert, 4.3, -.02, 1, 1.65, .12, 10);
  box(m.marbleCream, -5.36, .05, 2, 7.21, .24, 7.8);
  a.pool(-5.44, .2, 2, 3.58, 5.6);
  const cap = lathe([[.93, 0], [1, .06], [.8, .23], [.42, .35], [0, .42]]);
  const plum = tint(m.velvetCrimson, "#772753");
  for (const x of [-8.08, -2.32]) for (const z of [-.45, 1.7, 3.85]) {
    part(post, gold, x, 1.12, z, .032, 1.9, .032);
    part(cap, z === 1.7 ? m.marbleEmerald : plum, x, 2, z, .8, .8, .8);
    part(post, gold, x, 2, z, .79, .085, .79);
    box(a.wood, x, .34, z + .3, .68, .18, 1.54);
    box(m.linenIvory, x, .47, z + .3, .63, .1, 1.49);
    box(m.linenIvory, x, .65, z - .17, .64, .1, .64, 0, .6);
  }
  for (const x of [-7.46, -3.43]) for (const z of [-1, 5]) lantern(x, .17, z);
  const cream = tint(m.canvasCream, "#f2deb8", true), linen = tint(m.linenIvory, "#fff4dc", true);
  const sail = lathe([[1, 0], [.87, .045], [.62, .16], [.38, .32], [.17, .58], [.06, .85], [0, 1]], 28);
  const scallop = grid(72, 1, (u, v) => [cos(tau * u), -.09 - v * (.07 + .13 * abs(sin(18 * PI * u))), sin(tau * u)]);
  const hem = tint(m.canvasCream, "#efd098", true);
  for (const [x, z] of [[.72, 1.96], [-2, -4.3], [8, -.4], [8.9, -6.8], [-8, -6.6]]) {
    box(stone, x, .075, z, 4.95, .33, 5);
    for (const s of sides) {
      box(stone, x + s * 2.4, .62, z, .15, .82, 5);
      box(stone, x + s * 1.6, .62, z + 2.43, 1.75, .82, .15);
      box(m.canvasCream, x + s * 1.17, 1.38, z + 1.43, 1.24, 2.3, .13);
      box(a.wood, x + s * 1.72, 1.43, z + 1.55, .09, 2.4, .09);
      box(m.canvasCream, x + s * 1.75, 1.38, z, .14, 2.3, 2.86);
      lantern(x + s * .79, .23, z + 2.4, .97);
    }
    box(pane, x, 1.32, z - 1.4, 3.6, 2.2, .11);
    for (let i = 0; i < 3; i++) {
      const r = 2.78 - i * .68;
      part(sail, i === 1 ? linen : cream, x, 2.54 + i * .29, z, r, 1.82 - i * .12, r * .94);
    }
    part(scallop, hem, x, 2.64, z, 2.764, 1, 2.6);
    part(post, gold, x, 4.79, z, .042, .46, .042);
    part(a.orb, gold, x, 5.05, z, .09, .14, .09);
  }
  const arch = a.arch(5);
  const onion = lathe([[.82, 0], [1, .15], [.97, .38], [.84, .6], [.36, .93], [.13, 1.13], [0, 1.4]], 22);
  for (let i = 0; i < 3; i++) {
    const y = i * 2.45 + .14;
    box(stone, 4, y, -4, 3.3, .24, 3.3);
    box(m.sandstoneRed, 4, y + .13, -4, 3.04, .065, 3.04);
    for (const s of sides) for (const t of sides) {
      box(stone, 4 + s * 1.19, y + 1.25, -4 + t * 1.19, .34, 2.48, .34);
      box(m.marbleCream, 4 + s * 1.19, y + 1.7, -4 + t * 1.19, .46, .16, .46);
    }
    for (const s of sides) {
      part(arch, stone, 4, y + 1.71, -4 + s * 1.19, 2.08, .68, .31);
      part(arch, stone, 4 + s * 1.19, y + 1.71, -4, 2.08, .68, .31, PI / 2);
      if (i && (s > 0 || i === 1)) a.rail(stone, 4, y + .15, -4 + s * 1.19, 2.2, false, .66);
      if (i) a.rail(stone, 4 + s * 1.19, y + .15, -4, 2.2, true, .66);
    }
    part(post, a.glow, 4, y + 2.08, -4, .17, .38, .17);
  }
  a.stairs(stone, 4, -5.65, 1.92, 5.2, -.07, -8.56);
  for (const s of sides) {
    a.beam(gold, [4 + s * .89, 5.94, -5.65], [4 + s * .89, .67, -14.21], .065);
    for (let i = 0; i < 10; i++) box(stone, 4 + s * .89, 5.49 - i * .58, -5.65 - i * .95, .09, .91, .09);
  }
  box(stone, 4, 7.5, -4, 3.55, .23, 3.55);
  part(onion, stone, 4, 7.62, -4, 1.47, 1.37, 1.47);
  part(post, gold, 4, 9.5, -4, .055, .72, .055);
  // Pond and arcaded pavilion beyond the pool.
  a.water(-5.2, .03, -3.8, 4, 3.55, m.waterLake);
  box(ivory, -5.24, 2.69, -2.06, 5.48, .3, 1.07);
  for (let i = 0; i <= 3; i++) {
    box(ivory, -7.79 + i * 1.7, 1.3, -2.06, .26, 2.65, .6);
    if (i < 3) part(arch, ivory, -6.94 + i * 1.7, 1.75, -2.06, 1.5, .82, .58);
  }
  for (let i = 0; i < 55; i++) {
    const x = rand() * 30 - 15, z = rand() * 18 - 12;
    if (abs(x - 4) < 2.48 && z < -5.6) continue;
    if (x < -9 || x > 11 || z < -8 || (x > 5.8 && z > 2.8)) tree(x, -.07, z, z > 0 ? 1.6 + rand() * 1.6 : 2.8 + rand() * 3);
  }
  a.water(-.6, -.025, 12.2, 27, 6.8, m.waterLake);
  for (let i = 0; i < 47; i++) {
    const x = rand() * 31 - 15;
    part(a.crown, i % 3 ? m.foliageDeep : m.foliagePalm, x, .22, 8.91 + sin(x) * .23, .77, .48, .57, rand());
  }
  for (let i = 0; i < 18; i++) tree(rand() * 27 - 14, -.07, 7.1 + rand() * 1.6, 1.2 + rand() * 1.7);
  a.light(4, 6.6, -4);
  a.light(1, 2.1, 3);
  a.light(-6.8, 1.7, 4);
  a.light(-4, 1.7, -1);
  return a.finish();
}

function umaid(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, post, lathe, pane, gold, ivory } = a;
  const stone = m.sandstoneGold, trim = a.tint(stone, "#f2cc8d");
  skyline(a, true);
  box(a.lawn, 0, -.54, 0, 42, 1, 31);
  box(stone, 0, .23, -.8, 28, .55, 7.5);
  box(stone, 0, 3.98, -.75, 6.6, 7, 5.45);
  const dome = lathe([[3.3, 0], [3.3, .18], [3.07, .18], [3.07, .42], [2.93, .42], [2.93, .68],
    [2.78, .68], [2.78, .9], [2.63, 1], [2.55, 1.52], [2.34, 2.04], [1.9, 2.65],
    [1.37, 3.12], [.63, 3.63], [.29, 3.98], [0, 4.17]], 32);
  part(dome, stone, 0, 7.43, -.6);
  part(post, gold, 0, 11.71, -.6, .09, 1.2, .09);
  for (let i = 0; i < 20; i++) {
    const angle = i * tau / 20;
    box(trim, sin(angle) * 2.83, 8.15, cos(angle) * 2.83 - .6, .17, 1.54, .36, angle);
  }
  const crown = lathe([[.84, 0], [.84, .17], [.71, .17], [.71, .42], [.64, .42], [.54, .78], [.29, 1.11], [0, 1.4]], 12);
  const tower = new T.CylinderGeometry(1, 1, 1, 8).rotateY(PI / 8);
  for (const s of sides) {
    box(stone, s * 8.23, 2.83, -1.32, 9.9, 4.76, 4.68);
    for (let level = 0; level < 3; level++) {
      const y = [.5, 2.64, 3.95][level];
      const h = level ? 1.31 : 2.14;
      box(trim, s * 8.15, y + h - .05, -.61, 10, .19, 6.1);
      for (let i = 0; i < 11; i++) {
        const x = s * (3.63 + i * .89);
        box(pane, x, y + .45 * h, 1.056, .51, h * .71, .11);
        box(stone, x + s * .44, y + .46 * h, 2.04, .21, h - .1, .35);
        box(trim, x + s * .44, y + h - .2, 2.04, .35, .17, .44);
      }
      for (let i = 0; i < 5; i++) box(pane, 13.2 * s, y + .45 * h, -3 + i * .83, .11, .68 * h, .45);
    }
    for (const [offset, z, h] of [[3.03, 1.16, 8.32], [7.62, -.52, 7.87], [11.86, 1.47, 7.43]]) {
      const x = s * offset;
      part(tower, stone, x, h / 2, z, 1, h, 1);
      for (const y of [h - 1.84, h - .39, h]) part(tower, trim, x, y, z, 1.16, .17, 1.16);
      for (let j = 0; j < 8; j++) {
        const angle = j * PI / 4;
        box(pane, x + sin(angle) * .93, h - 1.11, z + cos(angle) * .93, .29, 1.06, .045, angle);
        box(trim, x + sin(angle + PI / 8) * .96, h - .9, z + cos(angle + PI / 8) * .96, .17, 2.8, .16, angle);
      }
      part(crown, stone, x, h, z);
      part(post, gold, x, h + 1.4, z, .044, .79, .044);
      if (offset > 10) {
        part(post, ivory, x, h - 1.09, z + .98, .34, .07, .34, 0, PI / 2);
        box(a.wood, x, h - .98, z + 1.03, .035, .23, .04);
        box(a.wood, x + .08, h - 1.14, z + 1.03, .2, .034, .04, 0, 0, -.47);
      }
    }
    // Projecting Baradari galleries with clear ground-floor passage.
    box(trim, 4.85 * s, 3.38, 2.59, 3.46, .3, 2.72);
    box(stone, 4.85 * s, .24, 3.2, 3.46, .55, 1.47);
    for (let j = -1; j <= 1; j++) part(post, trim, 4.85 * s + j * 1.45, 1.85, 3.65, .15, 2.76, .15);
    a.stairs(trim, 4.85 * s, 3.94, 3.46, .515, 0, 1.04);
  }
  for (let i = -2; i <= 2; i++) {
    box(pane, i * .93, 3.34, 2.01, .61, 5.48, .15);
    box(trim, i * .93 + .42, 3.39, 2.57, .22, 5.89, .65);
  }
  box(trim, 0, 6.35, 2.36, 5.58, .32, 1.57);
  a.stairs(trim, 0, 2.95, 5.8, .5, 0, 1.15);
  box(m.sandCoral, 0, -.012, 9, 4.45, .093, 9.8);
  box(m.sandCoral, 0, -.014, 5.57, 27, .085, 1.14);
  a.pool(0, .1, 9.93, 1.94, 7.27);
  const fountain = lathe([[.45, 0], [.42, .12], [.16, .21], [.09, .64], [.57, .8], [.61, .91], [.12, .88], [.06, 1.2], [0, 1.32]]);
  for (const z of [7.7, 11.72]) part(fountain, m.marbleWhite, 0, .1, z);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const x = s * (4 + i * 3.82);
      for (const z of [8, 11.7]) {
        part(a.plane, m.sandDesert, x, -.024, z, 3.44, 1, 3.44, PI / 4);
        for (let j = 0; j < 8; j++) {
          const angle = j * PI / 4;
          part(a.crown, j % 2 ? m.foliageDeep : m.foliagePalm, x + sin(angle) * 1.18, .21, z + cos(angle) * 1.18, .64, .34, .37, angle);
        }
        part(a.crown, m.velvetCrimson, x, .18, z, .68, .32, .68);
      }
    }
    for (const z of [5, 8.7, 12.4]) a.tree(14.6 * s, 0, z, 3.4);
    for (const z of [6.4, 9.9, 13.4]) a.lantern(s * 1.28, .03, z, .95);
    a.light(s * 4.8, 2.6, 3.24, 26);
    a.light(s * 1.25, 1.3, 7.8);
  }
  return a.finish();
}

// Four sloping planes with a short ridge, shared by the plantation roofs.
function hipRoof(a: Studio, mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number) {
  const ridge = Math.max(.02, (w - d) / 2);
  const front = a.grid(1, 1, (u, v) => [(u - .5) * (2 * ridge + v * (w - 2 * ridge)), (1 - v) * h, v * d / 2]);
  const end = a.grid(1, 1, (u, v) => [(u - .5) * v * d, (1 - v) * h, ridge + v * (w / 2 - ridge)]);
  for (const s of sides) {
    a.part(front, mat, x, y, z, 1, 1, 1, s < 0 ? PI : 0);
    a.part(end, mat, x, y, z, 1, 1, 1, s * PI / 2);
    a.box(a.wood, x, y, z + s * d / 2, w, .12, .13);
    a.box(a.wood, x + s * w / 2, y, z, .13, .12, d);
    for (const t of sides) a.beam(mat, [x + s * ridge, y + h, z], [x + s * w / 2, y, z + t * d / 2], .095);
  }
  a.box(mat, x, y + h, z, ridge * 2 + .12, .13, .13);
}

function coorg(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, grid, wood, pane, rand, tree, rail, beam, lantern } = a;
  const slate = a.tint(m.terracotta, "#585052", true);
  const thatch = a.tint(m.thatch, "#95684c", true);
  const ground = (x: number, z: number) => {
    const valley = -2.8 + .54 * sin(.49 * x) + .36 * cos(.7 * z);
    const slope = valley + Math.max(0, -z - 2) * .46;
    return Math.max(slope, Math.min(-.12, (z - 9) * .91) - Math.max(0, z - 10) * .74);
  };
  hills(a, true);
  part(grid(28, 22, (u, v) => {
    const x = u * 42 - 21, z = v * 30 - 15;
    return [x, ground(x, z), z];
  }), m.foliageDeep, 0, 0, 0);
  for (let i = 0; i < 130; i++) {
    const x = rand() * 36 - 18, z = rand() * 25 - 13;
    if ((z > 7 && abs(x) < 2.4) || (x < -3 && x > -12 && z > -10 && z < -3)) continue;
    if ((z < -6 && (x < .8 || x > 6.4)) || abs(x) > 11 || z > 8) {
      const gap = z < -4 && abs(x - 3 + .87 * (z + 4)) < 8;
      const h = gap ? 1.6 : z > 1 ? 2.3 + rand() * 1.8 : 4 + rand() * 4.2;
      tree(x, ground(x, z) - .3, z, h);
    }
  }
  for (const [x, y, z] of [[-7.4, 3.49, -4.7], [-.6, 2.45, -.47], [6.6, 3.21, .12]]) {
    box(m.teakWood, x, y - .14, z, 5.5, .28, 5.16);
    for (const s of sides) {
      for (const t of sides) {
        box(wood, x + s * 2.17, y / 2 - 2, z + t * 2.09, .22, y + 4, .22);
        beam(wood, [x + s * 2.17, y - 2.35, z + t * 2.09], [x + s * .55, y - .23, z + t * 2.09], .135);
      }
      box(pane, x + s * 1.05, y + 1.38, z - 2.28, 1.39, 1.36, .067);
      box(m.cedarWood, x + s * 1.05, y + 1.38, z - 2.33, .084, 1.37, .07);
      box(m.cedarWood, x + s * 1.05, y + .68, z - 2.34, 1.55, .094, .28);
      box(m.teakWood, x + s * 2.2, y + 1.23, z - .53, .15, 2.46, 3.39);
      box(m.cedarWood, x + s * 1.38, y + 1.22, z + 1.09, 1.72, 2.44, .14);
      box(pane, x + s * 1.32, y + 1.35, z + 1.18, 1.29, 1.69, .065);
      box(wood, x + s * 1.32, y + 1.35, z + 1.23, .065, 1.75, .05);
      rail(wood, x + s * 1.69, y, z + 2.5, 1.97);
      lantern(x + s * .66, y, z + 1.29, 1.96);
    }
    box(m.teakWood, x, y + 1.23, z - 2.18, 4.37, 2.46, .16);
    hipRoof(a, slate, x, y + 2.4, z - .51, 5.57, 1.81, 4.4);
    hipRoof(a, slate, x, y + 3.93, z - .51, 1.69, .57, 1.21);
    a.light(x, y + 1.7, z + .65);
  }
  box(m.sandCoral, -5.36, 2.18, 1.94, 6.75, .54, 6.28);
  for (const x of [-8.61, -2.92]) rail(wood, x, 2.45, 4.95, 1.55);
  for (const x of [-4.96, 3.33]) lantern(x, 2.45, 4.81, .94);
  a.pool(-5.53, 2.49, 2.12, 4.67, 3.65);
  for (const s of sides) for (const t of sides) box(wood, -4.86 + t * 1.42, 3.56, .03 + s * 1.19, .15, 2.29, .15);
  hipRoof(a, thatch, -4.86, 4.71, .03, 3.92, 1.27, 3.37);
  box(m.cedarWood, -4.86, 2.88, .39, 2.31, .8, .7);
  a.light(-4.86, 4, 0);
  a.stairs(m.graniteDark, -7.4, -2.12, 1.49, 3.49, 2.45, 1.68);
  box(m.sandCoral, 1.8325, 2.28, 3.77, 7.635, .34, 3.32);
  a.stairs(m.graniteDark, 6.6, 2.7, 2.1, 3.21, 2.45, 1.48);
  box(m.sandCoral, 6.68, 2.27, 4.805, 2.06, .36, 1.25);
  a.stairs(m.graniteDark, 0, 5.43, 2.7, 2.45, .04, 3.12);
  box(m.graniteDark, 0, -.41, 9.19, 3.79, .9, 1.28);
  for (const s of sides) {
    for (let i = 0; i < 12; i++) {
      const z = 10.02 + i * .38;
      box(m.graniteDark, 1.32 * sin(i * .22) + s * .55, -.28 - i * .21, z, 1.12, .62, .41);
    }
    for (const x of [-8.23, -2.65, 1.91, 5.28]) {
      box(wood, x, -.84, 3.43 + s * 1.45, .24, 6.32, .24);
      beam(wood, [x, .1, 3.43 + s * 1.45], [x + 1.13, 2.23, 3.43 + s * 1.45], .15);
    }
  }
  for (let i = 0; i < 35; i++) {
    const x = rand() * 24 - 12, z = rand() * 9 - 4.5;
    if (x < -3 || (z > 1 && x > 2)) tree(x, ground(x, z) - .17, z, 2.2 + rand() * 1.31);
  }
  // A stone footbridge along the ravine, ending above the splash pool.
  box(m.graniteDark, 2.81, 2.31, .81, 1.36, .28, 2.65);
  a.stairs(m.graniteDark, 2.81, -.515, 1.36, 2.45, .8, -2.83);
  box(m.graniteDark, 2.81, -1.6, -4.25, 1.36, 4.8, 1.81);
  rail(wood, 2.81, .8, -5.09, 1.36);
  const spray = new T.Group();
  a.group.add(spray);
  const foam = new T.InstancedMesh(new T.IcosahedronGeometry(1), m.snowBright, 30);
  spray.add(foam);
  const bubbles: Point[] = [];
  const matrix = new T.Matrix4();
  function shimmer(t: number) {
    bubbles.forEach((p, i) => {
      const r = .12 + .055 * sin(5 * t + i * 7.1);
      foam.setMatrixAt(i, matrix.makeScale(1.8 * r, r, r).setPosition(...p));
    });
    foam.instanceMatrix.needsUpdate = true;
  }
  const stream = a.tint(m.waterLake, "#6acaca", true);
  for (let i = 0; i < 5; i++) {
    const z = -7.12 + i * 1.33, y = .63 + i * .73;
    const x = 5.18 + sin(i * 1.57) * .15;
    box(m.graniteDark, x, y / 2 - 2, z, 2.38, y + 3.94, 1.35);
    a.water(x, y, z, 1.89, 1.34, stream);
    a.water(x, y - .365, z - .762, 1.85, .76, stream).rotation.x = -1.31;
    for (const s of sides) part(a.crown, m.graniteDark, x + s * 1.15, y, z, .56, .67, .8, rand());
    for (let j = 0; j < 6; j++) {
      bubbles.push([x + rand() * 1.6 - .8, y - .73, z - .85 - rand() * .19]);
    }
  }
  a.water(5.18, -.1, -8.69, 2.46, 1.85, stream);
  for (let i = 0; i < 36; i++) {
    const s = i % 2 ? 1 : -1, z = -8.5 + rand() * 6.3;
    const h = .68 + (z + 8.5) * .47;
    if (s < 0 && z > -5.5) continue;
    part(a.crown, i % 3 ? m.graniteDark : m.foliageDeep, 5.18 + s * (1.11 + rand() * .71), h - 1.37, z, .94, 1.37 + rand() * .77, .94, rand());
  }
  shimmer(0);
  return a.finish(shimmer);
}

function narendra(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, ivory, pane, gold, rail, palm, lantern } = a;
  const stone = m.sandstoneRed, trim = a.tint(stone, "#9b4e3d");
  const foil = a.arch(7);
  skyline(a);
  box(m.sandDesert, 0, -.5, 0, 39, 1, 31);
  box(m.marbleCream, 0, .067, 1, 15, .134, 13);
  box(stone, 0, 3.24, -4.65, 13, 6.27, .2);
  for (const s of sides) box(stone, 6.4 * s, 3.24, -1.81, .2, 6.27, 5.88);
  box(stone, 0, 3.24, 1.05, 13, 6.27, .16);
  box(stone, 0, 4.74, -1.73, 5.8, 3.06, 5.58);
  box(stone, 0, 1.62, -1.73, 5.8, 3.15, 5.58);
  for (let j = 0; j < 2; j++) {
    const y = .14 + j * 3.08;
    box(ivory, 0, y + 2.97, 2.12, 13.52, .27, 2.05);
    for (const s of sides) box(ivory, 4.83 * s, y + 2.97, -1.88, 3.86, .27, 6);
    box(trim, 0, y + 2.81, 3.05, 13.56, .12, .31);
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.86;
      part(foil, stone, x, y + 1.9, 2.75, 1.64, .91, .46);
      box(pane, x, y + 1.28, 1.17, 1.06, 2.26, .11);
      box(gold, x, y + 1.31, 1.25, .052, 2.29, .075);
      box(a.glow, x, y + 2.36, 2.36, .16, .27, .16);
      if (j) rail(trim, x, y, 2.93, 1.61, false, .68);
    }
    for (let i = -4; i < 4; i++) {
      const x = (i + .5) * 1.86;
      box(stone, x, y + 1.43, 2.75, .28, 2.86, .52);
      for (const t of [.21, 1.9]) box(trim, x, y + t, 2.75, .43, .23, .62);
    }
    for (const s of sides) for (let i = 0; i < 4; i++) {
      box(pane, 6.51 * s, y + 1.3, -3.88 + i * 1.32, .09, 1.85, .76);
      box(ivory, 6.66 * s, y + 2.29, -3.88 + i * 1.32, .5, .13, .98);
    }
  }
  for (const s of sides) {
    box(stone, s * 5.54, 1.76, 4.36, 2.07, 3.23, 3.87);
    box(ivory, s * 5.54, 3.4, 4.36, 2.44, .25, 4.22);
    box(pane, s * 5.54, 1.59, 6.33, 1.22, 2.45, .11);
    palm(s * 3.56, .13, 4.83, 4.45);
    box(m.foliageDeep, s * 3.51, .37, 4.92, 1.42, .5, 3.39);
    for (const z of [3.4, 5.2, 6.8]) lantern(s * 2.38, .13, z, .7);
    for (let i = 0; i < 5; i++) part(a.crown, m.foliagePalm, s * (2.86 + i * .48), 3.27 + a.rand() * .48, 3.15, .56, .55, .47);
    a.light(s * 1.86, 2.09, 2.42, 24);
  }
  box(m.velvetCrimson, 0, .146, 5.2, 2.64, .023, 4.45);
  const roof = 6.43;
  box(m.marbleCream, 0, roof - .085, -.91, 13.55, .17, 8.04);
  a.pool(0, roof + .045, .64, 6.18, 3.32);
  rail(a.wood, 0, roof, 3.03, 13.38);
  rail(a.wood, -6.68, roof, -.93, 7.81, true);
  for (const s of sides) {
    palm(s * 5.47, roof, -3.55, 2.36);
    for (const x of [3.91, 5.14]) {
      box(a.wood, s * x, roof + .19, 1, .85, .34, 2.13);
      box(m.linenIvory, s * x, roof + .42, 1, .83, .13, 2.08);
      box(m.velvetCrimson, s * x, roof + .57, .37, .76, .18, .53, 0, .26);
    }
    a.chair(s * 1.32, roof, -3.23, m.velvetCrimson, -s * PI / 2);
    box(ivory, s * 3.46, roof + .19, -3.37, 2.96, .38, 2.85);
  }
  part(a.lathe([[.36, 0], [.71, .42], [.68, .51], [.57, .49], [0, .29]]), trim, 0, roof, -3.23);
  part(a.orb, a.glow, 0, roof + .51, -3.23, .48, .2, .48);
  a.light(0, roof + .91, -3.23);
  a.light(3.55, roof + 1, .62);
  for (const s of sides) {
    box(m.sandstonePink, 1.205 * s, .026, 11, 2.41, .052, 8);
    box(a.lawn, s * 8.83, .03, 10.93, 12.7, .06, 6.8);
    box(a.lawn, s * 12, .03, .98, 6.3, .06, 12.78);
    for (let i = 0; i < 5; i++) {
      palm(s * (10.2 + i % 2 * 2.54), 0, -4.56 + i * 3.62, 4.93 - .59 * i);
      box(m.foliageDeep, s * (3.55 + i * 2.13), .37, 8.37, 2.14, .63, .87);
      lantern(s * 2.59, .04, 8.32 + i * 1.37, 1.14);
    }
    for (const y of [1.03, 2.34]) {
      box(ivory, s * 5.54, y, 6.42, 1.38, .09, .13);
      box(trim, s * 5.55, y, 6.48, .08, 1.32, .12);
    }
    for (const x of [5.52, 6.52]) box(stone, x * s, 7.25, -4.52, .31, 1.72, .31);
    box(ivory, s * 5.9, 8.15, -4.52, 1.72, .22, .67);
  }
  a.stairs(stone, 7.63, -3.57, 1.71, roof, 0, 11.02);
  for (let i = 0; i < 12; i++) box(ivory, 8.42, 6.61 - i * .535, -3.54 + i * .92, .1, .78, .12);
  a.beam(ivory, [8.42, 7, -3.54], [8.42, .58, 7.48], .12);
  box(stone, 7.63, roof / 2, -4.25, 1.71, roof, 1.36);
  return a.finish();
}

function glenburn(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, grid, ivory, pane, beam, rand, tree, crown } = a;
  himalaya(a);
  const green = a.tint(m.terracotta, "#276549", true);
  const peach = a.tint(ivory, "#f3cda9");
  const tea = a.tint(m.foliagePalm, "#629339", true), shade = a.tint(m.foliageDeep, "#38663c", true);
  const contour = (x: number, z: number) => 1.32 - .18 * Math.max(0, abs(x) - 5)
    - .24 * Math.max(0, abs(z) - 3) + .35 * cos(.36 * x + .23 * z);
  part(grid(42, 28, (u, v) => {
    const x = u * 46 - 23, z = v * 29 - 13;
    return [x, contour(x, z), z];
  }), a.lawn, 0, 0, 0);
  for (const s of sides) {
    for (let i = 0; i < 9; i++) {
      const hedge = grid(22, 6, (u, v) => {
        const x = s * (1.48 + 19 * u), z = 5.43 + i * 1.21 + .97 * sin(.55 * x + i * .27) + v * .9;
        return [x, contour(x, z) + .45 * sin(PI * v) + rand() * .06, z];
      });
      part(hedge, i % 2 ? tea : shade, 0, 0, 0);
    }
    for (let i = 0; i < 16; i++) tree(s * (8 + rand() * 10), -1.4, -9 + rand() * 12, 3.6 + rand() * 4.1);
  }
  box(m.graniteDark, 0, 1.17, 0, 13.9, 1.36, 7.72);
  box(ivory, 0, 1.94, 0, 14.16, .18, 7.89);
  box(peach, 0, 3.36, 0, 11.09, 2.7, 4.76);
  const fan = a.arch();
  for (const s of sides) {
    for (let i = -4; i <= 4; i++) {
      const x = i * 1.64;
      if (i || s < 0) {
        box(ivory, x, 3.39, 3.51 * s, .17, 2.76, .17);
        box(ivory, x, 2.33, 3.51 * s, .37, .68, .37);
        beam(ivory, [x, 4.31, 3.51 * s], [x + .55, 4.76, 3.51 * s], .085);
      }
      if (i < 4) {
        part(crown, m.foliageDeep, x + .81, 4.64, s * 3.69, 1.06, .28, .34);
        for (let j = 0; j < 3; j++) part(crown, j ? m.velvetCrimson : m.linenIvory, x + .32 + .39 * j, 4.46 - rand() * .33, s * 3.79, .13, .17, .14);
      }
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.51;
      box(pane, x, 3.13, s * 2.41, .98, 2.16, .088);
      part(fan, peach, x, 3.69, s * 2.48, 1.01, .57, .14);
      for (const dx of [-.51, 0, .51]) box(ivory, x + dx, 3.08, s * 2.5, .06, 2.09, .081);
      box(ivory, x, 3.69, s * 2.51, 1.08, .07, .072);
    }
    for (let i = -1; i <= 1; i++) {
      box(ivory, s * 6.56, 3.36, i * 1.74, .17, 2.7, .17);
      box(pane, s * 5.56, 3.19, i * 1.55, .09, 1.83, .93);
    }
    box(ivory, s * 4.72, 5.93, -.87, .65, 1.98, .73);
    box(m.marbleCream, s * 4.72, 6.99, -.87, .81, .17, .84);
    box(m.foliageDeep, 4.28 * s, 1.52, 4.22, 5.21, .74, .63);
    for (let i = 0; i < 19; i++) part(crown, i % 2 ? m.velvetCrimson : m.linenIvory,
      s * (1.88 + .26 * i), 1.93 + .19 * rand(), 4.26, .19, .19, .21);
    a.light(s * 3.3, 4.12, 2.83);
    a.lantern(1.35 * s, 1.67, 4.5);
  }
  hipRoof(a, green, 0, 4.77, 0, 14.56, 2.31, 8.24);
  for (let i = -12; i <= 12; i++) {
    const x = i * .54, t = Math.max(0, (abs(x) - 3.16) / 4.12);
    beam(green, [x, 7.08 - t * 2.31, 4.12 * t], [x, 4.77, 4.12], .045);
  }
  a.stairs(m.sandCoral, 0, 3.945, 2.43, 2.03, -1.22, 8.9);
  a.light(0, 3.2, -2.78);
  return a.finish();
}

// Open-front suite cutaways keep both diagonal cameras clear of the room envelope.
function room(a: Studio, floor: Mat, wall: Mat, terrace: Mat, frame: Mat, openX: number, roof = true) {
  const { m, box, rail } = a;
  box(floor, 0, -.105, -.15, 10.6, .21, 8.1);
  box(terrace, 0, -.115, -5.81, 10.6, .23, 3.22);
  for (const s of sides) {
    box(wall, s * 5.22, 1.93, -1.12, .16, 3.86, 6.16);
    rail(frame, s * 5.23, 0, -5.82, 3.14, true);
    const edge = openX + s * 1.17, outside = s * 5.22;
    const width = abs(outside - edge);
    const count = Math.ceil(width / 1.37);
    for (let i = 0; i < count; i++) {
      const x = edge + s * width * (i + .5) / count;
      box(m.glassClear, x, 1.79, -4.16, width / count, 3.58, .04);
      box(frame, x - s * width / count / 2, 1.83, -4.15, .096, 3.66, .15);
      box(frame, x, 2.85, -4.15, width / count, .065, .15);
    }
    box(frame, edge, 1.77, -4.13, .16, 3.54, .21);
  }
  box(frame, 0, 3.64, -4.15, 10.52, .31, .27);
  rail(frame, 0, 0, -7.34, 10.48);
  if (roof) box(wall, 0, 3.91, -.24, 10.6, .16, 7.95);
}

function curtains(a: Studio, mat: Mat, xs: number[], z = -3.96) {
  const fold = a.grid(24, 7, (u, v) => [(u - .5) * (.82 - .27 * sin(v * PI)), 3.55 * (1 - v) + .04,
    .083 * cos(u * tau * 6) + .11 * sin(v * PI)]);
  const cloth = a.tint(mat, "#" + mat.color.getHexString(), true);
  for (const x of xs) {
    a.part(fold, cloth, x, 0, z);
    a.box(a.gold, x, 1.43, z + .11, .57, .095, .19);
  }
}

function bath(a: Studio, x: number, z: number, marble: Mat) {
  const { T, box, part, lathe, orb, gold } = a;
  const tub = lathe([[0, .17], [.61, .17], [.78, .27], [.91, .57], [.97, .81], [1, .86],
    [.98, .92], [.9, .93], [.86, .87], [.73, .42], [.62, .35], [0, .35]], 32);
  part(tub, marble, x, 0, z, 1.25, 1, .72);
  a.water(x, .72, z, 1.005, .585, a.m.waterPool, new T.CircleGeometry(1, 32).rotateX(-PI / 2));
  for (const s of sides) for (const t of sides) part(orb, gold, x + .71 * s, .15, z + .37 * t, .105, .17, .105);
  box(gold, x + 1.25, .62, z, .06, 1.24, .06);
  box(gold, x + 1.11, 1.21, z, .33, .065, .065);
  box(gold, x + .97, 1.15, z, .064, .15, .064);
}

function bed(a: Studio, x: number, z: number, accent: Mat, posts = false) {
  const { m, box, part, wood, orb, gold, lathe } = a;
  box(wood, x, .32, z, 2.65, .42, 3.24);
  box(m.linenIvory, x, .68, z, 2.66, .35, 3.22);
  box(m.linenIvory, x, .83, z + .29, 2.72, .22, 2.72);
  box(accent, x, .965, z + 1.01, 2.76, .062, .72);
  for (const s of sides) {
    box(gold, x, 1, z + 1.01 + s * .29, 2.76, .018, .027);
    part(orb, m.linenIvory, x + .61 * s, 1.14, z - 1.12, .65, .23, .48, 0, .48);
    part(orb, accent, x + .49 * s, 1.18, z - .73, .43, .33, .24, 0, -.24);
    box(wood, x + 1.84 * s, .46, z - 1.15, .75, .85, .73);
    box(m.marbleCream, x + 1.84 * s, .91, z - 1.15, .79, .064, .77);
    for (const h of [.32, .64]) box(gold, x + 1.84 * s, h, z - .77, .21, .048, .05);
    a.lantern(x + 1.84 * s, .96, z - 1.15, .57);
  }
  if (!posts) return;
  const turned = lathe([[.086, 0], [.086, .69], [.112, .77], [.063, .97], [.06, 2.32], [.105, 2.43],
    [.074, 2.51], [.07, 2.83], [.12, 2.9], [.065, 3], [0, 3.08]], 10);
  for (const s of sides) {
    for (const t of sides) part(turned, wood, x + s * 1.31, 0, z + t * 1.6);
    box(wood, x, 2.82, z + s * 1.6, 2.69, .083, .083);
    box(wood, x + s * 1.31, 2.82, z, .083, .083, 3.2);
  }
}

function botanicals(a: Studio, frame: Mat, pot: Mat, flowers: Mat, x: number, y: number, z: number) {
  const { part, box, m, beam, crown, orb } = a;
  const vase = a.lathe([[.14, 0], [.18, .03], [.24, .25], [.18, .41], [.105, .46], [.12, .54], [.08, .54], [.08, .46]]);
  part(vase, pot, x, y, z);
  for (let i = 0; i < 7; i++) {
    const dx = .32 * sin(i * 2.4), dz = .24 * cos(i * 2.4), h = .9 + .22 * sin(i * 3.67);
    beam(m.foliageDeep, [x, y + .46, z], [x + dx, y + h, z + dz], .017);
    part(crown, m.foliagePalm, x + dx * .73, y + h - .13, z + dz * .73, .084, .17, .076, 0, 0, -dx * 3);
    for (let j = 0; j < 5; j++) {
      const theta = j * tau / 5;
      part(crown, flowers, x + dx + cos(theta) * .062, y + h + sin(theta) * .061, z + dz, .065, .057, .034, theta);
    }
    part(crown, a.gold, x + dx, y + h, z + dz + .026, .041, .041, .031);
  }
  // A triptych of pressed leaves on the west wall.
  for (let i = -1; i <= 1; i++) {
    const center = -1.31 + 1.47 * i;
    box(frame, -5.08, 2.13, center, .11, 1.62, 1.09);
    box(m.linenIvory, -5.01, 2.13, center, .035, 1.48, .95);
    beam(m.foliageDeep, [-4.975, 1.6, center - .11], [-4.975, 2.58, center + .13], .023);
    for (let j = 0; j < 6; j++) {
      const side = j % 2 ? 1 : -1;
      part(orb, j % 3 ? m.foliageDeep : m.foliagePalm, -4.958, 1.84 + j * .15,
        center - .08 + j * .034 + side * .114, .014, .18, .065, 0, side * .85);
    }
  }
}

function teaSet(a: Studio, x: number, z: number, seat: Mat) {
  const { m, part, post, gold, wood } = a;
  part(post, wood, x, .32, z, .12, .61, .12);
  part(post, wood, x, .61, z, .61, .07, .61);
  part(post, gold, x, .66, z, .43, .029, .43);
  for (const s of sides) {
    a.chair(x + 1.24 * s, 0, z, seat, -s * 1.93);
    part(post, m.marbleWhite, x + s * .23, .75, z, .092, .16, .092);
    part(post, wood, x + s * .23, .835, z, .075, .012, .075);
  }
}

function chandelier(a: Studio, x: number, z: number, y = 3.13) {
  const { part, post, gold, glow } = a;
  part(post, gold, x, y + .4, z, .043, .95, .043);
  for (let i = 0; i < 3; i++) {
    const r = .63 - i * .18;
    part(post, gold, x, y - i * .17, z, r + .05, .07, r + .05);
    for (let j = 0; j < 16; j++) part(post, glow, x + r * sin(j * PI / 8), y - .11 - .17 * i,
      z + r * cos(j * PI / 8), .048, .22, .048);
  }
  a.light(x, y - .66, z, 10);
}

function tentSuite(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, wood, gold, grid, tree, rand } = a;
  const teak = a.tint(m.teakWood, "#ae693c");
  teak.roughness = .36;
  room(a, teak, m.canvasCream, m.sandCoral, wood, -.1, false);
  const fly = a.tint(m.canvasCream, "#fff0cd", true);
  const panel = grid(30, 20, (u, v) => {
    const r = Math.max(abs(2 * u - 1), abs(2 * v - 1));
    return [(u - .5) * 10.7, 3.77 + 1.36 * (1 - r) ** 2 - .11 * abs(sin(PI * u * 10)) * sin(v * PI), (v - .5) * 8.1];
  });
  for (let i = 0; i < 3; i++) part(panel, fly, 0, i * .17, -.15, 1 - i * .09, 1, 1 - i * .09);
  const motif = new T.CircleGeometry(.036, 4).rotateX(PI / 2);
  for (let i = 0; i < panel.attributes.position.count; i += 2) {
    const p = panel.attributes.position;
    part(motif, gold, p.getX(i), p.getY(i) - .012, p.getZ(i) - .15);
  }
  for (const s of sides) {
    box(wood, s * 5.08, 3.58, -.15, .23, .29, 8.1);
    box(wood, s * 5.08, .31, -1.12, .2, .61, 6.16);
    for (let i = 0; i < 7; i++) box(gold, s * 5.12, 1.94, 1.74 - i * .94, .03, 3.44, .035);
  }
  box(m.canvasCream, -2.46, .024, -1.46, 4.15, .046, 4.24);
  for (const s of sides) box(wood, -2.46 + s * 1.89, .05, -1.46, .08, .009, 4.13);
  bed(a, -2.46, -1.71, m.canvasCream, true);
  const drape = grid(16, 9, (u, v) => {
    const r = .105 + v * v * .132 + .039 * cos(u * tau * 7);
    return [r * cos(tau * u), 2.79 - v * 2.72, r * sin(tau * u)];
  });
  for (const s of sides) for (const t of sides) part(drape, fly, -2.46 + s * 1.32, 0, -1.71 + t * 1.6);
  for (let i = 0; i < 15; i++) box(m.linenIvory, -3.68 + i * .175, .37, -.08, .075, .29, .069);
  bath(a, 1.8, -2.2, m.marbleWhite);
  botanicals(a, wood, m.marbleEmerald, m.velvetCrimson, 4.18, 0, -2.83);
  curtains(a, m.linenIvory, [-4.66, -1.57, 1.45, 4.63]);
  box(m.foliagePalm, 0, -.18, -9.9, 13, .27, 5);
  box(m.sandstoneGold, 0, .81, -12.31, 13, 1.79, .27);
  for (const s of sides) box(m.sandstoneGold, s * 6.35, .81, -9.85, .28, 1.79, 5.1);
  for (let i = 0; i < 13; i++) tree(i - 6, -.16, -10.8 - rand(), 2.8 + rand() * 3);
  teaSet(a, 2.88, 1.45, m.canvasCream);
  a.light(-4.29, 1.69, -2.63, 7);
  a.light(-.62, 1.71, -2.81, 7);
  a.light(2.87, 2.8, .6, 8);
  return a.finish();
}

function maharani(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, orb, grid, gold, ivory, beam } = a;
  const pink = a.tint(m.marbleWhite, "#e8b1a4"), teal = a.tint(m.marbleEmerald, "#a1dfdc");
  room(a, m.marbleWhite, ivory, m.sandstoneGold, m.sandstoneGold, 2.2);
  skyline(a, true);
  for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) {
    const x = .59 * i, z = .59 * j - .15;
    if ((i + j) % 2 === 0) part(a.plane, pink, x, .009, z, .82, 1, .82, PI / 4);
    else part(a.plane, gold, x, .011, z, .124, 1, .124, PI / 4);
  }
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 5.04 - i * .19, d = 3.82 - i * .19;
      box(i % 2 ? gold : m.marbleCream, s * x, 3.47 + i * .09, -.15, .21, .22, d * 2);
      box(i % 2 ? gold : m.marbleCream, 0, 3.47 + i * .09, s * d - .15, x * 2, .22, .21);
    }
    box(m.sandstoneGold, s * 4.91, 1.79, -6.88, .39, 3.58, .39);
    box(m.sandstoneGold, s * 4.91, 3.38, -5.52, .48, .32, 3.2);
  }
  box(m.sandstoneGold, 0, 3.52, -6.88, 10.21, .34, .51);
  const ochre = a.tint(ivory, "#e3b471");
  const alcove = grid(30, 1, (u, v) => [(u - .5) * 4.91, 3.68 * (1 - v), .62 * cos(tau * u)]);
  part(alcove, ochre, -2.02, 0, -3.37);
  // Two long-necked peacocks with a fan of enamel and gilt eyespots.
  for (const s of sides) {
    const x = -2.02 + s * .82;
    part(orb, teal, x, 1.84, -3.05, .41, .6, .075, 0, 0, -.46 * s);
    const neck = new T.CatmullRomCurve3([
      new T.Vector3(x, 1.9, -3.02), new T.Vector3(x - s * .32, 2.33, -3.04),
      new T.Vector3(x - s * .18, 2.78, -3.05), new T.Vector3(x - s * .34, 3.02, -3.05),
    ]);
    part(new T.TubeGeometry(neck, 14, .086, 7), teal, 0, 0, 0);
    part(orb, teal, x - s * .34, 3.03, -3.05, .16, .125, .094);
    part(orb, gold, x - s * .52, 3, -3.05, .11, .048, .048);
    for (let i = 0; i < 8; i++) {
      const t = i * .28 - 1;
      const px = x + s * (.85 + .39 * sin(t)), py = 2.19 + t * .99;
      beam(gold, [x, 1.74, -2.92], [px, py, -2.92], .036);
      part(orb, teal, px, py, -2.92, .14, .195, .037, 0, 0, s * .43);
      part(orb, gold, px, py, -2.88, .073, .095, .021);
    }
  }
  bed(a, -2.03, -.94, teal);
  bath(a, 3.12, .38, pink);
  botanicals(a, gold, teal, m.velvetCrimson, 4.43, 0, -2.78);
  curtains(a, a.wood, [.65, 3.75]);
  teaSet(a, -1.72, -5.73, m.velvetCrimson);
  chandelier(a, .35, .06);
  a.light(-3.79, 1.7, -1.98, 7);
  a.light(3.31, 2.33, -5.25, 9);
  return a.finish();
}

function lotus(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, beam, wood, rand, tree } = a;
  const lagoon = a.tint(m.velvetCrimson, "#286572"), slate = a.tint(m.linenIvory, "#626776");
  room(a, m.cedarWood, m.teakWood, m.teakWood, wood, .17, false);
  hills(a, true);
  for (const s of sides) {
    beam(m.cedarWood, [s * 5.41, 3.72, -.12], [0, 5.83, -.12], 8.16, .15);
    box(wood, s * 5.1, 3.68, -.12, .26, .28, 8.19);
    for (let i = 0; i < 7; i++) beam(wood, [s * 5.18, 3.64, -4.1 + 1.31 * i], [0, 5.68, -4.1 + 1.31 * i], .14, .17);
    for (const z of [-4.18, -7.12]) box(wood, s * 4.85, -3.05, z, .32, 6, .32);
    beam(wood, [s * 4.85, -3.15, -4.18], [s * 4.85, -.25, -7.12], .24);
  }
  for (const z of [-4.09, -.17, 3.76]) {
    box(wood, 0, 3.75, z, 10.6, .18, .18);
    box(wood, 0, 4.71, z, .15, 1.94, .15);
  }
  box(wood, 0, 5.69, -.17, .21, .26, 8.11);
  for (let i = 0; i < 57; i++) tree(rand() * 29 - 14.5, -6.14, -8.98 - rand() * 8, 4.5 + rand() * 3.8);
  box(m.foliageDeep, 0, -6.31, -8.4, 33, .42, 19);
  curtains(a, slate, [-4.72, -1.45, 1.69, 4.73]);
  box(slate, -2.14, .024, -.66, 4.19, .045, 4.57);
  bed(a, -2.32, -1.16, lagoon);
  box(wood, 3.95, .6, -1.83, 2.14, 1.21, .8);
  box(m.cedarWood, 3.95, 1.24, -1.83, 2.21, .12, .9);
  a.chair(3.91, 0, -.59, slate, PI);
  botanicals(a, wood, lagoon, m.linenIvory, 4.47, 1.3, -1.79);
  for (const s of sides) {
    part(a.orb, lagoon, -2.14 + .57 * s, 1.33, -2.26, .61, .54, .21, 0, -.25);
    box(wood, -2.14 + s * 1.04, .28, 1.09, .08, .56, .66);
  }
  box(slate, -2.14, .56, 1.09, 2.5, .23, .77);
  box(lagoon, -2.71, .69, 1.09, .57, .064, .78);
  for (let i = 0; i < 6; i++) box(wood, 5.11, 1.95, -3.74 + i * 1.05, .12, 3.64, .09);
  teaSet(a, 2.76, -5.89, lagoon);
  const shade = a.lathe([[0, 0], [.39, 0], [.39, .11], [.22, .29], [.13, .31], [.11, .43], [0, .43]]);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.23, h = 3.05 + abs(i) * .18;
    box(wood, x, (3.75 + h) / 2, -.17, .035, 3.75 - h, .035);
    part(shade, slate, x, h, -.17);
    part(a.orb, a.glow, x, h, -.17, .25, .083, .25);
    a.light(x, h - .17, -.17, 6);
  }
  return a.finish();
}

function regimental(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { part, box, gold, wood, ivory, post } = a;
  const red = m.velvetCrimson;
  const olive = a.tint(m.canvasCream, "#7c813d");
  const sand = a.tint(m.marbleCream, "#c99368");
  room(a, m.marbleCream, ivory, m.sandstoneRed, m.sandstoneRed, 2);
  skyline(a);
  for (const s of sides) {
    const tile = a.grid(1, 1, (u, v) => [u * .47, 0, v * .29 + s * (u - .5) * .31]);
    for (let i = -5; i <= 4; i++) for (let j = -6; j <= 6; j++) {
      part(tile, sand, i * .94 + (s > 0 ? 0 : .47), .009, j * .58 - .26);
    }
    a.palm(s * 4.9, -.24, -6.75, 3.24);
    for (let j = 0; j < 3; j++) {
      box(j === 1 ? gold : m.marbleCream, s * (5.01 - j * .18), 3.43 + j * .13, -.16, .24, .17, 7.94);
      box(j === 1 ? gold : m.marbleCream, 0, 3.43 + j * .13, s * (3.74 - j * .18) - .16, 10.1 - .36 * j, .17, .24);
    }
  }
  part(a.arch(7), m.sandstoneRed, 2, 2.19, -4.07, 2.37, 1.33, .49);
  box(m.sandstoneRed, 0, 3.34, -5.38, 10.6, .23, 2.4);
  box(ivory, -2.12, 1.79, -3.71, 5.81, 3.57, .34);
  const curve = (u: number) => 1.97 + .33 * cos(u * tau * 2);
  part(a.grid(40, 1, (u, v) => [3.35 * (u - .5), curve(u) * (1 - v), 0]), red, -2, 0, -2.94);
  const piping = new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) =>
    new T.Vector3(3.35 * (i / 40 - .5), curve(i / 40), .02)));
  part(new T.TubeGeometry(piping, 48, .051, 7), gold, -2, 0, -2.94);
  box(red, -2, .024, -.95, 4.52, .035, 4.81);
  bed(a, -2, -1.29, olive);
  for (const s of sides) {
    box(red, -2 + s * .68, .53, .94, 1.31, .2, .72);
    for (const t of sides) box(gold, -2 + s * .98, .24, .94 + t * .28, .063, .47, .063);
  }
  const silk = a.lathe([[.32, 0], [.22, .46], [0, .46]]);
  for (const x of [-4.43, .31, 4.47]) {
    const z = x > 4 ? -.29 : -2.61;
    part(post, gold, x, .05, z, .246, .1, .246);
    part(post, gold, x, 1, z, .032, 1.98, .032);
    part(silk, a.glow, x, 1.65, z);
    a.light(x, 1.79, z, 8);
  }
  box(wood, 4.49, .71, -1.81, .84, 1.15, 2.16);
  box(gold, 4.49, 1.31, -1.81, .91, .07, 2.22);
  for (const z of [-2.78, -1.82, -.86]) box(gold, 4.05, .72, z, .05, 1.12, .049);
  botanicals(a, gold, ivory, red, 4.46, 1.35, -1.74);
  for (const s of sides) {
    const x = -2 + 1.02 * s;
    for (let i = 0; i < 5; i++) {
      const z = -.51 + i * .244;
      part(a.orb, gold, x, .957, z, .064, .024, .064);
    }
    for (let i = 0; i < 9; i++) {
      const angle = tau * i / 9;
      part(a.orb, i % 2 ? gold : red, -2 + s * .49 + .148 * cos(angle), 1.18 + .148 * sin(angle),
        -1.79, .047, .048, .029);
    }
  }
  part(post, gold, 5.06, 2.51, -1.68, .76, .095, .76, 0, 0, PI / 2);
  part(post, m.marbleEmerald, 5, 2.51, -1.68, .67, .026, .67, 0, 0, PI / 2);
  for (let i = 0; i < 24; i++) {
    const t = i * tau / 24;
    box(gold, 4.98, 2.51 + .56 * cos(t), -1.68 + .56 * sin(t), .06, .18, .043, 0, t);
  }
  teaSet(a, 2.68, 1.36, red);
  teaSet(a, -2, -5.76, olive);
  return a.finish();
}

function kanchenjunga(T: Engine, m: MaterialLibrary) {
  const a = studio(T, m);
  const { box, part, wood, ivory, orb, post, gold } = a;
  const green = a.tint(m.velvetCrimson, "#215345");
  room(a, a.tint(m.teakWood, "#71432e"), ivory, m.teakWood, wood, -.15);
  himalaya(a);
  for (const s of sides) {
    box(wood, s * 5.03, .22, -1.12, .19, .44, 6.18);
    box(m.teakWood, s * 6.47, -.13, -1.69, 2.34, .26, 11.45);
    a.rail(wood, s * 7.55, 0, -1.65, 11.37, true);
    box(ivory, s * 6.42, 3.48, -1.69, 2.65, .2, 11.45);
    for (let i = 0; i < 6; i++) box(ivory, s * 7.47, 1.72, 3.71 - i * 2.17, .14, 3.44, .14);
    for (let i = 0; i < 4; i++) {
      const x = s * (i * 1.81 + .89);
      box(m.glassClear, x, 1.83, -7.35, 1.8, 3.09, .046);
      box(ivory, x + s * .89, 1.71, -7.35, .095, 3.44, .095);
    }
  }
  box(ivory, 0, 3.47, -5.73, 10.6, .21, 3.37);
  for (let i = -6; i <= 6; i++) box(wood, i * .86, 3.27, -5.73, .075, .14, 3.37);
  box(green, -2.37, .022, -.61, 4.2, .04, 4.59);
  for (let i = 0; i < 14; i++) box(m.linenIvory, -2.37, .044, -2.77 + .32 * i, 4.18, .006, .028);
  bed(a, -2.37, -1.17, green, true);
  for (let i = -5; i <= 5; i++) part(post, wood, -2.37 + .22 * i, .77, .43, .042, .66, .042);
  box(wood, -2.37, 1.11, .43, 2.61, .105, .11);
  curtains(a, m.linenIvory, [-4.73, -1.79, 1.43, 4.73]);
  bath(a, 3.38, 1.01, m.marbleWhite);
  botanicals(a, wood, m.marbleCream, m.velvetCrimson, 3.92, 1.88, -2.71);
  teaSet(a, -2.74, -5.75, green);
  const stone = a.tint(m.graniteDark, "#97837a");
  box(stone, 2.76, 1.86, -3.5, 3.1, 3.72, .8);
  box(m.graniteDark, 2.76, .11, -2.7, 3.29, .22, 1.32);
  for (const s of sides) for (let i = 0; i < 5; i++)
    box(stone, 2.76 + s * 1.15, .33 + i * .31, -2.73, .61, .293, .79);
  box(wood, 2.76, 1.77, -2.81, 3.27, .21, 1.06);
  box(gold, 2.76, 2.66, -3.01, 1.84, 1.19, .15);
  box(green, 2.76, 2.66, -2.91, 1.67, 1.02, .09);
  part(orb, m.canvasCream, 2.76, 2.66, -2.83, .42, .42, .046);
  for (const s of sides) box(wood, 2.76, .34, -2.58 + s * .19, 1.47, .18, .18, s * .18);
  const fire = new T.Group();
  fire.position.set(2.76, .39, -2.67);
  const tongue = new T.ConeGeometry(1, 1, 8).translate(0, .5, 0);
  for (let i = 0; i < 9; i++) {
    const flame = new T.Mesh(tongue, a.glow);
    flame.position.set((i - 4) * .135, 0, .115 * sin(i * 4));
    flame.rotation.z = .22 * sin(i);
    flame.scale.set(.128, .48, .14);
    fire.add(flame);
  }
  a.group.add(fire);
  const ember = a.light(2.76, .75, -2.19, 6);
  a.light(-4.13, 1.7, -2.22, 8);
  a.light(-.47, 1.7, -2.22, 8);
  a.light(-2.74, 2.81, -5.75, 7);
  return a.finish((t, _, night) => {
    const flicker = sin(9 * t) + .5 * sin(19 * t);
    ember.intensity = (1.5 + 5 * night) * (1 + .14 * flicker);
    fire.children.forEach((flame, i) => flame.scale.set(.128, .48 + .18 * cos(i * 3 + t * 10) + .12 * flicker, .14));
  });
}

export const NEW_ICONS_C_BUILDERS: PropertySceneBuilder[] = [
  { id: "oberoi-vanyavilas", buildEstate: vanyavilas, buildSuite: tentSuite },
  { id: "umaid-bhawan-palace", buildEstate: umaid, buildSuite: maharani },
  { id: "tamara-coorg", buildEstate: coorg, buildSuite: lotus },
  { id: "narendra-bhawan", buildEstate: narendra, buildSuite: regimental },
  { id: "glenburn-tea-estate", buildEstate: glenburn, buildSuite: kanchenjunga },
];
