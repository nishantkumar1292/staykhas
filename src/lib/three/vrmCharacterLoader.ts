import type * as THREE from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";
import type { CharacterId } from "@/types/stay";
import type { CharacterPose, CharacterRig } from "./animeCharacters";

// VRoid exports one indexed primitive per lock, all using the same skin and vertex buffers.
function batchHair(T: typeof THREE, scene: THREE.Group) {
  const batches = new Map<THREE.Material, THREE.SkinnedMesh[]>();
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh) || Array.isArray(mesh.material) ||
        !/hair/i.test(mesh.material.name) || !mesh.geometry.index || mesh.morphTargetInfluences) return;
    const batch = batches.get(mesh.material) ?? [];
    batch.push(mesh);
    batches.set(mesh.material, batch);
  });
  for (const meshes of batches.values()) {
    const [first] = meshes;
    if (meshes.length < 2 || !meshes.every(m => m.parent === first.parent && m.skeleton === first.skeleton &&
      m.matrix.equals(first.matrix) && Object.keys(first.geometry.attributes).every(
        name => m.geometry.attributes[name] === first.geometry.attributes[name],
      ))) continue;
    const indices: number[] = [];
    for (const mesh of meshes) {
      const index = mesh.geometry.index!;
      for (let i = 0; i < index.count; i++) indices.push(index.getX(i));
      if (mesh !== first) mesh.removeFromParent();
    }
    first.geometry.setIndex(indices);
  }
}

function animateHumanoid(T: typeof THREE, vrm: VRM, id: CharacterId, floor: number) {
  const { humanoid, scene, expressionManager } = vrm;
  const bone = (name: VRMHumanBoneName) => humanoid.getNormalizedBoneNode(name);
  const hips = bone("hips")!, spine = bone("spine")!, chest = bone("chest");
  const neck = bone("neck"), head = bone("head")!;
  const rest = hips.position.clone();
  // rotateVRM0 turns the scene to controller +Z. The normalized bones still use the file's axes.
  const forward = vrm.meta.metaVersion === "0" ? -1 : 1;
  const lanternMount = id === "ren" ? new T.Group() : undefined;
  if (lanternMount) {
    lanternMount.position.set(0.17 * forward, -0.086, -0.137 * forward);
    lanternMount.rotation.y = scene.rotation.y;
    hips.add(lanternMount);
  }
  const sole = new T.Vector3();
  const limbs = (side: "left" | "right", sign: number) => {
    const foot = bone(`${side}Foot`)!;
    const ankle = scene.worldToLocal(foot.getWorldPosition(sole)).y - floor;
    return {
      sign, foot, ankle, arm: bone(`${side}UpperArm`)!, elbow: bone(`${side}LowerArm`)!,
      thigh: bone(`${side}UpperLeg`)!, knee: bone(`${side}LowerLeg`)!,
    };
  };
  const sides = [limbs("left", 1), limbs("right", -1)];
  let nextBlink = 0;
  function update(dt: number, { gait, motion, sprint, air, cushion, turn }: CharacterPose, t: number) {
    const { sin, cos, max, min } = Math;
    const breath = sin(t * 2.15);
    const idle = (1 - motion) * (1 - air);
    const stride = motion * (1 - air), swing = sin(gait) * stride;
    const sway = 0.014 * sin(t * 1.27) * (1 - motion) - 0.023 * cos(gait) * stride;
    const lean = 0.045 * motion + 0.26 * sprint + 0.14 * air + 1.5 * cushion;
    hips.position.copy(rest).x += forward * (sway - .024 * idle);
    hips.rotation.set(0, -0.11 * swing + .105 * idle, forward * (sway * 0.6 * stride + .028 * idle));
    spine.rotation.set(forward * (lean - 0.012 * breath), 0.21 * swing - .125 * idle, -forward * (turn * motion + .052 * idle));
    chest?.rotation.set(-forward * 0.015 * breath, 0.085 * swing, -forward * sway);
    neck?.rotation.set(-forward * lean * 0.37, -0.08 * swing, forward * turn * 0.26);
    head.rotation.set(forward * (0.015 * breath - lean * 0.42), (sin(t * 0.83) * .14 - .115) * idle - 0.07 * swing, .042 * idle * forward);
    let lowest = Infinity;
    for (const { sign, arm, elbow, thigh, knee, foot, ankle } of sides) {
      const drive = swing * sign;
      const lift = max(0, cos(gait) * sign) ** 2 * stride;
      const bend = 0.13 * stride + lift * (0.83 + 0.63 * sprint) + air * 1.04 + 8.5 * cushion;
      const reach = drive * (0.43 + 0.21 * sprint) + air * (sign > 0 ? 0.59 : -0.48);
      const step = idle * (sign > 0 ? .178 : -.079);
      thigh.rotation.set(-forward * (reach + bend * .5 + step), sign * idle * .105, forward * sign * .10 * idle);
      knee.rotation.x = forward * (bend + (sign > 0 ? .09 * idle : 0));
      foot.rotation.set(forward * (reach - bend * .5 + .24 * lift + .34 * air + .056 * idle * sign), 0, -forward * sign * .094 * idle);
      const sweep = drive * (0.46 + 0.39 * sprint) + 0.11 + sprint * 0.24 + sign * air * 0.66;
      arm.rotation.set(forward * sweep, 0, -forward * sign * (1.235 + .016 * breath - air * .57 + idle * (id === "meera" ? .025 : .115) + .031 * idle * sign));
      elbow.rotation.y = -sign * (0.23 + 0.89 * sprint + 0.36 * air + 0.08 * stride);
      // Solve pelvis height from the supporting ankle, without reskinning the mesh each frame.
      foot.localToWorld(sole.set(0, -ankle, 0));
      lowest = min(lowest, scene.worldToLocal(sole).y);
    }
    hips.position.y += (floor - lowest) * (1 - air);
    if (!nextBlink || t > nextBlink + 0.15) nextBlink = t + 2.1 + Math.random() * 3.4;
    const blink = t - nextBlink;
    const { smoothstep } = T.MathUtils;
    expressionManager?.setValue("blink", smoothstep(blink, -0.075, 0) * (1 - smoothstep(blink, 0.016, 0.14)));
    expressionManager?.setValue("relaxed", 0.105 + 0.035 * breath);
    vrm.update(Math.min(dt, 0.05));
  }
  return {
    update, lanternMount,
    resetPhysics() {
      scene.updateWorldMatrix(true, true);
      vrm.springBoneManager?.reset();
    },
  };
}

export async function loadVrmCharacter(
  T: typeof THREE, id: CharacterId, signal: AbortSignal, renderer: THREE.WebGLRenderer,
  prepare: (root: THREE.Group) => void | Promise<void>,
): Promise<CharacterRig> {
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils, MToonMaterial }, bytes] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("@pixiv/three-vrm"),
    fetch(`/models/avatars/${id}.vrm`, { signal }).then(response => {
      if (!response.ok) throw new Error("Avatar unavailable");
      return response.arrayBuffer();
    }),
  ]);
  signal.throwIfAborted();
  const loader = new GLTFLoader().register(parser => new VRMLoaderPlugin(parser));
  const { scene: root, userData } = await loader.parseAsync(bytes, "/models/avatars/");
  const vrm: VRM | undefined = userData.vrm;
  const textures = new Set<THREE.Texture>();
  function dispose() {
    root.removeFromParent();
    VRMUtils.deepDispose(root);
    for (const { image } of textures) {
      if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) image.close();
    }
  }
  try {
    signal.throwIfAborted();
    if (!vrm) throw new Error("Missing VRM");
    root.name = id;
    batchHair(T, root);
    VRMUtils.removeUnnecessaryVertices(root);
    VRMUtils.combineSkeletons(root);
    VRMUtils.combineMorphs(vrm);
    VRMUtils.rotateVRM0(vrm);
    // Limit near-field light from lanterns before bloom washes out skin and pale fabrics.
    for (const material of vrm.materials ?? []) {
      if (!(material instanceof MToonMaterial)) continue;
      // VRoid's fine outline pass flickers on subpixel hair and fabric edges.
      if (material.isOutline) {
        material.visible = false;
        continue;
      }
      if (material.alphaTest > 0) material.alphaToCoverage = true;
      material.shadingToonyFactor = Math.min(.68, material.shadingToonyFactor);
      material.v0CompatShade = true;
      material.color.multiplyScalar(0.65);
      material.shadeColorFactor.multiplyScalar(0.65);
    }
    root.traverse(mesh => {
      if (!(mesh instanceof T.Mesh)) return;
      if (mesh instanceof T.SkinnedMesh) mesh.frustumCulled = false;
      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      mesh.castShadow = !material.transparent && !/eye|blush|brow|mouth/i.test(material.name);
      if (material instanceof T.ShaderMaterial) {
        for (const { value } of Object.values(material.uniforms)) {
          if (value instanceof T.Texture) textures.add(value);
        }
      }
    });
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root, true);
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error("Invalid avatar bounds");
    root.scale.setScalar(1.55 / height);
    root.position.y = -bounds.min.y * root.scale.y;
    await prepare(root);
    signal.throwIfAborted();
    // Spread texture uploads over short tasks while the procedural rig remains playable.
    let started = performance.now();
    for (const texture of textures) {
      if (performance.now() - started > 4) {
        await new Promise(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        started = performance.now();
      }
      renderer.initTexture(texture);
    }
    return { root, ...animateHumanoid(T, vrm, id, bounds.min.y), dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
