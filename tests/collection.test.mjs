import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { STAYS, ARCHITECTURAL_MOODS } = load("../src/data/stays.ts");
const { calculateRangeQuote } = load("../src/lib/pricing/engine.ts");

test("each stay has a unique page, a map location and three complete views", () => {
  assert.ok(STAYS.length >= 100);
  for (const key of ["slug", "name", "pricing.officialUrl"]) {
    const values = STAYS.map(s => key === "pricing.officialUrl" ? s.pricing.officialUrl : s[key]);
    assert.equal(new Set(values).size, STAYS.length, key);
  }
  for (const { slug, photos, mood, coordinates: { lat, lng }, state } of STAYS) {
    assert.ok(state && lat >= 6 && lat < 38 && lng >= 68 && lng < 98, slug);
    assert.ok(ARCHITECTURAL_MOODS.some(m => m.id === mood), slug);
    for (const [i, view] of ["hero", "courtyard", "suite"].entries()) {
      const path = `/images/stays/${slug}/${view}`;
      assert.equal(photos[i].url, path + ".webp");
      assert.ok(photos[i].alt && photos[i].caption, path);
      for (const ext of [".webp", "-depth.webp"]) {
        assert.ok(existsSync(new URL("../public" + path + ext, import.meta.url)), path + ext);
      }
    }
  }
});

test("the tariff calendar covers every month exactly once", () => {
  for (const stay of STAYS) {
    const months = stay.pricing.seasons.flatMap(band => band.months);
    assert.deepEqual(months.sort((a,b) => a-b), Array.from({length:12}, (_, i) => i + 1), stay.slug);
    for (const month of months) {
      const day = "2027-" + String(month).padStart(2, "0");
      const q = calculateRangeQuote(stay, day + "-14", day + "-17");
      assert.ok(q.closedNote || (q.totalInr > 0 && q.minNightlyInr <= q.nightlyInr && q.nightlyInr <= q.maxNightlyInr), stay.slug);
    }
  }
});

test("a closed night anywhere in a stay counts, including the edges of a season", () => {
  const nimmu = STAYS.find(s => s.slug === "nimmu-house");
  assert.ok(calculateRangeQuote(nimmu, "2027-04-09", "2027-04-11").closedNote);
  assert.ok(!calculateRangeQuote(nimmu, "2027-04-10", "2027-04-13").closedNote);
  assert.ok(calculateRangeQuote(nimmu, "2027-10-09", "2027-10-11").closedNote);
  assert.ok(!calculateRangeQuote(nimmu, "2027-10-08", "2027-10-10").closedNote);
});
