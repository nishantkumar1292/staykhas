import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";
const load = createJiti(import.meta.url);
const T = load("three");
const { STAYS } = load("../src/data/stays.ts");
const { createCharacterExplorer } = load("../src/lib/three/characterController.ts");
const { buildTerrace } = load("../src/lib/three/poolTerrace.ts");
const { buildEstate } = load("../src/lib/three/palaceEstate.ts");
const { buildSuite } = load("../src/lib/three/palaceSuite.ts");
const { buildRooms } = load("../src/lib/three/guestWings.ts");
const { buildMahe, buildLakeCourt } = load("../src/lib/three/guestCourts.ts");
const { palaceLocation, palaceStops, lakeTour, maheTour, roomPoint } = load("../src/lib/three/palaceTour.ts");

function setup(t, mahe = false) {
  // Exercise the real scene builders and collision index without a GPU or texture downloads.
  const paint = new Proxy({}, { get: () => () => paint });
  globalThis.document = { createElement: () => ({ getContext: () => paint }) };
  t.after(() => {
    delete globalThis.document;
  });
  const scene = new T.Scene(),
    group = new T.Group(),
    camera = new T.PerspectiveCamera();
  const kit = buildTerrace(scene, group, new T.Texture(), new T.Texture(), new T.Texture(), new Set(), mahe);
  if (mahe) buildMahe(kit);
  else {
    buildEstate(kit);
    buildLakeCourt(kit);
    buildSuite(kit);
  }
  buildRooms(kit, mahe);
  const stay = STAYS.find((s) => s.slug === (mahe ? "palais-de-mahe" : "taj-lake-palace"));
  const walker = createCharacterExplorer(T, scene, camera, { group, waterMeshes: [] }, stay.model3d, "palace", "ren", () => {}, {
    cache: new Map([["ren", { root: new T.Group(), update() {} }]]),
    renderer: { shadowMap: {} },
    loading() {},
  });
  t.after(() => walker.dispose());
  return { walker, camera, stay };
}

test("every original palace stop is reachable on foot and has a usable landing", (t) => {
  const { walker, camera } = setup(t);
  const location = () => palaceLocation(walker.position.x, walker.position.z, walker.position.y);
  for (const fps of [15, 30, 60]) {
    const visited = new Set();
    walker.visit(palaceStops.jetty);
    // Waypoints take the stairs in both directions and skirt the pond and furniture.
    for (const [x, z] of [
      [26.69, 5.6],
      [21.9, 5.6],
      [21.9, 0],
      [8.6, 0],
      [21.9, 0],
      [21.9, -7.13],
      [19, -7.13],
      [19, -10.37],
      [46, -10.37],
      [46, 11.7],
      [46, -11.25],
      [19, -11.25],
      [19, -7.1],
      [21.9, -7.1],
      [21.9, 3.71],
      [33.2, 3.71],
      [33.2, 0],
      [54.28, 0],
      [41.6, 0],
      [41.6, -11.3],
      [44.5, -11.3],
      [41.6, -11.3],
      [41.6, 1],
      [46, 1],
      [46, 10],
      [46, 0],
      [33, 0],
      [33, 6.93],
      [27.5, 6.93],
      [27.5, 28.9],
    ]) {
      moveTo(walker, x, z, fps, () => visited.add(location()));
    }
    assert.deepEqual(visited, new Set(Object.keys(palaceStops)));
  }
  for (const [id, stop] of Object.entries(palaceStops)) {
    for (const key of ["KeyA", "KeyD", "KeyW", "KeyS"]) {
      walker.visit(stop);
      assert.equal(location(), id);
      walker.setKey(key, true);
      for (let i = 0; i < 30; i++) walker.update(1 / 60, i / 60, 0);
      assert.ok(Math.hypot(walker.position.x - stop.x, walker.position.z - stop.z) > 0.22, `${id} blocked on ${key}`);
      assert.ok(camera.position.y > 0 && camera.position.toArray().every(Number.isFinite));
    }
  }
});

function moveTo(walker, x, z, fps = 20, onStep) {
  const p = walker.position;
  for (const [axis, target] of [
    ["x", x],
    ["z", z],
  ]) {
    const sign = Math.sign(target - p[axis]);
    if (Math.abs(target - p[axis]) < 0.12) continue;
    const key = axis === "x" ? (sign > 0 ? "KeyD" : "KeyA") : sign > 0 ? "KeyS" : "KeyW";
    walker.setKey(key, true);
    walker.setKey("ShiftLeft", true);
    for (let i = 0; i < fps * 25 && sign * (target - p[axis]) > 0.07; i++) {
      walker.update(1 / fps, i / fps, 0);
      onStep?.();
    }
    walker.clearInput();
    assert.ok(Math.abs(target - p[axis]) < 0.21, `Blocked toward ${x},${z} at ${p.toArray()} (${fps} fps)`);
  }
}

for (const [name, tour, mahe] of [
  ["Lake Palace", lakeTour, false],
  ["Palais de Mahé", maheTour, true],
]) {
  test(name + " · every gallery door leads to a window and back", (t) => {
    const { walker, camera, stay } = setup(t, mahe);
    assert.ok(!stay.model3d.photoOnly);
    assert.equal(tour.rooms.length + (mahe ? 0 : 1), stay.roomCount);
    assert.equal(new Set(tour.rooms.map((r) => r.id)).size, tour.rooms.length);
    for (const [id, s] of Object.entries(tour.stops)) {
      assert.equal(tour.locate(s.x, s.z, s.y ?? 0), id);
    }
    walker.setFirstPerson(true);
    for (const r of tour.rooms) {
      walker.visit(tour.stops[r.id]);
      walker.setKey("KeyW", true);
      for (let i = 0; i < 80; i++) walker.update(1 / 20, i / 20, 0);
      walker.clearInput();
      const atWindow = roomPoint(r, 0, mahe && r.y < 7 ? -3.32 : -4.98);
      assert.ok(
        Math.hypot(walker.position.x - atWindow.x, walker.position.z - atWindow.z) < 1.2,
        r.label + " " + walker.position.toArray(),
      );
      const start = roomPoint(r, 0.55, 5.14);
      const view = roomPoint(r, 0.55, mahe && r.y < 7 ? -3.22 : -4.6);
      walker.visit({ ...tour.stops[r.id], ...start, yaw: 0 });
      moveTo(walker, view.x, view.z);
      const p = walker.position;
      assert.equal(tour.locate(p.x, p.z, p.y), r.id);
      assert.ok(Math.abs(camera.position.y - r.y - 1.56) < 0.03, r.id);
      moveTo(walker, start.x, start.z);
      assert.ok(Math.abs(p.y - r.y) < 0.04, r.id);
    }
  });

  test(name + " · the stairs and galleries connect the floors", (t) => {
    const { walker } = setup(t, mahe);
    const paths = mahe
      ? [
          [
            "jetty",
            [
              [1.22, 9.1],
              [-6, 9.1],
              [-6, -9.44],
              [5.92, -9.44],
              [5.92, 10.8],
              [-6, 10.8],
              [-6, -9.44],
              [6, -9.44],
              [6, 8.4],
              [1.2, 8.4],
              [1.2, 10.8],
            ],
            7.2,
          ],
        ]
      : [
          [
            "courtyard",
            [
              [21.9, 5.03],
              [21.9, -7.1],
              [19, -7.1],
              [19, -16.8],
              [0, -16.8],
              [0, -4.85],
            ],
            0,
          ],
          [
            "roof",
            [
              [30.5, -11.66],
              [30.5, -16.9],
              [44.8, -16.9],
              [44.8, -68.6],
              [-4.8, -68.6],
              [-4.8, -37.6],
              [18.8, -37.6],
              [18.8, -30.7],
            ],
            3.6,
          ],
          [
            "garden",
            [
              [18.8, -16.95],
              [-4.95, -16.95],
              [-4.95, -68.6],
              [44.83, -68.6],
              [44.83, -37.4],
              [-4.95, -37.4],
              [-4.95, -30.7],
              [7.5, -30.7],
            ],
            3.6,
          ],
        ];
    for (const fps of [15, 60])
      for (const [from, points, y] of paths) {
        walker.visit({ ...tour.stops[from], yaw: 0 });
        for (const [x, z] of points) moveTo(walker, x, z, fps);
        assert.ok(Math.abs(walker.position.y - y) < 0.04, from);
        if (mahe) {
          for (const [x, z] of points.slice(0, -1).reverse()) moveTo(walker, x, z, fps);
          assert.ok(Math.abs(walker.position.y) < 0.04, "Back down both flights");
        }
      }
  });
}

function hold(walker, key, seconds, fps, jump = false) {
  if (jump) walker.triggerJump();
  walker.setKey(key, true);
  let peak = walker.position.y;
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    walker.update(1 / fps, i / fps, 0);
    peak = Math.max(peak, walker.position.y);
  }
  walker.clearInput();
  return peak;
}

for (const [tour, id, mahe] of [
  [lakeTour, "room-126", false],
  [maheTour, "room-305", true],
]) {
  test(id + " · jump onto the outer rail and walk or jump back to the balcony", (t) => {
    const { walker } = setup(t, mahe);
    const room = tour.rooms.find((r) => r.id === id);
    for (const fps of [10, 15, 30, 60, 120]) {
      for (const jumpBack of [true, false]) {
        walker.visit(tour.stops[id]);
        hold(walker, "KeyW", 3.4, fps);
        assert.ok(Math.abs(walker.position.y - room.y) < 0.01);
        hold(walker, "KeyW", 1, fps, true);
        assert.ok(Math.abs(walker.position.y - room.y - 0.98) < 0.01, "Missed rail at " + fps + " fps");
        assert.ok(walker.position.x <= room.x + 5.5);
        hold(walker, "KeyS", 1.3, fps, jumpBack);
        assert.ok(Math.abs(walker.position.y - room.y) < 0.01, "Trapped on rail at " + fps + " fps");
        assert.ok(walker.position.x < room.x + 4.5);
      }
    }
  });
}

test("a low ledge is a fall, stairs work in both directions and a jump can reach a lower courtyard", (t) => {
  const { walker } = setup(t);
  for (const fps of [15, 60]) {
    walker.visit({ ...palaceStops.jetty, x: 56.78, z: 0, y: 0.91 });
    hold(walker, "KeyA", 0.2, fps);
    assert.ok(walker.position.y > 0 && walker.position.y < 0.91);
    hold(walker, "KeyA", 0.6, fps);
    assert.ok(Math.abs(walker.position.y) < 0.01);
    walker.visit({ ...palaceStops.jetty, x: 18.8, z: -19, y: 4.56 });
    hold(walker, "KeyW", 0.7, fps);
    assert.ok(Math.abs(walker.position.y - 4.56) < 0.01, "Walked off the upper gallery without jumping");
    hold(walker, "KeyW", 1.4, fps, true);
    assert.ok(walker.position.z < -20 && Math.abs(walker.position.y) < 0.01);
    walker.visit({ ...palaceStops.jetty, x: -1.5, z: -30.7 });
    moveTo(walker, 7.45, -30.7, fps);
    assert.ok(Math.abs(walker.position.y - 3.6) < 0.01);
    moveTo(walker, -1.5, -30.7, fps);
    assert.ok(Math.abs(walker.position.y) < 0.01);
  }
});

test("jump height is consistent, a second jump in midair has no effect and low beams stop ascent", (t) => {
  const { walker } = setup(t);
  for (const fps of [10, 15, 30, 60, 120]) {
    walker.visit(palaceStops.jetty);
    const first = hold(walker, "KeyW", 0.3, fps, true);
    const second = hold(walker, "KeyW", 0.6, fps, true);
    const peak = Math.max(first, second);
    assert.ok(peak > 0.94 && peak < 1, "Jump height " + peak + " at " + fps + " fps");
    assert.ok(Math.abs(walker.position.y) < 0.01);
    walker.visit({ ...palaceStops.jetty, x: 0, z: -12.2 });
    assert.ok(hold(walker, "KeyW", 1, fps, true) <= 2.52 - 1.65 + 0.001);
  }
});

test("the gallery beside the Grand Stair allows a jump back over the handrail", (t) => {
  const { walker } = setup(t, true);
  for (const y of [3.6, 7.2]) {
    walker.visit({ ...palaceStops.jetty, x: 3.06, y, z: -8.05 });
    hold(walker, "KeyW", 0.8, 60, true);
    assert.ok(Math.abs(walker.position.z + 9.44) < 0.35);
    assert.ok(Math.abs(walker.position.y - (y - 0.18)) < 0.01);
  }
});

test("jumping toward a pool or solid wall still leaves room to back away", (t) => {
  for (const mahe of [false, true]) {
    const { walker } = setup(t, mahe);
    walker.visit({ ...palaceStops.jetty, x: mahe ? 3.8 : 0, z: mahe ? 1.3 : 5 });
    hold(walker, mahe ? "KeyA" : "KeyW", 1.4, 60, true);
    const p = walker.position;
    assert.ok(mahe ? p.x >= 3 : p.z >= 3.75);
    assert.ok(Math.abs(p.y) < 0.01);
    hold(walker, mahe ? "KeyD" : "KeyS", 1, 60);
    assert.ok(mahe ? p.x > 4 : p.z > 5);

    const wallX = mahe ? -7.3 : -0.92;
    walker.visit({ ...palaceStops.jetty, x: mahe ? -6 : 0, z: mahe ? -9.44 : -10 });
    hold(walker, "KeyA", 1.4, 60, true);
    assert.ok(p.x > wallX && p.x < wallX + 0.3);
    hold(walker, "KeyD", 1, 60);
    assert.ok(p.x > wallX + 1);
  }
});
