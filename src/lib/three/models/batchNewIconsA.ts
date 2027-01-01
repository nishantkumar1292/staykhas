import type * as THREE from "three";
import type { BuiltSceneResult, MaterialLibrary, PropertySceneBuilder } from "../types";

type Engine = typeof THREE;
type Mat = THREE.MeshStandardMaterial;
type XYZ = [number, number, number];
const { PI, sin, cos } = Math;
const sides = [-1, 1];

function workshop(T: Engine, m: MaterialLibrary) {
  const group = new T.Group();
  const nightLights: THREE.PointLight[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const nightEmissiveMaterials = [m.lanternGlow];
  const tint = (base: Mat, color: string) => {
    const mat = base.clone();
    mat.color.set(color);
    return mat;
  };
  const bronze = tint(m.brassGold, "#665044");
  const pane = tint(m.lanternGlow, "#514137");
  pane.emissive.set("#ef9a4e");

  const grass = tint(m.foliagePalm, "#7f984e");
  const ink = tint(m.graniteDark, "#32353e");
  const wood = tint(m.teakWood, "#693820");
  const cube = new T.BoxGeometry();
  const flat = new T.PlaneGeometry().rotateX(-PI / 2);
  const oval = new T.SphereGeometry(1, 10, 6);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 10);
  const taper = new T.CylinderGeometry(.62, 1, 1, 7);
  const cone = new T.ConeGeometry(1, 1, 9);

  // Keep animated objects and shader surfaces independent of the static instances.
  const batches = new Map<string, { geo: THREE.BufferGeometry; mat: Mat; poses: THREE.Matrix4[] }>();
  const pose = new T.Object3D();
  function part(geo: THREE.BufferGeometry, mat: Mat, x: number, y: number, z: number,
    w = 1, h = 1, d = 1, yaw = 0, pitch = 0, roll = 0) {
    const key = geo.id + "/" + mat.uuid;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geo, mat, poses: [] };
      batches.set(key, batch);
    }
    pose.position.set(x, y, z);
    pose.rotation.set(pitch, yaw, roll, "YXZ");
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    batch.poses.push(pose.matrix.clone());
  }
  function finish(update?: BuiltSceneResult["update"]): BuiltSceneResult {
    for (const { geo, mat, poses } of batches.values()) {
      if (mat === pane && !nightEmissiveMaterials.includes(pane)) nightEmissiveMaterials.push(pane);
      const mesh = new T.InstancedMesh(geo, mat, poses.length);
      poses.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = !mat.transparent && !nightEmissiveMaterials.includes(mat) && geo !== flat;
      mesh.receiveShadow = !nightEmissiveMaterials.includes(mat);
      group.add(mesh);
    }
    batches.clear();
    return { group, nightLights, nightEmissiveMaterials, waterMeshes, update };
  }
  function box(mat: Mat, x: number, y: number, z: number, width: number, height: number, depth: number,
    yaw = 0, pitch = 0, roll = 0) {
    part(cube, mat, x, y, z, width, height, depth, yaw, pitch, roll);
  }
  function round(mat: Mat, x: number, y: number, z: number, r: number, h: number) {
    part(cylinder, mat, x, y, z, r, h, r);
  }
  function light(x: number, y: number, z: number, power = 18) {
    const lamp = new T.PointLight(0xffae58, power, 10);
    lamp.position.set(x, y, z);
    nightLights.push(lamp);
    group.add(lamp);
    return lamp;
  }
  function water(x: number, y: number, z: number, w: number, d: number, mat: Mat = m.waterPool) {
    const mesh = new T.Mesh(flat, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, 1, d);
    mesh.receiveShadow = true;
    group.add(mesh);
    waterMeshes.push(mesh);
  }
  function pool(x: number, y: number, z: number, w: number, d: number, rim: Mat, mat?: Mat) {
    box(m.marbleEmerald, x, y - .2, z, w, .22, d);
    for (const s of sides) {
      box(rim, x + s * (w / 2 + .09), y, z, .18, .19, d);
      box(rim, x, y, z + s * (d / 2 + .09), w + .36, .19, .18);
    }
    water(x, y, z, w, d, mat);
  }
  function lathe(profile: number[][], n = 14) {
    return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), n);
  }
  function surface(nx: number, ny: number, vertex: (u: number, v: number) => XYZ) {
    const geo = new T.PlaneGeometry(1, 1, nx, ny);
    const pos = geo.attributes.position;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      pos.setXYZ(j * (nx + 1) + i, ...vertex(i / nx, j / ny));
    }
    geo.computeVertexNormals();
    return geo;
  }
  function frustum(top: number, depth = top) {
    const geo = new T.BoxGeometry();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) {
      pos.setXYZ(i, pos.getX(i) * top, .5, pos.getZ(i) * depth);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const bevel = frustum(.96, .91);
  const roof = frustum(.55, .015);
  function cornice(mat: Mat, x: number, y: number, z: number, w: number, d: number, h = .2) {
    part(bevel, mat, x, y, z, w, h, d, 0, PI);
    box(mat, x, y + h * .66, z, w + .08, h * .34, d + .08);
  }
  function archShape(lobes: number, steps: number) {
    const shape = new T.Shape();
    shape.moveTo(-.5, 0);
    for (let i = 1; i <= lobes; i++) {
      const a = PI * i / lobes, b = a - PI / (2 * lobes);
      const rise = (t: number) => sin(t) * (1 - .17 * Math.abs(cos(t)));
      shape.quadraticCurveTo(-.55 * cos(b), 1.1 * rise(b), -.5 * cos(a), rise(a));
    }
    shape.lineTo(.5, 1.16);
    shape.lineTo(-.5, 1.16);
    shape.closePath();
    return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: steps }).translate(0, 0, -.5);
  }
  const arch = archShape(7, 3);
  function arcade(mat: Mat, x: number, y: number, z: number, n: number, span: number, h: number, depth = .32) {
    const r = span * .064;
    for (let i = 0; i <= n; i++) {
      const cx = x + (i - n / 2) * span;
      box(mat, cx, y + h * .31, z, r * 1.55, h * .62, depth);
      for (const t of [.06, .59]) box(mat, cx, y + h * t, z, r * 2.5, h * .085, depth + .09);
      if (i < n) part(arch, mat, cx + span / 2, y + h * .62, z, span, h * .33, depth);
    }
  }
  function rail(x: number, y: number, z: number, width: number, h: number, mat = bronze) {
    const n = Math.ceil(width / .25);
    for (let i = 0; i <= n; i++) box(mat, x + width * (i / n - .5), y + h / 2, z, .032, h, .032);
    for (const t of [.16, 1]) box(mat, x, y + t * h, z, width + .06, .043, .06);
  }
  function lantern(x: number, y: number, z: number, size = 1) {
    box(bronze, x, y + .19 * size, z, .17 * size, .38 * size, .17 * size);
    box(m.lanternGlow, x, y + .46 * size, z, .21 * size, .26 * size, .21 * size);
    part(bevel, m.brassGold, x, y + .62 * size, z, .27 * size, .08 * size, .27 * size);
  }

  // A continuous ridge falls away below the retaining walls and tree line.
  function ridge(y: number, snowy = false) {
    const geo = surface(36, 18, (u, v) => {
      const x = u * 38 - 19, z = v * 30 - 15;
      const r = Math.hypot(x / 11, z / 8);
      return [x, y - .36 - 9 * Math.max(0, r - .68) ** 1.6 +
        .16 * sin(2 * x + z) + .17 * cos(z * 2), z];
    });
    part(geo, snowy ? m.foliagePine : grass, 0, 0, 0);
  }
  function hills(snowy: boolean) {
    part(flat, tint(m.foliageDeep, "#607d79"), 0, -11.4, 0, 120, 1, 120);
    for (let i = 0; i < 2; i++) {
      const geo = surface(76, 7, (u, v) => {
        const a = (u - .5) * PI * 2;
        const r = 40 + 16 * i - v * 18;
        const peak = 6 + 5 * i + 2.4 * sin(a * 6 + i) + 1.7 * cos(a * 13) + sin(a * 31);
        return [sin(a) * r, peak - v * (peak + 12) + sin(20 * a + 3 * v) * v, -cos(a) * r];
      });
      part(geo, tint(m.foliageDeep, i ? snowy ? "#b0bdc3" : "#839996" : "#526e6c"), 0, 0, 0);
    }
  }
  const crown = new T.SphereGeometry(1, 7, 5);
  function tree(x: number, y: number, z: number, h: number, pine = false) {
    part(taper, wood, x, y + h * .32, z, h * .04, h * .64, h * .04);
    for (let i = 0; i < 3; i++) {
      const r = h * (pine ? .23 - i * .041 : .29 - i * .032);
      const a = x + i * 2.1;
      if (pine) {
        part(cone, i === 1 ? m.foliageDeep : m.foliagePine, x, y + h * (.45 + i * .18), z, r, h * .43, r, a);
      } else {
        part(crown, i ? m.foliagePalm : m.foliageDeep, x + r * .59 * cos(a), y + h * (.57 + i * .11),
          z + r * .55 * sin(a), r, h * .25, r, a, .2, .3);
      }
    }
    if (pine) part(cone, m.snowBright, x, y + h * .942, z, .059 * h, .175 * h, .059 * h);
  }
  const leaf = surface(2, 6, (u, v) => [(u - .5) * .28 * sin(PI * v), .22 * sin(PI * v) - .19 * v ** 2 - .12 * Math.abs(u - .5), v]);
  const palmLeaf = m.foliagePalm.clone();
  palmLeaf.side = T.DoubleSide;
  function palm(x: number, y: number, z: number, h: number) {
    part(taper, m.cedarWood, x, y + h / 2, z, h * .037, h, h * .037);
    for (let i = 0; i < 9; i++) {
      const r = h * (.42 + .06 * sin(i));
      part(leaf, palmLeaf, x, y + h, z, r, r, r, i * 2.4, i % 2 ? -.33 : .1);
    }
  }
  function lounger(x: number, y: number, z: number, size = 1) {
    box(wood, x, y + .13 * size, z, .78 * size, .18 * size, 1.9 * size);
    box(m.linenIvory, x, y + .26 * size, z - .32 * size, .74 * size, .13 * size, 1.27 * size);
    box(m.linenIvory, x, y + .445 * size, z + .57 * size, .74 * size, .14 * size, .72 * size, 0, -.61);
  }
  return { group, nightEmissiveMaterials, part, box, round, light, water, pool, lathe,
    surface, frustum, cornice, archShape, arcade, rail, lantern, ridge, hills, tree, palm, lounger,
    finish, tint, flat, oval, cone, taper, roof, pane, grass, ink, wood };
}

function udaivilas(T: Engine, m: MaterialLibrary) {
  const { group, part, box, round, light, water, pool, lathe, cornice, arcade, rail, lantern,
    palm, lounger, finish, tint, oval, grass, pane, ink, wood, surface, tree } = workshop(T, m);
  const stone = m.sandstoneGold, marble = m.marbleCream;
  const onion = lathe([[.82, 0], [.84, .1], [.95, .23], [1, .48], [.95, .73],
    [.82, .94], [.58, 1.13], [.25, 1.26], [.11, 1.36], [0, 1.4]], 20);
  const lotus = lathe([[.21, 0], [.21, .07], [.085, .11], [.145, .2], [.06, .29], [0, .65]], 10);
  function dome(x: number, y: number, z: number, r: number) {
    round(marble, x, y + r * .11, z, r * .91, r * .22);
    part(onion, stone, x, y + r * .2, z, r, r, r);
    part(lotus, m.brassGold, x, y + r * 1.55, z, r, r, r);
  }
  water(0, -.17, 0, 138, 130, m.waterLake);
  const aravalli = surface(92, 6, (u, v) => {
    const a = 2 * PI * u, r = 57 - v * 25;
    return [r * cos(a), (1 - v) * (5 + 2 * sin(6 * a) + 1.6 * cos(15 * a)) - .5, r * sin(a)];
  });
  part(aravalli, tint(grass, "#61775b"), 0, 0, 0);
  for (let i = -6; i <= 6; i++) tree(i * 1.36, .39, -7.47, 2.92 + .83 * cos(i * 7));
  box(stone, 0, -.05, -1, 20, .8, 16);
  box(grass, 0, .38, -1, 19.6, .08, 15.6);
  box(marble, 0, .51, -.75, 13.7, .18, 8.2);
  box(stone, 0, 2.39, -3.5, 12.7, 3.6, 4);
  for (const s of sides) box(stone, s * 6.45, 1.5, -1.47, 1.33, 1.92, 8.06);
  for (const y of [.6, 2.45]) {
    box(pane, 0, y + .72, -1.48, 12.3, 1.44, .08);
    arcade(marble, 0, y, -.87, 9, 1.4, 1.66);
    cornice(stone, 0, y + 1.72, -3.12, 13.3, 5.14);
  }
  box(stone, 0, 4.72, -2.9, 4, 1, 3.6);
  cornice(marble, 0, 5.24, -2.9, 4.35, 3.9);
  dome(0, 5.35, -2.9, 1.73);
  for (const s of sides) {
    dome(s * 3.45, 4.37, -3.15, .85);
    for (const z of [-1.27, 2.43]) {
      const x = s * 6.08, y = z < 0 ? 4.33 : 2.55;
      box(stone, x, (y + .6) / 2, z - .65, 2.1, y - .6, 2.1);
      cornice(marble, x, y, z - .65, 2.45, 2.45);
      for (const a of sides) arcade(stone, x, y + .1, z - .65 + a * .61, 1, 1.34, 1.36);
      cornice(marble, x, y + 1.51, z - .65, 1.86, 1.86, .14);
      dome(x, y + 1.59, z - .65, .76);
    }
    box(pane, s * 5.96, 1.38, 2.88, 1.78, 1.49, .12);
    arcade(marble, s * 6.05, .6, 3.08, 2, 1.02, 1.8);
    water(s * 7.35, .51, .28, 1.05, 6.64);
    box(marble, s * 7.98, .48, .28, .21, .2, 6.64);
    for (let i = 0; i < 4; i++) {
      const x = s * (2.7 + i * .8);
      lounger(x, .61, 1.4, .76);
      part(oval, m.velvetCrimson, s * (4.92 + i * .5), 2.61, 2.99, .38, .17, .31);
      part(oval, m.foliageDeep, s * 8.54, 1.46, i * 2.4 - 3.6, .33, 1.17, .33);
    }
    for (let j = 0; j < 6; j++) {
      const z = -4.84 + j * 1.34;
      box(wood, s * 7.14, 1.59, z, .12, 1.32, .84);
      box(pane, s * 7.21, 1.59, z, .04, 1.14, .69);
      box(marble, s * 7.19, 2.26, z, .34, .13, .96);
    }
    for (const z of [-6, -.94, 5.56]) palm(s * 9.15, .4, z, 3.6 + .13 * z);
    for (const x of [2.6, 5.9]) {
      box(marble, s * x, .49, 3.68, 1.9, .24, .85);
      lantern(s * x, .61, 3.82);
    }
    rail(s * 4.85, .54, 6.73, 7.4, .38);
    light(s * 4, 2.25, 3.52);
  }
  water(0, .51, 4.4, 15.75, 1.6);
  box(marble, 0, .47, 5.32, 16.2, .18, .24);
  pool(0, .65, 1.52, 2.82, 3.16, m.marbleWhite);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 11; j++) {
    if (i >= 3 && i < 11 && j > 0 && j < 10) continue;
    const tier = Math.min(i, 13 - i);
    box((i + j) % 2 ? ink : m.marbleWhite, (i - 6.5) * .35, .68, 1.52 + (j - 5) * .35,
      .35, .17 + .055 * Math.max(0, 2 - tier), .35);
  }
  box(marble, 0, .21, 8.45, 1.87, .48, 3.9);
  box(stone, 0, .06, 10.13, 3.72, .71, 2.88);
  for (const z of [9.13, 11.13]) arcade(marble, 0, .41, z, 2, 1.52, 1.84);
  cornice(marble, 0, 2.29, 10.13, 3.62, 2.7);
  dome(0, 2.44, 10.13, 1.02);
  light(0, 1.87, 10.13, 10);

  const launch = new T.Group();
  group.add(launch);
  function boatPart(geo: THREE.BufferGeometry, mat: Mat, y: number, w: number, h: number, d: number) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.y = y;
    mesh.scale.set(w, h, d);
    launch.add(mesh);
  }
  boatPart(oval, wood, 0, .59, .31, 1.72);
  boatPart(oval, m.cedarWood, .17, .56, .14, 1.54);
  boatPart(new T.BoxGeometry(), m.canvasCream, .98, 1.02, .095, 1.87);
  for (const x of sides) for (const z of sides) {
    const rod = new T.Mesh(new T.CylinderGeometry(.024, .024, .72, 6), m.brassGold);
    rod.position.set(.43 * x, .61, .83 * z);
    launch.add(rod);
  }
  const motor = new T.Mesh(new T.BoxGeometry(.36, .53, .41), tint(ink, "#272626"));
  motor.position.z = 1.63;
  launch.add(motor);
  launch.position.set(2.71, -.07, 10.61);
  return finish(t => {
    launch.position.y = -.07 + .058 * sin(t * 1.6);
    launch.rotation.set(.029 * cos(1.6 * t), -.16, .04 * sin(t * 1.1));
  });
}

function wildflower(T: Engine, m: MaterialLibrary) {
  const { group, part, box, round, pool, light, ridge, hills, tree, tint, cone, roof, wood, ink,
    pane, cornice, rail, lantern, lounger, finish } = workshop(T, m);
  const stone = tint(m.sandstoneGold, "#b5a48d");
  const slate = tint(m.terracotta, "#494854");
  const blue = tint(m.waterPool, "#1966ae");
  ridge(1.85, true);
  hills(true);
  box(stone, 0, .99, -.76, 14.4, 1.96, 8.1);
  box(m.marbleCream, 0, 1.9, 3.7, 13.55, .28, 2.48);
  box(m.plasterIvory, -1.78, 4.19, -.81, 8.78, 4.42, 4.25);
  box(m.plasterIvory, 3.67, 4.19, .89, 2.12, 4.42, .85);
  box(m.plasterIvory, 3.67, 5.87, -1.24, 2.12, 1.06, 3.41);
  for (let j = 0; j < 3; j++) {
    const y = 2.71 + j * 1.42;
    for (let i = 0; i < 7; i++) {
      const x = -5.45 + i * 1.23;
      box(wood, x, y, -2.98, .92, 1.13, .14);
      box(pane, x, y, -3.07, .77, .98, .05);
      box(wood, x, y, -3.12, .053, 1, .06);
      box(wood, x, y + .22, -3.12, .81, .055, .06);
    }
    for (let i = 0; i < 3; i++) {
      const z = -2.12 + i * 1.29;
      box(wood, -6.18, y, z, .13, 1.15, .88);
      box(pane, -6.26, y, z, .08, 1, .73);
      box(wood, -6.32, y, z, .05, 1, .065);
    }
    box(stone, -1.79, y + .61, -2.99, 8.83, .12, .18);
  }
  part(roof, slate, -.72, 7.45, -.81, 11.64, 2.31, 4.94);
  for (let row = 0; row < 3; row++) {
    const y = 2.76 + 1.41 * row;
    box(wood, -.72, y + .63, 1.37, 10.95, .112, .18);
    for (let i = 0; i < 9; i++) {
      const x = -5.52 + 1.2 * i;
      box(wood, x, y, 1.36, .89, 1.2, .17);
      box(pane, x, y, 1.46, .7, .99, .045);
      box(wood, x, y, 1.51, .052, 1.1, .065);
      box(wood, x, y + .2, 1.51, .78, .055, .065);
    }
  }
  for (const x of [-4.83, -.6, .62, 1.84]) {
    box(m.plasterIvory, x, 6.88, 1.14, .79, .85, .97);
    box(pane, x, 6.9, 1.64, .48, .59, .05);
    for (const s of sides) box(slate, x + s * .24, 7.43, 1.19, .79, .1, 1.21, 0, 0, -s * .82);
  }
  for (const s of sides) {
    const x = s * 3.2 - .44;
    const top = s > 0 ? 7.95 : 7.52;
    round(stone, x, (top + 2) / 2, 1.61, 1.28, top - 2);
    part(cone, slate, x, top + 1.37, 1.61, 1.73, 2.88, 1.73);
    round(m.brassGold, x, top + 2.94, 1.61, .038, .51);
    for (let i = -2; i <= 2; i++) {
      const a = i * PI / 5;
      for (let j = 0; j < 3; j++) {
        const y = 3.06 + j * 1.7;
        box(wood, x + 1.26 * sin(a), y, 1.61 + 1.26 * cos(a), .76, 1.74, .13, a);
        box(pane, x + 1.34 * sin(a), y, 1.61 + 1.34 * cos(a), .61, 1.41, .05, a);
        box(wood, x + 1.38 * sin(a), y + .26, 1.61 + 1.38 * cos(a), .65, .064, .055, a);
      }
    }
    box(stone, 4.75 * s - .6, 7, -1.35, .64, 3.55, .77);
    cornice(ink, 4.75 * s - .6, 8.79, -1.35, .81, .9);
    light(x, 3.6, 3.42);
  }
  // The sloping glass and the glazing bars share the same ridge and eave.
  const hoop = new T.TorusGeometry(.69, .037, 5, 16, PI);
  for (let i = -1; i <= 1; i++) {
    const x = 4.88 + i * 1.44;
    part(hoop, ink, x, 3.38, -4.39);
    box(ink, x, 3.38, -4.39, 1.41, .06, .06);
    box(ink, x, 3.03, -4.39, .056, 2.02, .06);
  }
  box(ink, 4.88, 5.19, -1.96, .135, .13, 4.84);
  pool(4.88, 2.07, -1.96, 3.6, 3.8, ink, blue);
  for (const s of sides) {
    box(m.glassClear, 4.88 + s * 1.13, 4.65, -1.96, 2.5, .055, 4.76, 0, 0, -s * .44);
    box(m.glassClear, 4.88 + s * 2.26, 3.05, -1.96, .045, 2.18, 4.72);
    box(m.glassClear, 4.88, 3.05, -1.96 + s * 2.36, 4.52, 2.18, .045);
    for (let i = -4; i <= 4; i++) {
      const z = -1.96 + i * .59;
      box(ink, 4.88 + s * 1.13, 4.65, z, 2.54, .072, .068, 0, 0, -s * .44);
      box(ink, 4.88 + s * 2.26, 3.05, z, .073, 2.23, .073);
      box(ink, 4.88 + i * .56, 3.05, -1.96 + s * 2.36, .068, 2.22, .068);
    }
  }
  for (let i = 0; i < 3; i++) box(m.marbleWhite, -6.54 + .18 * i, 2.16 - i * .056, 4.7, .18, .09, 2.64);
  box(stone, -5, 1.83, 4.52, 4.18, .51, 3.98);
  pool(-5, 2.21, 4.67, 3.61, 2.78, ink, blue);
  round(wood, 5.61, 2.92, 3.52, .038, 1.86);
  part(cone, m.velvetCrimson, 5.61, 3.88, 3.52, 1.17, .57, 1.17);
  round(m.brassGold, 5.61, 4.19, 3.52, .046, .21);
  for (let i = 0; i < 3; i++) lounger(2.88 + i, 2.04, 3.74, .87);
  rail(1.98, 2.04, 4.89, 9.27, .53);
  for (const x of [-2.74, 1.92, 6.29]) lantern(x, 2.04, 4.78, 1.24);
  light(-5, 3.24, 3.19, 9);
  light(5.54, 3.72, -1.72, 10);
  for (let i = 0; i < 88; i++) {
    const a = i * 2.4, r = 1.04 + .32 * sin(i * 12.1) ** 2;
    const x = 10.4 * r * cos(a), z = 7.9 * r * sin(a);
    tree(x, 1.1 - 9 * (r - .68) ** 1.6, z, (z > 3 ? 2.91 : x > 4 && z < -2 ? 3.2 : 4.7) + 1.95 * sin(i) ** 2, true);
  }

  const steam = new T.InstancedMesh(new T.SphereGeometry(1, 7, 4),
    new T.MeshBasicMaterial({ color: 0xf1faff, transparent: true, opacity: .075, depthWrite: false }), 19);
  const puff = new T.Object3D();
  steam.frustumCulled = false;
  group.add(steam);
  function drift(t: number) {
    for (let i = 0; i < steam.count; i++) {
      const f = (i * .618 + t * .29) % 1;
      const r = .24 * sin(f * PI);
      puff.position.set(-5 + 1.27 * cos(i * 7) + .28 * f, 2.24 + f * 1.16, 4.67 + .93 * sin(i * 9));
      puff.scale.set(1.6 * r, r, r);
      puff.updateMatrix();
      steam.setMatrixAt(i, puff.matrix);
    }
    steam.instanceMatrix.needsUpdate = true;
  }
  drift(0);
  return finish(drift);
}

function ananda(T: Engine, m: MaterialLibrary) {
  const { part, box, round, light, pool, cornice, rail, lantern, ridge, hills, tree, finish, tint,
    roof, grass, wood, pane, arcade, oval } = workshop(T, m);
  const ivory = m.plasterIvory, trim = m.marbleCream;
  const green = tint(m.terracotta, "#376551");
  const cobalt = tint(m.waterPool, "#155da7");
  ridge(1.55);
  hills(false);
  for (let i = 0; i < 3; i++) {
    const y = 1.58 + .31 * i, z = -.18 - i * 1.78;
    box(trim, 0, y - .46, z, 16.8 - i * 1.35, .8, 13.4 - i * 2.9);
    box(grass, 0, y - .03, z, 16.9 - i * 1.35, .06, 13.45 - i * 2.9);
  }
  box(ivory, -1.62, 4.26, -3.1, 8.27, 4.16, 3.72);
  part(roof, green, -1.62, 7.02, -3.1, 9.62, 1.52, 5.49);
  for (const y of [2.2, 4.27]) {
    cornice(trim, -1.62, y, -3.1, 9.43, 5.27);
    for (let i = 0; i < 7; i++) {
      const x = -5.31 + 1.23 * i;
      box(wood, x, y + 1, -4.99, .77, 1.56, .15);
      box(pane, x, y + 1, -5.08, .64, 1.42, .05);
      box(wood, x, y + 1, -5.13, .052, 1.51, .06);
      box(wood, x, y + 1, -1.21, .84, 1.7, .13);
      box(pane, x, y + 1, -1.12, .63, 1.53, .06);
      box(wood, x, y + 1, -1.07, .042, 1.62, .055);
      for (const s of sides) round(ivory, x, y + 1, -3.1 + s * 2.45, .094, 2.02);
    }
    for (const s of sides) {
      rail(-1.62, y + .14, -3.1 + s * 2.46, 8.22, .49, wood);
      for (let i = -2; i <= 2; i++) round(ivory, -1.62 + s * 4.51, y + 1, -3.1 + i * 1.18, .1, 2);
    }
  }
  box(ivory, -1.62, 4.89, -.97, 2.63, 5.42, 1.43);
  for (const y of [2.25, 4.34]) {
    box(pane, -1.62, y + .86, -.24, 2.33, 1.72, .05);
    arcade(trim, -1.62, y, .1, 3, .88, 1.89);
    cornice(trim, -1.62, y + 1.96, -.88, 3, 2.53);
  }
  round(m.brassGold, -1.62, 7.79, -.91, .26, .35);
  cornice(trim, -1.62, 7.58, -.92, 2.91, 1.83);
  for (let i = 0; i < 6; i++) box(trim, -1.62, 2.19 - .097 * i, .6 + .24 * i, 2.65, .21, .28);
  light(-1.62, 3.91, .65);
  box(trim, -3.89, 1.72, 4.26, 7.61, .35, 3.8);
  pool(-3.89, 1.99, 4.26, 7.03, 3.32, m.marbleEmerald, cobalt);
  for (let i = 0; i < 5; i++) lantern(-7.25 + i * 1.67, 1.88, 2.42, .77);
  light(-4, 2.68, 2.42, 8);
  // The long white music pavilion has an open center and a parapet above the colonnade.
  box(trim, 5.03, 2.19, -2.07, 4.02, .28, 4.48);
  for (const s of sides) for (let i = -2; i <= 2; i++) {
    box(ivory, 5.03 + s * 1.81, 3.41, -2.07 + i * .99, .17, 2.29, .17);
    if (Math.abs(i) < 2) box(ivory, 5.03 + i * .91, 3.41, -2.07 + s * 1.98, .16, 2.29, .16);
  }
  cornice(ivory, 5.03, 4.58, -2.07, 4.48, 4.89, .32);
  for (let i = 0; i < 3; i++) box(m.canvasCream, 4 + i, 2.35, -2, .66, .04, 1.72);
  light(5, 4, -2, 13);
  for (const x of [2.72, 6.23]) {
    box(ivory, x, 2.33, 3, 2.73, .93, 1.71);
    part(roof, green, x, 3.14, 3, 3.16, .76, 2.19);
    box(pane, x, 2.33, 3.87, 1.97, .77, .07);
    pool(x, 1.77, 4.99, 2.35, 1.44, trim);
    for (const s of sides) box(ivory, x + s * 1.48, 2, 4.65, .15, .89, 2.19);
  }
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4, r = .98 + .175 * cos(i * 5.3) ** 2;
    const x = 10.8 * r * cos(a), z = 8.3 * r * sin(a);
    tree(x, .8 - 9 * (r - .68) ** 1.6, z, (z > 2 || x > 3 ? 2.1 : 4.2) + 1.4 * sin(i * 4) ** 2);
  }
  for (let i = 0; i < 8; i++) part(oval, m.foliageDeep, .6 + i, 1.87, 6.02, .57, .39, .36);
  return finish();
}

function boulders(T: Engine, m: MaterialLibrary, w: ReturnType<typeof workshop>, suite = false) {
  const { part, tint } = w;
  const rock = new T.SphereGeometry(1, 9, 6);
  const pos = rock.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const f = 1 + .09 * sin(5 * x + 2 * z) * cos(4 * y);
    pos.setXYZ(i, x * f + .17 * y, y * (1.28 - .28 * y * y), z * f);
  }
  rock.computeVertexNormals();
  const stones = ["#a4775b", "#d19468", "#c69173"].map(c => tint(m.sandDesert, c));
  const n = suite ? 5 : 8;
  for (let i = -n; i <= n; i++) {
    const x = i * 1.58, z = (suite ? -10.81 : -8.15) + 1.34 * cos(i * 2.2);
    const r = 1.23 + .48 * cos(i * 7);
    const y = suite ? .4 : 1.43;
    part(rock, stones[0], x, y, z, 2.5, 1.9 * r, 2.25, i, .14, .19);
    part(rock, stones[1], x + .4, y + 1.9 * r, z, 1.48 * r, .84 * r, 1.28, i * .7, .26, -.23);
    if (i % 3 === 0) part(rock, stones[2], x, y + 3.2 * r, z, 1.16 * r, .64 * r, 1.16, i, -.14, .3);
  }
}

function hampi(T: Engine, m: MaterialLibrary) {
  const w = workshop(T, m);
  const { part, box, round, pool, water, lantern, light, arcade, cornice, frustum, palm, tint, finish, pane } = w;
  const ochre = tint(m.sandstoneGold, "#c58d63"), trim = m.sandDesert;
  const cap = frustum(.66);
  const slate = tint(m.graniteDark, "#655455");
  const ground = w.surface(30, 24, (u, v) => {
    const x = u * 48 - 24, z = v * 42 - 21;
    return [x, -.22 + .19 * cos(x * 1.7 + z) + .21 * sin(z * .81), z];
  });
  part(ground, tint(m.sandDesert, "#b57f55"), 0, 0, 0);
  box(ochre, 0, .42, .55, 20.4, 1.65, 17.1);
  box(trim, 0, 1.24, .55, 19.96, .09, 16.92);
  boulders(T, m, w);
  function shikhara(x: number, y: number, z: number, size: number) {
    for (let i = 0; i < 4; i++) {
      const r = size * (1 - i * .18);
      part(cap, slate, x, y + size * (.065 + i * .13), z, r, size * .135, r);
      box(slate, x, y + size * i * .13, z, r * 1.03, .09, r * 1.03);
    }
    round(trim, x, y + size * .55, z, size * .075, .28);
    part(w.cone, m.brassGold, x, y + size * .66, z, size * .073, size * .23, size * .073);
  }
  box(ochre, 0, 3.41, -2.75, 15.6, 4.29, 3.97);
  for (const y of [1.3, 3.45]) {
    box(pane, 0, y + .87, -.73, 15.44, 1.74, .09);
    arcade(ochre, 0, y, -.15, 11, 1.4, 1.98);
    cornice(trim, 0, y + 2, -2.27, 16.27, 5.15);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.36;
    box(ochre, x, 3.29, -4.81, .34, 4.34, .38);
    for (const y of [2.31, 4.32]) {
      box(pane, x + .53, y, -4.77, .49, .96, .13);
      box(trim, x + .53, y + .54, -4.88, .74, .11, .36);
    }
  }
  for (let i = -17; i <= 17; i++) box(ochre, i * .44, 5.77, -.19, .26, .41, .43);
  for (const x of [-4.55, 0, 4.55]) shikhara(x, 5.67, -2.52, x ? 2.42 : 3.53);
  for (const s of sides) {
    for (const z of [-1.23, 3.83]) {
      const x = s * 7.02, y = z < 0 ? 6.52 : 4.21;
      box(ochre, x, (y + 1.28) / 2, z, 3.04, y - 1.28, 2.98);
      for (let j = 0; j < (z < 0 ? 2 : 1); j++) {
        const base = 1.29 + j * 2.59;
        box(pane, x, base + 1.03, z + 1.52, 2.94, 2.07, .08);
        arcade(trim, x, base, z + 1.79, 2, 1.51, 2.37);
        cornice(ochre, x, base + 2.41, z, 3.71, 4.47);
      }
      shikhara(x, y + .05, z, 3.78);
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (3.1 + i * 1.63);
      box(slate, x, 1.36, 7.64, 1.54, .11, 1.35);
      box(trim, x, 1.43, 7.64, 1.39, .08, 1.21);
    }
    for (const x of [4.89, 5.36]) for (let i = 0; i < 6; i++) {
      box(ochre, s * x, 2.32, i * 1.06, .2, 2.12, .2);
    }
    cornice(trim, s * 5.11, 3.39, 2.66, 1.31, 5.91);
    for (let i = 0; i < 5; i++) lantern(s * 1.02, 1.3, 4.94 + .94 * i, 1.21);
    for (let i = 0; i < 6; i++) {
      const x = s * (11.9 + 1.7 * sin(i)), z = 3.25 * i - 6;
      part(w.oval, ochre, x, .13, z, 1.56, 1 + .43 * sin(i * 2), 1.33, i, .18, .49);
      if (i % 2) w.tree(x + s * 1.28, -.47, z, 3.61);
    }
    for (const z of [-3.45, 1, 6.67]) palm(s * 9.23, 1.28, z, 3.64);
    light(s * 3.1, 2.96, .39);
    light(s * 5.98, 2.71, 6.02, 13);
  }
  pool(0, 1.44, 2.49, 8.56, 4.25, slate);
  box(slate, 0, 1.3, 6.84, 1.38, .14, 4.13);
  water(0, 1.42, 6.84, 1.13, 4.13);
  for (let i = 0; i < 4; i++) box(trim, 0, 1.3 - i * .29, 9.21 + i * .42, 9.5, .32, .46);
  return finish();
}

type SuiteStyle = "mewar" | "kitchener" | "garden" | "jal";

function chamber(T: Engine, m: MaterialLibrary, style: SuiteStyle) {
  const w = workshop(T, m);
  const { part, box, round, light, lathe, surface, tint, flat, oval, wood, taper, cornice } = w;
  const garden = style === "garden", jal = style === "jal", alpine = style === "kitchener";
  const timber = jal ? tint(wood, "#4a2220") : wood;
  const silk = garden ? tint(m.linenIvory, "#758c96") : style === "mewar" ? tint(m.linenIvory, "#268c8b") : m.velvetCrimson;
  const border = garden ? m.canvasCream : m.velvetCrimson;
  const floor = alpine || garden ? m.teakWood : m.marbleCream;
  const wall = alpine ? m.teakWood : m.plasterIvory;
  const end = alpine ? -6.5 : -1.58;
  box(floor, 0, .035, (4.5 + end) / 2, 10.5, .32, 4.5 - end);
  const cut = alpine ? 3.44 : 2.82;
  box(wall, -5.1, 2.45, (cut + end) / 2, .29, 4.56, cut - end);
  for (const y of [.38, 4.5]) box(timber, -4.91, y, (cut + end) / 2, .145, .17, cut - end);
  for (const z of [.91, 2.17]) {
    box(timber, -4.91, 2.61, z, .085, 1.04, .83);
    box(m.linenIvory, -4.85, 2.61, z, .04, .94, .73);
    part(oval, silk, -4.81, 2.61, z, .018, .25, .17);
  }

  // Rounded linen edges, with the headboard on the cutaway room's west wall.
  const cushion = new T.SphereGeometry(1, 16, 10);
  const pos = cushion.attributes.position;
  const soften = (v: number) => Math.sign(v) * Math.abs(v) ** .51;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, soften(pos.getX(i)), soften(pos.getY(i)), soften(pos.getZ(i)));
  cushion.computeVertexNormals();
  const y = garden ? .73 : .91, z = 1.53;
  box(timber, -3.21, y - .32, z, 3.17, .31, 2.8);
  box(timber, -4.67, 1.07, z, .15, 1.42, 2.88);
  part(cushion, m.linenIvory, -3.17, y, z, 1.55, .24, 1.39);
  for (const s of sides) {
    part(cushion, m.linenIvory, -4.23, y + .44, z + s * .66, .25, .48, .65, 0, 0, .31);
    part(cushion, silk, -3.89, y + .44, z + s * .47, .18, .38, .41, .08 * s, 0, .23);
  }
  part(cushion, garden ? m.canvasCream : m.velvetCrimson, -2.18, y + .215, z, .43, .064, 1.46);
  for (const s of sides) {
    box(border, -2.18, y + .012, z + s * 1.401, .7, .42, .035);
    for (let i = 0; i < 12; i++) part(flat, m.canvasCream, -2.18 + s * .21, y + .28,
      z - 1.21 + i * .22, .058, 1, .058, PI / 4);
  }
  const post = lathe([[.072, 0], [.072, .37], [.103, .42], [.048, .53], [.042, .76], [.071, .81],
    [.047, .86], [.043, 2.72], [.08, 2.81], [.046, 2.91], [.091, 3], [0, 3.16]], 10);
  if (!garden) {
    for (const s of sides) for (const a of sides) {
      const x = -3.21 + s * 1.49, pz = z + a * 1.36;
      part(post, timber, x, .2, pz, 1, 1.18, 1);
      round(m.brassGold, x, 3.51, pz, .078, .07);
      if (s === 1) box(timber, -3.21, 3.56, pz, 3.03, .072, .075);
      if (a === 1) box(timber, x, 3.56, z, .074, .072, 2.79);
    }
    if (jal) {
      const canopy = surface(20, 8, (u, v) => [3 * u, -.43 * sin(u * PI) + .059 * cos(16 * v), 2.7 * v]);
      const fabric = m.velvetCrimson.clone();
      fabric.side = T.DoubleSide;
      part(canopy, fabric, -4.71, 3.59, .18);
    }
  } else {
    box(timber, -3.21, .32, z, 3.45, .24, 3.07);
    box(silk, -3.28, .96, 2.77, 2.63, .19, .31);
  }
  const lamp = lathe([[.22, 0], [.2, .06], [.065, .09], [.042, .37], [.11, .45], [.04, .55]], 12);
  for (const s of sides) {
    const pz = z + 1.87 * s;
    box(timber, -4.34, .54, pz, .79, .68, .77);
    box(m.teakWood, -3.94, .65, pz, .04, .29, .69);
    part(oval, m.brassGold, -3.89, .65, pz, .045, .045, .045);
    part(lamp, m.brassGold, -4.32, .89, pz);
    part(taper, m.lanternGlow, -4.32, 1.54, pz, .34, .43, .34);
  }
  light(-3.97, 1.77, 3.49, 6);
  light(-3.66, 1.76, -.45, 6);

  function carpet(x: number, z: number, width: number, depth: number) {
    const band = alpine ? tint(m.linenIvory, "#323855") : silk;
    [border, m.canvasCream, band, m.canvasCream, border].forEach((mat, i) =>
      part(flat, mat, x, .201 + i * .002, z, width - .17 * i, 1, depth - .17 * i));
    for (const s of sides) {
      for (let i = 0; i < 20; i++) {
        const cx = x + (i / 19 - .5) * (width - .52);
        part(flat, m.canvasCream, cx, .211, z + s * (depth / 2 - .21), .08, 1, .08, PI / 4);
        part(flat, m.linenIvory, cx, .202, z + s * (depth / 2 + .05), .035, 1, .115);
      }
    }
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const cx = x + i * (width - .89) / 5, cz = z + j * (depth - .76) / 3;
      for (let k = 0; k < 8; k++) {
        const a = k * PI / 4;
        part(flat, m.canvasCream, cx + .15 * sin(a), .212, cz + .15 * cos(a), .064, 1, .164, a);
      }
      part(flat, band, cx, .213, cz, .14, 1, .14, PI / 4);
    }
  }
  carpet(alpine ? .98 : -.36, alpine ? -.48 : 1.44, alpine ? 5.7 : 3.42, alpine ? 4.8 : 3.17);

  function chair(x: number, z: number, mat: Mat) {
    for (const s of sides) {
      box(timber, x, .48, z + s * .44, 1.12, .54, .086);
      part(cushion, mat, x, .86, z + s * .44, .6, .15, .105);
    }
    part(cushion, mat, x, .66, z, .6, .17, .47);
    part(cushion, mat, x + .46, 1.07, z, .19, .51, .52, 0, 0, -.19);
    part(cushion, m.canvasCream, x + .19, 1.05, z, .11, .28, .31, .2, 0, -.3);
  }
  function tea(x: number, z: number) {
    const bowl = lathe([[0, 0], [.12, 0], [.19, .07], [.22, .17], [.2, .18], [.17, .08], [0, .034]]);
    round(timber, x, .42, z, .16, .44);
    round(timber, x, .23, z, .35, .06);
    round(timber, x, .68, z, .61, .09);
    part(bowl, m.brassGold, x, .73, z);
    for (const s of sides) part(bowl, m.marbleWhite, x + s * .33, .73, z + .13, .46, .68, .46);
  }
  function drapes(x: number, z: number, h: number, mat: Mat) {
    const curtain = surface(22, 10, (u, v) => [
      (u - .5) * (.84 - .43 * sin(PI * v)), h * (1 - v), .076 * sin(u * PI * 12) + .11 * sin(PI * v),
    ]);
    const cloth = mat.clone();
    cloth.side = T.DoubleSide;
    part(curtain, cloth, x, .21, z);
  }
  if (alpine) {
    box(m.plasterIvory, 0, 4.61, -6.45, 10.44, .48, .29);
    for (const s of sides) {
      const x = 1.42 + s * 2.91;
      box(m.teakWood, x, 2.39, -5.75, .21, 4.41, .34);
      drapes(x - s * .22, -5.55, 4.23, m.canvasCream);
    }
    box(wall, -3.21, 2.41, -6.4, 3.51, 4.44, .28);
    box(wall, 4.78, 2.41, -6.4, .89, 4.44, .28);
    box(m.glassClear, 1.42, 2.44, -6.47, 4.44, 4.15, .044);
    for (const s of sides) {
      box(wall, 1.42 + s * 2.91, 2.39, -6.12, .18, 4.47, .79);
      for (const y of [.35, 1.13, 3.41, 4.43]) box(timber, 1.42 + s * 2.56, y, -6.1, .13, .106, 1.08, s * .77);
      box(m.glassClear, 1.42 + s * 2.56, 2.41, -6.1, .04, 4.18, .99, s * .77);
    }
    for (let i = -3; i <= 3; i++) box(timber, 1.42 + .74 * i, 2.4, -6.42, .072, 4.36, .13);
    for (const py of [.35, 1.13, 3.41, 4.43]) box(timber, 1.42, py, -6.38, 4.51, .11, .21);
    w.rail(1.4, .21, -6.73, 5.8, .9);
    w.hills(true);
    for (let i = 0; i < 21; i++) w.tree(8 * cos(i * 2.4), -2.5, -10.7 + 2.1 * sin(i), 4.34 + 2.7 * cos(i * 4) ** 2, true);
    chair(3.7, -.59, m.canvasCream);
    chair(3.7, .58, m.canvasCream);
    tea(1.68, .02);
    for (let i = 0; i < 5; i++) {
      const pz = -5.62 + i * 1.24;
      box(timber, -4.92, 2.18, pz, .12, 3.61, 1.12);
      box(m.teakWood, -4.84, 2.18, pz, .055, 3.34, .94);
    }
    const hearthX = -3.12;
    const surround = tint(m.sandstoneGold, "#b1957e");
    box(surround, hearthX, 2.42, -3.19, 3.08, 4.51, 1.02);
    box(w.ink, hearthX, 1.12, -2.65, 2.26, 1.76, .1);
    box(m.marbleEmerald, hearthX, .3, -2.22, 3.46, .19, 1.45);
    for (const s of sides) {
      box(m.marbleCream, hearthX + s * 1.22, 1.18, -2.47, .41, 1.89, .58);
      for (let i = -1; i <= 1; i++) round(timber, hearthX + s * 1.22 + i * .112, 1.14, -2.18, .045, 1.44);
      box(w.ink, hearthX + s * .22, .53, -2.05, 1.25, .17, .19, .23 * s, 0, s * .25);
    }
    cornice(timber, hearthX, 2.15, -2.48, 3.49, 1.01, .32);
    box(m.brassGold, hearthX, 3.49, -2.65, 1.63, 1.41, .09);
    box(m.marbleEmerald, hearthX, 3.49, -2.58, 1.44, 1.24, .064);
    const flame = tint(m.lanternGlow, "#ff852e");
    flame.emissive.set("#ff6015");
    w.nightEmissiveMaterials.push(flame);
    const fire = new T.Group();
    fire.position.set(hearthX, .45, -2.25);
    w.group.add(fire);
    for (let i = -4; i <= 4; i++) {
      const tongue = new T.Mesh(oval, i % 2 ? flame : m.lanternGlow);
      tongue.position.set(i * .187, .29, .11 * sin(i));
      tongue.scale.set(.127, .47 + .18 * cos(i * 2), .12);
      tongue.rotation.z = .27 * sin(i);
      fire.add(tongue);
    }
    const glow = light(hearthX, 1, -1.74, 12);
    return w.finish((t, _dt, night) => {
      const flicker = 1 + .15 * sin(t * 13) + .09 * cos(t * 21);
      fire.scale.y = flicker;
      glow.intensity = (3 + night * 9) * flicker;
      flame.emissiveIntensity = (1.5 + 2 * night) * flicker;
    });
  }

  // Keep an uninterrupted sightline through the doors to the water from both salon views.
  const stone = jal ? tint(m.sandstoneGold, "#c38f66") : garden ? m.plasterIvory : m.sandstoneGold;
  box(stone, 0, -.04, -4.53, 10.5, .36, 5.91);
  box(m.marbleCream, 0, .25, -1.98, 10.44, .28, .79);
  const poolWidth = garden ? 5.84 : jal ? 6.53 : 7.12;
  w.pool(0, .3, -4.26, poolWidth, 3.44, garden ? w.ink : m.marbleCream);
  for (let i = 0; i < 3; i++) box(m.marbleWhite, 0, .339 - .09 * i, -2.64 - .27 * i, 2.21, .105, .28);
  for (const s of sides) {
    if (jal || garden) {
      box(stone, 0, 1.27 + s * 1.03, -7.12, 10.46, .12, .55);
      box(stone, s * 5.03, 1.23, -4.53, .42, 2.22, 5.34);
      w.lantern(s * 3.77, .14, -6.46, 1.39);
    }
    box(wall, s * 4.75, 2.39, -1.55, .99, 4.4, .39);
    box(stone, s * 4.38, 2.31, -1.34, .22, 4.25, .31);
    drapes(s * 4.04, -1.03, 4.16, jal ? m.velvetCrimson : m.canvasCream);
  }
  if (garden || jal) box(stone, 0, 1.25, -7.12, 10.48, 2.02, .44);
  cornice(stone, 0, 4.53, -1.5, 10.78, .89, .26);
  light(2.52, 2.61, -1.89, 12);
  if (garden) {
    for (const s of sides) {
      const x = s * 3.24;
      for (const a of sides) box(timber, x + a * .69, 2.34, -1.5, .1, 4.19, .17);
      for (let i = 0; i < 29; i++) box(m.teakWood, x, .32 + .141 * i, -1.49, 1.35, .13, .072, 0, .46);
      for (let i = 0; i < 6; i++) w.tree(s * (2 + .63 * i), -.29, -8.42 - .5 * sin(i), 5.1 + 1.42 * cos(i));
      for (let i = 0; i < 4; i++) part(oval, m.foliagePalm, s * 4.48, .68, -3.02 - .94 * i, .59, .61, .59);
    }
    box(timber, 0, 4.32, -1.51, 8.86, .26, .24);
    chair(3.21, .11, silk);
    chair(3.21, 1.65, silk);
    tea(1.79, .88);
    for (const s of sides) {
      part(cushion, m.linenIvory, s * 1.43, .33, -1.02, .47, .11, .31);
      box(m.cedarWood, s * 1.43, .214, -1.02, 1.17, .04, .89);
    }
    w.lounger(-3.77, .18, -4.48);
    light(-3.02, 1.42, -6.35, 7);
  } else {
    const carving = w.archShape(jal ? 7 : 9, 7);
    for (let i = -1; i <= 1; i++) {
      const x = 2.83 * i;
      part(carving, stone, x, 2.7, -1.54, 2.83, 1.52, .48);
      part(carving, m.marbleCream, x, 2.69, -1.28, 2.83, 1.42, .082);
      if (jal) part(carving, wall, x, 2.68, -1.19, 2.83, 1.28, .12);
    }
    for (const s of sides) {
      const x = 1.415 * s;
      box(stone, x, 1.52, -1.49, .25, 2.65, .46);
      for (const y of [.38, 2.61]) cornice(m.marbleCream, x, y, -1.49, .43, .64);
      box(timber, x, 1.71, -1.19, .13, .081, .42);
      if (jal) {
        part(lamp, m.brassGold, x, 1.72, -1.01, .63, 1, .63);
        part(oval, m.lanternGlow, x, 2.31, -1.01, .065, .16, .065);
      } else {
        w.lantern(x, 1.72, -1.08, 1.17);
      }
    }
    if (jal) {
      boulders(T, m, w, true);
      const vault = surface(24, 5, (u, v) => [-1.41 * cos(u * PI), 1.29 * sin(u * PI), 1.33 * v]);
      const lime = wall.clone();
      lime.side = T.DoubleSide;
      for (let i = -1; i <= 1; i++) part(vault, lime, i * 2.83, 2.72, -2.48);
      for (let i = 0; i < 4; i++) box(stone, (i - 1.5) * 2.83, 1.49, -2.27, .19, 2.57, .18);
      for (let i = -2; i <= 2; i++) {
        box(wall, i * 1.96, 1.18, -6.83, 1.68, 1.81, .17);
        part(carving, stone, i * 1.96, 1.37, -6.71, 1.69, .65, .15);
      }
      for (const s of sides) w.palm(s * 4.28, .14, -5.76, 4.13);
      chair(3.57, .2, m.canvasCream);
      tea(2.25, .29);
      light(0, 1.75, -6.22, 9);
    } else {
      w.water(0, -.26, -22.5, 80, 30, m.waterLake);
      for (const s of sides) {
        w.palm(s * 4.52, .18, -6.76, 4.41);
        box(m.marbleCream, s * 4.46, .26, -4.26, 1.41, .27, 3.51);
        w.lounger(s * 4.39, .4, -4.34);
        for (let i = 0; i < 4; i++) w.tree(s * (5.2 + i * 1.22), -.57, -8.31, 3.46 + sin(i));
        for (let i = 0; i < 5; i++) {
          part(oval, m.foliageDeep, s * (2.7 + .29 * i), .41, -6.54, .27, .28, .25);
          part(oval, m.velvetCrimson, s * (2.7 + .29 * i), .63, -6.54, .22, .14, .18);
        }
        const x = s * 2.92;
        box(m.glassClear, x, 1.49, -1.5, 2.39, 2.52, .04);
        for (let i = -2; i <= 2; i++) {
          box(timber, x + i * .59, 1.47, -1.48, .057, 2.48, .09);
          box(timber, x, 1.47 + i * .6, -1.47, 2.41, .064, .1);
        }
        for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) {
          box(m.brassGold, s * 4.76 + (i - 1) * .21, 1.12 + j * .34, -1.32, .147, .147, .06, 0, 0, PI / 4);
        }
      }
      const bath = lathe([[0, 0], [.54, 0], [.74, .11], [.97, .59], [1, .71], [.97, .76],
        [.88, .76], [.85, .69], [.79, .47], [.6, .18], [0, .16]], 32);
      part(bath, m.marbleWhite, 3.21, .21, .53, 1.31, 1, .72, -.28);
      round(m.brassGold, 4.4, .72, .96, .055, 1.07);
      box(m.brassGold, 4.24, 1.22, .96, .42, .086, .084);
    }
  }
  return w.finish();
}

export const NEW_ICONS_A_BUILDERS: PropertySceneBuilder[] = [
  { id: "oberoi-udaivilas", buildEstate: udaivilas, buildSuite: (T, m) => chamber(T, m, "mewar") },
  { id: "wildflower-hall", buildEstate: wildflower, buildSuite: (T, m) => chamber(T, m, "kitchener") },
  { id: "ananda-himalayas", buildEstate: ananda, buildSuite: (T, m) => chamber(T, m, "garden") },
  { id: "evolve-back-hampi", buildEstate: hampi, buildSuite: (T, m) => chamber(T, m, "jal") },
];
