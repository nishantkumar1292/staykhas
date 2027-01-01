import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const { PI, cos, sin, abs } = Math;
const tau = PI * 2;
const bay = 2.2;

function archProfile(inset: number) {
  const outline = new T.Shape();
  outline.moveTo(-bay / 2, 2.13);
  const radius = 0.966 - inset;
  for (let i = 0; i <= 88; i++) {
    const a = (i * PI) / 88;
    const lobe = 0.105 * Math.sqrt(Math.max(0, 1 - ((i % 8) / 4 - 1) ** 2));
    outline.lineTo(-cos(a) * (radius + lobe), 2.13 + sin(a) * (radius + lobe) * 0.94);
  }
  outline.lineTo(bay / 2, 2.13);
  outline.lineTo(bay / 2, 3.32);
  outline.lineTo(-bay / 2, 3.32);
  outline.closePath();
  return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false });
}

export function lathe(profile: number[][], segments = 24) {
  return new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );
}

function ornament() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f7eed9";
  c.fillRect(0, 0, 512, 256);
  for (const y of [0, 234]) {
    c.fillStyle = "#194c49";
    c.fillRect(0, y, 512, 22);
    c.fillStyle = "#c18e47";
    c.fillRect(0, y + 6, 512, 5);
  }
  function lotus(x: number, y: number, size: number) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    for (let j = 0; j < 8; j++) {
      c.rotate(PI / 4);
      c.beginPath();
      c.moveTo(0, -92);
      c.bezierCurveTo(26, -57, 36, -57, 0, -8);
      c.bezierCurveTo(-36, -57, -26, -57, 0, -92);
      c.fillStyle = j % 2 ? "#933848" : "#b5803d";
      c.fill();
      c.strokeStyle = "#874628";
      c.lineWidth = 2;
      c.stroke();
    }
    c.fillStyle = "#204440";
    c.beginPath();
    c.arc(0, 0, 21, 0, tau);
    c.fill();
    c.restore();
  }
  c.lineWidth = 5;
  c.strokeStyle = "#145451";
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, 128);
    c.bezierCurveTo(100, 128 + sign * 126, 156, 128 + sign * 126, 256, 128);
    c.bezierCurveTo(356, 128 - sign * 126, 412, 128 - sign * 126, 512, 128);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = "#306556";
      c.beginPath();
      c.ellipse(i * 128 + 64, 128 + sign * 50, 36, 10, sign * (i % 2 ? -1 : 1) * 0.75, 0, tau);
      c.fill();
    }
  }
  lotus(0, 128, 0.63);
  lotus(256, 128, 1);
  lotus(512, 128, 0.63);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export type PalaceKit = ReturnType<typeof buildTerrace>;

// Keep the carved details out of the spatial index. Only walkable surfaces
// and obstacles need collision geometry.
export function buildTerrace(
  scene: T.Scene,
  collision: T.Group,
  stone: T.Texture,
  normal: T.Texture,
  skyline: T.Texture | undefined,
  resources: Set<{ dispose(): void }>,
  mahe = false,
  ghat?: T.Texture,
) {
  let seed = 151;
  function random() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  function own<R extends { dispose(): void }>(object: R) {
    resources.add(object);
    return object;
  }
  const solid = own(new T.MeshStandardMaterial({ roughness: 0.64 }));
  // Soft occlusion underneath the eaves and at the base of the marble piers.
  if (!mahe)
    solid.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 stonePoint;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\n stonePoint = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 stonePoint;\n" +
        shader.fragmentShader.replace(
          "#include <aomap_fragment>",
          `
        float under = max(abs(stonePoint.x) - 11.7, max(-stonePoint.z - 7.3, stonePoint.z - 11.05));
        float roof = smoothstep(-16.,-15.,stonePoint.z) * (1.-smoothstep(15.,16.,stonePoint.x)) * smoothstep(-.25,1.95,under) * (1.-smoothstep(3.29,3.4,stonePoint.y));
        float rim = smoothstep(2.76,3.29,stonePoint.y) * (1.-smoothstep(3.29,3.4,stonePoint.y));
        float occlusion = (1.-.45 * roof) * (1.-.38 * rim) * (.63 + .37 * smoothstep(0.,.59,stonePoint.y));
        reflectedLight.indirectDiffuse *= occlusion;
        reflectedLight.indirectSpecular *= occlusion;
        reflectedLight.directDiffuse *= 1. - .38 * rim;`,
        );
    };
  const gilded = own(new T.MeshStandardMaterial({ metalness: 0.74, roughness: 0.24 }));
  const glass = own(new T.MeshBasicMaterial({ color: new T.Color(4.7, 2.1, 0.43) }));
  const flora = own(new T.MeshLambertMaterial({ side: T.DoubleSide }));
  const wall = own(new T.MeshLambertMaterial());
  const inlay = own(new T.MeshStandardMaterial({ map: own(ornament()), roughness: 0.32 }));
  const floor = own(
    new T.MeshStandardMaterial({ map: stone, normalMap: normal, normalScale: new T.Vector2(0.5, 0.5), roughness: 0.42 }),
  );
  const ivory = "#fff4de",
    pearl = "#fff9f0",
    recess = "#c6aa89",
    brass = "#e8ac52",
    wood = "#723d23";
  const cube = own(new T.BoxGeometry());
  const cylinder = own(new T.CylinderGeometry(1, 1, 1, 16));
  const ball = own(new T.SphereGeometry(1, 10, 7));
  const arch = own(archProfile(0.055)),
    border = own(archProfile(0.022));
  const bevel = own(new RoundedBoxGeometry(1, 1, 1, 1, 0.09));
  const cushion = own(new RoundedBoxGeometry(1, 1, 1, 1, 0.24));
  const diamond = own(new T.OctahedronGeometry());
  const stamp = new T.Object3D(),
    basis = new T.Matrix4();
  type Batch = { geometry: T.BufferGeometry; material: T.Material; matrices: T.Matrix4[]; colors: T.Color[] };
  const batches = new Map<string, Batch>();
  function place(
    g: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    mat: T.Material = solid,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    stamp.position.set(x, y, z);
    stamp.scale.set(w, h, d);
    stamp.rotation.set(rx, ry, rz);
    stamp.updateMatrix();
    const key = g.id + "/" + mat.uuid;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geometry: g, material: mat, matrices: [], colors: [] };
      batches.set(key, batch);
    }
    batch.matrices.push(stamp.matrix.clone().premultiply(basis));
    batch.colors.push(new T.Color(color));
  }
  function box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, mat: T.Material = solid) {
    place(cube, color, x, y, z, w, h, d, mat);
  }
  function gold(x: number, y: number, z: number, r: number, h: number) {
    place(cylinder, brass, x, y, z, r, h, r, gilded);
  }
  function axis(x = 0, z = 0, yaw = 0, y = 0) {
    basis.makeRotationY(yaw).setPosition(x, y, z);
  }
  const shadeMap = own(new T.CanvasTexture(document.createElement("canvas")));
  const canvas = shadeMap.image as HTMLCanvasElement;
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  falloff.addColorStop(0, "#513423b8");
  falloff.addColorStop(0.43, "#50352675");
  falloff.addColorStop(1, "#4d342800");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  shadeMap.colorSpace = T.SRGBColorSpace;
  const glow = own(
    new T.MeshBasicMaterial({
      map: shadeMap,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: new T.Color(4.1, 3.4, 2.7),
      side: T.DoubleSide,
    }),
  );
  const shade = own(new T.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false }));
  const patch = own(new T.PlaneGeometry().rotateX(-PI / 2));
  function occlusion(x: number, z: number, w: number, d: number) {
    place(patch, "#ffffff", x, 0.006, z, w, 1, d, shade);
  }
  function proxy(x: number, z: number, w: number, d: number, height = 0, base = 0) {
    const mesh = new T.Mesh(cube, solid);
    mesh.scale.set(w, height || 0.24, d);
    mesh.position.set(x, base + (height ? height / 2 : -0.12), z);
    collision.add(mesh);
  }
  function deck(x: number, z: number, w: number, d: number, y = 0) {
    const g = own(new T.PlaneGeometry(w, d).rotateX(-PI / 2));
    const { uv, position } = g.attributes;
    for (let i = 0; i < 4; i++) uv.setXY(i, (position.getX(i) + x) / 3.6, (position.getZ(i) + z) / 3.6);
    const mesh = new T.Mesh(g, floor);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  function frieze(width: number, height: number) {
    const g = own(new T.PlaneGeometry(width, height));
    const uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * Math.round(width / (2 * height)));
    return g;
  }
  function pool() {
    for (const s of [-1, 1]) {
      deck(0, s * 9.275, 32, 11.45);
      deck(11.7 * s, 0, 8.6, 7.1);
      const reach = s > 0 ? 8 : 6.05;
      proxy(0, (s * (reach + 3.75)) / 2, 20, reach - 3.75);
      proxy(s * 8.8, 0, 2.4, 7.5);
      proxy(11.22, s * 6, 0.2, 10, 6);
      proxy(13.7, s * 1.1, 5.1, 0.3, 3.4);
    }
    proxy(-11.22, 0, 0.2, 22, 6);
    proxy(13, 0, 6.1, 1.9);
    proxy(13.7, 0, 3.7, 2.2, 0.7, 2.55);
    for (const s of [-1, 1]) {
      proxy(s * 6.48, -7.04, 11.04, 0.16, 6);
      proxy(s * 1.05, -10.52, 0.26, 8.96, 3.3);
      box(ivory, s * 1.06, 1.66, -12.92, 0.24, 3.32, 4.1);
    }
    proxy(0, -10.5, 1.95, 9);
    proxy(0, -11.3, 2, 7.4, 0.85, 2.52);
    box(pearl, 0, 3.28, -12.91, 2.08, 0.25, 4.18);
    pendant(0, -12.95);
    proxy(0, 10.4, 24, 0.16, 6);
    const longEdge = frieze(15.78, 0.21),
      shortEdge = frieze(7.66, 0.21);
    for (const [angle, x, z, length, edge] of [
      [0, 0, -3.55, 15.35, longEdge],
      [PI, 0, 3.55, 15.35, longEdge],
      [PI / 2, -7.4, 0, 7.1, shortEdge],
      [-PI / 2, 7.4, 0, 7.1, shortEdge],
    ] as const) {
      axis(x, z, angle);
      box("#1d5957", 0, -0.39, -0.1, length, 0.76, 0.19);
      box(pearl, 0, -0.024, -0.125, length, 0.062, 0.29);
      place(edge, pearl, 0, 0.009, -0.38, 1, 1, 1, inlay, -PI / 2);
      box(brass, 0, 0.004, -0.525, length + 0.95, 0.012, 0.024, gilded);
      box("#425349", 0, 0.004, -0.595, length + 1.07, 0.012, 0.045);
    }
    axis(0, 0, 0);
    const rail = own(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(0, -0.92, 0),
          new T.Vector3(0, 0.42, 0),
          new T.Vector3(0, 0.67, -0.09),
          new T.Vector3(0, 0.75, -0.26),
          new T.Vector3(0, 0.67, -0.42),
          new T.Vector3(0, 0.02, -0.5),
        ]),
        32,
        0.028,
        10,
      ),
    );
    for (const s of [-1, 1]) {
      axis(5.85 * s, -3.32 * s, s === 1 ? 0 : PI);
      proxy(5.85 * s, -3.59 * s, 0.74, 0.54, 0.76);
      for (const side of [-0.32, 0.32]) {
        place(rail, "#f3eadd", side, 0, 0, 1, 1, 1, gilded);
        gold(side, 0.028, -0.5, 0.08, 0.049);
      }
    }
  }
  const trunk = own(
    lathe(
      [
        [0.195, 0],
        [0.195, 0.07],
        [0.15, 0.13],
        [0.12, 0.23],
        [0.102, 0.62],
        [0.099, 1.72],
        [0.13, 1.79],
        [0.12, 1.86],
        [0.16, 1.92],
        [0.17, 1.98],
        [0.195, 2.07],
        [0.195, 2.16],
      ],
      12,
    ),
  );
  const lantern = own(
    lathe(
      [
        [0, 0],
        [0.06, 0.036],
        [0.13, 0.115],
        [0.13, 0.25],
        [0.06, 0.325],
        [0, 0.36],
      ],
      8,
    ),
  );
  const vase = own(
    lathe(
      [
        [0.09, 0],
        [0.21, 0.03],
        [0.2, 0.1],
        [0.145, 0.14],
        [0.13, 0.21],
        [0.285, 0.32],
        [0.36, 0.51],
        [0.32, 0.61],
        [0.365, 0.65],
        [0.365, 0.71],
        [0.295, 0.71],
        [0.25, 0.55],
      ],
      24,
    ),
  );

  const cushionRoll = own(new T.CylinderGeometry(0.118, 0.118, 0.62, 20).rotateZ(PI / 2));
  const trim = frieze(bay, 0.126);

  function chaise(x: number, z: number) {
    occlusion(x, z, 1.8, 3.25);
    for (const side of [-1, 1]) {
      box(wood, x + 0.395 * side, 0.245, z, 0.055, 0.11, 1.94);
      for (const end of [-0.78, 0.78]) {
        place(cylinder, wood, x + 0.37 * side, 0.118, z + end, 0.041, 0.24, 0.041);
        gold(x + 0.37 * side, 0.035, z + end, 0.05, 0.064);
      }
    }
    box(wood, x, 0.253, z, 0.82, 0.065, 1.88);
    place(bevel, pearl, x, 0.37, z + 0.365, 0.86, 0.167, 1.26);
    place(bevel, pearl, x, 0.586, z - 0.568, 0.86, 0.17, 0.9, solid, 0.57);
    place(cushion, "#fff5e0", x, 0.785, z - 0.6, 0.68, 0.16, 0.35, solid, 0.57);
    place(cushionRoll, "#307179", x, 0.595, z - 0.27);
    for (const sign of [-1, 1]) {
      place(cylinder, brass, x + 0.277 * sign, 0.595, z - 0.27, 0.121, 0.023, 0.121, gilded, 0, 0, PI / 2);
      place(ball, "#286068", x + 0.309 * sign, 0.595, z - 0.27, 0.053, 0.115, 0.115);
    }
    place(bevel, "#274d58", x, 0.485, z + 0.635, 0.87, 0.038, 0.42);
    if (abs(x) > 2.1 && abs(x) < 5.6) {
      // Striped canvas hoods over alternating pairs of daybeds.
      for (let j = 0; j < 15; j++) {
        const stripe = j % 2 ? "#294353" : pearl;
        const sx = x + (j - 7) * 0.064;
        place(cube, stripe, sx, 1.269, z - 0.855, 0.064, 0.026, 0.674, solid, -0.36);
        place(cube, stripe, sx, 1.284, z - 0.318, 0.064, 0.025, 0.495, solid, 0.445);
      }
      for (const side of [-0.458, 0.458]) {
        place(cylinder, brass, x + side, 0.805, z - 0.868, 0.014, 1.2, 0.014, gilded, 0.39);
      }
    }
    for (const side of [-1, 1]) {
      box("#e1c789", x, 0.506, z + 0.153 * side + 0.635, 0.875, 0.006, 0.021);
      box("#f2e9d9", x, 0.506, z + 0.098 * side + 0.635, 0.875, 0.006, 0.012);
    }
  }
  function pendant(x: number, z: number) {
    gold(x, 2.986, z, 0.009, 0.55);
    place(lantern, "#fff7e5", x, 2.36, z, 0.92, 1, 0.92, glass);
    place(patch, "#ffddac", x, 2.54, z + 0.131, 0.97, 1, 0.95, glow, PI / 2);
    for (const y of [2.45, 2.615]) gold(x, y, z, 0.132, 0.029);
    for (let i = 0; i < 6; i++) gold(x + 0.12 * cos((tau * i) / 6), 2.53, z + 0.12 * sin((tau * i) / 6), 0.008, 0.16);
    gold(x, 2.352, z, 0.037, 0.09);
  }
  function pavilion(x: number, z: number, scale: number) {
    const dome = own(
      lathe(
        [
          [1.03, 0],
          [1.04, 0.045],
          [1, 0.08],
          [0.99, 0.19],
          [1, 0.21],
          [0.99, 0.26],
          [0.97, 0.305],
          [0.92, 0.368],
          [0.82, 0.425],
          [0.69, 0.47],
          [0.48, 0.51],
          [0.295, 0.545],
          [0.16, 0.61],
          [0.12, 0.69],
          [0.02, 0.71],
        ],
        64,
      ),
    );
    place(dome, pearl, x, 3.71, z, scale, scale, 2.56);
    const center = 3.71 + 0.7 * scale;
    gold(x, center + 0.04, z, 0.225, 0.12);
    gold(x, center + 0.39, z, 0.033, 0.82);
    for (const [r, y] of [
      [0.156, 0.16],
      [0.098, 0.41],
      [0.052, 0.62],
    ])
      place(ball, brass, x, center + y, z, r, r * 1.3, r, gilded);
    for (let i = 0; i < 64; i++) {
      const a = (tau * i) / 64;
      place(diamond, ivory, x + scale * cos(a), 3.71 + 0.167 * scale, z + 2.55 * sin(a), 0.167, 0.29, 0.152);
      place(ball, recess, x + 1.032 * scale * cos(a), 3.71 + 0.062 * scale, z + 2.656 * sin(a), 0.061, 0.062, 0.061);
      place(ball, ivory, x + 0.268 * scale * cos(a), 3.71 + 0.565 * scale, z + 0.69 * sin(a), 0.082, 0.201, 0.083);
    }
    box(pearl, x, 3.668, z, scale * 2.48, 0.13, 5.95);
    box(recess, x, 3.568, z, scale * 2.42, 0.066, 5.78);
    box(pearl, x, 3.503, z, scale * 2.38, 0.085, 5.69);
  }

  const leaf = own(new T.BufferGeometry());
  leaf.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [0, 0, -1, -0.69, 0.09, -0.29, 0.69, 0.09, -0.29, 0, 0.43, 0.12, -0.51, 0.22, 0.53, 0.51, 0.22, 0.53, 0, 0.08, 1],
      3,
    ),
  );
  leaf.setIndex([0, 1, 3, 0, 3, 2, 1, 4, 3, 2, 3, 5, 3, 4, 6, 3, 6, 5]);
  leaf.computeVertexNormals();
  const greens = ["#3a672f", "#7f952e", "#285531", "#91ac3a", "#254d24"];
  const blooms = ["#fb4384", "#be124e", "#d80659", "#fb7198", "#94083b"];
  const palmLeaf = own(new T.PlaneGeometry(0.3, 1.9, 2, 12));
  const vertices = palmLeaf.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const t = (vertices.getY(i) + 0.95) / 1.9;
    const x = vertices.getX(i);
    vertices.setXYZ(i, x * (0.04 + sin(PI * t) ** 0.55), sin(t * PI) * 0.43 - abs(x) * 0.45, t * 1.9);
  }
  palmLeaf.computeVertexNormals();
  function palm(x: number, z: number, size: number) {
    place(cylinder, "#805032", x, 1.52 * size, z, 0.103, 3 * size, 0.103);
    for (let j = 0; j < 26; j++) {
      const a = j * 2.4;
      const length = (0.63 + 0.36 * random()) * size;

      stamp.rotation.order = "YXZ";
      place(palmLeaf, greens[j % 5], x, 3 * size, z, length, length, length, flora, 0.63 - j * 0.078, a, random() - 0.5);
      stamp.rotation.order = "XYZ";
    }
  }
  // Layer irregular sprays over the parapets and trail them down the outer piers.
  function spray(x: number, y: number, z: number, size: number, flowers: boolean) {
    for (let i = 0; i < 28; i++) {
      const a = random() * tau,
        h = random() * 2 - 1;
      const r = Math.sqrt(1 - h * h) * size;
      const blossom = flowers && random() < 0.56;
      const palette = blossom ? blooms : greens;
      const color = palette[Math.floor(random() * palette.length)];
      const w = (0.064 + random() * 0.072) * (blossom ? 0.66 : 1);
      place(leaf, color, x + r * cos(a), y + size * h * 0.85, z + r * sin(a), w, w, w * 1.23, flora, a, h * 4, a * 2);
    }
  }
  function planter(x: number, z: number) {
    occlusion(x, z, 1.3, 1.3);
    place(vase, "#59756b", x, 0, z);
    gold(x, 0.681, z, 0.374, 0.024);
    gold(x, 0.124, z, 0.193, 0.026);
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7;
      spray(x + 0.205 * cos(a), 0.82 + random() * 0.1, z + 0.205 * sin(a), 0.175, true);
    }
    spray(x, 1, z, 0.23, true);
  }

  function arcade(count: number, principal = false, passage = false) {
    const width = count * bay;
    for (const side of [-1, 1]) {
      box(ivory, (width * 0.5 - 1.05) * side, 1.62, -3.24, 2.16, 3.25, 0.17);
      for (let i = 0; i < 7; i++) {
        const t = i / 6 - 0.5;
        box(recess, (width * 0.5 - 1.05 + t) * side, 1.793, -3.138, 0.049, 1.54, 0.057);
      }
      palm((width / 2 - 1.54) * side, -4.92, 1.28);
      palm((width / 2 - 3.1) * side, -4.77, 0.76);
      palm((width / 2 - 1.72) * side, -4.95, 0.88);
      box(ivory, (width / 2) * side, 1.6, -1.57, 0.37, 3.2, 3.15);
    }
    box(ivory, 0, 3.36, -1.45, width + 0.33, 0.18, 3.72);
    box(recess, 0, 3.266, -1.45, width + 0.35, 0.038, 3.62);
    box(pearl, 0, 3.45, -1.45, width + 0.5, 0.079, 3.87);
    const rails = passage
      ? [
          [-width / 2, -bay],
          [0, width / 2],
        ]
      : principal
        ? [
            [-width / 2, -bay / 2],
            [bay / 2, width / 2],
          ]
        : [[-width / 2, width / 2]];
    for (const [a, b] of rails) {
      const x = (a + b) / 2;
      box(ivory, x, 0.37, -3.15, b - a + 0.3, 0.74, 0.32);
      box(pearl, x, 0.777, -3.15, b - a + 0.42, 0.074, 0.42);
      box(ivory, x, 0.06, -3.08, b - a, 0.12, 0.5);
    }
    for (let i = 0; i <= count; i++) {
      const x = i * bay - width / 2;
      occlusion(x, 0, 1.33, 1.33);
      place(trunk, ivory, x, 0, 0);
      box(pearl, x, 0.16, 0, 0.385, 0.32, 0.385);
      box(recess, x, 0.047, 0, 0.457, 0.094, 0.457);
      box("#d9b786", x, 0.182, 0.194, 0.268, 0.207, 0.012);
      box(ivory, x, 0.182, 0.203, 0.244, 0.182, 0.012);
      place(diamond, brass, x, 0.182, 0.218, 0.069, 0.067, 0.014, gilded);
      box(pearl, x, 0.335, 0, 0.42, 0.066, 0.42);
      box(pearl, x, 2.085, 0, 0.418, 0.13, 0.45);
      box(recess, x, 2.014, 0, 0.388, 0.036, 0.395);
      for (const [y, r] of [
        [0.395, 0.129],
        [1.775, 0.143],
        [1.867, 0.139],
      ])
        gold(x, y, 0, r, 0.027);
      box(ivory, x, 1.66, -3.13, 0.29, 3.32, 0.34);
      if (i === count) break;
      const mid = x + bay / 2;
      const open = (passage && i === count / 2 - 1) || (principal && abs(mid) < 0.01);
      if (!open) for (let k = 0; k < 8; k++) spray(x + k * 0.28, 0.84, -3.25, 0.17 + random() * 0.08, false);
      place(arch, ivory, mid, 0, -0.13, 1, 1, 0.235);
      place(border, "#dfc8a4", mid, 0, 0.102, 1, 1, 0.045);
      place(border, pearl, mid, 0, 0.142, 1, 0.986, 0.03);
      place(arch, ivory, mid, 0, -3.29, 1, 1, 0.235);
      place(trim, pearl, mid, 3.215, 0.177, 1, 1, 1, inlay);
      for (const sign of [-1, 1]) {
        const cx = mid + sign * 0.814;
        place(cylinder, "#d0af81", cx, 2.883, 0.181, 0.109, 0.031, 0.109, solid, PI / 2);
        place(ball, pearl, cx, 2.883, 0.197, 0.078, 0.078, 0.047);
      }
      for (let j = 0; j < 8; j++) {
        place(cube, pearl, x + ((j + 0.5) * bay) / 8, 3.587, 0.244, 0.214, 0.214, 0.175, solid, 0, 0, PI / 4);
      }
      if (open) continue;
      if (i % 2 === 0) pendant(mid, -0.73);
      if (i === 0 || i === count - 1 || (principal && abs(mid) > 4 && abs(mid) < 5)) planter(mid, 0.57);
      else {
        chaise(mid, -0.195 - 0.18 * random());
        if (i % 2 === 0) {
          gold(x + 0.36, 0.205, -0.6, 0.034, 0.37);
          gold(x + 0.36, 0.041, -0.6, 0.17, 0.048);
          place(cylinder, pearl, x + 0.36, 0.401, -0.6, 0.226, 0.048, 0.226);
        }
      }
      if (i === 0 || i === count - 1 || (i === 2 && !principal) || (principal && abs(mid) > 4 && abs(mid) < 5)) {
        for (let j = 0; j < 11; j++) spray(mid + (j - 5) * 0.24, 3.6 + random() * 0.065, 0.245, 0.237, true);
        for (let j = 0; j < 42; j++) {
          const u = random() - 0.5,
            v = random() - 0.5;
          place(leaf, blooms[j % 5], mid + u * 1.95, 0.013, 0.53 + v * 0.95, 0.047, 0.02, 0.052, flora, 0, random() * PI);
        }
        for (let j = 0; j < 17; j++) {
          const t = j / 16;
          spray(mid + (t - 0.5) * 3.35, 3.68 + sin(PI * t) * 0.38 + random() * 0.16, 0.1 + random() * 0.33, 0.28, true);
        }
        for (let j = 0; j < 15; j++) {
          spray(mid + (i === 0 ? -0.9 : 0.92) + 0.11 * sin(j * 0.8), 3.68 - 0.146 * j, 0.39, 0.111 + random() * 0.115, j < 11);
        }
      }
    }
    if (principal) pavilion(0, -1.42, 3.025);
  }
  if (!mahe) {
    pool();
    axis(0, -7.7, 0);
    arcade(11, true);
    axis(-12.1, 1.1, PI / 2);
    arcade(8);
    axis(12.1, 1.1, -PI / 2);
    arcade(8, false, true);
    axis(0, 11.45, PI);
    arcade(11);
  }
  const terrace = flush();
  if (!mahe) {
    // The lake, distant shore and overlapping ridges keep the horizon continuous on a full orbit.
    place(patch, "#81aaab", 0, -1.86, 0, 410, 1, 410, wall);
    for (const [layer, color] of ["#a594a5", "#675868", "#31484a"].entries()) {
      const positions: number[] = [],
        indices: number[] = [];
      const radius = 177 - layer * 21;
      for (let i = 0; i <= 450; i++) {
        const a = (tau * i) / 450;
        const h =
          18 -
          layer * 5 +
          4 * cos(5 * a + layer) +
          2.35 * sin(9 * a + layer * 3) +
          sin(21 * a) +
          0.75 * sin(47 * a) +
          random() * 1.03;
        positions.push(radius * sin(a), -4, radius * cos(a), radius * sin(a), h, radius * cos(a));
        const k = 2 * i;
        if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
      const g = own(new T.BufferGeometry());
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      place(g, color, 20, 0, -21, 1, 1, 1, wall);
    }
    // The photographed east and north shores meet the reflective lake at the waterline.
    function shoreline(map: T.Texture, x: number, z: number, w: number, h: number, level: number, angle: number) {
      const shore = own(
        new T.ShaderMaterial({
          uniforms: { skyline: { value: map }, waterline: { value: level } },
          transparent: true,
          depthWrite: false,
          vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
          fragmentShader: `
      varying vec2 coord;
      uniform sampler2D skyline;
      uniform float waterline;
      void main() {
        vec3 col = texture2D(skyline,coord).rgb;
        float sky = waterline < .35 ? smoothstep(.24,.42,min(col.r,col.b)) : smoothstep(.045,.135,col.b-col.r);
        float shore = 1.-sky*smoothstep(waterline+.09,waterline+.21,coord.y);
        float sides = smoothstep(0.,.14,min(coord.x,1.-coord.x));
        float edge = sides * smoothstep(waterline-.025,waterline+.014,coord.y) * (1.-smoothstep(.77,.84,coord.y));
        gl_FragColor = vec4(col*vec3(1.34,1.14,.97) + vec3(.113,.088,.08),shore*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
        }),
      );
      const photo = new T.Mesh(own(new T.PlaneGeometry(w, h)), shore);
      photo.position.set(x, h * (0.5 - level), z);
      photo.rotation.y = angle;
      scene.add(photo);
    }
    if (skyline) shoreline(skyline, 122, -21, 145, 49.87, 0.268, -PI / 2);
    if (ghat) shoreline(ghat, 17, -131, 48, 36, 0.39, 0);
  }
  // Group by wing so the renderer can skip rooms behind the camera.
  function flush() {
    axis();
    const wing = new T.Group();
    scene.add(wing);
    for (const { geometry, material, matrices, colors } of batches.values()) {
      const mesh = own(new T.InstancedMesh(geometry, material, matrices.length));
      matrices.forEach((matrix, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, colors[i]);
      });
      mesh.castShadow = material !== wall && material !== shade && material !== inlay && material !== glow;
      mesh.receiveShadow = material !== wall && material !== shade && material !== glow;
      wing.add(mesh);
    }
    batches.clear();
    return wing;
  }
  flush();
  return {
    terrace,
    own,
    place,
    box,
    axis,
    deck,
    proxy,
    gold,
    frieze,
    occlusion,
    palm,
    spray,
    planter,
    pendant,
    pavilion,
    flush,
    solid,
    floor,
    gilded,
    inlay,
    glass,
    glow,
    flora,
    wall,
    ivory,
    pearl,
    recess,
    brass,
    wood,
    cube,
    cylinder,
    ball,
    arch,
    border,
    bevel,
    cushion,
    diamond,
    trunk,
    patch,
    leaf,
    trim,
    random,
  };
}
