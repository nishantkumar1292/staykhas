import type * as THREE from "three";
import type { MaterialLibrary } from "./types";

export function createMaterialLibrary(T: typeof THREE): MaterialLibrary {
  const textures: THREE.DataTexture[] = [];
  const size = 512;
  let seed = 1746;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Millions of grain samples share one period during first-time material generation.
  const sine = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(2 * Math.PI * i / 8192));
  const wave = (x: number) => sine[Math.round(x * 8192) & 8191];
  const edge = (x: number) => Math.abs(x - Math.round(x));

  function texture(data: Uint8ClampedArray, color: boolean, rx: number, ry: number) {
    const map = new T.DataTexture(new Uint8Array(data.buffer), size, size, color ? T.RGBAFormat : T.RGFormat);
    if (color) map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(rx, ry);
    map.anisotropy = 4;
    map.generateMipmaps = true;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.needsUpdate = true;
    textures.push(map);
    return map;
  }

  // Three reads bump from red and roughness from green. Pack both in one linear texture.
  function finish(
    paint: (x: number, y: number) => [r: number, g: number, b: number, height: number, roughness: number],
    rx = 1,
    ry = 1,
  ) {
    const rgb = new Uint8ClampedArray(size * size * 4);
    const relief = new Uint8ClampedArray(size * size * 2);
    for (let i = 0; i < size * size; i++) {
      const [r, g, b, h, rough] = paint((i % size) / size, Math.floor(i / size) / size);
      rgb[i * 4] = r;
      rgb[i * 4 + 1] = g;
      rgb[i * 4 + 2] = b;
      rgb[i * 4 + 3] = 255;
      relief[i * 2] = h;
      relief[i * 2 + 1] = rough;
    }
    const packed = texture(relief, false, rx, ry);
    return { map: texture(rgb, true, rx, ry), bumpMap: packed, roughnessMap: packed };
  }

  function marble(green: boolean) {
    return finish((x, y) => {
      const fold = 0.12 * wave(x + y) + 0.046 * wave(3 * x - 2 * y) +
        0.013 * wave(7 * x + 5 * y) + 0.004 * wave(19 * x - 13 * y) + 0.001 * wave(43 * x + 37 * y);
      const seam = wave(x - y + fold);
      const hair = wave(2 * x - y + fold * 1.8);
      const vein = 1 / (1 + 480 * seam * seam);
      const gold = 1 / (1 + 1800 * hair * hair);
      const cloud = 5 * wave(x + 2 * y + fold) + 3 * wave(4 * x - y + fold) + random() * 5;
      const height = 196 + cloud - 27 * vein - 17 * gold;
      const rough = 114 + 2 * cloud + 87 * vein + 53 * gold;
      if (green) {
        const light = cloud + 98 * vein + 51 * gold;
        return [14 + light, 66 + light, 53 + light, height, rough];
      }
      const shade = cloud - 35 * vein;
      return [246 + shade - 19 * gold, 243 + shade - 35 * gold, 237 + shade - 55 * gold, height, rough];
    });
  }

  const makrana = marble(false);
  const blocks = Array.from({ length: 32 }, () => random());
  const ashlar = finish((x, y) => {
    const row = Math.floor(y * 8);
    const u = (x * 4 + (row % 2) * 0.5) % 4;
    const block = blocks[row * 4 + Math.floor(u)];
    const joint = Math.max(0, 1 - Math.min(edge(y * 8) * 31, edge(u) * 62) + random() * 0.08);
    const pit = random() ** 16;
    const band = 4 * wave(23 * y + 0.3 * wave(2 * x - 3 * y));
    const value = 249 - block * 21 - joint * 69 - pit * 23 + band - random() * 9;
    return [value, value - block * 3, value - block * 8, 202 - joint * 128 - 70 * pit + band,
      181 + block * 38 + joint * 45 + pit * 30];
  });
  const planks = Array.from({ length: 16 }, () => random());
  const timber = finish((x, y) => {
    const row = Math.floor(8 * y);
    const u = (2 * x + row * 0.37) % 2;
    const plank = planks[row * 2 + Math.floor(u)];
    const seam = Math.max(0, 1 - Math.min(48 * edge(8 * y), 175 * edge(u)));
    const grain = 23 * y + 0.26 * wave(x + 2 * y) + 0.085 * wave(3 * x - 4 * y) + plank;
    const fiber = 13 * wave(grain) + 9 * wave(4 * grain + wave(5 * y)) + 7 * wave(9 * grain) + random() * 9;
    const value = 224 + fiber - 25 * plank - 82 * seam;
    return [value, value - 5 * plank, value - 14 * plank, 181 + fiber - 106 * seam,
      153 + 40 * plank - fiber + 80 * seam];
  });
  const brush = Array.from({ length: size }, () => random());
  const brass = finish((x, y) => {
    const line = brush[Math.floor(y * size)] * 0.65 + random() * 0.35;
    const patina = Math.max(0, wave(x + 2 * y) * wave(3 * x - y)) ** 3;
    const value = 254 - 11 * line - 17 * patina;
    return [value, value, value + 4 * patina, 158 + 26 * line, 99 + 70 * line + 77 * patina];
  });
  const grain = (height: (x: number, y: number) => number, repeat = 2) => finish((x, y) => {
    const v = height(x, y);
    return [v, v, v, v, 252 - (v - 150) * 0.24];
  }, repeat, repeat);
  const granite = grain(() => {
    const crystal = random();
    return crystal > 0.96 ? 253 : crystal < 0.08 ? 62 : 137 + random() * 68;
  });
  const tiles = grain((x, y) => 186 + 45 * wave(x * 16) - ((y * 8) % 1 < 0.06 ? 56 : 0) + random() * 12);
  const straw = grain((x, y) => 171 + 32 * wave(52 * x + 0.25 * wave(4 * y)) + 18 * wave(12 * y) + random() * 45);
  const stucco = grain(() => 232 + random() * 23);
  const matte = (color: string, roughness = 0.84) =>
    new T.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.52 });
  const carved = (color: string, maps: ReturnType<typeof finish>, bumpScale: number, roughness: number, envMapIntensity = 0.78) =>
    new T.MeshStandardMaterial({ color, ...maps, bumpScale, roughness, envMapIntensity });
  const water = (name: string, color: string) =>
    new T.MeshPhysicalMaterial({ name, color, roughness: 0.16, clearcoat: 0.82, reflectivity: 0.39 });

  const materials = {
    marbleWhite: carved("#ffffff", makrana, 0.004, 0.48, 1.32),
    marbleCream: carved("#f9e6c7", makrana, 0.005, 0.52, 1.24),
    marbleEmerald: carved("#ffffff", marble(true), 0.004, 0.42, 1.48),
    sandstoneGold: carved("#e4b16a", ashlar, 0.042, 0.94),
    sandstonePink: carved("#eeb198", ashlar, 0.042, 0.94),
    sandstoneRed: carved("#bb644f", ashlar, 0.042, 0.94),
    graniteDark: carved("#605955", granite, 0.032, 0.87),
    plasterIvory: carved("#f6ead3", stucco, 0.012, 0.9, 0.5),
    terracotta: carved("#c7613b", tiles, 0.06, 0.82),
    teakWood: carved("#93532e", timber, 0.017, 0.58, 0.95),
    cedarWood: carved("#be8150", timber, 0.019, 0.72),
    thatch: carved("#c29b62", straw, 0.07, 0.98, 0.43),
    canvasCream: matte("#f2deb8"),
    brassGold: new T.MeshPhysicalMaterial({
      color: "#e6b66a", ...brass, metalness: 0.92, roughness: 0.5,
      anisotropy: 0.38, bumpScale: 0.002, envMapIntensity: 1.75,
    }),
    lanternGlow: new T.MeshStandardMaterial({
      color: "#ffdc9d",
      emissive: "#ffcb7d",
      emissiveIntensity: 0.2,
    }),
    glassClear: new T.MeshPhysicalMaterial({
      color: "#c2e0e1",
      roughness: 0.08,
      clearcoat: 1,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    foliageDeep: matte("#234934"),
    foliagePalm: matte("#568241"),
    foliagePine: matte("#173e34"),
    snowBright: matte("#f3f9ff"),
    sandCoral: carved("#ffe4bf", stucco, 0.025, 0.94, 0.44),
    sandDesert: carved("#e0ad72", stucco, 0.025, 0.94, 0.44),
    linenIvory: matte("#fff4dc"),
    velvetCrimson: matte("#862239", 0.93),
    waterPool: water("pool", "#21acb4"),
    waterLake: water("lake", "#207470"),
    waterOcean: water("ocean", "#176299"),
  };
  return {
    ...materials,
    dispose() {
      for (const map of textures) map.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
