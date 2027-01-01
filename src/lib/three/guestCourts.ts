import * as T from "three";
import type { PalaceKit } from "./poolTerrace";
import { lathe } from "./poolTerrace";

const { PI, cos, sin } = Math;
const teak = "#502719",
  teal = "#184a49",
  ochre = "#f2af38",
  wine = "#8c3532";

// Floor slabs are also ceilings for the level below. Keep the walkable top separate
// from the textured surface so neither the camera nor the depth buffer catches seams.
function slab(k: PalaceKit, x: number, z: number, w: number, d: number, y: number, color?: string) {
  k.axis();
  k.box(k.ivory, x, y - 0.149, z, w, 0.23, d);
  if (color) k.box(color, x, y - 0.017, z, w, 0.034, d);
  else k.deck(x, z, w, d, y);
  k.proxy(x, z, w, d, 0, y);
}
function fence(k: PalaceKit, x: number, z: number, w: number, y: number, side = false, wood = false) {
  k.axis(x, z, side ? PI / 2 : 0, y);
  k.box(wood ? teak : k.pearl, 0, 0.897, 0, w, 0.115, 0.235);
  k.box(wood ? teak : k.ivory, 0, 0.126, 0, w, 0.25, 0.18);
  const n = Math.ceil(w / 0.29);
  for (let j = 0; j < n; j++) k.box(wood ? teak : k.ivory, w * ((j + 0.5) / n - 0.5), 0.55, 0, 0.097, 0.67, 0.115);
  k.proxy(x, z, side ? 0.2 : w, side ? w : 0.2, 0.96, y);
  k.axis();
}
function stairs(k: PalaceKit, x: number, z: number, y: number, color: string) {
  const { box, proxy, ivory } = k;
  k.axis();
  for (let i = 0; i < 20; i++) {
    const px = x + (i - 9.5) * 0.36,
      top = y + 0.18 * (i + 1);
    box(ivory, px, top - 0.164, z, 0.36, 0.225, 2.42);
    box(color, px - 0.008, top - 0.031, z, 0.379, 0.062, 2.43);
    proxy(px, z, 0.36, 2.41, 0.28, top - 0.28);
    for (const s of [-1, 1]) {
      box(ivory, px, top + 0.33, z + s * 1.15, 0.36, 0.66, 0.165);
      box(color, px, top + 0.69, z + s * 1.15, 0.36, 0.075, 0.205);
      proxy(px, z + s * 1.15, 0.36, 0.16, 0.72, top);
    }
  }
}

function table(k: PalaceKit, x: number, z: number, y: number) {
  const { place, box, cylinder, ball, cushion, brass, ivory, gilded, glass, pearl } = k;
  k.axis(x, z, 0, y);
  k.occlusion(0, 0, 3.4, 3.7);
  place(cylinder, teak, 0, 0.4, 0, 0.11, 0.75, 0.11);
  place(cylinder, ivory, 0, 0.775, 0, 0.766, 0.073, 0.766);
  place(cylinder, brass, 0, 0.737, 0, 0.78, 0.031, 0.78, gilded);
  for (const s of [-1, 1]) {
    place(cylinder, pearl, 0, 0.836, 0.47 * s, 0.195, 0.04, 0.195);
    place(cylinder, brass, s * 0.34, 0.921, s * 0.36, 0.017, 0.207, 0.017, gilded);
    place(ball, pearl, s * 0.34, 1.025, s * 0.36, 0.064, 0.095, 0.064);
    for (const t of [-1, 1]) {
      box(teak, 0.263 * t, 0.261, s * 1.01, 0.057, 0.52, 0.54);
      box(teak, 0.263 * t, 0.73, s * 1.26, 0.057, 0.54, 0.057);
    }
    place(cushion, teal, 0, 0.5, s * 1.02, 0.659, 0.16, 0.62);
    place(cushion, teal, 0, 0.871, s * 1.27, 0.66, 0.466, 0.16);
  }
  k.gold(0, 0.95, 0, 0.045, 0.26);
  place(ball, ivory, 0, 1.13, 0, 0.096, 0.141, 0.096, glass);
  k.proxy(x, z, 1.61, 2.77, 1.09, y);
  k.axis();
}

function palaceArcade(k: PalaceKit, x: number, z: number, count: number, span: number, y: number, angle = 0) {
  const { box, place, pearl, ivory, recess, arch, cylinder, trim, inlay, proxy } = k;
  k.axis(x, z, angle, y);
  const w = count * span;
  for (let j = 0; j <= count; j++) {
    const u = j * span - w / 2;
    place(cylinder, ivory, u, 1.18, 0, 0.16, 2.36, 0.16);
    for (const h of [0.16, 2.11]) {
      box(pearl, u, h, 0, 0.48, 0.32, 0.48);
      box(recess, u, h + 0.14, 0, 0.52, 0.065, 0.52);
    }
    proxy(x + u * cos(angle), z - u * sin(angle), 0.46, 0.46, 3.35, y);
    if (j < count) {
      place(arch, ivory, u + span / 2, 0, -0.17, span / 2.2, 1, 0.34);
      place(trim, pearl, u + span / 2, 3.15, 0.18, span / 2.2, 1, 1, inlay);
      if (j % 3 === 1) k.pendant(u + span / 2, -0.46);
    }
  }
  box(pearl, 0, 3.32, 0, w + 0.49, 0.246, 0.76);
  box(recess, 0, 3.466, 0, w + 0.55, 0.062, 0.84);
  box(pearl, 0, 3.523, 0, w + 0.61, 0.059, 0.93);
  proxy(x, z, angle ? 0.33 : w, angle ? w : 0.33, 0.73, y + 2.54);
  k.axis();
}

function plantedBed(k: PalaceKit, x: number, z: number, w: number, d: number, scale: number) {
  k.axis();
  k.box(k.ivory, x, 0.19, z, w, 0.38, d);
  k.box(teal, x, 0.398, z, w - 0.19, 0.06, d - 0.19);
  k.proxy(x, z, w, d, 0.73);
  for (let j = -1; j <= 1; j++) {
    const px = x + 0.32 * w * j,
      pz = z + d * 0.22 * j;
    k.palm(px, pz, (1 - 0.32 * Math.abs(j)) * scale);
    for (let n = -3; n <= 3; n++) k.spray(px + n * 0.225, 0.582, pz + 0.69, 0.33, true);
  }
}

export function buildLakeCourt(k: PalaceKit) {
  const { axis, box, place, proxy, ivory, pearl, brass, ball, gilded, cylinder, random, wall } = k;
  // The rear of the old palace connects to both ends of this double-height promenade.
  for (const y of [0, 3.6]) {
    slab(k, 20, -17, 72, 4, y);
    slab(k, 20, -68.8, 72, 3.6, y);
    slab(k, 20, -37.4, 46.4, 3.6, y);
    for (const s of [-1, 1]) {
      slab(k, 20 + s * 24.95, -43, 3.5, 48, y);
      palaceArcade(k, 20 + s * 23.2, -43, 20, 2.4, y, (-s * PI) / 2);
      fence(k, 20 + 35.84 * s, -17, 4, y, true);
      fence(k, 20 + 35.84 * s, -68.8, 3.6, y, true);
    }
    palaceArcade(k, 20, -67, 20, 46.4 / 20, y);
    palaceArcade(k, 20, -19, 20, 46.4 / 20, y, PI);
    palaceArcade(k, 20, -35.6, 12, 2.4, y);
    k.flush();
  }
  // Roofs of the arcades.
  for (const [x, z, w, d] of [
    [20, -17, 72, 4],
    [20, -68.8, 72, 3.6],
    [-4.95, -43, 3.5, 48],
    [44.95, -43, 3.5, 48],
    [20, -37.4, 28.8, 3.6],
  ]) {
    box(pearl, x, 7.047, z, w, 0.24, d);
    proxy(x, z, w, d, 0.24, 6.927);
  }
  for (const s of [-1, 1]) {
    const x = 20 + 21.65 * s;
    for (const [z, d] of [
      [-27.3, 16.6],
      [-53.1, 27.8],
    ])
      fence(k, 20 + s * 23.2, z, d, 3.6, true);
    fence(k, 20 + s * 18.8, -39.15, 8.8, 3.6);
    for (const z of [-21.6, -64.4]) {
      axis(x, z, 0, 3.6);
      for (const u of [-1.87, 1.87])
        for (const v of [-2.11, 2.11]) {
          place(cylinder, ivory, u, 0, v, 0.183, 7.2, 0.183);
          proxy(x + u, z + v, 0.37, 0.37, 7.2);
        }
      k.pavilion(0, 0, 2.02);
    }
    axis();
  }
  fence(k, 20, -67, 46.4, 3.6);
  fence(k, 20, -19, 46.4, 3.6);
  fence(k, 6.64, -15.18, 45.28, 3.6);
  fence(k, 43.8, -15.18, 24.4, 3.6);
  for (const x of [1.9, 38.1]) fence(k, x, -35.62, 10.2, 3.6);
  slab(k, 20, -27.3, 46.4, 16.6, 0);
  slab(k, 20, -57.75, 46.4, 18.5, 0);
  for (const x of [1.2, 38.8]) slab(k, x, -43.85, 8.8, 9.3, 0);
  // Stairs from the palm court meet a bridge and dining terrace between the wings.
  stairs(k, 3, -30.7, 0, teal);
  slab(k, 20, -31.85, 26.8, 7.5, 3.6);
  fence(k, 20, -28.24, 26.8, 3.6);
  fence(k, 6.72, -29.45, 0.86, 3.6, true);
  fence(k, 6.72, -33.78, 3.65, 3.6, true);
  fence(k, 33.28, -31.85, 7.5, 3.6, true);
  const canopy = k.own(new T.CylinderGeometry(0.105, 2.03, 0.61, 3, 1, true, 0, PI / 6));
  for (const x of [9, 14.5, 25.5, 31]) {
    for (const z of [-28.53, -35.15]) {
      place(cylinder, ivory, x, 1.65, z, 0.21, 3.3, 0.21);
      box(pearl, x, 0.23, z, 0.61, 0.46, 0.61);
      proxy(x, z, 0.52, 0.52, 3.36);
    }
    table(k, x, -31.72, 3.6);
    axis(x, -31.72, 0, 3.6);
    place(cylinder, teak, 0, 1.94, 0, 0.036, 1.73, 0.036);
    for (let j = 0; j < 12; j++) {
      const a = (PI * j) / 6;
      place(canopy, j % 2 ? ivory : "#c67842", 0, 2.874, 0, 1, 1, 1, k.flora, 0, a);
    }
    k.gold(0, 3.18, 0, 0.08, 0.23);
    axis();
  }
  k.flush();
  for (const s of [-1, 1]) {
    plantedBed(k, 20 + s * 11, -23.8, 12.6, 5.1, 2.61);
    plantedBed(k, 20 + s * 19.8, -26.9, 3.9, 4.32, 1.61);
    plantedBed(k, 20 + s * 16, -56.4, 6.8, 13.8, 2.35);
    plantedBed(k, 20 + s * 5.6, -63.4, 6.66, 2.34, 1.42);
    for (const z of [-49.9, -55.4, -61]) {
      const x = 20 + s * 10.42;
      box(ivory, x, 0.24, z, 1.03, 0.48, 3.38);
      place(k.cushion, teal, x, 0.535, z, 0.96, 0.176, 3.36);
      box(pearl, x + s * 0.48, 0.67, z, 0.173, 0.87, 3.38);
      proxy(x, z, 1.08, 3.38, 1.1);
    }
  }
  // Fountain facing the garden rooms.
  const bowl = k.own(
    lathe([
      [0.18, 0],
      [0.23, 0.35],
      [0.39, 0.6],
      [0.98, 0.82],
      [1.06, 0.95],
      [0.93, 1],
      [0.17, 0.89],
    ]),
  );
  axis(20, -56.4);
  place(cylinder, ivory, 0, 0.18, 0, 3.52, 0.36, 3.52);
  place(cylinder, teal, 0, 0.376, 0, 3.33, 0.044, 3.33);
  place(bowl, pearl, 0, 0.4, 0, 1.76, 1.26, 1.76);
  place(bowl, brass, 0, 1.59, 0, 0.96, 1, 0.96, gilded);
  for (let j = 0; j < 20; j++) {
    const a = (j * PI) / 10;
    place(cylinder, "#a5d8d0", cos(a) * 1.79, 1, 1.79 * sin(a), 0.019, 1.2, 0.019);
    place(ball, j % 3 ? ivory : wine, 2.71 * cos(a), 0.44, 2.71 * sin(a), 0.1, 0.047, 0.1);
  }
  proxy(20, -56.4, 6.98, 6.98, 2.7);
  axis();
  for (const x of [-13, 53])
    for (const z of [-21.6, -64.4]) {
      axis(x, z, 0, 3.6);
      k.pavilion(0, 0, 2.06);
    }
  k.flush();
  // Layered shoreline. Parallax comes from individual ghats, houses and trees around the lake.
  for (let j = 0; j < 260; j++) {
    const a = (j * PI * 2) / 260,
      r = 106 + 7 * cos(6 * a) + 11 * random();
    const x = 20 + r * sin(a),
      z = -24 + r * cos(a),
      h = 2.03 + random() ** 2 * 6;
    if ((x > 75 && Math.abs(z + 21) < 61) || (z < -85 && Math.abs(x - 17) < 18)) continue;
    axis(x, z, a);
    const facade = ["#b98e6a", "#ead9b9", "#a99889", "#c69162", "#efe9dc"][j % 5];
    if (x < -36 && j % 6 !== 0) {
      box("#836f55", 0, 0.02, 0, 6, 0.52, 7, wall);
      for (let i = 0; i < 4; i++)
        place(
          ball,
          ["#50603d", "#465340", "#434124", "#737348"][i],
          i - 1.5,
          1.1 + random(),
          random() * 3,
          1.6 + random(),
          1.25 + random() * 1.9,
          1.7,
          wall,
        );
      continue;
    }
    box(facade, 0, h / 2 - 0.41, 0, 3.6, h, 4.8, wall);
    box("#e6cdb2", 0, h - 0.32, 0, 3.74, 0.26, 5, wall);
    for (let y = h - 1.32; y > 0.6; y -= 1.64) {
      for (const u of [-0.91, 0, 0.91]) {
        box("#e4c6a9", u, y, -2.441, 0.64, 1, 0.12, wall);
        box(j % 2 ? "#514039" : "#553e35", u, y, -2.53, 0.43, 0.79, 0.09, wall);
      }
      box("#edd1ad", 0, y - 0.55, -2.48, 3.62, 0.097, 0.45, wall);
    }
    if (j % 7 === 0) place(ball, facade, 0, h - 0.12, 0, 1.5, 1.36, 1.5, wall);
    box("#8d7868", 0, 0.07, -2.9, 4.4, 0.58, 2.49, wall);
    place(ball, "#5d684f", 1.46, 1.07, -2.67, 1.22, 1.44 * random() + 0.7, 1.25, wall);
  }
  k.flush();
}

export function buildMahe(k: PalaceKit) {
  const { axis, box, place, proxy, ivory, pearl, glass, wall, random, cylinder, ball } = k;
  const tile = "#b38d6d",
    brick = "#ae5534";
  const white = "#fff9e8";
  function arch(radius: number) {
    const s = new T.Shape();
    s.moveTo(-1.2, 1.96);
    for (let i = 0; i <= 32; i++) {
      const a = (i * PI) / 32;
      s.lineTo(-radius * cos(a), 1.96 + radius * sin(a));
    }
    s.lineTo(1.2, 1.96);
    s.lineTo(1.2, 3.4);
    s.lineTo(-1.2, 3.4);
    return k.own(new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }));
  }
  const plaster = arch(1.05),
    surround = arch(0.98);
  function verandah(x: number, z: number, y: number, yaw: number, count: number) {
    axis(x, z, yaw, y);
    const half = count * 1.2;
    for (let j = 0; j <= count; j++) {
      const u = j * 2.4 - half;
      if (y === 0) {
        box(ochre, u, 1.02, 0, 0.41, 2.04, 0.39);
        box(white, u, 0.953, 0.026, 0.31, 1.91, 0.496);
        k.occlusion(u, 0, 1.33, 1.33);
        box(white, u, 1.947, 0, 0.48, 0.117, 0.555);
        if (j < count) {
          place(plaster, ochre, u + 1.2, 0, -0.195, 1, 1, 0.39);
          place(surround, white, u + 1.2, 0, -0.224, 1, 0.98, 0.448);
          // A thin ochre face exposes only the white outline of the arch.
          place(plaster, ochre, u + 1.2, 0, 0.218, 1, 1, 0.042);
          if (j % 2 === 0) k.pendant(u + 1.2, -0.56);
        }
      } else {
        box(white, u, 0.465, 0, 0.45, 0.93, 0.44);
        place(cylinder, white, u, 2.072, 0, 0.179, 2.304, 0.179);
        for (const h of [0.93, 3.115]) place(cylinder, white, u, h, 0, 0.248, 0.14, 0.248);
        box(pearl, u, 3.23, 0, 0.5, 0.132, 0.5);
      }
      proxy(x + u * cos(yaw), z - u * sin(yaw), 0.405, 0.43, 3.34, y);
    }
    box(white, 0, 3.323, 0, 2 * half + 0.58, 0.219, 0.76);
    box(teak, 0, 3.464, 0, 2 * half + 0.67, 0.063, 0.89);
    box(white, 0, 3.526, 0, 2 * half + 0.73, 0.061, 1.03);
    proxy(x, z, yaw ? 0.4 : 2 * half, yaw ? 2 * half : 0.4, 0.76, y + 2.64);
    axis();
  }
  // Swimming court, tiled walks, and the timber-railed upper floors.
  for (const s of [-1, 1]) {
    slab(k, s * 3.76, 0, 1.52, 14.4, 0, tile);
    box("#173a38", s * 3.06, -0.123, 0, 0.18, 0.243, 14.4);
    box(pearl, s * 3.08, 0.016, 0, 0.225, 0.038, 14.4);
    for (let j = -7; j <= 7; j++) box("#906954", s * 3.85, 0.004, j, 1.26, 0.009, 0.016);
  }
  for (const y of [0, 3.6, 7.2]) {
    for (const s of [-1, 1]) {
      slab(k, s * 6.01, 0, 2.98, 14.4, y, y ? brick : tile);
      verandah(s * 4.52, 0, y, (-s * PI) / 2, 6);
      if (y) fence(k, s * 4.52, 0, 14.4, y, true, true);
      for (const z of [-6.92, 6.92]) {
        axis(s * 5.12, z, 0, y);
        k.planter(0, 0);
        proxy(s * 5.12, z, 0.63, 0.62, 1, y);
      }
      slab(k, s * 5.55, -10.1, 3.9, 5.8, y, brick);
      axis();
      box(ochre, s * 7.4, y + 1.68, -10.1, 0.2, 3.36, 5.8);
      proxy(s * 7.4, -10.1, 0.2, 5.8, 3.4, y);
      box(ochre, s * 7.4, y + 1.68, 10.6, 0.2, 3.36, 6.8);
      proxy(s * 7.4, 10.6, 0.2, 6.8, 3.4, y);
    }
    slab(k, 0, -11.835, 7.2, 2.33, y, brick);
    slab(k, 0, -7.705, 7.2, 1.01, y, brick);
    fence(k, 0, -7.37, 7.2, y, false, true);
    if (y < 7) stairs(k, 0, -9.44, y, teak);
    else fence(k, -3.6, -9.44, 2.47, y, true, true);
    slab(k, 0, 10.6, 15, 6.8, y, y ? brick : tile);
    if (y < 7) verandah(0, 7.38, y, 0, 4);
    if (!y)
      for (const side of [-1, 1]) {
        for (const v of [-4.8, 0, 4.8]) {
          axis(7.14 * side, v, side > 0 ? -PI / 2 : PI / 2, y);
          box(teak, 1.17, 1.82, 0, 0.126, 0.5, 0.137);
          place(ball, pearl, 1.17, 1.97, 0.137, 0.103, 0.145, 0.102, glass);
          place(k.patch, "#ffd487", 1.17, 1.97, 0.23, 1.18, 1, 1.45, k.glow, PI / 2);
        }
        axis();
        for (const z of [-6.92, 6.92]) k.occlusion(side * 5.13, z, 1.25, 1.25);
      }
    if (y) fence(k, 0, 7.38, 9.6, y, false, true);
    box(ochre, 0, y + 1.68, -12.92, 15, 3.36, 0.16);
    proxy(0, -12.92, 15, 0.16, 3.4, y);
    for (let j = -2; j <= 2; j++) {
      const x = j * 2.73;
      box(white, x, y + 1.72, -12.79, 1.89, 2.42, 0.18);
      box(teak, x, y + 1.72, -12.66, 1.59, 2.22, 0.115);
      for (const s of [-1, 1]) {
        box("#885035", x + s * 0.38, y + 1.74, -12.59, 0.663, 2.08, 0.074);
        for (let u = 0; u < 11; u++) box(teak, x + s * 0.38, y + 0.87 + 0.165 * u, -12.524, 0.58, 0.089, 0.081);
      }
    }
    if (y < 7) {
      box(ochre, 0, y + 1.715, 13.88, 15, 3.43, 0.24);
      for (const u of [-6, -3, 0, 3, 6]) {
        box(teak, u, y + 1.69, 14.026, 1.9, 2.35, 0.115);
        box(white, u, y + 2.97, 14.12, 2.23, 0.19, 0.36);
        box(white, u, y + 0.47, 14.12, 2.1, 0.17, 0.32);
        for (const s of [-1, 1]) box("#945632", u + 0.46 * s, y + 1.71, 14.1, 0.82, 2.18, 0.084);
      }
      proxy(0, 13.88, 15, 0.24, 3.43, y);
      for (const s of [-1, 1]) {
        box(teak, 4.53 * s, y + 0.54, 11.7, 3.85, 1.08, 0.9);
        box(ivory, 4.53 * s, y + 1.119, 11.7, 3.92, 0.09, 1);
        proxy(4.53 * s, 11.7, 3.95, 1, 1.17, y);
        for (const u of [-1, 0, 1]) {
          axis(4.53 * s + u, 11.7, 0, y);
          k.pendant(0, 0);
          axis();
        }
      }
      box(teak, 0, y + 1.416, 13.68, 3.53, 2.83, 0.18);
      for (const s of [-1, 1]) box("#8c4b2c", s * 0.84, y + 1.393, 13.56, 1.54, 2.5, 0.07);
    }
    k.flush();
  }
  // Les Alizés and the shaded southern verandah.
  fence(k, 0, 13.86, 15, 7.2, false, true);
  for (const x of [-5.6, -2.7, 3.45, 5.9]) table(k, x, 10.74, 7.2);
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    for (const z of [7.59, 13.65]) {
      box(teak, x, 8.91, z, 0.18, 3.42, 0.18);
      proxy(x, z, 0.21, 0.21, 3.42, 7.2);
    }
  }
  for (let j = 0; j <= 30; j++) box(teak, 0.5 * j - 7.5, 10.37, 10.6, 0.177, 0.25, 7.49);
  for (const z of [7.59, 13.65]) box(teak, 0, 10.186, z, 15.45, 0.25, 0.26);
  for (const s of [-1, 1]) {
    box(brick, s * 9.86, 10.74, 0, 11.39, 0.28, 14.86);
    proxy(s * 9.86, 0, 11.39, 14.86, 0.26, 10.59);
    box(white, s * 9.86, 10.57, 0, 11.33, 0.12, 14.83);
    for (let j = -4; j <= 4; j++) {
      box(teak, s * 9.86, 10.38, j * 1.7, 11.45, 0.23, 0.133);
      k.spray(s * 4.38, 7.47, j * 1.7, 0.38, true);
    }
  }
  // A line of potted palms at the pool steps.
  for (const s of [-1, 1]) {
    axis(3.62 * s, 8.28);
    k.planter(0, 0);
    k.palm(0, 0, 0.82);
    proxy(3.62 * s, 8.28, 0.67, 0.67, 1.35);
  }
  axis();
  box(brick, 0, 10.749, -10.1, 15.4, 0.248, 5.95);
  proxy(0, -10.1, 15.4, 5.95, 0.248, 10.625);
  k.flush();

  // Low-rise streets below the terrace and the sea beyond the east-facing rooftops.
  for (const s of [-1, 1]) {
    box("#b88d6c", s * 30, -0.558, 0, 54, 1, 168, wall);
    box("#b88d6c", 0, -0.558, s * 45.6, 6, 1, 76.8, wall);
  }
  for (const s of [-1, 1]) {
    for (let j = -7; j <= 7; j++) {
      const height = 3 + random() * 4.9,
        w = 5.8 + random() * 1.7;
      const color = ["#d28e52", "#e9b66d", "#a7bdaf", "#edcc9c", "#faf2df"][(j + 7) % 5];
      for (const [x, z, yaw] of [
        [s * (30 + random() * 5), j * 8, (-s * PI) / 2],
        [j * 8, s * (29 + random() * 4), s > 0 ? PI : 0],
      ]) {
        if (Math.abs(x) > 27 && Math.abs(z) > 27 && Math.abs(x) < 36 && yaw % PI === 0) continue;
        axis(x, z, yaw);
        box(color, 0, height / 2 - 0.32, 0, w, height, 6, wall);
        box(white, 0, height - 0.31, 0, w + 0.28, 0.22, 6.36, wall);
        for (const u of [-1.76, 0, 1.76]) {
          box(white, u, 2.07, 3.04, 1.23, 2.2, 0.23, wall);
          box(teal, u, 2.07, 3.21, 1.04, 1.98, 0.12, wall);
        }
        if (j % 2 === 0) k.palm(2, 3.77, 1.6 + random() * 1.5);
        place(ball, "#617639", 0.33, 0.83, 4.6, 1.56, 1.16, 1.36, wall);
      }
    }
  }
  k.flush();
}
