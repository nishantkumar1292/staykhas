import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PalaceKit } from "./poolTerrace";
import { lattice } from "./palaceSuite";
import { lakeTour, maheTour, roomPoint, type Room } from "./palaceTour";

const { PI } = Math;
const teak = "#542715",
  linen = "#fff5e5",
  ink = "#1c3436";

function roomDoors(k: PalaceKit, rooms: Room[]) {
  // A single atlas keeps all of the numbered brass plaques in one draw.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 704;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = teak;
  ctx.fillRect(0, 0, 1024, 704);
  ctx.fillStyle = "#ffdfa3";
  ctx.textAlign = "center";
  ctx.font = "46px Georgia, serif";
  const signs = rooms.map((r, i) => {
    const j = i % 8,
      b = Math.floor(i / 8);
    ctx.fillText(r.label.match(/\d+/)![0], 128 * j + 64, b * 64 + 47);
    const g = new T.PlaneGeometry(0.345, 0.174);
    const uv = g.attributes.uv;
    for (let n = 0; n < 4; n++) uv.setXY(n, (j + uv.getX(n)) / 8, 1 - (b + 1 - uv.getY(n)) / 11);
    const { x, z } = roomPoint(r, 1.37, 3.92);
    return g.rotateY(r.yaw).translate(x, r.y + 1.61, z);
  });
  const map = k.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  k.place(k.own(mergeGeometries(signs)), linen, 0, 0, 0, 1, 1, 1, k.own(new T.MeshBasicMaterial({ map })));
  signs.forEach((g) => g.dispose());
}

export function buildRooms(k: PalaceKit, mahe: boolean) {
  const {
    box,
    place,
    proxy,
    axis,
    pearl,
    ivory,
    brass,
    recess,
    wood,
    gilded,
    solid,
    patch,
    ball,
    cushion,
    bevel,
    cylinder,
    arch,
    glass,
    occlusion,
  } = k;
  const { rooms } = mahe ? maheTour : lakeTour;
  const rug = mahe ? undefined : lattice(k, true);
  const screen = mahe ? undefined : lattice(k);
  const drape = k.own(new T.PlaneGeometry(1, 1, 36, 8));
  const p = drape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setXYZ(i, x * (0.54 + 1.9 * (y + 0.14) ** 2), y, 0.05 * Math.cos(10 * PI * x) + 0.095 * Math.cos(2 * PI * y));
  }
  drape.computeVertexNormals();
  const wallPanel = k.own(new T.PlaneGeometry(1.8, 0.76).rotateY(-PI / 2));
  const shade = k.own(new T.CylinderGeometry(0.12, 0.19, 0.26, 14));
  const band = k.frieze(2.9, 0.18);
  const panels = mahe ? "#73402b" : "#c2985c";
  const plaster = mahe ? "#ffe2ad" : ivory;
  const outside = mahe ? "#eeac40" : pearl;
  const frame = mahe ? teak : recess;
  const groups: { wing: T.Group; x: number; z: number }[] = [];
  function block(r: Room, u: number, v: number, w: number, d: number, h: number, base = 0) {
    const { x, z } = roomPoint(r, u, v);
    proxy(x, z, r.yaw ? d : w, r.yaw ? w : d, h, r.y + base);
  }
  roomDoors(k, rooms);
  for (const r of rooms) {
    axis(r.x, r.z, r.yaw, r.y);
    const balcony = !mahe || r.y === 7.2;
    // Shared side partitions, continuous floors, open gallery door and shaded loggia.
    for (const s of [-1, 1]) {
      box(plaster, 2.345 * s, 1.69, 0, 0.11, 3.4, 7.58);
      block(r, 2.34 * s, 0, 0.12, 7.6, 3.4);
      box(outside, 1.685 * s, 1.7, 3.71, 1.43, 3.4, 0.18);
      block(r, 1.685 * s, 3.71, 1.43, 0.18, 3.4);
      box(plaster, 1.96 * s, 1.7, -3.71, 0.88, 3.4, 0.18);
      block(r, 1.96 * s, -3.71, 0.88, 0.18, 3.4);
      box(frame, 0.95 * s, 1.37, 3.7, 0.127, 2.74, 0.31);
      box(frame, 1.49 * s, 1.39, -3.7, 0.13, 2.78, 0.28);
      box(teak, 1.91 * s, 1.38, 3.816, 0.69, 2.62, 0.054);
      for (const y of [0.55, 1.38, 2.21]) box(wood, 1.91 * s, y, 3.852, 0.55, 0.73, 0.035);
      if (balcony) {
        box(plaster, s * 2.33, 0.49, -4.65, 0.14, 0.98, 1.7);
        block(r, s * 2.33, -4.65, 0.14, 1.7, 1);
      }
    }
    box(brass, 1.37, 1.61, 3.859, 0.38, 0.21, 0.102, gilded);
    box(outside, 0, 3.025, 3.71, 1.94, 0.75, 0.18);
    box(frame, 0, 2.67, 3.7, 2.12, 0.14, 0.32);
    block(r, 0, 3.7, 1.94, 0.3, 0.76, 2.64);
    box(plaster, 0, 3.1, -3.71, 3.04, 0.6, 0.18);
    if (!mahe) place(arch, pearl, 0, 0, -3.87, 1.53, 1, 0.36);
    else box(teak, 0, 2.81, -3.71, 3.2, 0.14, 0.28);
    block(r, 0, -3.71, 3.08, 0.3, 0.91, 2.49);
    const rail = balcony ? -5.38 : -3.76;
    box(frame, 0, 0.93, rail, 4.8, 0.097, 0.21);
    box(plaster, 0, 0.108, rail, 4.8, 0.216, 0.2);
    for (let j = -9; j <= 9; j++) box(mahe ? teak : ivory, j * 0.24, 0.54, rail, 0.07, 0.72, 0.08);
    block(r, 0, rail, 4.8, 0.19, 0.98);
    if (balcony) {
      box(ivory, 0, -0.137, -4.65, 4.8, 0.27, 1.7);
      block(r, 0, -4.65, 4.8, 1.7, 0);
    }
    box(ivory, 0, 3.45, 0, 4.8, 0.19, 7.6);
    block(r, 0, 0, 4.8, 7.6, 0.24, 3.355);
    block(r, 0, 0, 4.8, 7.6, 0);
    box(mahe ? "#9e4b30" : "#e7c59e", 0, -0.028, 0, 4.8, 0.054, 7.6);
    if (!mahe) {
      for (const s of [-1, 1]) {
        box("#825835", s * 2.01, 0.004, 0, 0.047, 0.009, 6.7);
        box("#825835", 0, 0.004, s * 3.37, 4.067, 0.009, 0.046);
      }
    }
    for (const s of [-1, 1]) {
      box(frame, s * 2.26, 0.09, 0, 0.08, 0.18, 7.33);
      box(frame, s * 2.21, 3.19, 0, 0.18, 0.16, 7.4);
    }
    if (mahe) {
      for (const z of [-3, -2, -1, 0, 1, 2, 3]) box(ivory, 0, 3.25, z, 4.52, 0.24, 0.16);
      for (const s of [-1, 1]) box(ink, 0, 0.004, s * 2.77, 4.5, 0.01, 0.13);
    }
    block(r, -1.12, 0, 2.31, 2.15, 0.78);
    for (const s of [-1, 1]) block(r, -1.91, s * 1.47, 0.68, 0.62, 0.8);
    block(r, 1.9, 1.4, 0.64, 1.95, 0.82);
    block(r, -1.67, -2.7, 0.91, 0.89, 1);
  }
  k.flush();

  // Cull upholstery and cutwork in small groups. Keep shells, floors and railings permanent.
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    axis(r.x, r.z, r.yaw, r.y);
    const rich = r.canopy;
    const color = mahe
      ? ["#954733", "#634f36", "#754333"][i % 3]
      : ["#7a2534", "#245d5d", "#24517a", "#bf7842", "#7a475c"][i % 5];
    if (screen) {
      place(wallPanel, color, 2.249, 1.95, -1.14, 1, 1, 1, screen);
      for (const z of [-2.09, -0.19]) box(panels, 2.24, 1.95, z, 0.083, 0.91, 0.1);
      for (const y of [1.53, 2.37]) box(panels, 2.24, y, -1.14, 0.083, 0.089, 1.99);
      for (const s of [-1, 1]) {
        box(recess, s * 2.22, 2.91, 0, 0.141, 0.087, 7.4);
        box(brass, s * 2.15, 3.11, 0, 0.059, 0.057, 7.4, gilded);
        box(panels, -2.227, 1.51, s * 1.89, 0.089, 2.85, 0.081);
      }
      for (let j = -5; j <= 5; j++)
        place(k.diamond, brass, -2.222, 2.5 + 0.26 * Math.cos(j * 0.32), j * 0.21, 0.062, 0.14, 0.112, gilded);
      box(color, -2.232, 2.34, 0, 0.081, 0.08, 2.38);
    }
    if (rug) {
      box(color, -0.45, 0.011, 0, 3.39, 0.021, 3.15);
      place(patch, linen, -0.45, 0.026, 0, 3.25, 1, 3, rug);
    }
    occlusion(-1.05, 0, 3.5, 3.25);
    box(teak, -1.19, 0.31, 0, 2.18, 0.34, 2.03);
    box(teak, -2.18, 0.84, 0, 0.12, 1.48, 2.16);
    box(color, -2.09, 1.04, 0, 0.09, 0.91, 1.98);
    place(bevel, linen, -1.06, 0.56, 0, 2.12, 0.31, 2.07);
    place(bevel, color, -0.4, 0.722, 0, 0.59, 0.062, 2.1);
    for (const s of [-1, 1]) {
      place(cushion, pearl, -1.75, 0.81, s * 0.47, 0.56, 0.21, 0.85, solid, 0, 0, -0.22);
      place(cushion, color, -1.47, 0.888, s * 0.34, 0.23, 0.44, 0.58, solid, 0, 0, -0.28);
      box(brass, -0.4 + s * 0.205, 0.76, 0, 0.019, 0.012, 2.05, gilded);
      for (const x of [-2.14, -0.124]) {
        const h = rich ? 2.68 : 1.02;
        place(cylinder, teak, x, h / 2, s * 1.04, 0.051, h, 0.051);
        place(ball, brass, x, h, s * 1.04, 0.082, 0.117, 0.082, gilded);
      }
      if (rich) box(teak, -1.13, 2.58, s * 1.04, 2.09, 0.09, 0.079);
      const z = s * 1.47;
      box(teak, -1.91, 0.32, z, 0.57, 0.61, 0.6);
      box(panels, -1.91, 0.66, z, 0.66, 0.08, 0.65);
      k.gold(-1.91, 0.93, z, 0.038, 0.48);
      place(shade, linen, -1.91, 1.23, z, 1, 1, 1, glass);
      place(patch, "#ffc581", -2.265, 1.3, z, 1.55, 1, 1.5, k.glow, PI / 2, PI / 2);
      place(drape, rich ? "#efcda2" : linen, 1.35 * s, 1.45, -3.35, 1.03, 2.87, 1);
      box(brass, 1.36 * s, 1.06, -3.175, 0.637, 0.064, 0.05, gilded);
      if (mahe) for (let j = 0; j < 11; j++) box(teak, s * 1.93, 0.33 + 0.216 * j, -3.52, 0.62, 0.157, 0.09);
    }
    if (rich) box(linen, -1.13, 2.601, 0, 2.05, 0.055, 2.05);
    box(teak, 0, 2.925, -3.35, 3.83, 0.067, 0.074);
    if (!mahe) place(band, linen, 0, 2.8, -3.34, 1, 1, 1, k.inlay);
    k.pendant(0.68, -0.7);
    // Window reading chair, writing desk, framed wall panels and lamp.
    place(bevel, teak, -1.67, 0.27, -2.7, 0.92, 0.51, 0.87);
    place(cushion, color, -1.67, 0.56, -2.7, 0.9, 0.19, 0.82);
    place(cushion, color, -2, 0.87, -2.7, 0.23, 0.79, 0.86, solid, 0, 0, 0.13);
    for (const z of [0.57, 2.23]) box(teak, 1.89, 0.39, z, 0.6, 0.78, 0.1);
    box(teak, 1.89, 0.81, 1.4, 0.69, 0.091, 1.94);
    box(panels, 2.218, 1.82, 1.4, 0.087, 1.49, 1.18);
    box(ink, 2.157, 1.82, 1.4, 0.051, 1.38, 1.07);
    box("#94aeaa", 2.12, 1.82, 1.4, 0.04, 1.29, 0.99);
    // Stationery, porcelain and fresh cut stems give the writing table scale.
    place(k.cube, linen, 1.802, 0.87, 1.39, 0.345, 0.012, 0.45, solid, 0, 0.21);
    box(teak, 1.86, 0.89, 1.31, 0.238, 0.017, 0.025);
    place(ball, "#235c55", 2.027, 1.01, 2.03, 0.114, 0.156, 0.114);
    place(cylinder, brass, 2.027, 1.157, 2.03, 0.064, 0.087, 0.064, gilded);
    for (const s of [-1, 0, 1]) {
      place(cylinder, "#4c5b2d", 2.027, 1.29, 2.03 + 0.066 * s, 0.008, 0.32, 0.008, solid, s * 0.38);
      place(ball, s ? "#cd3953" : linen, 2.027, 1.43, 2.03 + 0.121 * s, 0.076, 0.068, 0.072);
    }
    k.gold(1.97, 1.03, 0.76, 0.04, 0.4);
    place(shade, linen, 1.97, 1.36, 0.76, 1, 1, 1, glass);
    if (i % 3 === 2 || i === rooms.length - 1 || rooms[i + 1].yaw !== r.yaw || rooms[i + 1].y !== r.y) {
      const wing = k.flush();
      wing.children.forEach((mesh) => {
        mesh.castShadow = false;
      });
      groups.push({ wing, x: r.x, z: r.z });
    }
  }
  return (focus: T.Vector3) => {
    for (const { wing, x, z } of groups) wing.visible = (x - focus.x) ** 2 + (z - focus.z) ** 2 < 24 ** 2;
  };
}
