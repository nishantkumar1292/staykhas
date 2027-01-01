# StayKhas

Explore 100 stays across India by their architecture, compare seasonal rates and walk through the courtyards and rooms of two properties in 3D.

[Explore StayKhas](https://staykhas.app) · [Taj Lake Palace](https://staykhas.app/stay/taj-lake-palace#pool-walk) · [Palais de Mahé](https://staykhas.app/stay/palais-de-mahe#palace-walk)

## Run locally

Use Node.js 22 or 24 with npm. No API key is required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). To enter a walk, choose **Walk the palace** or **Walk the hotel** on the property page.

| Control | Action |
| --- | --- |
| W A S D | Move |
| Shift | Sprint |
| Space | Jump |
| V | Switch camera |
| Mouse | Look around |

## What's included

- A Next.js catalogue, interactive map, date-based estimates and a Three.js studio.
- Walkable interpretations of Taj Lake Palace and Palais de Mahé. Room numbers, views and dimensions are illustrative.
- Original gallery illustrations and parallax maps generated locally by [illustrate.mjs](scripts/illustrate.mjs). The first dev, build or test run creates missing files under `public/images/stays/`. Hotel gallery photography is excluded.
- [3D material and landscape credits](public/models/terrace/sources.txt), bundled font licenses in [src/app/fonts](src/app/fonts), and four VRM avatars with CC0 metadata.

Prices are indicative for two guests. Check the property website for availability and a final quote.

## Verify

```sh
npm test
npm run build
npm run typecheck
```
