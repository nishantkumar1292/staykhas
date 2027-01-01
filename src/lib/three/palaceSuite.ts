import * as T from "three";
import { lathe, type PalaceKit } from "./poolTerrace";
import { gallery } from "./palaceEstate";

const { PI, sin, cos } = Math;
const timber = "#41211a",
  silk = "#ecce94",
  jade = "#205854",
  garnet = "#812637";

// Repeated eight-point lattice, used as a pierced screen and woven into the rugs.
export function lattice(k: PalaceKit, rug = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  if (rug) {
    c.fillStyle = "#672135";
    c.fillRect(0, 0, 256, 256);
  }
  for (const x of [0, 128, 256])
    for (const y of [0, 128, 256]) {
      c.save();
      c.translate(x, y);
      c.lineWidth = rug ? 3 : 15;
      c.strokeStyle = rug ? "#e3ae67" : "#fff4df";
      c.beginPath();
      for (let j = 0; j < 16; j++) {
        const a = (j * PI) / 8,
          r = j % 2 ? 37 : 65;
        c.lineTo(r * cos(a), r * sin(a));
      }
      c.closePath();
      c.stroke();
      for (let j = 0; j < 8; j++) {
        c.rotate(PI / 4);
        c.beginPath();
        c.ellipse(0, 23, 4, 18, 0, 0, PI * 2);
        c.fillStyle = rug ? "#ca784e" : "#fff6d6";
        c.fill();
      }
      c.restore();
    }
  const map = k.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(rug ? 7 : 9, rug ? 6 : 5);
  map.anisotropy = 8;
  return k.own(new T.MeshStandardMaterial({ map, side: T.DoubleSide, alphaToCoverage: !rug, alphaTest: rug ? 0 : 0.46, roughness: 0.78 }));
}

export function buildSuite(k: PalaceKit) {
  const {
    own,
    axis,
    proxy,
    deck,
    place,
    box,
    gold,
    occlusion,
    planter,
    spray,
    pendant,
    pavilion,
    flush,
    pearl,
    ivory,
    recess,
    brass,
    gilded,
    solid,
    inlay,
    glass,
    glow,
    frieze,
    cube,
    cylinder,
    ball,
    diamond,
    patch,
    bevel,
    cushion,
  } = k;
  const screen = lattice(k),
    rug = lattice(k, true);
  const plane = own(new T.PlaneGeometry());
  const silkShade = own(new T.MeshStandardMaterial({ color: "#ffdaa5", emissive: "#ffb244", emissiveIntensity: 0.61 }));
  const shade = own(new T.CylinderGeometry(0.156, 0.24, 0.318, 24));
  const drape = own(new T.PlaneGeometry(1, 1, 48, 10));
  const v = drape.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i);
    v.setXYZ(i, x * (0.74 + 1.4 * (y + 0.132) ** 2), y, 0.055 * sin(PI * x * 12) + 0.09 * cos(y * PI * 2));
  }
  drape.computeVertexNormals();
  const velvet = own(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.89 }));
  function runner(x: number, z: number, w: number, d: number) {
    box(garnet, x, 0.01, z, w, 0.019, d);
    place(patch, pearl, x, 0.021, z, w - 0.36, 1, d - 0.36, rug);
    for (const s of [-1, 1]) {
      place(frieze(w, 0.154), silk, x, 0.022, z + (d / 2 - 0.104) * s, 1, 1, 1, inlay, -PI / 2);
      axis(x + s * (w / 2 - 0.105), z, PI / 2);
      place(frieze(d - 0.36, 0.154), silk, 0, 0.022, 0, 1, 1, 1, inlay, -PI / 2);
      axis();
    }
  }
  function lamp(x: number, z: number, h: number) {
    gold(x, h + 0.035, z, 0.119, 0.07);
    gold(x, h + 0.27, z, 0.024, 0.47);
    for (let j = 0; j < 3; j++) place(ball, brass, x, h + 0.11 + j * 0.112, z, 0.059, 0.061, 0.059, gilded);
    place(shade, pearl, x, h + 0.553, z, 1, 1, 1, silkShade);
    gold(x, h + 0.399, z, 0.242, 0.018);
    gold(x, h + 0.716, z, 0.162, 0.017);
    place(patch, "#ffce81", x, h + 0.54, z + 0.236, 1.4, 1, 1.036, glow, PI / 2);
  }
  function chandelier(x: number, z: number) {
    axis(x, z);
    gold(0, 3.96, 0, 0.364, 0.062);
    gold(0, 3.545, 0, 0.022, 0.86);
    for (const y of [2.89, 3.15, 3.24, 3.56]) place(ball, brass, 0, y, 0, 0.133, 0.177, 0.133, gilded);
    const arm = own(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(0, 2.95, 0),
          new T.Vector3(0.36, 2.87, 0),
          new T.Vector3(0.65, 2.68, 0),
          new T.Vector3(0.78, 2.91, 0),
        ]),
        18,
        0.019,
        6,
        false,
      ),
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      axis(x, z, a);
      place(arm, brass, 0, 0, 0, 1, 1, 1, gilded);
      gold(0.78, 2.93, 0, 0.091, 0.066);
      place(ball, pearl, 0.78, 3.067, 0, 0.055, 0.147, 0.055, glass);
      place(patch, "#ffdb83", 0.78, 3.056, 0, 0.58, 1, 0.72, glow, PI / 2);
      for (let j = 1; j < 10; j++) {
        const q = j / 10;
        place(diamond, pearl, q * 0.71, 3.56 - 0.864 * q - 0.231 * sin(q * PI), 0, 0.044, 0.052, 0.045, gilded);
      }
      place(diamond, silk, 0.623, 2.576, 0, 0.041, 0.117, 0.041, gilded);
    }
    axis();
  }
  // Panels stand proud of the plaster, with a gilded crest above each frame.
  function panel(x: number, width: number, mirror = false) {
    box(recess, x, 1.58, 0, width, 3.16, 0.12);
    box(ivory, x, 1.58, 0.07, width - 0.09, 3.02, 0.06);
    box(brass, x, 1.6, 0.11, width - 0.22, 2.83, 0.046, gilded);
    box(mirror ? "#b1aa8d" : pearl, x, 1.6, 0.135, width - 0.287, 2.756, 0.04, mirror ? gilded : solid);
    for (const s of [-1, 1]) {
      box(silk, x + s * (width / 2 - 0.072), 1.67, 0.108, 0.055, 2.94, 0.097);
      for (let j = 0; j < 5; j++) {
        const u = j / 5;
        place(diamond, brass, x + s * u * width * 0.51, 3.2 + (1 - u) ** 2 * 0.263, 0.089, 0.165, 0.16 + 0.153 * (1 - u), 0.053, gilded);
        place(ball, ivory, x + s * u * width * 0.51, 3.2 + (1 - u) ** 2 * 0.263, 0.137, 0.058, 0.084, 0.031);
      }
    }
    box(brass, x, 3.13, 0.08, width + 0.073, 0.073, 0.19, gilded);
  }
  deck(48, 0, 18, 30);
  proxy(48, 0, 18, 30);
  box(ivory, 45.8, 4.15, 0, 13.65, 0.3, 29.75);
  proxy(45.8, 0, 13.6, 29.87, 0.35, 4);
  box(pearl, 45.77, 4.309, 0, 13.9, 0.07, 29.94);
  for (const s of [-1, 1]) {
    axis();
    // Bedchamber opens onto the bath to the north and the salon to the south.
    const z = s * 7.8;
    const opening = s < 0 ? 41.6 : 46;
    for (const [a, b] of [
      [39, opening - 1.34],
      [opening + 1.34, 52.6],
    ]) {
      box(ivory, (a + b) / 2, 2, z, b - a, 4, 0.26);
      proxy((a + b) / 2, z, b - a, 0.26, 4);
    }
    box(ivory, opening, 3.59, z, 2.69, 0.82, 0.26);
    proxy(opening, z, 2.68, 0.26, 1.26, 2.74);
    for (const t of [-1, 1]) {
      axis(opening, z + 0.19 * t, t < 0 ? PI : 0);
      gallery(k, 1, 2.68, false);
    }
    axis();
    box(ivory, 39.15, 2, s * 7.99, 0.24, 4, 13.83);
    proxy(39.15, s * 8, 0.24, 13.84, 4);
    box(pearl, 48, 1.97, s * 14.59, 17.85, 3.97, 0.26);
    proxy(48, s * 14.59, 18, 0.28, 4);
    box(brass, 46, 3.85, s * 7.6, 13.5, 0.048, 0.122, gilded);

    box(ivory, 45.77, 3.78, s * 7.59, 13.59, 0.11, 0.16);
    axis(39.3, s * 4.31, PI / 2);
    for (const x of [-1.96, 0, 1.96]) panel(x, 1.75, !x);
    axis(46, s * 14.404, s < 0 ? 0 : PI);
    for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) panel(x, 2.1, x === 0);
  }
  axis(39.16, 0, PI / 2);
  gallery(k, 1, 2.2, false);
  box(ivory, 0, 3.69, 0, 2.36, 0.72, 0.23);
  axis(46, -7.606);
  for (const x of [-1.65, 0.54, 2.73, 4.92]) panel(x, 2.035, x === 0.54);
  axis(46, 7.606, PI);
  for (const x of [-4.95, -2.61, 2.61, 4.95]) panel(x, 2.13, true);
  axis();
  // Lake-facing loggia with gathered curtains and a carved balustrade.
  for (const [z, n] of [
    [0, 7],
    [11.11, 3],
    [-11.11, 3],
  ]) {
    axis(52.55, z, -PI / 2);
    gallery(k, n, 2.2, false);
    box(ivory, 0, 3.732, 0, n * 2.2, 0.47, 0.35);
    for (let j = 0; j <= n; j++) {
      const u = (j - n / 2) * 2.2;
      proxy(52.55, z + u, 0.46, 0.48, 3.78);
      place(drape, j % 2 ? jade : "#256259", u, 1.851, 0.39, 0.79, 3.51, 1, velvet);
      box(brass, u, 1.389, 0.477, 0.634, 0.079, 0.177, gilded);
    }
    proxy(52.55, z, 0.41, n * 2.2, 1.44, 2.57);
  }
  axis(56.78, 0, PI / 2);
  gallery(k, 13);
  box(pearl, 0, 0.44, 0, 29.1, 0.79, 0.22);
  box(recess, 0, 0.842, 0, 29.16, 0.043, 0.29);
  box(pearl, 0, 0.907, 0, 29.2, 0.079, 0.36);
  box(pearl, 0, 3.385, -2.14, 29.1, 0.17, 4.35);
  proxy(56.78, 0, 0.32, 29.45, 0.91);
  proxy(54.65, 0, 4.5, 29.3, 0.18, 3.28);
  for (let j = -6; j <= 6; j++) {
    proxy(56.78, j * 2.2 + 1.1, 0.38, 0.38, 3.37);
    for (let i = -4; i <= 4; i++) spray(j * 2.2 + i * 0.25, 0.96, 0.19, 0.161, true);
  }
  for (const s of [-1, 1]) {
    axis(54.71, s * 11.25);
    pavilion(0, 0, 2.11);
    planter(0, 1.64);
    proxy(54.71, s * 11.25 + 1.64, 0.78, 0.77, 1);
  }
  flush();

  runner(46, -3.87, 5.97, 5.69);
  occlusion(46, -4.04, 5.11, 5.65);
  box(timber, 46, 0.31, -4.1, 2.64, 0.53, 2.84);
  place(bevel, "#fffaff", 46, 0.683, -4.11, 2.71, 0.311, 2.88);
  place(bevel, pearl, 46, 0.851, -4.01, 2.72, 0.133, 2.76);
  place(bevel, silk, 46, 0.944, -3.4, 2.686, 0.081, 1.22);
  place(frieze(2.66, 0.29), silk, 46, 0.988, -3.75, 1, 1, 1, inlay, -PI / 2);
  box(timber, 46, 1.026, -5.58, 2.77, 1.12, 0.17);
  const turned = own(
    lathe(
      [
        [0.081, 0],
        [0.081, 0.27],
        [0.067, 0.36],
        [0.087, 0.41],
        [0.081, 0.61],
        [0.056, 0.77],
        [0.08, 0.98],
        [0.05, 1.26],
        [0.04, 2.27],
        [0.086, 2.38],
        [0.05, 2.48],
        [0.065, 2.56],
        [0, 2.695],
      ],
      16,
    ),
  );
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      place(
        cushion,
        "#fffbf6",
        46 + s * 0.621,
        1.005 + j * 0.177,
        -4.85 - 0.079 * j,
        1.17,
        0.241,
        0.776,
        solid,
        -0.087 * j,
        0,
        s * 0.04,
      );
    for (const z of [-5.54, -2.68]) {
      place(turned, timber, 46 + s * 1.348, 0, z);
      for (const h of [0.64, 1.042, 2.37]) gold(46 + s * 1.348, h, z, 0.084, 0.026);
    }
    const x = 46 + s * 1.866;
    box(timber, x, 0.367, -5, 0.81, 0.716, 0.861);
    box("#602e1c", x, 0.72, -5, 0.88, 0.079, 0.906);
    for (const h of [0.24, 0.54]) {
      box("#603323", x, h, -4.557, 0.695, 0.235, 0.041);
      place(ball, brass, x, h, -4.506, 0.046, 0.043, 0.039, gilded);
    }
    lamp(x, -4.97, 0.76);
    proxy(x, -5, 0.8, 0.86, 1.41);
  }
  box(timber, 46, 0.309, -2.094, 2.021, 0.132, 0.617);
  place(bevel, silk, 46, 0.445, -2.095, 2.023, 0.194, 0.616);
  for (const s of [-1, 1]) for (const t of [-1, 1]) gold(46 + s * 0.933, 0.14, -2.094 + t * 0.236, 0.046, 0.279);
  proxy(46, -2.097, 2.027, 0.68, 0.56);
  proxy(46, -4.11, 2.79, 3.03, 1.48);
  // A glowing jali panel behind the headboard.
  box(pearl, 46, 1.61, -5.986, 4.77, 3.22, 0.113);
  box("#fff7d2", 46, 1.64, -5.914, 4.39, 2.93, 0.037, silkShade);
  place(plane, pearl, 46, 1.63, -5.864, 4.33, 2.87, 1, screen);
  for (let j = -2; j <= 2; j++) box(pearl, 46 + j * 1.081, 1.63, -5.82, 0.071, 2.91, 0.092);
  for (const y of [0.22, 2.34, 3.076]) box(pearl, 46, y, -5.821, 4.367, 0.079, 0.11);
  proxy(46, -5.91, 4.78, 0.2, 3.23);
  chandelier(46, -2.86);
  // Writing desk, chair and reading lamp.
  for (const s of [-1, 1]) {
    const z = s < 0 ? 4.23 : -3.94;
    axis(46 + 5.53 * s, z, (-s * PI) / 2);
    box(timber, 0, 0.82, 0, 2.57, 0.137, 0.79);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box(timber, a * 1.122, 0.4, b * 0.31, 0.081, 0.801, 0.081);
        gold(a * 1.122, 0.126, b * 0.31, 0.064, 0.087);
      }
    box(garnet, 0, 0.903, 0, 0.98, 0.024, 0.52);
    box(silk, 0.1, 0.923, 0, 0.38, 0.015, 0.364);
    lamp(0.962, 0, 0.888);
    place(cushion, jade, 0, 0.481, 0.944, 0.621, 0.166, 0.588);
    place(bevel, jade, 0, 0.745, 1.226, 0.621, 0.765, 0.096);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(timber, a * 0.251, 0.213, 0.944 + b * 0.25, 0.051, 0.423, 0.048);
    proxy(46 + 5.53 * s, z, 0.81, 2.61, 1.14);
    proxy(46 + 4.58 * s, z, 0.63, 0.66, 1.14);
  }
  const bedroom = flush();
  runner(46, 11.709, 6.47, 4.55);
  chandelier(46, 11.73);
  for (const [x, z, yaw] of [
    [46, 13.44, PI],
    [43.486, 11.74, PI / 2],
    [48.514, 11.74, -PI / 2],
  ]) {
    axis(x, z, yaw);
    occlusion(0, 0, 4, 2.21);
    box(timber, 0, 0.239, 0, 2.604, 0.288, 0.917);
    place(bevel, jade, 0, 0.711, -0.428, 2.648, 0.868, 0.222);
    for (const s of [-1, 1]) {
      place(bevel, jade, 0.561 * s, 0.456, 0, 1.108, 0.214, 0.838);
      place(bevel, jade, 1.239 * s, 0.594, 0, 0.224, 0.593, 0.961);
      place(cushion, s > 0 ? silk : garnet, s * 0.887, 0.837, -0.123, 0.568, 0.564, 0.183, solid, -0.27, 0, s * 0.24);
      for (const t of [-1, 1]) gold(s * 1.059, 0.106, t * 0.372, 0.053, 0.198);
    }
    proxy(x, z, yaw === PI ? 2.66 : 1.06, yaw === PI ? 1.06 : 2.66, 1.18);
  }
  axis();
  gold(46, 0.242, 11.797, 0.27, 0.46);
  place(cylinder, timber, 46, 0.49, 11.797, 0.837, 0.076, 0.837);
  place(cylinder, ivory, 46, 0.536, 11.797, 0.804, 0.038, 0.804);
  gold(46, 0.706, 11.798, 0.127, 0.336);
  spray(46, 0.922, 11.797, 0.263, true);
  proxy(46, 11.797, 1.62, 1.62, 0.83);
  for (const x of [43.52, 48.48]) {
    box(timber, x, 0.37, 13.64, 0.79, 0.743, 0.747);
    lamp(x, 13.64, 0.746);
    proxy(x, 13.64, 0.81, 0.75, 1.29);
  }
  // Raised roll-top bath with brass feet and a swan-neck tap.
  axis(47.56, -11.52);
  occlusion(0, 0, 4.58, 2.58);
  const tub = own(
    lathe(
      [
        [0.01, 0.202],
        [0.76, 0.202],
        [0.85, 0.346],
        [0.975, 0.792],
        [1, 0.871],
        [1, 0.927],
        [0.93, 0.945],
        [0.908, 0.84],
        [0.769, 0.319],
        [0, 0.319],
      ],
      48,
    ),
  );
  place(tub, pearl, 0, 0, 0, 1.644, 1, 0.896);
  place(cylinder, "#7dbabc", 0, 0.766, 0, 1.442, 0.014, 0.783);
  for (const s of [-1, 1]) for (const t of [-1, 1]) place(ball, brass, s * 0.984, 0.147, t * 0.431, 0.116, 0.168, 0.107, gilded);
  gold(1.74, 0.659, 0, 0.048, 1.318);
  place(cylinder, brass, 1.528, 1.295, 0, 0.048, 0.462, 0.048, gilded, 0, 0, PI / 2);
  gold(1.311, 1.231, 0, 0.064, 0.154);
  proxy(47.58, -11.52, 3.424, 1.867, 1.015);
  for (const s of [-1, 1]) {
    axis(47.56 + s * 2.65, -13.33);
    planter(0, 0);
    proxy(47.56 + s * 2.65, -13.33, 0.68, 0.68, 1.06);
    gold(0, 3.62, 0, 0.009, 0.755);
    pendant(0, 0);
  }
  axis(46, -8.025, PI);
  for (const x of [-5.22, -2.99, -0.76, 1.47]) panel(x, 1.99, x === -0.76);
  axis(40.07, -11.46, PI / 2);
  panel(0, 2.95, true);
  box(timber, 0, 0.418, 0.433, 2.77, 0.823, 0.693);
  box(pearl, 0, 0.864, 0.444, 2.83, 0.117, 0.765);
  for (const s of [-1, 1]) {
    place(ball, pearl, s * 0.653, 0.932, 0.44, 0.466, 0.152, 0.331);
    gold(s * 0.655, 1.068, 0.194, 0.034, 0.432);
    lamp(s * 1.148, 0.347, 0.929);
  }
  proxy(40.48, -11.46, 0.857, 2.83, 1.49);
  const rooms = flush();
  return { bedroom, rooms };
}
