import * as T from "three";
import { lathe, type PalaceKit } from "./poolTerrace";

const { PI, cos, sin } = Math;
const centre = 27.5;
const teal = "#145353",
  walnut = "#462317",
  rose = "#941541";

// The same cusped openings are used for the loggias, the entry and the suite.
export function gallery(k: PalaceKit, bays: number, span = 2.2, lamps = true) {
  const { box, gold, place, pendant, trim, arch, border, trunk, pearl, recess, ivory, inlay, occlusion } = k;
  const width = bays * span;
  for (let i = 0; i <= bays; ++i) {
    const x = i * span - width / 2;
    place(trunk, ivory, x, 0, 0);
    box(pearl, x, 0.16, 0, 0.39, 0.32, 0.39);
    box(recess, x, 0.055, 0, 0.45, 0.11, 0.45);
    box(pearl, x, 0.34, 0, 0.44, 0.062, 0.44);
    box(pearl, x, 2.079, 0, 0.44, 0.13, 0.44);
    gold(x, 1.8, 0, 0.145, 0.038);
    gold(x, 0.405, 0, 0.134, 0.034);
    occlusion(x, 0, 1.3, 1.3);
    if (i === bays) break;
    const mid = x + span / 2;
    place(arch, ivory, mid, 0, -0.16, span / 2.2, 1, 0.31);
    place(border, "#c1955f", mid, 0, 0.147, span / 2.2, 1, 0.04);
    place(border, pearl, mid, 0, 0.185, span / 2.2, 0.985, 0.032);
    place(trim, pearl, mid, 3.217, 0.222, span / 2.2, 1, 1, inlay);
    if (lamps && i % 2 === 0) pendant(mid, -0.68);
  }
  box(pearl, 0, 3.35, 0, width + 0.45, 0.13, 0.87);
  box(recess, 0, 3.43, 0, width + 0.49, 0.038, 0.92);
  box(pearl, 0, 3.497, 0, width + 0.57, 0.096, 1.03);
}

function waterfront(k: PalaceKit) {
  const {
    box,
    axis,
    place,
    gold,
    proxy,
    deck,
    flush,
    pendant,
    planter,
    pavilion,
    occlusion,
    pearl,
    ivory,
    recess,
    brass,
    wood,
    glass,
    wall,
    gilded,
    cube,
    ball,
    cylinder,
    cushion,
    frieze,
    patch,
    inlay,
    glow,
    spray,
  } = k;
  function wing(x: number, z: number, count: number, span: number, heading = 0) {
    axis(x, z, heading);
    const width = count * span;
    box(ivory, 0, 1.65, -0.25, width, 3.36, 0.48);
    box(recess, 0, 0.22, 0, width, 0.44, 0.16);
    box(pearl, 0, 0.43, 0, width, 0.085, 0.25);
    box(pearl, 0, 3.29, 0, width + 0.18, 0.16, 0.52);
    for (let i = 0; i < count; i++) {
      const dx = (i + 0.5) * span - width / 2;
      box(recess, dx, 1.76, 0.01, 1.32, 1.94, 0.14);
      box(pearl, dx, 1.72, 0.07, 1.23, 1.89, 0.13);
      box(walnut, dx, 1.75, 0.14, 1.03, 1.59, 0.068);
      for (const s of [-1, 1]) box(i % 3 === 0 ? "#bd6337" : "#544339", dx + s * 0.226, 1.75, 0.18, 0.405, 1.41, 0.02, wall);
      box(pearl, dx, 0.83, 0.19, 1.65, 0.14, 0.34);
      box(pearl, dx, 2.79, 0.15, 1.68, 0.13, 0.64);
      box(wood, dx, 1.97, 0.201, 1, 0.047, 0.028);
      if (i % 3 === 0) for (let j = -2; j <= 2; j++) spray(dx + j * 0.245, 0.995, 0.38, 0.167, true);
    }
    for (let i = 0; i < width / 0.39; i++)
      place(cube, ivory, -width / 2 + 0.16 + i * 0.39, 3.44, 0, 0.295, 0.295, 0.22, k.solid, 0, 0, PI / 4);
  }
  wing(0, 15, 13, 32 / 13);
  wing(48, 15, 8, 2.25);
  for (const s of [-1, 1]) wing(s * 8.55, -15, 6, 14.9 / 6, PI);
  wing(-16, 0, 12, 2.5, -PI / 2);
  wing(48, -15, 8, 2.25, PI);
  // Two wings frame an open central arch. Their upper windows face the water.
  for (const side of [-1, 1]) {
    const x = centre + side * 6.75;
    axis(x, 14.77);
    gallery(k, 4, 2.25);
    box(pearl, 0, 0.35, 0, 9, 0.7, 0.21);
    box(recess, 0, 0.74, 0, 9, 0.08, 0.31);
    box(ivory, 0, 3.352, -2.88, 9, 0.17, 5.85);
    proxy(x, 14.77, 9, 0.29, 1);
    proxy(x, 11.89, 9, 5.85, 3.74, 3.25);
    axis(x, 9.03, PI);
    gallery(k, 4, 2.25);
    for (let i = 0; i <= 4; i++) proxy(x - 4.5 + i * 2.25, 9.03, 0.39, 0.39, 3.24);
    box(ivory, 0, 5.09, -2.86, 9, 3.15, 5.5);
    box(pearl, 0, 6.73, -2.86, 9.23, 0.16, 6.07);
    for (const s of [-1, 1]) {
      axis(x, 11.89 + 2.73 * s, s < 0 ? PI : 0, 3.39);
      for (let i = -1; i <= 1; i++) {
        const u = i * 2.95;
        box(recess, u, 1.65, 0.06, 1.82, 2.33, 0.22);
        box(pearl, u, 1.64, 0.16, 1.72, 2.21, 0.21);
        box(walnut, u, 1.64, 0.29, 1.49, 1.99, 0.1);
        for (let j = -1; j <= 1; j++) box(j ? "#593829" : "#b96231", u + j * 0.46, 1.69, 0.345, 0.395, 1.76, 0.024);
        box(pearl, u, 0.61, 0.49, 2.16, 0.2, 0.99);
        box(pearl, u, 2.849, 0.39, 2.22, 0.14, 0.98);
        for (let j = -4; j <= 4; j++) box(ivory, u + j * 0.2, 0.91, 0.908, 0.095, 0.53, 0.095);
        box(pearl, u, 1.21, 0.92, 2.01, 0.1, 0.16);
        for (let j = -3; j <= 3; j++) spray(u + j * 0.24, 1.36, 0.91, 0.183, true);
      }
    }
    axis(centre + side * 11.55, 12.1);
    gallery(k, 2, 2.52);
    pavilion(0, -0.15, 2.37);
    box(ivory, 0, 1.7, -2.28, 4.89, 3.4, 0.26);
    axis(centre + side * 9.05, 11.89, (-side * PI) / 2);
    box(ivory, 0, 1.65, 0, 5.8, 3.3, 0.22);
    box(recess, 0, 1.58, 0.12, 3.62, 2.78, 0.09);
    box(pearl, 0, 1.58, 0.17, 3.5, 2.66, 0.06);
    box(teal, 0, 1.58, 0.21, 3.26, 2.42, 0.046);
    for (const t of [-1, 1]) {
      place(frieze(3.16, 0.18), pearl, 0, 1.58 + t * 1.059, 0.245, 1, 1, 1, inlay);
      pendant(t * 1.27, 0.03);
    }
    for (let i = 0; i < 16; i++)
      place(
        k.diamond,
        brass,
        0.54 * cos((i * PI) / 8),
        1.58 + 0.54 * sin((i * PI) / 8),
        0.255,
        0.314,
        0.098,
        0.044,
        gilded,
        0,
        0,
        (i * PI) / 8,
      );
    place(ball, brass, 0, 1.58, 0.27, 0.217, 0.217, 0.062, gilded);
    proxy(centre + side * 11.55, 12.1, 5.02, 5.95, 5);
    for (const z of [7.94, 13.62]) {
      axis();
      planter(centre + side * 2.06, z);
      proxy(centre + side * 2.06, z, 0.68, 0.68, 1);
    }
  }
  for (const z of [9.03, 14.77]) {
    axis(centre, z, z < 10 ? PI : 0);
    gallery(k, 1, 4.5, false);
    for (const s of [-1, 1]) {
      box(pearl, 2.18 * s, 1.64, 0, 0.47, 3.28, 0.54);
      box(brass, 2.18 * s, 1.72, 0.274, 0.16, 2.83, 0.022, gilded);
      pendant(s * 1.51, -0.46);
    }
  }
  axis(centre, 11.9);
  pavilion(0, 0, 2.56);
  box(ivory, 0, 3.36, 0, 4.53, 0.18, 5.87);
  proxy(centre, 11.9, 4.56, 5.89, 0.32, 3.21);
  pendant(0, 0);
  // Carpet and inlaid stone carry the arrival axis through to the lily court.
  box(teal, 0, 0.006, 0.1, 2.78, 0.012, 12.6);
  const edge = frieze(12.6, 0.18);
  for (const s of [-1, 1]) {
    axis(centre + s * 1.21, 12, PI / 2);
    place(edge, pearl, 0, 0.016, 0, 1, 1, 1, inlay, -PI / 2);
    box(brass, 0, 0.017, s * 0.147, 12.6, 0.005, 0.024, gilded);
  }
  axis();
  deck(centre, 22.5, 4.92, 15);
  proxy(centre, 22.5, 4.83, 15);
  box(ivory, centre, -0.25, 22.5, 4.91, 0.4, 15);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = centre + s * 2.22,
        z = 15.68 + 2.76 * i;
      box(pearl, x, 0.34, z, 0.44, 0.68, 0.44);
      box(recess, x, 0.68, z, 0.51, 0.06, 0.51);
      box(pearl, x, 0.755, z, 0.56, 0.094, 0.56);
      gold(x, 0.85, z, 0.177, 0.12);
      place(ball, pearl, x, 1.032, z, 0.139, 0.209, 0.139, glass);
      gold(x, 1.23, z, 0.081, 0.054);
      place(patch, "#ffcb83", x, 1.03, z + 0.16, 0.95, 1, 0.97, glow, PI / 2);
      occlusion(x, z, 0.96, 0.96);
      if (i === 5) break;
      for (const y of [0.14, 0.63]) box(pearl, x, y, z + 1.38, 0.17, 0.12, 2.76);
      for (let j = 1; j < 10; j++) place(cylinder, ivory, x, 0.39, z + 0.276 * j, 0.052, 0.44, 0.052);
    }
    proxy(centre + s * 2.23, 22.5, 0.23, 15, 0.76);
    box(teal, centre + s * 1.78, 0.004, 22.5, 0.061, 0.008, 15);
    box(brass, centre + s * 1.67, 0.004, 22.5, 0.034, 0.008, 15, gilded);
  }
  // Tapered teak hull, carved gunwales and a fabric canopy.
  for (const [x, z, yaw] of [
    [31.68, 21.8, 0.045],
    [18.1, 19.8, -1.24],
  ]) {
    axis(x, z, yaw);
    for (let i = -15; i <= 15; i++) {
      const t = i / 15,
        w = 0.97 * (1 - 0.95 * t * t),
        y = 0.18 + 0.49 * t ** 6;
      box(walnut, 0, y / 2 - 0.09, i * 0.24, 2 * w, y + 0.18, 0.25);
      box(wood, 0, y, i * 0.24, w * 2.07, 0.06, 0.244);
      for (const s of [-1, 1]) box(brass, s * w, y + 0.044, i * 0.24, 0.072, 0.056, 0.252, gilded);
    }
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) gold(s * 0.617, 1.04, t * 1.94, 0.029, 1.74);
      place(cushion, rose, 0, 0.421, s * 1.3, 1.39, 0.29, 0.63);
      place(cushion, rose, 0, 0.73, s * 1.6, 1.34, 0.47, 0.18);
    }
    place(cushion, teal, 0, 1.94, 0, 1.85, 0.31, 4.36);
    box(brass, 0, 1.859, 0, 1.89, 0.046, 4.37, gilded);
    for (let j = -4; j <= 4; j++) place(ball, teal, j * 0.2, 1.813, 2.14, 0.114, 0.124, 0.062);
  }
  flush();
}

function garden(k: PalaceKit) {
  const {
    axis,
    box,
    place,
    proxy,
    deck,
    palm,
    spray,
    own,
    frieze,
    random,
    gold,
    planter,
    occlusion,
    ivory,
    pearl,
    brass,
    gilded,
    inlay,
    cylinder,
    ball,
    leaf,
    flora,
    recess,
    glow,
    patch,
    glass,
  } = k;
  axis();
  // Four slabs leave an actual opening for the pond. The rest of the island
  // shares a single water level and reflection with the swimming pool.
  for (const s of [-1, 1]) {
    const x = centre + s * 7.8;
    deck(x, 0, 7.4, 5.2);
    deck(centre, s * 8.8, 23, 12.4);
    proxy(x + s * 0.08, 0, 7.24, 5.6);
    proxy(centre, s * 8.9, 23, 12.2);
    for (const t of [-1, 1]) {
      const z = t * 4.68;
      axis(x, z);
      box(ivory, 0, 0.15, 0, 3.54, 0.3, 3.3);
      box(pearl, 0, 0.32, 0, 3.69, 0.12, 3.44);
      box("#3d552a", 0, 0.386, 0, 3.39, 0.03, 3.13);
      proxy(x, z, 3.58, 3.3, 0.79);
      palm(0.41, 0.26, 1.46);
      palm(-0.92, -0.6, 1.06);
      for (let i = -5; i <= 5; i++) {
        for (const side of [-1, 1]) {
          spray(i * 0.31, 0.53, side * 1.34, 0.256, true);
          spray(side * 1.49, 0.62, i * 0.26, 0.268, i % 2 === 0);
          spray(i * 0.22, 0.67, side * 0.76, 0.39, false);
        }
      }
      for (const side of [-1, 1]) {
        box(brass, 0, 0.239, side * 1.66, 3.55, 0.028, 0.032, gilded);
        place(cylinder, "#54716b", side * 1.45, 0.526, t * 1.42, 0.188, 0.34, 0.188);
        gold(side * 1.45, 0.722, t * 1.42, 0.208, 0.064);
        place(ball, pearl, side * 1.45, 0.878, t * 1.42, 0.124, 0.186, 0.124, glass);
      }
      occlusion(0, 0, 6.2, 5.9);
    }
  }
  for (const [x, z, yaw, length] of [
    [centre, 2.6, PI, 8.55],
    [centre, -2.6, 0, 8.55],
    [centre - 4.1, 0, PI / 2, 5.28],
    [centre + 4.1, 0, -PI / 2, 5.28],
  ]) {
    axis(x, z, yaw);
    box(recess, 0, -0.065, -0.065, length, 0.29, 0.2);
    box(pearl, 0, 0.067, -0.053, length, 0.094, 0.32);
    box(brass, 0, 0.101, -0.163, length, 0.035, 0.035, gilded);
    place(frieze(length + 0.64, 0.27), pearl, 0, 0.009, -0.412, 1, 1, 1, inlay, -PI / 2);
    box(teal, 0, 0.007, -0.622, length + 1.18, 0.011, 0.049);
  }
  axis(centre, 0);
  const fountain = own(
    lathe(
      [
        [0.68, -0.13],
        [0.68, 0.02],
        [0.58, 0.11],
        [0.32, 0.17],
        [0.24, 0.29],
        [0.15, 0.35],
        [0.15, 0.64],
        [0.28, 0.7],
        [0.38, 0.78],
        [0.69, 0.83],
        [0.83, 0.94],
        [0.86, 1.02],
        [0.73, 1.03],
        [0.69, 0.98],
        [0.19, 0.98],
        [0.1, 1.18],
        [0.04, 1.26],
      ],
      48,
    ),
  );
  place(fountain, pearl, 0, 0, 0);
  for (const [y, r] of [
    [0.15, 0.422],
    [0.5, 0.17],
    [0.94, 0.854],
    [1.14, 0.131],
  ])
    gold(0, y, 0, r, 0.037);
  place(cylinder, "#639597", 0, 1.002, 0, 0.72, 0.018, 0.72);
  const jet = own(
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(new T.Vector3(0.06, 1.19, 0), new T.Vector3(0.46, 2.42, 0), new T.Vector3(1.31, -0.12, 0)),
      22,
      0.011,
      5,
      false,
    ),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    place(jet, "#a5deda", 0, 0, 0, 1, 1, 1, gilded, 0, a);
    for (let j = 0; j < 6; j++) {
      const r = 1.32 + random() * 0.184;
      place(ball, pearl, r * cos(a), random() * 0.12 - 0.08, r * sin(a), 0.019, 0.024, 0.019);
    }
  }
  for (let i = 0; i < 94; i++) {
    const x = (random() - 0.5) * 7.76,
      z = (random() - 0.5) * 4.85;
    if (Math.hypot(x, z) < 1.56) continue;
    const w = 0.109 + random() * 0.139;
    place(cylinder, i % 2 ? "#426a39" : "#698446", x, -0.099 + random() * 0.014, z, w, 0.013, w * 0.82);
    if (i % 3) continue;
    axis(centre + x, z);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4;
      place(leaf, j % 2 ? "#ff78a5" : "#fff2db", 0.083 * sin(a), -0.014, 0.083 * cos(a), 0.079, 0.14, 0.118, flora, -0.39, a);
    }
    place(ball, brass, 0, 0.04, 0, 0.048, 0.047, 0.048);
    axis(centre, 0);
  }
  // Western doors lead to the original terrace. Eastern doors lead to the salon.
  for (const s of [-1, 1]) {
    const x = centre + s * 11.33;
    axis(x, 0, (-s * PI) / 2);
    gallery(k, 7);
    for (let j = 0; j < 8; j++) proxy(x, (j - 3.5) * 2.2, 0.41, 0.4, 3.3);
    for (const t of [-1, 1]) {
      box(ivory, t * 4.57, 1.645, -0.25, 6.86, 3.29, 0.22);
      proxy(x, t * 4.57, 0.46, 6.86, 3.48);
      for (let i = 1; i <= 3; i++) {
        const u = t * i * 2.2;
        box(recess, u, 1.39, -0.1, 1.49, 2.72, 0.092);
        box(pearl, u, 1.41, -0.047, 1.38, 2.63, 0.048);
        box(teal, u, 1.4, -0.012, 1.22, 2.51, 0.047);
        for (const side of [-1, 1]) {
          box("#33756e", u + 0.29 * side, 1.54, 0.024, 0.49, 1.99, 0.046);
          place(ball, brass, u + 0.092 * side, 1.2, 0.061, 0.045, 0.045, 0.047, gilded);
        }
        for (let j = 0; j < 9; j++) spray(u + (j - 4) * 0.263, 3.57 + random() * 0.16, 0.27, 0.27, true);
      }
      planter(t * 1.56, 0.72);
    }
    proxy(x, 0, 0.53, 2.3, 0.78, 2.52);
    for (const t of [-1, 1]) proxy(x - s * 0.72, t * 1.56, 0.63, 0.62, 0.89);
  }
  axis();
  for (const s of [-1, 1]) {
    // Dining alcoves on either side of the entry gallery.
    const x = centre + s * 5.64;
    axis(x, 12.07);
    occlusion(0, 0, 3.93, 3.93);
    gold(0, 0.416, 0, 0.083, 0.72);
    gold(0, 0.085, 0, 0.372, 0.11);
    place(cylinder, walnut, 0, 0.78, 0, 0.87, 0.11, 0.87);
    place(cylinder, pearl, 0, 0.842, 0, 0.851, 0.022, 0.851);
    gold(0, 0.96, 0, 0.131, 0.22);
    spray(0, 1.14, 0, 0.185, true);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      axis(x, 12.07, a);
      place(cylinder, brass, 0, 0.863, 0.592, 0.159, 0.013, 0.159, gilded);
      place(cylinder, pearl, 0, 0.878, 0.592, 0.138, 0.018, 0.138);
      gold(0.222, 0.95, 0.52, 0.01, 0.18);
      place(ball, "#fcdaa0", 0.222, 1.04, 0.52, 0.047, 0.054, 0.047, gilded);
      place(k.cushion, teal, 0, 0.489, 1.14, 0.59, 0.167, 0.571);
      place(k.bevel, teal, 0, 0.824, 1.427, 0.58, 0.78, 0.108);
      for (const t of [-1, 1]) {
        box(walnut, t * 0.257, 0.57, 1.43, 0.045, 1.14, 0.052);
        box(walnut, t * 0.257, 0.214, 0.91, 0.045, 0.428, 0.052);
        gold(t * 0.257, 1.168, 1.43, 0.037, 0.074);
      }
    }
    proxy(x, 12.07, 2.85, 2.85, 1.18);
    axis(x, 12.07);
    k.pendant(0, 0);
    place(patch, "#ffc277", 0, 2.5, -0.15, 1.7, 1, 1.7, glow, PI / 2);
  }
  k.flush();
}

function roofGarden(k: PalaceKit) {
  const { axis, box, place, proxy, deck, gold, spray, pavilion, planter, palm, ivory, pearl, brass, gilded, cylinder, recess } =
    k;
  const y = 3.6;
  // Open stair at the north end, 20 rises from the garden to the chhatri.
  for (let i = 0; i < 20; i++) {
    const x = 20.1 + (i + 0.5) * 0.37,
      h = 0.18 * (i + 1);
    box(ivory, x, (h - 0.055) / 2, -10.4, 0.37, h - 0.055, 2.92);
    box(pearl, x - 0.012, h - 0.029, -10.4, 0.388, 0.058, 2.94);
    box(teal, x, h + 0.004, -10.4, 0.37, 0.008, 1.65);
    proxy(x, -10.4, 0.37, 2.93, h);
    for (const s of [-1, 1]) {
      const z = -10.4 + s * 1.41;
      box(ivory, x, h + 0.29, z, 0.37, 0.58, 0.177);
      box(recess, x, h + 0.6, z, 0.37, 0.04, 0.23);
      box(pearl, x, h + 0.658, z, 0.37, 0.08, 0.26);
      proxy(x, z, 0.37, 0.19, 0.68, h);
    }
  }
  box(ivory, 33.25, 1.785, -11.23, 11.5, 3.57, 7.54);
  deck(33.25, -11.23, 11.5, 7.54, y);
  proxy(33.25, -11.23, 11.5, 7.54, y);
  axis(33.25, -7.42);
  gallery(k, 5, 2.26);
  for (let i = -2; i <= 2; i++) {
    box(teal, i * 2.26, 1.36, 0.009, 1.61, 2.73, 0.137);
    for (const s of [-1, 1]) box("#32665d", i * 2.26 + s * 0.381, 1.39, 0.086, 0.66, 2.47, 0.059);
    planter(i * 2.26, 0.66);
    proxy(33.25 + i * 2.26, -6.76, 0.66, 0.68, 0.88);
  }
  proxy(33.25, -7.36, 11.5, 0.44, 3.42);
  axis(33.64, -11.26, 0, y);
  pavilion(0, 0, 2.51);
  for (const s of [-1, 1]) {
    axis(33.64, -11.26 + s * 2.25, s < 0 ? PI : 0, y);
    gallery(k, 1, 4.5);
    for (const t of [-1, 1]) proxy(33.64 + t * 2.25, -11.26 + s * 2.25, 0.44, 0.44, 3.45, y);
    axis(33.64 + s * 2.25, -11.26, (s * PI) / 2, y);
    gallery(k, 1, 4.5);
  }
  proxy(33.64, -11.26, 5.88, 5.83, 0.34, y + 3.22);
  function rail(x: number, z: number, width: number, angle: number, height: number) {
    axis(x, z, angle, height);
    for (const h of [0.105, 0.79]) box(pearl, 0, h, 0, width, 0.124, 0.266);
    box(brass, 0, 0.713, 0, width, 0.029, 0.208, gilded);
    const n = Math.ceil(width / 0.286);
    for (let i = 0; i < n; i++) place(cylinder, ivory, ((i + 0.5) / n - 0.5) * width, 0.43, 0, 0.063, 0.58, 0.063);
    proxy(x, z, angle ? 0.22 : width, angle ? width : 0.22, 0.84, height);
  }
  rail(33.25, -7.59, 11.5, 0, y);
  rail(28.5, -14.87, 2, 0, y);
  rail(35.25, -14.87, 7.5, 0, y);
  rail(38.83, -13.72, 2.46, PI / 2, y);
  rail(38.83, -8.75, 2.46, PI / 2, y);
  rail(27.6, -13.4, 3, PI / 2, y);
  rail(27.6, -8.23, 1.46, PI / 2, y);
  rail(23.75, -14.83, 7.5, 0, 0);
  rail(16.16, -11.36, 7.28, PI / 2, 0);
  axis();
  for (const x of [17.4, 20.6, 23.97, 26.3]) {
    palm(x, -13.65, 1.31);
    for (let j = -5; j <= 5; j++) spray(x + j * 0.234, 0.445, -13.47, 0.339, true);
  }
  for (const [x, w] of [
    [17, 2],
    [23.75, 7.5],
  ]) {
    box(ivory, x, 0.165, -13.73, w, 0.33, 1.98);
    proxy(x, -13.73, w, 1.98, 0.9);
  }
  axis(0, 0, 0, y);
  for (const x of [29, 37.58]) {
    planter(x, -13.96);
    planter(x, -8.44);
    for (const z of [-13.96, -8.44]) proxy(x, z, 0.68, 0.68, 1, y);
  }
  k.flush();

  const terrace = 4.35;
  for (let i = 0; i < 4; i++) {
    const x = 37.5 + 0.375 * (i + 0.5),
      h = ((terrace - y) * (i + 1)) / 4;
    box(pearl, x, y + h / 2, -11.25, 0.375, h, 2.5);
    box(brass, x - 0.168, y + h, -11.25, 0.034, 0.01, 2.47, gilded);
    proxy(x, -11.25, 0.375, 2.5, h, y);
    for (const s of [-1, 1]) {
      box(ivory, x, y + h + 0.28, -11.25 + s * 1.246, 0.375, 0.56, 0.176);
      proxy(x, -11.25 + s * 1.246, 0.375, 0.18, 0.56, y + h);
    }
  }
  deck(45.8, 0, 13.6, 29.87, terrace);
  for (const s of [-1, 1]) rail(45.8, s * 14.68, 13.46, 0, terrace);
  rail(52.42, 0, 29.42, PI / 2, terrace);
  rail(39.16, -13.62, 2.29, PI / 2, terrace);
  rail(39.16, 2.39, 24.78, PI / 2, terrace);
  axis(46, 9.47, PI, terrace);
  gallery(k, 1, 4.5);
  for (const s of [-1, 1]) {
    axis(46 + s * 2.25, 11.72, (s * PI) / 2, terrace);
    gallery(k, 1, 4.5);
    for (const z of [9.47, 13.97]) proxy(46 + s * 2.25, z, 0.46, 0.46, 3.44, terrace);
    for (const z of [-6.4, -0.78, 4.84]) {
      const x = 46 + s * 4.04;
      axis(x, z, (-s * PI) / 2, terrace);
      k.occlusion(0, 0, 4.34, 2.55);
      box(walnut, 0, 0.239, 0, 3.26, 0.36, 1.06);
      place(k.bevel, pearl, 0, 0.467, 0, 3.2, 0.226, 1.06);
      place(k.bevel, pearl, 0, 0.724, -0.48, 3.22, 0.823, 0.216);
      for (let i = -2; i <= 2; i++)
        place(k.cushion, i % 2 ? teal : rose, i * 0.59, 0.823, -0.223, 0.555, 0.535, 0.23, k.solid, -0.28, 0, i * 0.087);
      proxy(x, z, 1.1, 3.27, 1.13, terrace);
      gold(0, 0.27, 1.53, 0.116, 0.487);
      place(cylinder, walnut, 0, 0.51, 1.53, 0.672, 0.079, 0.672);
      gold(0, 0.583, 1.53, 0.211, 0.071);
      place(k.ball, pearl, 0, 0.68, 1.53, 0.108, 0.157, 0.108, k.glass);
      proxy(x - s * 1.53, z, 1.29, 1.29, 0.779, terrace);
      for (const u of [-1.92, 1.92]) {
        planter(u, 0);
        proxy(x, z + u, 0.71, 0.71, 0.91, terrace);
      }
    }
    for (const z of [-13.43, 12.73]) {
      axis(46 + s * 5.1, z, 0, terrace);
      planter(0, 0);
      palm(0, 0, 0.91);
      proxy(46 + s * 5.1, z, 0.74, 0.75, 2.81, terrace);
    }
  }
  axis(46, 13.97, 0, terrace);
  gallery(k, 1, 4.5);
  axis(46, 11.72, 0, terrace);
  pavilion(0, 0, 2.53);
  proxy(46, 11.72, 5.8, 5.8, 0.36, terrace + 3.22);
  k.flush();
}

export function buildEstate(k: PalaceKit) {
  waterfront(k);
  garden(k);
  roofGarden(k);
}
