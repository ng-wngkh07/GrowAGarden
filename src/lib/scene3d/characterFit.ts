import { dress } from "./wardrobe";
import { plantedLeg } from "./legIK";
import * as T from "three";

export type RigArchetype = "humanoid" | "biped-tailed" | "dragon-winged" | "quadruped" | "floating";

export interface FitRigSpec {
  archetype: RigArchetype;
  waist: number;
  neck: number;
  shoulder: number;
  width: number;
}

// Fractions of standing height: waist, neck, shoulder, half-width across shoulders.
// Normalized measurements are taken after the source axes have been corrected.
const RIG_SPECS: Record<string, FitRigSpec> = {
  "charizard-lv2": { archetype: "biped-tailed", waist: 0.28, neck: 0.57, shoulder: 0.5, width: 0.15 },
  "charizard-mega-x": { archetype: "dragon-winged", waist: 0.28, neck: 0.6, shoulder: 0.52, width: 0.15 },
  "doraemon-lv1": { archetype: "humanoid", waist: 0.22, neck: 0.39, shoulder: 0.34, width: 0.23 },
  "doraemon-lv4": { archetype: "humanoid", waist: 0.2, neck: 0.38, shoulder: 0.35, width: 0.25 },
  "gojo-lv4": { archetype: "humanoid", waist: 0.46, neck: 0.81, shoulder: 0.76, width: 0.11 },
  "pikachu-lv4": { archetype: "floating", waist: 0.26, neck: 0.48, shoulder: 0.42, width: 0.16 },
  "pikachu-lv5": { archetype: "biped-tailed", waist: 0.23, neck: 0.46, shoulder: 0.38, width: 0.19 },
  "tanjiro-lv1": { archetype: "humanoid", waist: 0.45, neck: 0.78, shoulder: 0.723, width: 0.113 },
  "tanjiro-lv2": { archetype: "humanoid", waist: 0.45, neck: 0.78, shoulder: 0.723, width: 0.113 },
  "tanjiro-lv3": { archetype: "humanoid", waist: 0.2, neck: 0.36, shoulder: 0.32, width: 0.14 },
  // New static Pokémon lines
  "metagross-lv1": { archetype: "floating", waist: 0.38, neck: 0.7, shoulder: 0.55, width: 0.18 },
  "metagross-lv2": { archetype: "floating", waist: 0.32, neck: 0.56, shoulder: 0.48, width: 0.18 },
  "metagross-lv4": { archetype: "quadruped", waist: 0.36, neck: 0.68, shoulder: 0.52, width: 0.24 },
  "ninetales-lv2": { archetype: "quadruped", waist: 0.38, neck: 0.66, shoulder: 0.52, width: 0.16 },
  "ninetales-lv4": { archetype: "quadruped", waist: 0.34, neck: 0.64, shoulder: 0.5, width: 0.18 },
};

export function getFitRigSpec(key: string): FitRigSpec | null {
  return RIG_SPECS[key] ?? null;
}

export function fitSkin(root: T.Group, key: string, box: T.Box3) {
  const ctx = prepareSkinFit(root, key, box);
  if (!ctx) return;
  for (const mesh of ctx.list) {
    bindFittedMesh(mesh, ctx);
  }
  return finalizeSkinFit(root, key, ctx);
}

export async function fitSkinAsync(
  root: T.Group,
  key: string,
  box: T.Box3,
  disposed: () => boolean
) {
  const ctx = prepareSkinFit(root, key, box);
  if (!ctx) return undefined;
  let start = performance.now();
  let remaining = 2048;
  for (const mesh of ctx.list) {
    if (disposed()) return undefined;
    await bindFittedMeshAsync(
      mesh,
      ctx,
      async () => {
        if (--remaining === 0) {
          remaining = 2048;
          if (typeof requestAnimationFrame === "function" && performance.now() - start >= 3) {
            await new Promise<number>((resolve) => requestAnimationFrame(resolve));
            start = performance.now();
          }
        }
      },
      disposed
    );
    if (disposed()) return undefined;
  }
  return finalizeSkinFit(root, key, ctx);
}

interface BoneIndices {
  hips: number;
  spine: number;
  spine1: number;
  chest: number;
  neck: number;
  head: number;
  leftShoulder?: number;
  leftArm?: number;
  leftForeArm?: number;
  leftHand?: number;
  rightShoulder?: number;
  rightArm?: number;
  rightForeArm?: number;
  rightHand?: number;
  tail1?: number;
  tail2?: number;
  tail3?: number;
  leftWing1?: number;
  leftWing2?: number;
  rightWing1?: number;
  rightWing2?: number;
  earL?: number;
  earR?: number;
  legStarts: number[]; // start index in skeleton.bones for each 3-bone leg [thigh, shin, foot]
}

interface SkinFitContext {
  archetype: RigArchetype;
  h: number;
  size: T.Vector3;
  center: T.Vector3;
  waist: number;
  neck: number;
  shoulder: number;
  width: number;
  hip: number;
  ankle: number;
  knee: number;
  list: T.Mesh[];
  base: T.Bone;
  arms: T.Bone[];
  foreArms: T.Bone[];
  wings: T.Bone[];
  tails: T.Bone[];
  ears: T.Bone[];
  legs: { bones: T.Bone[]; solve: (shift: T.Vector3) => void }[];
  skeleton: T.Skeleton;
  idx: BoneIndices;
  dragon: boolean;
  boxMinY: number;
  boxMinZ: number;
  boxMaxZ: number;
}

function prepareSkinFit(root: T.Group, key: string, box: T.Box3): SkinFitContext | null {
  const spec = RIG_SPECS[key];
  if (!spec) return null;
  const { archetype, waist, neck, shoulder, width } = spec;
  const size = box.getSize(new T.Vector3());
  const h = size.y;
  const center = box.getCenter(new T.Vector3());
  const list: T.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof T.Mesh && !(o instanceof T.SkinnedMesh)) list.push(o);
  });
  if (!list.length || h <= 0) return null;

  const bones: T.Bone[] = [];
  function joint(name: string, parent: T.Object3D, x: number, y: number, zOff = 0): { bone: T.Bone; index: number } {
    const b = new T.Bone();
    b.name = name;
    parent.add(b);
    b.position.copy(
      parent.worldToLocal(new T.Vector3(center.x + x * h, box.min.y + y * h, center.z + zOff))
    );
    b.updateMatrixWorld(true);
    const index = bones.length;
    bones.push(b);
    return { bone: b, index };
  }

  const spineMid = waist + (shoulder - waist) * 0.45;
  const chestY = waist + (shoulder - waist) * 0.85;
  const neckBase = Math.max(chestY + 0.02, neck - 0.04);

  const hipsJ = joint("Hips", root, 0, archetype === "floating" ? waist * 0.7 : 0);
  const spineJ = joint("Spine", hipsJ.bone, 0, waist);
  const spine1J = joint("Spine1", spineJ.bone, 0, spineMid);
  const chestJ = joint("Chest", spine1J.bone, 0, chestY);
  const neckJ = joint("Neck", chestJ.bone, 0, neckBase);
  const headJ = joint("Head", neckJ.bone, 0, neck);

  const idx: BoneIndices = {
    hips: hipsJ.index,
    spine: spineJ.index,
    spine1: spine1J.index,
    chest: chestJ.index,
    neck: neckJ.index,
    head: headJ.index,
    legStarts: [],
  };

  const arms: T.Bone[] = [];
  const foreArms: T.Bone[] = [];
  const wings: T.Bone[] = [];
  const tails: T.Bone[] = [];
  const ears: T.Bone[] = [];
  const legs: { bones: T.Bone[]; solve: (shift: T.Vector3) => void }[] = [];

  const hip = waist * 0.88;
  const ankle = hip * 0.16;
  const knee = (hip + ankle) / 2;
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion.clone().invert());

  if (archetype === "quadruped") {
    const earLJ = joint("EarL", headJ.bone, width * 0.65, Math.min(0.95, neck + 0.18), size.z * 0.18);
    const earRJ = joint("EarR", headJ.bone, -width * 0.65, Math.min(0.95, neck + 0.18), size.z * 0.18);
    ears.push(earLJ.bone, earRJ.bone);
    idx.earL = earLJ.index;
    idx.earR = earRJ.index;

    const tail1J = joint("Tail1", spineJ.bone, 0, waist + 0.06, -size.z * 0.18);
    const tail2J = joint("Tail2", tail1J.bone, 0, waist + 0.12, -size.z * 0.34);
    const tail3J = joint("Tail3", tail2J.bone, 0, waist + 0.18, -size.z * 0.48);
    tails.push(tail1J.bone, tail2J.bone, tail3J.bone);
    idx.tail1 = tail1J.index;
    idx.tail2 = tail2J.index;
    idx.tail3 = tail3J.index;

    const legConfigs: Array<[string, number, number]> = [
      ["FrontLeft", width * 0.72, size.z * 0.2],
      ["FrontRight", -width * 0.72, size.z * 0.2],
      ["BackLeft", width * 0.72, -size.z * 0.2],
      ["BackRight", -width * 0.72, -size.z * 0.2],
    ];
    for (const [label, xOff, zOff] of legConfigs) {
      const thigh = joint(label + "UpLeg", hipsJ.bone, xOff, hip, zOff);
      const shin = joint(label + "Leg", thigh.bone, xOff, knee, zOff);
      const foot = joint(label + "Foot", shin.bone, xOff, ankle, zOff);
      foot.bone.userData.planted = true;
      idx.legStarts.push(thigh.index);
      legs.push({
        bones: [thigh.bone, shin.bone, foot.bone],
        solve: plantedLeg(thigh.bone, shin.bone, foot.bone, forward),
      });
    }
  } else if (archetype === "floating") {
    const lArm = joint("LeftArm", chestJ.bone, width * 0.9, shoulder);
    const lFore = joint("LeftForeArm", lArm.bone, width * 1.45, shoulder - 0.04);
    const rArm = joint("RightArm", chestJ.bone, -width * 0.9, shoulder);
    const rFore = joint("RightForeArm", rArm.bone, -width * 1.45, shoulder - 0.04);
    arms.push(lArm.bone, rArm.bone);
    foreArms.push(lFore.bone, rFore.bone);
    idx.leftArm = lArm.index;
    idx.leftForeArm = lFore.index;
    idx.rightArm = rArm.index;
    idx.rightForeArm = rFore.index;

    const tail1J = joint("Tail1", hipsJ.bone, 0, waist * 0.55, -size.z * 0.22);
    const tail2J = joint("Tail2", tail1J.bone, 0, waist * 0.35, -size.z * 0.38);
    tails.push(tail1J.bone, tail2J.bone);
    idx.tail1 = tail1J.index;
    idx.tail2 = tail2J.index;
  } else {
    // humanoid, biped-tailed, or dragon-winged
    const lSh = joint("LeftShoulder", chestJ.bone, width * 0.6, shoulder);
    const lArm = joint("LeftArm", lSh.bone, width, shoulder);
    const lFore = joint("LeftForeArm", lArm.bone, width * 1.65, shoulder - 0.03);
    const lHand = joint("LeftHand", lFore.bone, width * 2.25, shoulder - 0.06);

    const rSh = joint("RightShoulder", chestJ.bone, -width * 0.6, shoulder);
    const rArm = joint("RightArm", rSh.bone, -width, shoulder);
    const rFore = joint("RightForeArm", rArm.bone, -width * 1.65, shoulder - 0.03);
    const rHand = joint("RightHand", rFore.bone, -width * 2.25, shoulder - 0.06);

    arms.push(lArm.bone, rArm.bone);
    foreArms.push(lFore.bone, rFore.bone);
    idx.leftShoulder = lSh.index;
    idx.leftArm = lArm.index;
    idx.leftForeArm = lFore.index;
    idx.leftHand = lHand.index;
    idx.rightShoulder = rSh.index;
    idx.rightArm = rArm.index;
    idx.rightForeArm = rFore.index;
    idx.rightHand = rHand.index;

    if (archetype === "biped-tailed" || archetype === "dragon-winged") {
      const earLJ = joint("EarL", headJ.bone, width * 0.6, Math.min(0.96, neck + 0.2));
      const earRJ = joint("EarR", headJ.bone, -width * 0.6, Math.min(0.96, neck + 0.2));
      ears.push(earLJ.bone, earRJ.bone);
      idx.earL = earLJ.index;
      idx.earR = earRJ.index;

      const tail1J = joint("Tail1", hipsJ.bone, 0, waist * 0.85, -size.z * 0.16);
      const tail2J = joint("Tail2", tail1J.bone, 0, waist * 0.65, -size.z * 0.32);
      const tail3J = joint("Tail3", tail2J.bone, 0, waist * 0.5, -size.z * 0.46);
      tails.push(tail1J.bone, tail2J.bone, tail3J.bone);
      idx.tail1 = tail1J.index;
      idx.tail2 = tail2J.index;
      idx.tail3 = tail3J.index;
    }

    if (archetype === "dragon-winged") {
      const lw1 = joint("LeftWing1", chestJ.bone, width * 0.9, shoulder + 0.04, -size.z * 0.16);
      const lw2 = joint("LeftWing2", lw1.bone, width * 2.2, shoulder + 0.14, -size.z * 0.28);
      const rw1 = joint("RightWing1", chestJ.bone, -width * 0.9, shoulder + 0.04, -size.z * 0.16);
      const rw2 = joint("RightWing2", rw1.bone, -width * 2.2, shoulder + 0.14, -size.z * 0.28);
      wings.push(lw1.bone, lw2.bone, rw1.bone, rw2.bone);
      idx.leftWing1 = lw1.index;
      idx.leftWing2 = lw2.index;
      idx.rightWing1 = rw1.index;
      idx.rightWing2 = rw2.index;
    }

    for (const [side, dir] of [
      ["Left", 1],
      ["Right", -1],
    ] as const) {
      const offset = dir * width * (key.startsWith("charizard") ? 0.82 : 0.57);
      const thigh = joint(side + "UpLeg", hipsJ.bone, offset, hip);
      const shin = joint(side + "Leg", thigh.bone, offset, knee);
      const foot = joint(side + "Foot", shin.bone, offset, ankle);
      foot.bone.userData.planted = true;
      idx.legStarts.push(thigh.index);
      legs.push({
        bones: [thigh.bone, shin.bone, foot.bone],
        solve: plantedLeg(thigh.bone, shin.bone, foot.bone, forward),
      });
    }
  }

  const skeleton = new T.Skeleton(bones);
  const dragon = key === "charizard-lv2" || key === "charizard-mega-x";
  return {
    archetype,
    h,
    size,
    center,
    waist,
    neck,
    shoulder,
    width,
    hip,
    ankle,
    knee,
    list,
    base: hipsJ.bone,
    arms,
    foreArms,
    wings,
    tails,
    ears,
    legs,
    skeleton,
    idx,
    dragon,
    boxMinY: box.min.y,
    boxMinZ: box.min.z,
    boxMaxZ: box.max.z,
  };
}

function writeNormWeights(
  indices: Uint16Array,
  weights: Float32Array,
  offset: number,
  pairs: Array<[number, number]>
) {
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const pair = pairs[k];
    if (pair && pair[1] > 1e-6) {
      indices[offset + k] = pair[0];
      weights[offset + k] = pair[1];
      sum += pair[1];
    } else {
      indices[offset + k] = 0;
      weights[offset + k] = 0;
    }
  }
  if (sum <= 1e-6) {
    indices[offset] = 0;
    weights[offset] = 1;
    return;
  }
  const inv = 1 / sum;
  for (let k = 0; k < 4; k++) {
    weights[offset + k] *= inv;
  }
}

function fillVertexWeights(
  mesh: T.Mesh,
  ctx: SkinFitContext,
  i: number,
  pos: T.BufferAttribute | T.InterleavedBufferAttribute,
  weights: Float32Array,
  indices: Uint16Array,
  p: T.Vector3
) {
  const { archetype, h, size, center, waist, neck, shoulder, width, hip, ankle, knee, list, idx, dragon, boxMinY } =
    ctx;
  p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
  const x = (p.x - center.x) / h;
  const y = (p.y - boxMinY) / h;
  const z = (p.z - center.z) / Math.max(0.05, size.z);
  const j = i * 4;

  // Grounded legs (humanoid / biped-tailed / dragon-winged / quadruped)
  if (archetype !== "floating" && y < hip && (archetype === "quadruped" || Math.abs(x) < width * 2.25)) {
    let legIdx = 0;
    if (archetype === "quadruped") {
      const isRight = x <= 0 ? 1 : 0;
      const isBack = z < 0 ? 2 : 0;
      legIdx = isBack + isRight;
    } else {
      legIdx = x > 0 ? 0 : 1;
    }
    const baseLeg = idx.legStarts[legIdx] ?? idx.legStarts[0];
    const blend = T.MathUtils.smoothstep(y, hip * 0.72, hip);
    const lower = 1 - T.MathUtils.smoothstep(y, knee - hip * 0.15, knee + hip * 0.15);
    const sole = 1 - T.MathUtils.smoothstep(y, ankle, ankle + hip * 0.17);
    writeNormWeights(indices, weights, j, [
      [idx.hips, blend],
      [baseLeg, (1 - blend) * (1 - lower)],
      [baseLeg + 1, Math.max(0, lower - sole)],
      [baseLeg + 2, sole],
    ]);
    return;
  }

  // Quadruped upper body, head, ears, multi-segment tails
  if (archetype === "quadruped") {
    const tailZone = idx.tail1 !== undefined ? T.MathUtils.smoothstep(-z, 0.12, 0.36) * (1 - T.MathUtils.smoothstep(y, neck, neck + 0.15)) : 0;
    if (tailZone > 0.35 && idx.tail1 !== undefined && idx.tail2 !== undefined && idx.tail3 !== undefined) {
      const t2 = T.MathUtils.smoothstep(-z, 0.25, 0.45);
      const t3 = T.MathUtils.smoothstep(-z, 0.38, 0.56);
      writeNormWeights(indices, weights, j, [
        [idx.spine, 1 - tailZone],
        [idx.tail1, tailZone * (1 - t2)],
        [idx.tail2, tailZone * (t2 - t3)],
        [idx.tail3, tailZone * t3],
      ]);
      return;
    }
    const skull = T.MathUtils.smoothstep(y, neck - 0.04, neck + 0.05) * T.MathUtils.smoothstep(z, -0.1, 0.15);
    const earZone =
      idx.earL !== undefined && idx.earR !== undefined
        ? skull * T.MathUtils.smoothstep(y, neck + 0.14, neck + 0.24) * T.MathUtils.smoothstep(Math.abs(x), width * 0.35, width * 0.85)
        : 0;
    const earBone = x >= 0 ? idx.earL ?? idx.head : idx.earR ?? idx.head;
    const chestW = T.MathUtils.smoothstep(y, waist, waist + 0.16);
    writeNormWeights(indices, weights, j, [
      [idx.spine, (1 - chestW) * (1 - skull)],
      [idx.chest, chestW * (1 - skull)],
      [idx.head, skull * (1 - earZone)],
      [earBone, skull * earZone],
    ]);
    return;
  }

  // Rear multi-segment tail for biped-tailed / dragon-winged / floating
  const rearZMin = archetype === "floating" ? -0.09 : -0.14;
  const rearYMax = archetype === "floating" ? shoulder + 0.18 : shoulder;
  if ((archetype === "biped-tailed" || archetype === "dragon-winged" || archetype === "floating") && idx.tail1 !== undefined && z < rearZMin && y < rearYMax) {
    const tailReach = T.MathUtils.smoothstep(-z, archetype === "floating" ? 0.09 : 0.14, 0.34);
    const t2 = T.MathUtils.smoothstep(-z, 0.26, 0.44);
    const t3 = idx.tail3 !== undefined ? T.MathUtils.smoothstep(-z, 0.36, 0.54) : 0;
    writeNormWeights(indices, weights, j, [
      [idx.hips, 1 - tailReach],
      [idx.tail1, tailReach * (1 - t2)],
      [idx.tail2 ?? idx.tail1, tailReach * Math.max(0, t2 - t3)],
      [idx.tail3 ?? idx.tail2 ?? idx.tail1, tailReach * t3],
    ]);
    return;
  }

  // Dragon wings (separate rear wing meshes or outer wing span above waist)
  if (archetype === "dragon-winged" && idx.leftWing1 !== undefined && idx.rightWing1 !== undefined) {
    const isWingVertex = (dragon && mesh !== list[0] && Math.abs(x) > width * 0.5 && y > waist) || (z < -0.12 && Math.abs(x) > width * 1.45 && y > shoulder * 0.72);
    if (isWingVertex) {
      const w1 = x >= 0 ? idx.leftWing1 : idx.rightWing1;
      const w2 = x >= 0 ? idx.leftWing2! : idx.rightWing2!;
      const tipBlend = T.MathUtils.smoothstep(Math.abs(x), width * 1.6, width * 2.8);
      writeNormWeights(indices, weights, j, [
        [idx.chest, 0.12],
        [w1, 0.88 * (1 - tipBlend)],
        [w2, 0.88 * tipBlend],
      ]);
      return;
    }
  }

  // Torso, Neck, Head, Ears & 3-segment Arms (Shoulder/Arm -> ForeArm -> Hand)
  const top = T.MathUtils.smoothstep(y, waist - 0.075, waist + 0.075);
  const chestBlend = T.MathUtils.smoothstep(y, waist + 0.04, shoulder - 0.02);
  const neckBlend = T.MathUtils.smoothstep(y, neck - 0.07, neck);
  const skull = T.MathUtils.smoothstep(y, neck - 0.03, neck + 0.04);

  const armBand =
    dragon && mesh !== list[0]
      ? 0
      : T.MathUtils.smoothstep(Math.abs(x), width - 0.033, width + 0.038) *
        (1 - T.MathUtils.smoothstep(Math.abs(y - shoulder), 0.054, 0.115));

  if (armBand > 0.08 && idx.leftArm !== undefined && idx.rightArm !== undefined) {
    const isLeft = x >= 0;
    const armB = isLeft ? idx.leftArm : idx.rightArm;
    const foreB = isLeft ? idx.leftForeArm ?? armB : idx.rightForeArm ?? armB;
    const handB = isLeft ? idx.leftHand ?? foreB : idx.rightHand ?? foreB;
    const foreMix = T.MathUtils.smoothstep(Math.abs(x), width * 1.38, width * 1.78);
    const handMix = T.MathUtils.smoothstep(Math.abs(x), width * 1.98, width * 2.28);
    const torsoAnchor = top * (1 - armBand);
    writeNormWeights(indices, weights, j, [
      [idx.chest, torsoAnchor],
      [armB, armBand * (1 - foreMix)],
      [foreB, armBand * Math.max(0, foreMix - handMix)],
      [handB, armBand * handMix],
    ]);
    return;
  }

  // Head + Ears
  if (skull > 0.5) {
    const earZone =
      idx.earL !== undefined && idx.earR !== undefined
        ? T.MathUtils.smoothstep(y, neck + 0.16, neck + 0.26) * T.MathUtils.smoothstep(Math.abs(x), width * 0.45, width * 0.95)
        : 0;
    const earBone = x >= 0 ? idx.earL ?? idx.head : idx.earR ?? idx.head;
    writeNormWeights(indices, weights, j, [
      [idx.neck, 1 - skull],
      [idx.head, skull * (1 - earZone)],
      [earBone, skull * earZone],
    ]);
    return;
  }

  // Spine -> Spine1 -> Chest -> Neck
  writeNormWeights(indices, weights, j, [
    [idx.hips, 1 - top],
    [idx.spine, top * (1 - chestBlend)],
    [idx.chest, top * chestBlend * (1 - neckBlend)],
    [idx.neck, top * chestBlend * neckBlend],
  ]);
}

function attachSkinnedMesh(mesh: T.Mesh, geo: T.BufferGeometry, skeleton: T.Skeleton) {
  const parent = mesh.parent!;
  const sk = new T.SkinnedMesh(geo, mesh.material);
  T.Object3D.prototype.copy.call(sk, mesh, false);
  sk.userData.cloudGardenFitGeometry = true;
  parent.add(sk);
  for (const c of [...mesh.children]) sk.add(c);
  mesh.removeFromParent();
  sk.updateWorldMatrix(true, false);
  sk.bind(skeleton, sk.matrixWorld);
}

function bindFittedMesh(mesh: T.Mesh, ctx: SkinFitContext) {
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const weights = new Float32Array(pos.count * 4);
  const indices = new Uint16Array(pos.count * 4);
  const p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    fillVertexWeights(mesh, ctx, i, pos, weights, indices, p);
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  attachSkinnedMesh(mesh, geo, ctx.skeleton);
}

async function bindFittedMeshAsync(
  mesh: T.Mesh,
  ctx: SkinFitContext,
  tick: () => Promise<void>,
  disposed: () => boolean
) {
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const weights = new Float32Array(pos.count * 4);
  const indices = new Uint16Array(pos.count * 4);
  const p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    fillVertexWeights(mesh, ctx, i, pos, weights, indices, p);
    await tick();
    if (disposed()) {
      geo.dispose();
      return;
    }
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  attachSkinnedMesh(mesh, geo, ctx.skeleton);
}

function finalizeSkinFit(root: T.Group, key: string, ctx: SkinFitContext) {
  const { archetype, h, width, hip, base, arms, foreArms, legs, dragon } = ctx;
  const tPose = /tanjiro-lv[12]$/.test(key);
  if (dragon && arms.length >= 2) {
    const relax = key.endsWith("2") ? 0.68 : 0.56;
    arms[0].rotation.z = -relax;
    arms[1].rotation.z = relax;
    if (foreArms.length >= 2) {
      foreArms[0].rotation.y = 0.16;
      foreArms[1].rotation.y = -0.16;
    }
  }
  if (tPose && arms.length >= 2) {
    arms[0].rotation.z = key.endsWith("1") ? -1.12 : -1.08;
    arms[1].rotation.z = key.endsWith("1") ? 1.1 : 1.05;
    if (foreArms.length >= 2) {
      foreArms[0].rotation.y = 0.14;
      foreArms[1].rotation.y = -0.14;
    }
  }
  root.updateMatrixWorld(true);
  const origin = base.position.clone();
  const shift = new T.Vector3();

  if (archetype === "floating") {
    return (t: number) => {
      const hover = Math.sin(t * 2.15) * 0.032;
      shift.set(Math.sin(t * 1.1) * 0.01, hover, 0).multiplyScalar(h * 0.55);
      base.position.copy(origin).add(shift);
    };
  }

  return (t: number) => {
    const cycle = Math.sin(t * (0.74 + width));
    shift.set(0.011 * cycle, -0.014 * cycle * cycle, 0).multiplyScalar(h * hip);
    base.position.copy(origin).add(shift);
    for (const leg of legs) leg.solve(shift);
  };
}

export function tailor(
  root: T.Group,
  box: T.Box3,
  key: string,
  level: number,
  accent: string,
  posed?: Map<T.Mesh, Float32Array>
) {
  const h = box.max.y - box.min.y;
  if (h <= 0) return;
  const animal = /^(pikachu|charizard|doraemon|venusaur|blastoise|eevee|mewtwo|greninja|gardevoir|blaziken|swampert|metagross|ninetales)/.test(
    key
  );
  const bands: Record<string, number[]> = {
    goku: [0.27, 0.29, 0.31, 0.29, 0.29],
    luffy: [0.47, 0.36, 0.51, 0.47, 0.48],
    doraemon: [0.39, 0.37, 0.37, 0.38, 0.37],
    pikachu: [0.34, 0.39, 0.42, 0.42, 0.46],
    charizard: [0.5, 0.57, 0.56, 0.49, 0.51],
    ichigo: [0.49, 0.49, 0.49, 0.49, 0.49],
    asta: [0.45, 0.45, 0.45, 0.45, 0.45],
    gojo: [0.47, 0.47, 0.47, 0.46, 0.47],
    naruto: [0.48, 0.49, 0.5, 0.47, 0.45],
    tanjiro: [0.49, 0.49, 0.21, 0.49, 0.48],
  };
  const belt = bands[key.split("-")[0]]?.[level - 1] ?? 0.46;
  const palette = ["#986342", "#2B7781", "#9D3140", "#483684", "#CB8927"];
  const color = new T.Color(palette[level - 1]).lerp(new T.Color(accent), 0.27);
  dress(root, box, belt, animal, level, color, posed);
}

// Breathing frequency (rad/s), head turn and arm swing (radians).
const rests: Record<string, number[]> = {
  "charizard-lv1": [2.21, 0.12, 0.056],
  "charizard-lv3": [1.91, 0.105, 0.046],
  "charizard-lv4": [1.68, 0.083, 0.039],
  "charizard-mega-y": [1.57, 0.077, 0.034],
  "charizard-gmax": [1.35, 0.061, 0.028],
  "luffy-lv1": [1.85, 0.095, 0.061],
  "gojo-lv1": [1.72, 0.072, 0.027],
  "gojo-lv2": [1.65, 0.067, 0.029],
  "gojo-lv3": [1.56, 0.063, 0.022],
  "gojo-lv4": [1.6, 0.068, 0.032],
  "naruto-lv3": [1.92, 0.098, 0.042],
  "pikachu-lv1": [2.54, 0.139, 0.068],
  "pikachu-lv2": [2.37, 0.127, 0.056],
  "pikachu-lv3": [2.22, 0.117, 0.047],
  "tanjiro-lv3": [1.82, 0.084, 0.038],
  "tanjiro-lv4": [1.74, 0.074, 0.031],
  "doraemon-lv4": [2.05, 0.095, 0.045],
  "venusaur-lv2": [1.9, 0.09, 0.038],
  "venusaur-lv3": [1.55, 0.068, 0.028],
  "venusaur-lv4": [1.45, 0.065, 0.026],
  "venusaur-lv5": [1.3, 0.055, 0.022],
  "blastoise-lv1": [2.25, 0.115, 0.052],
  "blastoise-lv2": [2.05, 0.105, 0.048],
  "blastoise-lv3": [1.75, 0.082, 0.036],
  "blastoise-lv4": [1.65, 0.076, 0.034],
  "blastoise-lv5": [1.38, 0.06, 0.026],
  "eevee-lv1": [2.4, 0.125, 0.055],
  "eevee-lv2": [2.15, 0.108, 0.046],
  "eevee-lv3": [2.05, 0.098, 0.042],
  "eevee-lv4": [1.95, 0.092, 0.04],
  "eevee-lv5": [2.12, 0.105, 0.048],
  "mewtwo-lv2": [1.62, 0.075, 0.036],
  "mewtwo-lv3": [1.55, 0.068, 0.032],
  "mewtwo-lv4": [1.78, 0.085, 0.044],
  "mewtwo-lv5": [1.68, 0.082, 0.038],
  "greninja-lv1": [2.35, 0.125, 0.055],
  "greninja-lv2": [2.12, 0.108, 0.052],
  "greninja-lv4": [1.88, 0.095, 0.048],
  "gardevoir-lv1": [2.2, 0.11, 0.045],
  "gardevoir-lv2": [2.02, 0.095, 0.044],
  "gardevoir-lv3": [1.78, 0.082, 0.035],
  "gardevoir-lv4": [1.65, 0.074, 0.032],
  "gardevoir-lv5": [1.62, 0.072, 0.03],
  "blaziken-lv1": [2.42, 0.132, 0.058],
  "blaziken-lv2": [2.1, 0.105, 0.048],
  "blaziken-lv3": [1.85, 0.09, 0.045],
  "blaziken-lv4": [1.78, 0.085, 0.042],
  "blaziken-lv5": [1.72, 0.082, 0.04],
  "swampert-lv1": [2.3, 0.12, 0.05],
  "swampert-lv2": [2.05, 0.102, 0.045],
  "swampert-lv3": [1.72, 0.08, 0.038],
  "swampert-lv4": [1.58, 0.07, 0.034],
  "swampert-lv5": [1.54, 0.068, 0.032],
  "metagross-lv1": [2.1, 0.095, 0.04],
  "metagross-lv2": [1.95, 0.088, 0.038],
  "metagross-lv3": [1.55, 0.065, 0.03],
  "metagross-lv4": [1.52, 0.062, 0.028],
  "metagross-lv5": [1.48, 0.068, 0.035],
  "ninetales-lv1": [2.25, 0.115, 0.048],
  "ninetales-lv2": [2.2, 0.112, 0.046],
  "ninetales-lv3": [1.8, 0.085, 0.036],
  "ninetales-lv4": [1.75, 0.082, 0.034],
  "ninetales-lv5": [1.72, 0.08, 0.034],
};

function cleanBoneToken(name: string): string {
  return name
    .toLowerCase()
    .replace(/^\d+\s+/, "")
    .replace(/^(mixamorig:|bip001\s*|pg_)/, "")
    .replace(/(_joint)?(_\d+|\.\d+)?$/, "")
    .trim();
}

export function restMotion(root: T.Group, key: string, level: number) {
  const [speed, look, swing] = rests[key] ?? [2.06 - level * 0.08, 0.079, 0.033];
  const tracks: { bone: T.Bone; rest: T.Quaternion; kind: string; phase: number; sign: number }[] = [];

  root.traverse((b) => {
    if (!(b instanceof T.Bone)) return;
    const raw = b.name;
    const n = cleanBoneToken(raw);
    const sign = /^(r|right)|rightarm|r_upperarm|r_arm|rforearm|right\s+arm|right\s+elbow|\.r$/i.test(n)
      ? -1
      : 1;

    let kind = "";
    let phase = 0;
    if (/^head$/.test(n)) kind = "head";
    else if (/^neck\d*$/.test(n)) kind = "neck";
    else if (/^(chest|spine2|upperchest)$/.test(n)) kind = "chest";
    else if (/^(spine|spine1)$/.test(n)) kind = "spine";
    else if (/^(l|r)?ear\d*$|feeler/.test(n)) {
      kind = "ear";
      phase = /2$/.test(n) ? 0.55 : /3$/.test(n) ? 1.1 : 0;
    } else if (/wing/.test(n)) {
      kind = "wing";
      phase = /2|tip/.test(n) ? 0.7 : 0;
    } else if (/tail/.test(n)) {
      kind = "tail";
      phase = /2|b1|a2/.test(n) ? 0.75 : /3|4|c1|a3/.test(n) ? 1.5 : 0;
    } else if (/forearm|lowerarm|elbow/.test(n)) {
      kind = "forearm";
    } else if (/(leftarm|rightarm|left\s*arm|right\s*arm|^[lr]_?arm|^[lr]_?upperarm|^[lr]_shoulder|upperarm)$/.test(n)) {
      kind = "arm";
    } else if (/dress\s*frills/.test(n)) {
      kind = "tail";
      phase = tracks.length * 0.35;
    }

    if (kind) {
      tracks.push({ bone: b, rest: b.quaternion.clone(), kind, phase, sign });
    }
  });

  // Fallback for non-ASCII / Mojibake skeletons (e.g. gardevoir-lv5) so limbs & spine still breathe organically
  if (tracks.length === 0) {
    let idx = 0;
    root.traverse((b) => {
      if (!(b instanceof T.Bone)) return;
      const n = b.name.toLowerCase();
      if (/\.l(_\d+)?$/.test(n)) {
        tracks.push({ bone: b, rest: b.quaternion.clone(), kind: "arm", phase: idx * 0.4, sign: 1 });
        idx++;
      } else if (/\.r(_\d+)?$/.test(n)) {
        tracks.push({ bone: b, rest: b.quaternion.clone(), kind: "arm", phase: idx * 0.4, sign: -1 });
        idx++;
      } else if (idx < 3 && b.parent instanceof T.Bone) {
        tracks.push({ bone: b, rest: b.quaternion.clone(), kind: "chest", phase: idx * 0.5, sign: 1 });
        idx++;
      }
    });
  }

  const q = new T.Quaternion();
  const e = new T.Euler();
  return (time: number) => {
    const t = time * speed;
    for (const { bone, rest, kind, phase, sign } of tracks) {
      if (kind === "head") {
        e.set(0.022 * Math.sin(t - 0.52), look * Math.sin(t * 0.41), 0.015 * Math.cos(t * 0.7));
      } else if (kind === "neck") {
        e.set(0.012 * Math.sin(t - 0.25), look * 0.35 * Math.sin(t * 0.41), 0);
      } else if (kind === "ear") {
        e.set(0.068 * Math.sin(t * 1.47 + sign + phase), 0, sign * 0.042 * Math.cos(t + phase));
      } else if (kind === "tail") {
        e.set(0.028 * Math.cos(t - phase), 0.095 * Math.sin(t * 0.72 - phase), 0.02 * Math.sin(t - phase));
      } else if (kind === "wing") {
        e.set(0.03 * Math.sin(t - phase), sign * 0.14 * Math.sin(t * 1.25 - phase), sign * 0.07 * Math.cos(t - phase));
      } else if (kind === "chest") {
        e.set(0.015 * Math.sin(t), 0.018 * Math.sin(t * 0.51), 0);
      } else if (kind === "spine") {
        e.set(0.01 * Math.sin(t - 0.2), 0.014 * Math.sin(t * 0.51), 0);
      } else if (kind === "forearm") {
        e.set(sign * swing * 0.65 * Math.sin(t - 0.85), 0, sign * 0.012 * Math.cos(t - 0.4));
      } else {
        e.set(sign * swing * Math.sin(t - 0.36), 0, sign * 0.018 * Math.cos(t));
      }
      bone.quaternion.copy(rest).multiply(q.setFromEuler(e));
    }
  };
}
