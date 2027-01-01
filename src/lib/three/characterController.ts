import type * as THREE from "three";
import { palaceStops, type PalaceArrival } from "./palaceTour";
import type { CameraHotspot3D, CharacterId, StayProperty } from "@/types/stay";
import { createAnimeCharacter, createCharacterMotion, type CharacterRig } from "./animeCharacters";
import { loadVrmCharacter } from "./vrmCharacterLoader";
import type { BuiltSceneResult } from "./types";

export type WalkZone = "estate" | "suite";
type Surface = {
  face: THREE.Triangle;
  normal: THREE.Vector3;
  minY: number;
  maxY: number;
  wet: boolean;
  twoSided: boolean;
  tested: number;
};

// A spatial index keeps a downward ray local even when an entire palace is one
// InstancedMesh or all its stonework shares one merged geometry.
function terrain(T: typeof THREE, model: BuiltSceneResult, limit: number) {
  const cells = new Map<number, Surface[]>();
  const water = new Set(model.waterMeshes);
  const matrix = new T.Matrix4();
  const cell = (x: number, z: number) => x + 256 * z;
  const radius = limit + 16;
  model.group.updateWorldMatrix(true, true);
  model.group.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const wet = water.has(mesh);
    // Builders batch the architecture directly on the root. Detached motion
    // groups (boats, floating lamps, fans) do not provide permanent footing.
    if (!wet && model.update && mesh.parent !== model.group) return;
    if (!wet && (mesh.material.side === T.BackSide || mesh.material.opacity < 0.2)) return;
    const { index, attributes: { position } } = mesh.geometry;
    const instances = mesh instanceof T.InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < instances; instance++) {
      if (mesh instanceof T.InstancedMesh) {
        mesh.getMatrixAt(instance, matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else matrix.copy(mesh.matrixWorld);
      const vertices = Array.from({ length: position.count }, (_, i) =>
        new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix));
      const vertex = (i: number) => vertices[index ? index.getX(i) : i];
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        const a = vertex(i), b = vertex(i + 1), c = vertex(i + 2);
        const x0 = Math.max(-radius, Math.floor(Math.min(a.x, b.x, c.x)));
        const x1 = Math.min(radius, Math.floor(Math.max(a.x, b.x, c.x)));
        const z0 = Math.max(-radius, Math.floor(Math.min(a.z, b.z, c.z)));
        const z1 = Math.min(radius, Math.floor(Math.max(a.z, b.z, c.z)));
        if (x0 > x1 || z0 > z1) continue;
        const face = new T.Triangle(a, b, c);
        const surface = { face, normal: face.getNormal(new T.Vector3()), wet, tested: 0, twoSided: mesh.material.side === T.DoubleSide,
          minY: Math.min(a.y, b.y, c.y), maxY: Math.max(a.y, b.y, c.y) };
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const key = cell(x, z);
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key)!.push(surface);
        }
      }
    }
  });
  const ray = new T.Ray(), hit = new T.Vector3(), end = new T.Vector3();
  const normal = new T.Vector3();
  let serial = 0;
  function cast(x: number, y: number, z: number, direction: THREE.Vector3, length: number, includeWater = false) {
    ray.origin.set(x, y, z);
    ray.direction.copy(direction);
    end.copy(ray.origin).addScaledVector(direction, length);
    const x1 = Math.floor(Math.max(x, end.x)), z1 = Math.floor(Math.max(z, end.z));
    const high = Math.max(y, end.y), low = Math.min(y, end.y);
    let distance = Infinity;
    serial++;
    for (let i = Math.floor(Math.min(x, end.x)); i <= x1; i++) {
      for (let j = Math.floor(Math.min(z, end.z)); j <= z1; j++) {
        const list = cells.get(cell(i, j));
        if (!list) continue;
        for (const s of list) {
          if (s.tested === serial || s.maxY < low || s.minY > high || (s.wet && !includeWater)) continue;
          s.tested = serial;
          const { a, b, c } = s.face;
          if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
          const d = hit.distanceTo(ray.origin);
          if (d > length || d >= distance) continue;
          distance = d;
          if (s.wet) normal.set(0, 0, 0);
          else if (s.twoSided && direction.dot(s.normal) > 0) normal.copy(s.normal).negate();
          else normal.copy(s.normal);
        }
      }
    }
    return distance;
  }

  const down = new T.Vector3(0, -1, 0), up = new T.Vector3(0, 1, 0);
  function floor(x: number, z: number, y: number) {
    if (Math.max(Math.abs(x), Math.abs(z)) > limit) return -Infinity;
    const d = cast(x, y, z, down, 32, true);
    return normal.y > 0.65 ? y - d : -Infinity;
  }
  function clearance(x: number, y: number, z: number) {
    const d = cast(x, y + 0.035, z, up, 32);
    // The first face above an interior floor should be a ceiling, not the
    // outward-facing top of a solid wall enclosing the sample.
    return d < Infinity && normal.y > 0 ? 0 : d + 0.035;
  }
  return { floor, cast, normal, clearance };
}

export interface AvatarSession {
  cache: Map<CharacterId, CharacterRig>;
  renderer: THREE.WebGLRenderer;
  prepare(root: THREE.Object3D): void | Promise<void>;
  loading(active: boolean): void;
}

export function createCharacterExplorer(
  T: typeof THREE,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  model: BuiltSceneResult,
  spec: StayProperty["model3d"],
  zone: WalkZone | "palace",
  id: CharacterId,
  onNearby: (spot?: CameraHotspot3D) => void,
  avatars: AvatarSession,
) {
  const suite = zone === "suite", palace = zone === "palace";
  const height = suite ? 1.83 : 1.65;
  const { floor, cast, normal, clearance } = terrain(T, model, palace ? 90 : suite ? 14 : 32);
  const spots = spec.hotspots.filter((s) => s.mode === zone);
  const center = new T.Vector3(...(suite ? spec.suiteCamera : spec.estateCamera).target);
  const { abs, sin, cos, atan2, hypot } = Math;
  const { clamp, damp } = T.MathUtils;
  const facing = new T.Vector3(), boom = new T.Vector3();
  const offsets = [[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]];
  const startPitch = palace ? palaceStops.jetty.pitch : suite ? 0.21 : 0.175;
  const startZoom = palace ? palaceStops.jetty.zoom : suite ? 4.6 : 5.45;
  function cameraSpace(x: number, y: number, z: number, yaw: number, pitch: number, zoom: number) {
    boom.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
    let free = zoom;
    for (const offset of [-0.13, 0, 0.13]) {
      const hit = cast(x + cos(yaw) * offset, y, z - sin(yaw) * offset, boom, free + 0.16);
      free = Math.min(free, hit - 0.16);
    }
    return free;
  }
  function clearBody(x: number, y: number, z: number) {
    let open = false;
    for (const [a, b] of offsets) {
      facing.set(a, 0, b).normalize();
      const d = cast(x, y + 1.1, z, facing, 3);
      if (d < 0.28 || (d < Infinity && normal.dot(facing) > 0)) return false;
      if (d > 2.4) open = true;
    }
    return open;
  }
  const anchors: THREE.Vector3[] = [];
  function landing(cx: number, cz: number, preferredY: number, approach?: THREE.Vector3) {
    const best = new T.Vector3();
    let score = Infinity;
    const spacing = suite ? 0.42 : 0.56;
    for (let ring = 0; ring <= 36 && ring * spacing < score; ring++) {
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
        if (Math.max(abs(i), abs(j)) !== ring) continue;
        const x = cx + i * spacing, z = cz + j * spacing;
        const distance = hypot(i, j) * spacing;
        if (distance >= score) continue;
        // Test both the courtyard beneath an arcade and exposed upper terraces.
        for (const from of [1.4, preferredY + 1.4, 6, 16]) {
          const y = floor(x, z, from);
          const cost = distance + abs(y - preferredY) * (!approach || suite ? 2.8 : 1.1);
          if (cost >= score || clearance(x, y, z) < height || !clearBody(x, y, z)) continue;
          if (!offsets.every(([a, b]) => {
            const foot = floor(x + a, z + b, y + 1.4);
            return abs(foot - y) < 0.32 && clearance(x + a, foot, z + b) >= height;
          })) continue;
          if (anchors.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < 2.25)) continue;
          let penalty = 0;
          if (approach) {
            // A photography target may lie inside a facade. Prefer its visible side.
            facing.set(approach.x - x, 0, approach.z - z);
            const range = Math.min(3, facing.length());
            if (range && abs(approach.y - y) < height && cast(x, y + 1, z, facing.normalize(), range) < Infinity) penalty += 1.65;
          } else {
            const yaw = atan2(x - center.x, z - center.z);
            facing.set(-sin(yaw), 0, -cos(yaw));
            penalty += Math.max(0, 4.4 - cameraSpace(x, y + height * 0.69, z, yaw, startPitch, startZoom)) * 2;
            penalty += Math.max(0, 2.5 - cast(x, y + 0.95, z, facing, 3)) * 2;
            let previous = y;
            for (let d = 0.22; d < 1.8; d += 0.22) {
              const next = floor(x + d * facing.x, z + d * facing.z, previous + 1.4);
              if (abs(next - previous) > 0.36) {
                penalty += (2 - d) * 3;
                break;
              }
              previous = next;
            }
          }
          if (cost + penalty < score) {
            best.set(x, y, z);
            score = cost + penalty;
          }
        }
      }
    }
    return score < Infinity ? best : undefined;
  }
  const arrival = spots[0]?.target ?? [0, 0, 0];
  const safePoint = palace
    ? new T.Vector3(palaceStops.jetty.x, 0, palaceStops.jetty.z)
    : landing(suite ? 0 : clamp(arrival[0], -4, 4), suite ? 2.55 : clamp(arrival[2] + 5.5, 4, 12), 0);
  if (!safePoint || !Number.isFinite(safePoint.y)) throw new Error(`No safe ${zone} arrival in ${spec.builderId}`);
  const spawn = safePoint;

  const group = new T.Group();
  scene.add(group);
  const gold = new T.MeshBasicMaterial({ color: new T.Color(2.45, 1.36, 0.39) });
  const thread = new T.MeshBasicMaterial({ color: "#ffe2a3", transparent: true, opacity: 0.56, depthWrite: false });
  const ring = new T.TorusGeometry(0.189, 0.011, 6, 40);
  const gem = new T.OctahedronGeometry(0.074);
  const ray = new T.CylinderGeometry(0.006, 0.009, 1, 5);
  const beacons = spots.map((spot) => {
    const [x, y, z] = spot.target;
    const anchor = landing(x, z, suite ? 0 : Math.max(0, y - 1.6), spawn) ?? spawn.clone();
    anchors.push(anchor);
    const marker = new T.Group(), halo = new T.Group();
    marker.position.copy(anchor);
    for (const sign of [-1, 1]) {
      const loop = new T.Mesh(ring, gold);
      loop.rotation.y = sign * 0.63;
      loop.scale.y = 1.28;
      halo.add(loop);
      const line = new T.Mesh(ray, thread);
      line.position.set(sign * 0.039, 0.53, 0);
      marker.add(line);
    }
    const jewel = new T.Mesh(gem, gold);
    jewel.scale.y = 1.7;
    halo.add(jewel);
    marker.add(halo);
    group.add(marker);
    return { spot, marker, halo };
  });
  const keys = new Set<string>();
  const stick = new T.Vector2(), velocity = new T.Vector3(), wish = new T.Vector3();
  const position = spawn.clone(), focus = new T.Vector3(), target = new T.Vector3();
  const player = new T.Group();
  player.scale.setScalar(suite || palace ? 1.72 / 1.55 : 1);
  group.add(player);
  const motion = createCharacterMotion(T, player, palace);
  let firstPerson = false;
  const shadowCasters: THREE.Object3D[] = [];
  let avatar: CharacterRig;
  let displayed = id;
  let stream: AbortController | undefined;
  let nearby: CameraHotspot3D | undefined;
  let floorY = spawn.y, vy = 0, grounded = true;
  let yaw = 0, pitch = 0, zoom = 0, goalYaw = 0, goalPitch = 0, goalZoom = 0;
  let distance = 0, lift = 0;
  function detach() {
    if (!avatar) return;
    for (const mesh of shadowCasters) mesh.castShadow = true;
    shadowCasters.length = 0;
    avatar.root.removeFromParent();
    if (avatars.cache.get(displayed) !== avatar) avatar.dispose();
  }
  function attach(rig: CharacterRig) {
    detach();
    displayed = id;
    player.visible = true;
    avatar = rig;
    player.add(rig.root);
    // These tours bake static shadows once. The traveler keeps a moving contact shadow.
    if (palace) rig.root.traverse(mesh => {
      if (mesh.castShadow) { shadowCasters.push(mesh); mesh.castShadow = false; }
    });
    motion.lantern.attach(rig.lanternMount);
    rig.resetPhysics?.();
    avatars.renderer.shadowMap.needsUpdate = true;
  }
  function changeCharacter(next: CharacterId) {
    if (avatar && next === id) return;
    stream?.abort();
    id = next;
    const cached = avatars.cache.get(id);
    // Keep the current traveler on screen until the next rig is ready.
    if (cached) attach(cached);
    else if (!avatar) {
      attach(createAnimeCharacter(T, id));
      if (palace) player.visible = false;
    }
    avatars.loading(!cached);
    if (cached) return;
    stream = new AbortController();
    const { signal } = stream;
    // Avoid a flash of the fallback rig but keep slow connections playable.
    const showFallback = player.visible ? undefined : window.setTimeout(() => {
      if (!signal.aborted) player.visible = true;
    }, 1800);
    void loadVrmCharacter(T, id, signal, avatars.renderer, avatars.prepare).then(rig => {
      if (signal.aborted) return rig.dispose();
      avatars.cache.set(next, rig);
      attach(rig);
    }).catch(() => {
      if (!signal.aborted && displayed !== next) attach(createAnimeCharacter(T, next));
    }).finally(() => {
      window.clearTimeout(showFallback);
      if (!signal.aborted) {
        player.visible = true;
        avatars.loading(false);
      }
    });
  }
  changeCharacter(id);

  function clearInput() {
    keys.clear();
    stick.set(0, 0);
    velocity.set(0, 0, 0);
  }
  function visit(destination?: CameraHotspot3D | PalaceArrival) {
    const spot = destination && "id" in destination ? destination : undefined;
    const arrival = destination && "yaw" in destination ? destination : undefined;
    clearInput();
    position.copy(spot ? anchors[spots.indexOf(spot)] ?? spawn : spawn);
    if (arrival) position.set(arrival.x, arrival.y ?? 0, arrival.z);
    floorY = position.y;
    grounded = true;
    vy = 0;
    focus.copy(position).y += height * (firstPerson ? .947 : .69);
    const initial = palace ? palaceStops.jetty.yaw : atan2(position.x - center.x, position.z - center.z);
    goalYaw = initial;
    if (spot) {
      // Seek a sightline along the gallery when a wall backs the landmark.
      let best = -Infinity;
      for (let i = -12; i < 12; i++) {
        const angle = initial + i * Math.PI / 12;
        const free = cameraSpace(focus.x, focus.y, focus.z, angle, startPitch, startZoom);
        facing.set(-sin(angle), 0, -cos(angle));
        const ahead = cast(focus.x, focus.y, focus.z, facing, 3);
        const score = Math.min(4.6, free) + 0.5 * Math.min(2.5, ahead) - 0.11 * abs(i);
        if (score > best) {
          best = score;
          goalYaw = angle;
        }
      }
    }
    yaw = goalYaw = arrival?.yaw ?? goalYaw;
    pitch = goalPitch = arrival?.pitch ?? startPitch;
    lift = 0;
    zoom = goalZoom = distance = arrival?.zoom ?? startZoom;
    player.position.copy(position);
    player.rotation.y = palace ? yaw + 0.335 : yaw + Math.PI;
    avatar.resetPhysics?.();
    avatars.renderer.shadowMap.needsUpdate = true;
  }
  visit();

  function groundAt(x: number, z: number) {
    const from = position.y + 1.4;
    const level = floor(x, z, from);
    if (level > -Infinity) return level;
    // Narrow seams between separate jetty planks are smaller than a shoe.
    for (const [a, b] of [[0, 0.092], [0.092, 0]]) {
      const left = floor(x - a, z - b, from), right = floor(x + a, z + b, from);
      if (abs(left - right) < 0.24) return (left + right) / 2;
    }
    return -Infinity;
  }
  const stepHeight = 0.36, gravity = 15.5;
  const wall = new T.Vector3();
  function move(dx: number, dz: number) {
    const step = hypot(dx, dz);
    if (step < 1e-6) return false;
    facing.set(dx / step, 0, dz / step);
    for (const h of [0.39, height * 0.54, height - 0.13]) {
      const hit = cast(position.x, position.y + h, position.z, facing, step + 0.54);
      if (hit < Infinity && abs(normal.y) < 0.65 && (hit - step) * abs(normal.dot(facing)) < 0.224) {
        wall.set(normal.x, 0, normal.z).normalize();
        return false;
      }
    }
    const x = position.x + dx, z = position.z + dz;
    const level = groundAt(x, z);
    if (!Number.isFinite(level) || level > position.y + (grounded ? stepHeight : 0.09)) return false;
    const edge = groundAt(x + facing.x * 0.135, z + facing.z * 0.135);
    if (!Number.isFinite(edge) || edge > position.y + 0.44) return false;
    // Walk off furniture and railings. A storey-sized drop needs an intentional jump.
    if (grounded && position.y - Math.min(level, edge) > height) return false;
    const followFloor = grounded && position.y - level <= stepHeight;
    const feet = followFloor ? level : Math.max(level, position.y);
    if (level + clearance(x, level, z) < feet + height - 1e-5) return false;
    position.x = x;
    position.z = z;
    floorY = level;
    if (followFloor) position.y = level;
    else grounded = false;
    return true;
  }

  function slide(dx: number, dz: number) {
    wall.set(0, 0, 0);
    if (move(dx, dz)) return;
    if (wall.lengthSq()) {
      const along = wall.x * dx + wall.z * dz;
      dx -= wall.x * along;
      dz -= wall.z * along;
      if (move(dx, dz)) return;
    }
    if (abs(dx) > abs(dz)) {
      if (!move(dx, 0)) move(0, dz);
    } else if (!move(0, dz)) move(dx, 0);
  }

  function follow(dt: number) {
    target.copy(position).y += height * (firstPerson ? .947 : .69);
    focus.lerp(target, 1 - Math.exp(-16 * dt));
    if (firstPerson) {
      camera.position.set(position.x, focus.y, position.z);
      camera.rotation.set(-pitch, yaw, 0, "YXZ");
      return;
    }
    let free = cameraSpace(focus.x, focus.y, focus.z, yaw, pitch, zoom);
    if (palace) {
      const tight = 1 - T.MathUtils.smoothstep(free, 0.42, 1.91);
      lift = damp(lift, tight * (1.26 - pitch), 7, dt);
      if (lift > .002) free = cameraSpace(focus.x, focus.y, focus.z, yaw, Math.min(1.42, pitch + lift), zoom);
      distance = Math.max(.06, Math.min(free, damp(distance, free, 6.5, dt)));
      camera.position.copy(focus).addScaledVector(boom, distance);
      const offset = Math.min(.83, Math.max(0, camera.aspect - .86)) * distance / startZoom;
      const portrait = 1 - T.MathUtils.smoothstep(distance, 1, 3.1);
      camera.lookAt(focus.x + offset * cos(yaw), focus.y + .055 + .27 * portrait, focus.z - offset * sin(yaw));
      return;
    }
    // Raise the boom in a tight corner so the lens stays outside the head.
    const tight = 1 - T.MathUtils.smoothstep(free, 0.5, 2.35);
    lift = damp(lift, tight * (1.495 - pitch), 10, dt);
    if (lift > 0.002) free = cameraSpace(focus.x, focus.y, focus.z, yaw, Math.min(1.495, pitch + lift), zoom);
    distance = Math.max(0.06, Math.min(free, damp(distance, free, 6, dt)));
    camera.position.copy(focus).addScaledVector(boom, distance);
    camera.lookAt(focus);
  }
  function input(a: string, b: string) {
    return keys.has(a) || keys.has(b) ? 1 : 0;
  }
  function update(dt: number, elapsed: number, night: number) {
    yaw = damp(yaw, goalYaw, 20, dt);
    pitch = damp(pitch, goalPitch, 20, dt);
    zoom = damp(zoom, goalZoom, 10, dt);
    const right = input("KeyD", "ArrowRight") - input("KeyA", "ArrowLeft") + stick.x;
    const back = input("KeyS", "ArrowDown") - input("KeyW", "ArrowUp") + stick.y;
    const running = !!input("ShiftLeft", "ShiftRight") || stick.lengthSq() > 0.88;
    const maxSpeed = suite || palace ? 3.9 : 5.6;
    wish.set(right * cos(yaw) + back * sin(yaw), 0, back * cos(yaw) - right * sin(yaw))
      .clampLength(0, 1).multiplyScalar(maxSpeed * (running ? 1 : 0.49));
    const startX = position.x, startZ = position.z;
    // Advance the full trajectory in short steps, including on slow frames.
    const steps = Math.max(1, Math.ceil(dt * 60));
    const tick = dt / steps;
    for (let i = 0; i < steps; i++) {
      velocity.lerp(wish, 1 - Math.exp(-(grounded ? 15 : 6) * tick));
      slide(velocity.x * tick, velocity.z * tick);
      if (grounded) continue;
      const ceiling = floorY + clearance(position.x, floorY, position.z) - height;
      position.y += (vy - 0.5 * gravity * tick) * tick;
      vy -= gravity * tick;
      if (position.y >= ceiling) {
        position.y = ceiling;
        vy = Math.min(0, vy);
      }
      if (position.y <= floorY) {
        position.y = floorY;
        grounded = true;
        vy = 0;
      }
    }
    const dx = position.x - startX, dz = position.z - startZ;
    const speed = dt ? clamp(hypot(dx, dz) / (dt * maxSpeed), 0, 1) : 0;
    if (speed > 0.015) {
      const delta = atan2(dx, dz) - player.rotation.y;
      player.rotation.y += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-15 * dt));
    }
    const visualY = palace && grounded ? damp(player.position.y, position.y, 26, dt) : position.y;
    player.position.copy(position).y = visualY;
    motion.update(dt, speed, grounded, running, (floorY - visualY) / player.scale.y);
    motion.lantern.update(elapsed, night);
    avatar.update(dt, motion.pose, elapsed);
    follow(dt);
    let closest: CameraHotspot3D | undefined;
    let range = 4.5 ** 2;
    for (const { spot, marker, halo } of beacons) {
      halo.rotation.y = elapsed * 1.36;
      halo.position.y = 1.24 + sin(elapsed * 2.3 + marker.position.x) * 0.079;
      const d = marker.position.distanceToSquared(position);
      marker.visible = d - (marker.position.y - position.y) ** 2 > 0.55;
      if (d < range) {
        range = d;
        closest = spot;
      }
    }
    if (nearby !== closest) {
      nearby = closest;
      onNearby(nearby);
    }
  }

  return {
    position, update, visit, clearInput,
    setFirstPerson(enabled: boolean) {
      firstPerson = enabled;
      group.visible = !enabled;
      lift = 0;
      if (!enabled) goalPitch = Math.max(-.045, goalPitch);
    },
    get character() { return id; },
    get moving() { return motion.pose.motion > 0.01 || motion.pose.air > 0.01; },
    get nearbyHotspot() { return nearby; },
    setKey(code: string, down: boolean) {
      if (down) keys.add(code);
      else keys.delete(code);
    },
    setVirtualMove(dx: number, dy: number) {
      stick.set(dx, dy).clampLength(0, 1);
    },
    triggerJump() {
      if (!grounded) return;
      vy = 5.5;
      grounded = false;
    },
    rotateCamera(dx: number, dy: number) {
      goalYaw -= dx * 0.0045;
      goalPitch = clamp(goalPitch + dy * 0.004, firstPerson ? -1.32 : palace ? -0.045 : -0.14, firstPerson ? 1.32 : 1.08);
    },
    zoom(delta: number) {
      goalZoom = clamp(goalZoom * Math.exp(delta * 0.001), palace ? 1.7 : 4.5, palace ? 7.5 : 15);
    },
    changeCharacter,
    dispose() {
      stream?.abort();
      detach();
      motion.dispose();
      for (const resource of [ring, gem, ray, gold, thread]) resource.dispose();
      group.removeFromParent();
      group.clear();
    },
  };
}
