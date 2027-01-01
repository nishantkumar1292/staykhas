import { existsSync, mkdirSync } from "node:fs";
import { createJiti } from "jiti";
import sharp from "sharp";

const { STAYS } = createJiti(import.meta.url)("../src/data/stays.ts");

function scene(stay, view, depth) {
  // Use the same silhouettes for the artwork and its grayscale parallax map.
  const seed = [...stay.slug].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const tone = (hex, gray) => depth ? `rgb(${gray},${gray},${gray})` : hex;
  const hue = (Math.floor(stay.coordinates.lng * 5) + 180 + seed % 45) % 360;
  const ink = tone(`hsl(${hue},42%,15%)`, 217);
  const lake = tone(`hsl(${hue},34%,40%)`, 115);
  const gold = tone("#f6c783", 192);
  const x = 560 + (seed + view * 131) % 400;
  const arches = (n, w, h) => Array.from({ length: n }, (_, i) => {
    const left = i * w + w * .07;
    return `M${left} ${h}V${w * .67}a${w * .43} ${w * .52} 0 0 1 ${w * .86} 0V${h}Z`;
  }).join(" ");
  const pavilion = `<g fill="${ink}">
    <path fill-rule="evenodd" d="M0 0H480V135H0Z ${arches(5, 96, 135)}"/>
    <path d="M-15 0H495L483 -12H-3ZM149 -12Q146 -69 235 -103L240 -136L245 -103Q334 -69 331 -12Z"/>
    <path d="M-4 -12H484M0 128H480" stroke="${gold}" stroke-width="3"/>
  </g>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="${tone(stay.model3d.accentHex, 14)}"/><stop offset=".72" stop-color="${tone("#f9ce94", 24)}"/>
    </linearGradient>
    <rect width="1280" height="720" fill="url(#sky)"/>
    <circle cx="${x}" cy="${220 + seed % 100}" r="70" fill="${tone("#fff5c3", 20)}"/>
    <path fill="${tone("#bd805b", 49)}" d="M0 300Q200 365 330 317T730 360T1000 348T1280 270V495H0Z"/>
    <path fill="${tone("#755859", 74)}" d="M0 255Q160 415 400 378T840 420T1280 307V495H0Z"/>
    <path fill="${lake}" d="M0 463H1280V720H0Z"/>
    <g transform="translate(${view ? 670 : 735} 463) scale(${view ? .42 : 1}) translate(-240 -135)">${pavilion}</g>
    <path fill="${ink}" d="M0 450Q360 475 1280 459V472H0Z"/>
    ${depth ? "" : Array.from({length: 26}, (_, i) => `<path stroke="#ffdb9b" stroke-width="3" opacity=".55" d="M${x - 32 + Math.sin(i * 5) * 29} ${481 + i * 8}h${40 + (i * 53) % 75}"/>`).join("")}
    ${view ? `<path fill="${tone("#241e25", 247)}" fill-rule="evenodd" stroke="${gold}" stroke-width="4"
      d="M0 0H1280V720H0Z ${view === 1 ? arches(3, 1280 / 3, 622) : "M195 622V345C195 53 470 124 640 29C810 124 1085 53 1085 345V622Z"}"/>` : ""}
  </svg>`);
}

for (const stay of STAYS) {
  const dir = `public/images/stays/${stay.slug}`;
  mkdirSync(dir, { recursive: true });
  await Promise.all(["hero", "courtyard", "suite"].flatMap((name, i) => [false, true].map(async depth => {
    const file = `${dir}/${name}${depth ? "-depth" : ""}.webp`;
    if (existsSync(file)) return;
    await sharp(scene(stay, i, depth)).resize(depth ? 480 : 1280).webp({ quality: 85 }).toFile(file);
  })));
}
