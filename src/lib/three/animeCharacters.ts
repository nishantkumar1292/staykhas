import type * as THREE from "three";
import type { CharacterId } from "@/types/stay";

export const ANIME_CHARACTERS = [
  { id: "aarav", name: "Aarav", role: "Architectural Explorer", palette: "#0d896d", badge: "Rangefinder" },
  { id: "meera", name: "Meera", role: "Royal Heritage Traveler", palette: "#bd3050", badge: "Sun hat" },
  { id: "ren", name: "Ren", role: "Himalayan & Wilderness Nomad", palette: "#5564b5", badge: "Twilight lantern" },
  { id: "kaya", name: "Kaya", role: "Sanctuary Architect", palette: "#ce603d", badge: "Sketchbook" },
] as const;

const looks = {
  aarav: ["#c98560", "#241a23", "#503238", "#126956", "#f3dfbc", "#075c4f"],
  meera: ["#d99771", "#3a1c27", "#713438", "#9a512d", "#fff2d4", "#b0163a"],
  ren: ["#f2bd99", "#8190ae", "#dae4f4", "#315b86", "#ffebc9", "#27376c"],
  kaya: ["#e4a37e", "#713d32", "#bd7050", "#a56526", "#f7f1df", "#bb492e"],
};

function canvasMap(T: typeof THREE, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return { texture, ctx: canvas.getContext("2d")! };
}

function portrait(T: typeof THREE, skin: string, hair: string, iris: string) {
  const { ctx: c, texture } = canvasMap(T, 256);
  const oval = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  };
  function line(x: number, y: number, cx: number, cy: number, end: number, bottom: number, width: number, color: string) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(cx, cy, end, bottom);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.lineCap = "round";
  let last = -1;
  function paint(open: number) {
    if (last === open) return;
    last = open;
    c.fillStyle = skin;
    c.fillRect(0, 0, 256, 256);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(128 + side * 48, 143);
      c.scale(side, 1);
      const blush = c.createRadialGradient(16, 31, 0, 16, 31, 31);
      blush.addColorStop(0, "#e9495b85");
      blush.addColorStop(1, "#f0505000");
      oval(16, 31, 32, 20, blush);
      line(-18, -36, 2, -48, 21, -39, 4, hair);
      c.translate(0, 9 * (1 - open));
      if (open > 0) {
        c.scale(1, open);
        oval(0, 0, 24, 19, "#fff6ec");
        const jewel = c.createLinearGradient(0, -21, 0, 20);
        jewel.addColorStop(0, "#181325");
        jewel.addColorStop(0.7, iris);
        jewel.addColorStop(1, "#ffc771");
        oval(-1, 0, 15, 19, jewel);
        oval(-1, -2, 8, 13, "#20192c");
        oval(-7 * side, -8, 5.3, 5.3, "#fff");
        oval(6 * side, 9, 2.8, 2.8, "#fff6ce");
        line(-23, -2, -4, -32, 24, -11, 6, "#2b1926");
        line(15, -15, 23, -9, 29, -19, 4, "#2b1926");
        line(9, 18, 18, 16, 21, 10, 2, hair);
      } else line(-20, -1, 3, 13, 24, -4, 5, "#2b1926");
      c.restore();
    }
    oval(127, 171, 3, 2.2, "#a45345");
    line(112, 190, 128, 204, 144, 190, 3.4, "#7c3038");
    texture.needsUpdate = true;
  }
  paint(1);
  return { texture, paint };
}

export type CharacterPose = ReturnType<typeof createCharacterMotion>["pose"];

export interface CharacterRig {
  root: THREE.Group;
  lanternMount?: THREE.Object3D;
  update(dt: number, pose: CharacterPose, elapsed: number): void;
  resetPhysics?(): void;
  dispose(): void;
}

// Keep the light count constant so changing travelers never recompiles the entire estate.
function beltLantern(T: typeof THREE, player: THREE.Group, daylight: boolean) {
  const group = new T.Group();
  const brass = new T.MeshStandardMaterial({ color: "#d69a4c", metalness: 0.64, roughness: 0.34 });
  const flame = new T.MeshStandardMaterial({ color: "#ffe6a8", emissive: "#ff932d" });
  const lamp = new T.Mesh(new T.CylinderGeometry(0.047, 0.043, 0.116, 8), flame);

  const rim = new T.CylinderGeometry(0.045, 0.063, 0.032, 8);
  for (const sign of [-1, 1]) {
    const cap = new T.Mesh(rim, brass);
    cap.position.y = sign * 0.068;
    cap.scale.y = sign;
    lamp.add(cap);
  }
  const hook = new T.Mesh(new T.TorusGeometry(0.03, 0.005, 5, 12), brass);
  hook.position.y = 0.106;
  const light = new T.PointLight(0xffb55e, 0, 6.5, 2);
  light.position.set(0.2, -0.13, -0.2);
  lamp.add(hook);
  group.add(lamp);
  if (!daylight) group.add(light);
  return {
    attach(mount?: THREE.Object3D) {
      (mount ?? player).add(group);
      lamp.visible = !!mount;
      light.intensity = 0;
    },
    update(t: number, night: number) {
      if (!lamp.visible) return;
      const glow = T.MathUtils.smoothstep(night, 0.35, 0.95) * (1 + 0.04 * Math.sin(t * 9));
      light.intensity = 0.4 * glow;
      flame.emissiveIntensity = 0.14 + glow * 2;
    },
    dispose() {
      group.removeFromParent();
      for (const resource of [brass, flame, lamp.geometry, rim, hook.geometry, light]) resource.dispose();
    },
  };
}

// Keep the stride, landing and ground effects continuous through a streamed rig swap.
export function createCharacterMotion(T: typeof THREE, root: THREE.Group, daylight = false) {
  const lantern = beltLantern(T, root, daylight);
  const { texture, ctx } = canvasMap(T, 64);
  const resources = new Set<{ dispose(): void }>([texture]);
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.52, "#ffffff88");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shade = new T.MeshBasicMaterial({ map: texture, color: "#190f19", transparent: true, depthWrite: false });
  const shadowBlob = new T.Mesh(new T.PlaneGeometry(0.83, 0.57).rotateX(-Math.PI / 2), shade);
  resources.add(shade).add(shadowBlob.geometry);
  root.add(shadowBlob);
  // Three shares the default sprite quad across renderers. Own one per explorer for cleanup.
  const sparkQuad = new T.PlaneGeometry();
  resources.add(sparkQuad);
  const sparks = Array.from({ length: 8 }, () => {
    const mat = new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    mat.color.setRGB(2.6, 1.48, 0.62);
    resources.add(mat);
    const sprite = new T.Sprite(mat);
    sprite.geometry = sparkQuad;
    sprite.visible = false;
    root.add(sprite);
    return { sprite, life: 0 };
  });
  let heading = 0, foot = 0, wasGrounded = true;
  const pose = { gait: 0, motion: 0, sprint: 0, air: 0, cushion: 0, turn: 0 };
  function update(dt: number, speedNorm: number, grounded: boolean, sprinting: boolean, groundOffset: number) {
    const { sin, cos } = Math;
    const damp = (v: number, target: number, rate: number) => T.MathUtils.damp(v, target, rate, dt);
    const angle = root.rotation.y - heading;
    heading = root.rotation.y;
    pose.turn = damp(pose.turn, T.MathUtils.clamp(Math.atan2(sin(angle), cos(angle)) * 4, -0.24, 0.24), 9);
    pose.motion = damp(pose.motion, Math.min(1, speedNorm * 2.3), 13);
    pose.sprint = damp(pose.sprint, sprinting ? speedNorm : 0, 10);
    if (grounded !== wasGrounded) pose.cushion = grounded ? 0.095 : 0;
    wasGrounded = grounded;
    pose.cushion = damp(pose.cushion, 0, 12);
    pose.air = damp(pose.air, grounded ? 0 : 1, 12);
    pose.gait += dt * (6.3 + speedNorm * 6.4) * pose.motion;
    const { air, gait, sprint } = pose;
    shadowBlob.position.y = groundOffset + 0.018;
    shade.opacity = 0.58 - 0.31 * air;
    const beat = Math.floor(gait / Math.PI + 0.5);
    if (foot !== beat && sprint > 0.35 && grounded) {
      for (let i = 0; i < 4; i++) {
        const puff = sparks[i + (beat % 2) * 4];
        puff.life = 1;
        puff.sprite.position.set((beat % 2 ? 0.1 : -0.1) + (i - 1.5) * 0.065, 0.038, -0.14 - i * 0.026);
      }
    }
    foot = beat;
    sparks.forEach(({ sprite, life }, i) => {
      sprite.visible = life > 0 && grounded;
      if (!sprite.visible) {
        sparks[i].life = 0;
        return;
      }
      sprite.position.y += dt * (0.3 + i % 3 * 0.27);
      sprite.position.z -= dt * 4.3;
      sprite.material.opacity = life * 0.56;
      sprite.scale.setScalar(life * 0.116);
      sparks[i].life -= dt * 3.65;
    });
  }
  return {
    pose, update, lantern,
    dispose() {
      lantern.dispose();
      for (const resource of resources) resource.dispose();
    },
  };
}

type Row = [y: number, width: number, depth: number, x?: number, z?: number];

export function createAnimeCharacter(T: typeof THREE, id: CharacterId): CharacterRig {
  const [skin, hair, shine, iris, linen, accent] = looks[id];
  const meera = id === "meera", ren = id === "ren", kaya = id === "kaya";
  const gold = "#ffca69", leather = "#6b392b", ink = "#252337", hem = "#c89450";
  const root = new T.Group();
  root.name = id;
  root.scale.setScalar(1.55 / (kaya ? 1.61 : 1.64));
  function pivot(parent: THREE.Group, x = 0, y = 0, z = 0) {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  const pelvis = pivot(root, 0, 0.69);
  const torso = pivot(pelvis);
  const head = pivot(torso, 0, 0.497);
  const hairTail = pivot(head, 0, 0.2, -0.174);
  const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.61 });
  const silk = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.08 });
  const resources = new Set<{ dispose(): void }>([fabric, silk]);
  function attach(parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material) {
    resources.add(geo).add(mat);
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // Batch the colored pieces of each rigid joint into a single indexed draw.
  const pieces = new Map<THREE.Group, { positions: number[]; colors: number[]; indices: number[] }>();
  const tint = new T.Color();
  function piece(parent: THREE.Group, color: string, geometry: THREE.BufferGeometry) {
    if (!pieces.has(parent)) pieces.set(parent, { positions: [], colors: [], indices: [] });
    const { positions, colors, indices } = pieces.get(parent)!;
    const base = positions.length / 3;
    tint.set(color);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      positions.push(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
      colors.push(tint.r, tint.g, tint.b);
    }
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? vertices.count); i++) indices.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
  }
  function oval(p: THREE.Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    piece(p, color, new T.SphereGeometry(1, 12, 8).scale(w, h, d).rotateZ(roll).translate(x, y, z));
  }
  function box(p: THREE.Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    piece(p, color, new T.BoxGeometry(w, h, d).rotateZ(roll).translate(x, y, z));
  }
  // Elliptical sections, ordered hem to collar. Offsetting their centres sculpts the swept locks.
  function cut(p: THREE.Group, color: string, rows: Row[], n = 12) {
    const vertices: number[] = [], indices: number[] = [];
    rows.forEach(([y, w, d, x = 0, z = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n;
        vertices.push(x + w * Math.sin(a), y, z + d * Math.cos(a));
        if (!j) continue;
        const k = (j - 1) * n + i, next = (j - 1) * n + (i + 1) % n;
        indices.push(k, next, k + n, next, next + n, k + n);
      }
    });
    const top = (rows.length - 1) * n;
    for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, top, top + i, top + i + 1);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    piece(p, color, geo);
  }

  const face = portrait(T, skin, hair, iris);
  resources.add(face.texture);
  const skull = new T.SphereGeometry(1, 36, 24);
  const { position, uv } = skull.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    uv.setXY(i, x * 0.5 + 0.5, y * 0.5 + 0.5);
    position.setX(i, x * (1 - 0.28 * Math.max(0, -y) ** 2));
  }
  skull.scale(0.186, 0.192, 0.172).translate(0, 0.169, 0.018);
  attach(head, skull, new T.MeshStandardMaterial({ map: face.texture, roughness: 0.84 }));
  oval(torso, skin, 0, 0.47, 0, 0.079, 0.114, 0.079);
  oval(head, hair, 0, 0.225, -0.045, 0.208, 0.202, 0.177);
  oval(head, hair, 0, 0.293, 0.014, 0.195, 0.129, 0.163);
  for (const side of [-1, 1]) {
    oval(head, skin, side * 0.175, 0.137, 0.011, 0.033, 0.046, 0.026);
    if (meera || kaya) oval(head, gold, side * 0.19, 0.088, 0.047, 0.014, 0.03, 0.014);
    cut(head, hair, [[kaya ? -0.037 : 0.08, 0.003, 0.003, side * 0.147, 0.098],
      [0.184, 0.037, 0.051, side * 0.174, 0.087], [0.313, 0.048, 0.064, side * 0.135, 0.071]]);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.045, z = 0.159 - 0.007 * i * i;
    const sweep = ren ? -0.073 : meera ? Math.sign(i) * 0.05 : 0.036;
    cut(head, i === -2 || (ren && i === 1) ? shine : hair, [
      [0.191 + 0.016 * Math.cos(i * 4) + (meera ? 0.04 : 0), 0.002, 0.003, x + sweep, z + 0.034],
      [0.27, 0.052, 0.035, x + sweep * 0.32, z], [0.334, 0.052, 0.05, x, z - 0.032],
      [0.401 - i * i * 0.005, 0.012, 0.013, x * 0.59, 0.023],
    ]);
  }
  for (let i = -5; i <= 5; i++) {
    const x = Math.sin(i * 0.3), z = -Math.cos(i * 0.3);
    const tip = kaya ? -0.032 + Math.abs(i) * 0.008 : 0.052 + Math.sin(i * 4) * 0.031;
    const flare = ren ? 0.254 : kaya ? 0.205 : 0.217;
    cut(hairTail, i % 3 === 1 ? shine : hair, [
      [tip - 0.2, kaya ? 0.029 : 0.002, 0.005, x * flare - (ren ? 0.049 : 0), 0.174 + z * flare],
      [-0.049, 0.06, 0.051, x * 0.17, 0.164 + z * 0.174],
      [0.087, 0.067, 0.059, x * 0.152, 0.149 + z * 0.151],
      [0.184, 0.023, 0.021, x * 0.082, 0.139 + z * 0.08],
    ], 8);
  }
  if (meera) {
    cut(head, "#e6b169", [[0.32, 0.352, 0.334], [0.352, 0.217, 0.213], [0.436, 0.172, 0.174], [0.45, 0.135, 0.138]], 36);
    cut(head, accent, [[0.35, 0.22, 0.216], [0.381, 0.208, 0.204]], 32);
    for (const r of [0.255, 0.28, 0.305, 0.35]) {
      piece(head, gold, new T.TorusGeometry(r, 0.005, 5, 36).rotateX(1.57).scale(1, 1, 0.95).translate(0, 0.402 - r * 0.23, 0));
    }
    oval(head, gold, 0.183, 0.378, -0.12, 0.038, 0.038, 0.038);
  } else if (!kaya) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.068;
      cut(head, ren && i !== -1 ? shine : hair, [[0.323, 0.071, 0.085, x, -0.053],
        [0.394, 0.061, 0.061, x * 1.2, -0.094],
        [0.446 - 0.03 * Math.abs(i), 0.001, 0.001, x * 1.32 + (ren ? -0.098 : 0.078), -0.135]]);
    }
  }
  const pony = pivot(head, 0, 0.196, -0.214);
  if (meera) {
    oval(pony, gold, 0, 0, 0, 0.069, 0.062, 0.05);
    cut(pony, hair, [[-0.51, 0.002, 0.003, 0.064, -0.093], [-0.36, 0.071, 0.048, 0, -0.083],
      [-0.149, 0.085, 0.081, 0, -0.094], [-0.018, 0.057, 0.062, 0, -0.045]]);
  }

  const length = kaya ? -0.231 : meera ? -0.174 : -0.105;
  const coat = pivot(pelvis);
  cut(coat, linen, [[length + 0.013, 0.218, 0.167], [0, 0.19, 0.133], [0.087, 0.163, 0.112]], 24);
  cut(coat, hem, [[length, 0.224, 0.172], [length + 0.017, 0.221, 0.17]], 24);
  cut(torso, linen, [[0.082, 0.145, 0.101], [0.15, 0.128, 0.096],
    [0.32, 0.174, 0.123], [0.398, 0.173, 0.095], [0.442, 0.088, 0.08]], 20);
  cut(pelvis, kaya ? accent : meera ? gold : leather, [[0.07, 0.18, 0.123], [0.149, 0.15, 0.113]]);
  box(pelvis, gold, 0, 0.112, 0.119, 0.059, 0.041, 0.014);
  for (let i = 0; i < 4; i++) oval(torso, gold, 0.036, 0.192 + 0.061 * i, 0.113, 0.013, 0.013, 0.012);
  cut(torso, accent, [[0.351, ren ? 0.237 : 0.16, 0.136], [0.404, ren ? 0.243 : 0.192, 0.151],
    [0.45, 0.138, 0.126], [0.483, 0.104, 0.104]]);
  oval(torso, gold, 0, 0.381, 0.147, 0.035, 0.041, 0.012);
  oval(torso, accent, 0, 0.381, 0.158, 0.019, 0.023, 0.009);

  const scarfSegments: THREE.Group[] = [];
  const cape = meera || ren;
  const span = cape ? 0.154 : kaya ? 0.027 : 0.057;
  const step = meera ? 0.155 : 0.126;
  let joint = pivot(kaya ? hairTail : torso, kaya ? 0 : cape ? 0 : -0.088, kaya ? -0.014 : 0.425, kaya ? -0.041 : -0.127);
  for (let i = 0; i < 5; i++) {
    scarfSegments.push(joint);
    const width = span * (1 + (cape ? 0.108 : 0.038) * i);
    const bottom = width + span * (cape ? 0.108 : 0.038);
    cut(joint, kaya ? "#ffcc74" : accent, [[-step - 0.004, bottom, 0.025], [0, width, 0.025]]);
    for (const s of [-1, 1]) {
      cut(joint, gold, [[-step, 0.006, 0.007, s * bottom * 0.86, -0.014],
        [0, 0.006, 0.007, s * width * 0.86, -0.014]], 6);
    }
    if (i === 4) box(joint, gold, 0, -step + 0.022, -0.02, bottom * 1.74, 0.014, 0.014);
    if (cape && (i === 1 || i === 3)) {
      box(joint, gold, 0, -step / 2, -0.027, 0.063, 0.063, 0.009, Math.PI / 4);
      box(joint, accent, 0, -step / 2, -0.033, 0.043, 0.043, 0.008, Math.PI / 4);
    }
    joint = pivot(joint, 0, -step);
  }
  if (kaya) for (const s of [-1, 1]) oval(hairTail, gold, s * 0.053, 0, -0.052, 0.068, 0.037, 0.028, s * 0.36);

  const lanternMount = ren ? pivot(pelvis, 0.179, -0.012, 0.161) : undefined;
  if (ren || id === "aarav") {
    for (const side of [-1, 1]) box(torso, leather, 0, 0.257, 0.122 * side, 0.033, 0.452, 0.014, -0.71);
    if (ren) {
      box(torso, leather, -0.169, 0.059, 0.058, 0.154, 0.174, 0.127);
      box(torso, "#ac5d38", -0.17, 0.099, 0.123, 0.155, 0.079, 0.024);
      box(torso, gold, -0.17, 0.069, 0.142, 0.035, 0.031, 0.014);
    } else {
      box(torso, ink, -0.072, 0.156, 0.156, 0.209, 0.122, 0.082);
      box(torso, gold, -0.072, 0.207, 0.156, 0.212, 0.036, 0.086);
      box(torso, ink, -0.139, 0.207, 0.201, 0.049, 0.026, 0.009);
      oval(torso, hem, -0.061, 0.151, 0.203, 0.055, 0.055, 0.031);
      oval(torso, "#1d3847", -0.061, 0.151, 0.226, 0.04, 0.04, 0.02);
    }
  } else if (kaya) {
    box(torso, leather, 0.159, 0.022, 0.058, 0.084, 0.235, 0.173, 0.13);
    box(torso, linen, 0.16, 0.026, 0.067, 0.064, 0.226, 0.175, 0.13);
    box(torso, gold, 0.157, 0.054, 0.062, 0.098, 0.022, 0.195, 0.13);
  }

  function limbs(side: number) {
    const arm = pivot(torso, side * 0.18, 0.369);
    const elbow = pivot(arm, 0, -0.217);
    const sleeve = ren ? accent : linen;
    oval(arm, sleeve, 0, -0.042, 0, 0.073, 0.105, 0.077);
    cut(arm, sleeve, [[-0.227, 0.053, 0.052], [-0.079, 0.072, 0.071]]);
    cut(elbow, sleeve, [[-0.177, 0.05, 0.051], [-0.041, 0.061, 0.06], [0.022, 0.054, 0.054]]);
    cut(elbow, hem, [[-0.186, 0.053, 0.052], [-0.154, 0.054, 0.055]]);
    oval(elbow, skin, 0, -0.221, 0, 0.043, 0.069, 0.045);
    oval(elbow, skin, -0.027 * side, -0.211, 0.031, 0.018, 0.035, 0.021);
    const leg = pivot(pelvis, 0.087 * side);
    const knee = pivot(leg, 0, -0.304);
    const pants = meera ? "#f8dbb0" : ink;
    cut(leg, pants, [[-0.32, 0.065, 0.068], [-0.17, 0.076, 0.08], [-0.038, 0.073, 0.085], [0.017, 0.052, 0.06]]);
    cut(knee, pants, [[-0.284, 0.048, 0.046], [-0.082, 0.069, 0.073], [0.022, 0.065, 0.069]]);
    cut(knee, leather, [[-0.35, 0.061, 0.077], [-0.266, 0.059, 0.057], [-0.178, 0.07, 0.065]]);
    cut(knee, hem, [[-0.208, 0.07, 0.066], [-0.186, 0.072, 0.067]]);
    oval(knee, leather, 0, -0.328, 0.038, 0.072, 0.057, 0.119);
    oval(knee, ink, 0, -0.365, 0.04, 0.073, 0.021, 0.122);
    return { arm, elbow, leg, knee, side };
  }
  const limbsBySide = [limbs(-1), limbs(1)];
  for (const [parent, data] of pieces) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(data.positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(data.colors, 3));
    geo.setIndex(data.indices);
    geo.computeVertexNormals();
    attach(parent, geo, parent === head || parent === pony || parent === hairTail || scarfSegments.includes(parent) ? silk : fabric);
  }
  pieces.clear();
  const cloth = (coat.children[0] as THREE.Mesh).geometry.attributes.position;
  const rest = cloth.array.slice();

  function update(_dt: number, { gait, motion, sprint, air, cushion, turn }: CharacterPose, t: number) {
    const { sin, cos, abs } = Math;
    const stride = motion * (1 - air);
    const swing = sin(gait) * stride;
    const breath = sin(t * 2.36);
    const blink = abs((t + 1.2) % 4.13 - 2.065);
    face.paint(blink < 0.045 ? 0 : blink < 0.092 ? 0.45 : 1);
    pelvis.position.y = 0.69 + 0.036 * stride * abs(cos(gait)) - 0.041 * abs(swing) - cushion;
    pelvis.rotation.set(0, swing * 0.12, -turn * motion);
    torso.scale.y = 1 + breath * 0.009 - cushion;
    torso.rotation.set(0.045 * motion + 0.24 * sprint + 0.12 * air + cushion, -swing * 0.25, -swing * 0.035);
    head.rotation.set(-0.16 * sprint + 0.025 * breath, 0.23 * sin(t * 0.89) * (1 - motion) + swing * 0.07, turn * 0.32);
    for (const { arm, elbow, leg, knee, side } of limbsBySide) {
      const lift = Math.max(0, cos(gait) * side) * stride;
      leg.rotation.x = -side * swing * (0.47 + sprint * 0.31) - lift * 0.37 - air * (side > 0 ? 0.96 : 0.18) - cushion * 4;
      knee.rotation.x = 0.055 + lift * (0.64 + sprint * 0.67) + air * 0.86 + cushion * 7;
      arm.rotation.set(side * swing * (0.47 + sprint * 0.37) + 0.09 - air * side * 0.7, 0, side * ((ren ? 0.27 : 0.174) + air * 0.87 + breath * 0.018));
      elbow.rotation.x = -0.19 - 0.78 * sprint - air * 0.39;
    }
    // Lift the cloth over the leading thigh, independently on either side.
    for (let i = 0; i < cloth.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      if (y >= 0) continue;
      const leg = x < 0 ? left.leg : right.leg;
      const lift = Math.max(0, -Math.sign(z) * leg.rotation.x);
      cloth.setXYZ(i, x, y * cos(lift), z - Math.sign(z) * y * sin(lift) * 1.25);
    }
    cloth.needsUpdate = true;
    scarfSegments.forEach((segment, i) => {
      const flutter = sin(4 * t - i * 0.9) * (0.039 + sprint * 0.074);
      segment.rotation.x = (i ? -0.051 : 0.31 + motion * 0.29 + sprint * 0.44 + air * 0.37) + flutter;
      segment.rotation.z = i ? 0.024 * sin(gait - i) : 0.082 * sin(t * 2) + turn * 1.4 + (cape ? 0 : -0.16);
    });
    hairTail.rotation.set(0.032 * breath + 0.051 * swing, -turn * 0.38, 0.036 * swing);
    pony.rotation.set(0.13 + 0.39 * sprint + 0.18 * air + 0.12 * stride * cos(2 * gait), 0, 0.24 * swing + turn);
  }
  const [left, right] = limbsBySide;
  return {
    root, lanternMount, update,
    dispose() {
      root.removeFromParent();
      for (const resource of resources) resource.dispose();
      root.clear();
    },
  };
}
