import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharizardBranch } from "@/lib/catalog";

export type CharacterPoseMode =
  | "idle"
  | "charge"
  | "finisher"
  | "windup"
  | "strike"
  | "follow"
  | "recover";

export interface AnimeCharacterRig {
  root: THREE.Group;
  modelRoot: THREE.Group;
  auraGroup: THREE.Group;
  ready: Promise<void>;
  getLocalAttackOrigin: () => THREE.Vector3;
  getAttackAnchor: () => THREE.Vector3;
  setPoseMode: (mode: CharacterPoseMode, progress?: number) => void;
  update: (elapsedTime: number, dt: number) => void;
  dispose: () => void;
}

export interface CharacterGlbSpec {
  url: string;
  targetHeight: number;
  yawOffset: number;
  attackOrigin: [number, number, number];
  auraColor: string;
  secondaryAura?: string;
}

interface SemanticBones {
  head?: THREE.Bone;
  spine?: THREE.Bone;
  rightArm?: THREE.Bone;
  rightForeArm?: THREE.Bone;
  rightHand?: THREE.Bone;
  leftArm?: THREE.Bone;
  leftForeArm?: THREE.Bone;
  leftHand?: THREE.Bone;
  restQuat: Map<THREE.Bone, THREE.Quaternion>;
}

let sharedLoader: GLTFLoader | null = null;
const GLB_CACHE = new Map<string, Promise<GLTF>>();

function getGlbLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  sharedLoader = loader;
  return sharedLoader;
}

function computeExactRenderedBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const pos = obj.geometry?.attributes?.position;
    if (!pos) return;

    const isSkinned = obj instanceof THREE.SkinnedMesh && obj.skeleton;
    if (isSkinned) {
      obj.skeleton.update();
    }

    const stride = pos.count > 12000 ? 4 : 1;
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i);
      if (isSkinned) {
        (obj as THREE.SkinnedMesh).applyBoneTransform(i, v);
      }
      v.applyMatrix4(obj.matrixWorld);
      box.expandByPoint(v);
    }
  });

  if (box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

function loadCachedCharacterGlb(url: string): Promise<GLTF> {
  const cached = GLB_CACHE.get(url);
  if (cached) return cached;

  const promise = new Promise<GLTF>((resolve, reject) => {
    getGlbLoader().load(url, resolve, undefined, (err) => {
      GLB_CACHE.delete(url);
      reject(err);
    });
  });

  GLB_CACHE.set(url, promise);
  return promise;
}

export function resolveCharacterGlb(
  characterId: string,
  level: number,
  evolutionBranch?: CharizardBranch | null
): CharacterGlbSpec {
  const lv = Math.max(1, Math.min(5, Math.round(level)));

  switch (characterId) {
    case "goku": {
      const urls = [
        "/models/characters/goku-lv1.glb",
        "/models/characters/goku-lv2.glb",
        "/models/characters/goku-lv3.glb",
        "/models/characters/goku-lv4.glb",
        "/models/characters/goku-lv5.glb",
      ];
      const colors = ["#FACC15", "#FDE047", "#EF4444", "#38BDF8", "#E2E8F0"];
      return {
        url: urls[lv - 1],
        targetHeight: 2.25,
        yawOffset: 0,
        attackOrigin: [0, 1.28, 0.58],
        auraColor: colors[lv - 1],
        secondaryAura: lv === 5 ? "#93C5FD" : lv === 3 ? "#FACC15" : undefined,
      };
    }

    case "luffy": {
      const urls = [
        "/models/characters/luffy-lv1.glb",
        "/models/characters/luffy-lv2.glb",
        "/models/characters/luffy-lv3.glb",
        "/models/characters/luffy-lv4.glb",
        "/models/characters/luffy-lv5.glb",
      ];
      const heights = [2.05, 2.1, 2.22, 2.34, 2.38];
      const colors = ["#DC2626", "#F472B6", "#F59E0B", "#991B1B", "#F8FAFC"];
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.62],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 4 ? "#EF4444" : undefined,
      };
    }

    case "doraemon": {
      const urls = [
        "/models/characters/doraemon-lv1.glb",
        "/models/characters/doraemon-lv2.glb",
        "/models/characters/doraemon-lv3.glb",
        "/models/characters/doraemon-lv4.glb",
        "/models/characters/doraemon-lv5.glb",
      ];
      const heights = [1.48, 1.52, 1.56, 1.6, 1.66];
      const colors = ["#38BDF8", "#2DD4BF", "#EC4899", "#0EA5E9", "#FACC15"];
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 0.92, 0.58],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 3 ? "#EC4899" : undefined,
      };
    }

    case "pikachu": {
      const urls = [
        "/models/characters/pikachu-lv1.glb",
        "/models/characters/pikachu-lv2.glb",
        "/models/characters/pikachu-lv3.glb",
        "/models/characters/pikachu-lv4.glb",
        "/models/characters/pikachu-lv5.glb",
      ];
      const heights = [1.08, 1.32, 1.65, 1.78, 2.55];
      const colors = ["#FEF08A", "#FACC15", "#F59E0B", "#38BDF8", "#EF4444"];
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, lv >= 5 ? 1.55 : 0.92, 0.58],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 4 ? "#FEF08A" : undefined,
      };
    }

    case "charizard": {
      let url = "/models/characters/charizard-lv4.glb";
      let targetHeight = 2.45;
      let auraColor = "#F97316";

      if (lv === 1) {
        url = "/models/characters/charizard-lv1.glb";
        targetHeight = 1.22;
        auraColor = "#F97316";
      } else if (lv === 2) {
        url = "/models/characters/charizard-lv2.glb";
        targetHeight = 1.42;
        auraColor = "#FACC15";
      } else if (lv === 3) {
        url = "/models/characters/charizard-lv3.glb";
        targetHeight = 1.78;
        auraColor = "#EF4444";
      } else if (lv === 4) {
        url = "/models/characters/charizard-lv4.glb";
        targetHeight = 2.42;
      } else {
        const branch = evolutionBranch ?? "mega-x";
        if (branch === "mega-x") {
          url = "/models/characters/charizard-mega-x.glb";
          targetHeight = 2.55;
          auraColor = "#38BDF8";
        } else if (branch === "mega-y") {
          url = "/models/characters/charizard-mega-y.glb";
          targetHeight = 2.6;
          auraColor = "#F97316";
        } else {
          url = "/models/characters/charizard-gmax.glb";
          targetHeight = 2.95;
          auraColor = "#EF4444";
        }
      }

      return {
        url,
        targetHeight,
        yawOffset: 0,
        attackOrigin: [0, targetHeight * 0.62, 0.72],
        auraColor,
        secondaryAura: "#FDE047",
      };
    }

    case "ichigo": {
      const urls = [
        "/models/characters/ichigo-lv1.glb",
        "/models/characters/ichigo-lv2.glb",
        "/models/characters/ichigo-lv3.glb",
        "/models/characters/ichigo-lv4.glb",
        "/models/characters/ichigo-lv5.glb",
      ];
      const colors = ["#38BDF8", "#EF4444", "#F8FAFC", "#A855F7", "#FACC15"];
      return {
        url: urls[lv - 1],
        targetHeight: 2.2 + lv * 0.04,
        yawOffset: 0,
        attackOrigin: [0, 1.32, 0.68],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 3 ? "#EF4444" : undefined,
      };
    }

    case "asta": {
      const urls = [
        "/models/characters/asta-lv1.glb",
        "/models/characters/asta-lv2.glb",
        "/models/characters/asta-lv3.glb",
        "/models/characters/asta-lv4.glb",
        "/models/characters/asta-lv5.glb",
      ];
      const colors = ["#94A3B8", "#EF4444", "#DC2626", "#991B1B", "#FF2E43"];
      return {
        url: urls[lv - 1],
        targetHeight: 2.15 + lv * 0.04,
        yawOffset: -Math.PI / 2,
        attackOrigin: [0, 1.26, 0.68],
        auraColor: colors[lv - 1],
        secondaryAura: "#111827",
      };
    }

    case "naruto": {
      const urls = [
        "/models/characters/naruto-lv1.glb",
        "/models/characters/naruto-lv2.glb",
        "/models/characters/naruto-lv3.glb",
        "/models/characters/naruto-lv4.glb",
        "/models/characters/naruto-lv5.glb",
      ];
      const heights = [2.02, 2.14, 2.18, 2.24, 2.28];
      const colors = ["#F97316", "#FB923C", "#FACC15", "#FDE047", "#EF4444"];
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 1.28, 0.62],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 3 ? "#38BDF8" : undefined,
      };
    }

    case "gojo": {
      const urls = [
        "/models/characters/gojo-lv1.glb",
        "/models/characters/gojo-lv2.glb",
        "/models/characters/gojo-lv3.glb",
        "/models/characters/gojo-lv4.glb",
        "/models/characters/gojo-lv5.glb",
      ];
      const colors = ["#38BDF8", "#60A5FA", "#3B82F6", "#EF4444", "#A855F7"];
      return {
        url: urls[lv - 1],
        targetHeight: 2.32,
        yawOffset: 0,
        attackOrigin: [0, 1.36, 0.64],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 4 ? "#EF4444" : undefined,
      };
    }

    case "tanjiro":
    default: {
      const urls = [
        "/models/characters/tanjiro-lv1.glb",
        "/models/characters/tanjiro-lv2.glb",
        "/models/characters/tanjiro-lv3.glb",
        "/models/characters/tanjiro-lv4.glb",
        "/models/characters/tanjiro-lv5.glb",
      ];
      const colors = ["#38BDF8", "#06B6D4", "#F97316", "#EF4444", "#FACC15"];
      return {
        url: urls[lv - 1],
        targetHeight: 2.18,
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.68],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 3 ? "#FACC15" : undefined,
      };
    }
  }
}

function makeAuraRing(radius: number, tube: number, color: string, opacity = 0.72): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 10, 48),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
}

function discoverSkeletonBones(root: THREE.Object3D): SemanticBones {
  const bones: SemanticBones = { restQuat: new Map() };
  const allBones: THREE.Bone[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Bone) {
      allBones.push(obj);
      bones.restQuat.set(obj, obj.quaternion.clone());
    }
  });

  const find = (patterns: RegExp[]): THREE.Bone | undefined => {
    for (const pat of patterns) {
      const hit = allBones.find((b) => pat.test(b.name));
      if (hit) return hit;
    }
    return undefined;
  };

  bones.head = find([/head$/i, /mixamorig:head$/i, /bip001\s*head$/i, /head_?\d*$/i]);
  bones.spine = find([/spine2/i, /spine1/i, /spine/i, /chest/i]);
  bones.rightArm = find([
    /mixamorig:rightarm/i,
    /bip001\s*r\s*upperarm/i,
    /g_uparm_r/i,
    /^r_clavical_joint/i,
    /^rightupperarm$/i,
    /^r_arm_\d+$/i,
    /^rarm/i,
    /right_?arm/i,
    /upper_?arm_?r/i,
  ]);
  bones.rightForeArm = find([
    /mixamorig:rightforearm/i,
    /bip001\s*r\s*forearm/i,
    /g_lowarm_r/i,
    /^rightlowerarm$/i,
    /^r_elbow_joint/i,
    /^rforearm/i,
    /right_?forearm/i,
    /lower_?arm_?r/i,
  ]);
  bones.rightHand = find([
    /mixamorig:righthand$/i,
    /bip001\s*r\s*hand$/i,
    /g_hand_r$/i,
    /^righthand$/i,
    /^r_hand/i,
    /^rhand/i,
    /right_?hand$/i,
  ]);
  bones.leftArm = find([
    /mixamorig:leftarm/i,
    /bip001\s*l\s*upperarm/i,
    /g_uparm_l/i,
    /^l_clavical_joint/i,
    /^leftupperarm$/i,
    /^l_arm_\d+$/i,
    /^larm/i,
    /left_?arm/i,
    /upper_?arm_?l/i,
  ]);
  bones.leftForeArm = find([
    /mixamorig:leftforearm/i,
    /bip001\s*l\s*forearm/i,
    /g_lowarm_l/i,
    /^leftlowerarm$/i,
    /^l_elbow_joint/i,
    /^lforearm/i,
    /left_?forearm/i,
    /lower_?arm_?l/i,
  ]);
  bones.leftHand = find([
    /mixamorig:lefthand$/i,
    /bip001\s*l\s*hand$/i,
    /g_hand_l$/i,
    /^lefthand$/i,
    /^l_hand/i,
    /^lhand/i,
    /left_?hand$/i,
  ]);
  return bones;
}

const _deltaEuler = new THREE.Euler();
const _deltaQuat = new THREE.Quaternion();

function applyBoneOffset(
  bones: SemanticBones,
  bone: THREE.Bone | undefined,
  rx: number,
  ry: number,
  rz: number,
  blend = 1,
  allowOverride = true
) {
  if (!bone || !allowOverride) return;
  const rest = bones.restQuat.get(bone);
  if (!rest) return;
  _deltaEuler.set(rx * blend, ry * blend, rz * blend, "XYZ");
  _deltaQuat.setFromEuler(_deltaEuler);
  bone.quaternion.copy(rest).multiply(_deltaQuat);
}

function resetBonesToRest(bones: SemanticBones) {
  for (const [bone, q] of bones.restQuat.entries()) {
    bone.quaternion.copy(q);
  }
}

function relaxHorizontalTPoseArms(root: THREE.Object3D, bones: SemanticBones) {
  root.updateMatrixWorld(true);
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const parentWorldQuat = new THREE.Quaternion();
  const invParentQuat = new THREE.Quaternion();
  const deltaWorld = new THREE.Quaternion();
  const deltaLocal = new THREE.Quaternion();

  for (const armBone of [bones.rightArm, bones.leftArm]) {
    if (!armBone || !armBone.parent) continue;
    const childBones = armBone.children.filter((c): c is THREE.Bone => c instanceof THREE.Bone);
    if (childBones.length === 0) continue;

    armBone.getWorldPosition(p0);
    let bestLenSq = 0;
    let found = false;
    const scanDesc = (node: THREE.Object3D, depth: number) => {
      for (const cb of node.children) {
        if (!(cb instanceof THREE.Bone)) continue;
        cb.getWorldPosition(tmp);
        const dSq = tmp.distanceToSquared(p0);
        if (dSq > bestLenSq) {
          bestLenSq = dSq;
          p1.copy(tmp);
          found = true;
        }
        if (depth < 2) scanDesc(cb, depth + 1);
      }
    };
    scanDesc(armBone, 0);
    if (!found || bestLenSq < 1e-6) continue;

    const dir = p1.sub(p0).normalize();

    // Only adjust if arm is nearly horizontal (T-pose)
    if (Math.abs(dir.y) < 0.38 && Math.abs(dir.x) > 0.65) {
      desired.set(Math.sign(dir.x) * 0.38, -0.92, 0.1).normalize();
      deltaWorld.setFromUnitVectors(dir, desired);
      armBone.parent.getWorldQuaternion(parentWorldQuat);
      invParentQuat.copy(parentWorldQuat).invert();
      deltaLocal.copy(invParentQuat).multiply(deltaWorld).multiply(parentWorldQuat);
      armBone.quaternion.premultiply(deltaLocal);
      bones.restQuat.set(armBone, armBone.quaternion.clone());
    }
  }
  root.updateMatrixWorld(true);
}

function isStaticPlaceholderClip(clip: THREE.AnimationClip): boolean {
  return clip.tracks.length === 0 || clip.tracks.every((t) => t.times.length <= 2);
}

function pickIdleClip(characterId: string, clips: THREE.AnimationClip[]): THREE.AnimationClip | null {
  if (!clips.length) return null;
  if (characterId === "pikachu" && clips.length === 1 && /impactrueno/i.test(clips[0].name)) {
    return null;
  }
  const nonBind = clips.filter((c) => !/^mixamo\.com$/i.test(c.name) && !isStaticPlaceholderClip(c));
  const pool = nonBind.length > 0 ? nonBind : clips.filter((c) => !/^mixamo\.com$/i.test(c.name));
  const finalPool = pool.length > 0 ? pool : clips;
  return (
    finalPool.find((c) => /^idle$|^standing$|waiting|wait|breath|dynamic/i.test(c.name)) ??
    finalPool.find((c) => /idle|stand/i.test(c.name)) ??
    finalPool[0]
  );
}

function pickAttackClip(characterId: string, clips: THREE.AnimationClip[]): THREE.AnimationClip | null {
  if (!clips.length) return null;
  const animated = clips.filter((c) => !isStaticPlaceholderClip(c));
  if (animated.length === 0) return null;
  const patterns: Record<string, RegExp[]> = {
    asta: [/black_divider/i, /jump_spin_swing/i, /spin_swing/i, /attack_combo/i, /^attack$/i],
    ichigo: [/attack_1/i, /slash|swing|attack/i],
    goku: [/kamehameha/i, /spirit_bomb/i, /kaioken/i, /attack|cast/i],
    luffy: [/punch_cross/i, /^punch$/i, /kick_roundhouse/i, /attack/i],
    gojo: [/^cast$/i, /punch_cross/i, /punch_jab/i, /attack/i],
    naruto: [/punch_cross/i, /kick_roundhouse/i, /dash/i, /attack|throw/i],
    pikachu: [/impactrueno/i, /attack|thunder|volt/i],
    charizard: [/attack|fire|roar/i],
    tanjiro: [/attack|slash|sprint|dodge/i],
    doraemon: [/victory|cheer|jump|wave/i],
  };
  const list = patterns[characterId] ?? [/attack|cast|slash|punch/i];
  for (const pat of list) {
    const found = animated.find((c) => pat.test(c.name));
    if (found) return found;
  }
  return null;
}

function createProceduralSword(options: {
  length: number;
  width: number;
  bladeColor: string;
  edgeGlow: string;
  hiltColor: string;
  guardStyle: "manji" | "katana" | "cleaver" | "broadsword";
}): THREE.Group {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: options.hiltColor, roughness: 0.7 })
  );
  hilt.position.y = -0.14;
  g.add(hilt);

  const guardMat = new THREE.MeshStandardMaterial({
    color: options.guardStyle === "manji" ? "#111827" : "#D4AF37",
    metalness: 0.65,
    roughness: 0.3,
  });
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(options.width * 2.1, 0.035, options.width * 1.4),
    guardMat
  );
  g.add(guard);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: options.bladeColor,
    emissive: options.edgeGlow,
    emissiveIntensity: 0.45,
    metalness: 0.6,
    roughness: 0.25,
  });
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(options.width, options.length, 0.022),
    bladeMat
  );
  blade.position.y = options.length / 2;
  g.add(blade);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(options.width * 0.55, options.width * 1.4, 4),
    bladeMat
  );
  tip.rotation.y = Math.PI / 4;
  tip.position.y = options.length + options.width * 0.7;
  g.add(tip);

  return g;
}

function createDemonWing(span: number, mirrorSign: 1 | -1): THREE.Group {
  const wing = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: "#090A0F",
    emissive: "#7F1D1D",
    emissiveIntensity: 0.35,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const edgeMat = new THREE.MeshBasicMaterial({
    color: "#EF4444",
    transparent: true,
    opacity: 0.85,
  });

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(mirrorSign * span * 0.45, span * 0.42);
  shape.lineTo(mirrorSign * span, span * 0.24);
  shape.lineTo(mirrorSign * span * 0.72, -span * 0.14);
  shape.lineTo(mirrorSign * span * 0.42, -span * 0.04);
  shape.lineTo(mirrorSign * span * 0.22, -span * 0.22);
  shape.closePath();

  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), darkMat);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, span * 0.88, 6), edgeMat);
  strut.rotation.z = mirrorSign * -1.12;
  strut.position.set(mirrorSign * span * 0.42, span * 0.18, 0.01);
  wing.add(mesh, strut);
  return wing;
}

function createCurvedHorn(scale = 1): THREE.Mesh {
  const horn = new THREE.Mesh(
    new THREE.ConeGeometry(0.045 * scale, 0.28 * scale, 8),
    new THREE.MeshStandardMaterial({
      color: "#F8FAFC",
      emissive: "#E2E8F0",
      emissiveIntensity: 0.2,
      roughness: 0.3,
    })
  );
  return horn;
}

function attachStageAccessories(options: {
  characterId: string;
  level: number;
  silhouette: boolean;
  modelRoot: THREE.Group;
  weaponPivot: THREE.Group;
  bones: SemanticBones;
  animatedParts: Array<{ obj: THREE.Object3D; kind: "spinY" | "spinZ" | "float" | "bob" | "flap"; speed: number }>;
  disposables: THREE.Object3D[];
}) {
  const { characterId, level, silhouette, modelRoot, weaponPivot, bones, animatedParts, disposables } = options;
  if (silhouette) return;

  const track = (obj: THREE.Object3D) => {
    disposables.push(obj);
    return obj;
  };

  if (characterId === "ichigo") {
    // Ichigo: Lv1 Zangetsu cleaver, Lv2 Tensa Zangetsu katana, Lv3 Hollow Mask, Lv4 Mugetsu blade, Lv5 Horn + Dual Zangetsu
    if (level === 1) {
      loadCachedCharacterGlb("/models/characters/zangetsu-hd.glb")
        .then((gltf) => {
          const sword = SkeletonUtils.clone(gltf.scene);
          sword.scale.setScalar(0.55);
          sword.rotation.set(0.2, 0, -0.35);
          if (bones.rightHand) {
            sword.position.set(0, 0.05, 0);
            bones.rightHand.add(track(sword));
          } else {
            sword.position.set(0.45, 1.15, 0.22);
            weaponPivot.add(track(sword));
          }
        })
        .catch(() => {});
    } else if (level === 2) {
      const bankaiBlade = track(
        createProceduralSword({
          length: 1.45,
          width: 0.045,
          bladeColor: "#0F172A",
          edgeGlow: "#EF4444",
          hiltColor: "#DC2626",
          guardStyle: "manji",
        })
      );
      if (bones.rightHand) {
        bankaiBlade.rotation.set(Math.PI / 2, 0, 0);
        bones.rightHand.add(bankaiBlade);
      } else {
        bankaiBlade.position.set(0.42, 1.05, 0.35);
        bankaiBlade.rotation.set(0.5, 0, -0.35);
        weaponPivot.add(bankaiBlade);
      }
    } else if (level === 3) {
      const mask = track(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 14, 12, 0, Math.PI, 0, Math.PI * 0.78),
          new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.35 })
        )
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.19, 0.04),
        new THREE.MeshBasicMaterial({ color: "#DC2626" })
      );
      stripe.position.set(0.06, 0.04, 0.17);
      mask.add(stripe);
      if (bones.head) {
        mask.position.set(0, 0.06, 0.08);
        bones.head.add(mask);
      } else {
        mask.position.set(0, 1.98, 0.14);
        modelRoot.add(mask);
      }
    } else if (level === 4) {
      const mugetsuBlade = track(
        createProceduralSword({
          length: 1.55,
          width: 0.075,
          bladeColor: "#111827",
          edgeGlow: "#A855F7",
          hiltColor: "#090D16",
          guardStyle: "katana",
        })
      );
      mugetsuBlade.position.set(0.45, 1.1, 0.35);
      mugetsuBlade.rotation.set(0.45, 0, -0.4);
      weaponPivot.add(mugetsuBlade);
    } else {
      // Lv5 True Bankai: Horn of Salvation + Dual Zangetsu
      const horn = track(createCurvedHorn(1.15));
      horn.rotation.set(0.4, 0, -0.42);
      if (bones.head) {
        horn.position.set(-0.09, 0.19, 0.05);
        bones.head.add(horn);
      } else {
        horn.position.set(-0.14, 2.18, 0.08);
        modelRoot.add(horn);
      }
      const mainBlade = track(
        createProceduralSword({
          length: 1.5,
          width: 0.11,
          bladeColor: "#111827",
          edgeGlow: "#FACC15",
          hiltColor: "#F8FAFC",
          guardStyle: "cleaver",
        })
      );
      mainBlade.position.set(0.46, 1.12, 0.36);
      mainBlade.rotation.set(0.55, 0, -0.32);
      const offBlade = track(
        createProceduralSword({
          length: 0.95,
          width: 0.065,
          bladeColor: "#E2E8F0",
          edgeGlow: "#38BDF8",
          hiltColor: "#1E293B",
          guardStyle: "katana",
        })
      );
      offBlade.position.set(-0.46, 1.05, 0.32);
      offBlade.rotation.set(0.5, 0, 0.38);
      weaponPivot.add(mainBlade, offBlade);
    }
  } else if (characterId === "asta") {
    if (level === 1) {
      loadCachedCharacterGlb("/models/characters/asta-demon-slayer.glb")
        .then((gltf) => {
          const sword = SkeletonUtils.clone(gltf.scene);
          sword.scale.setScalar(0.85);
          sword.position.set(0.44, 1.1, 0.25);
          sword.rotation.set(0.35, 0, -0.45);
          weaponPivot.add(track(sword));
        })
        .catch(() => {});
    }
    if (level >= 2) {
      // Devil Horns (1 at Lv2-3, 2 at Lv4, 4 at Lv5)
      const hornCount = level >= 5 ? 4 : level >= 4 ? 2 : 1;
      for (let i = 0; i < hornCount; i++) {
        const horn = track(
          new THREE.Mesh(
            new THREE.ConeGeometry(0.04, 0.24, 7),
            new THREE.MeshStandardMaterial({ color: "#111827", emissive: "#DC2626", emissiveIntensity: 0.45 })
          )
        );
        const side = i % 2 === 0 ? 1 : -1;
        const tier = Math.floor(i / 2);
        horn.position.set(side * (0.12 + tier * 0.08), 2.02 + tier * 0.06, 0.06 - tier * 0.05);
        horn.rotation.set(0.35, 0, side * -0.45);
        modelRoot.add(horn);
      }

      // Demon Wings (1 wing at Lv2-3, 2 wings at Lv4, 4 wings at Lv5)
      const wingPairs = level >= 5 ? 2 : level >= 4 ? 1 : 0;
      if (level <= 3) {
        const singleWing = track(createDemonWing(0.95, 1));
        singleWing.position.set(0.14, 1.48, -0.18);
        modelRoot.add(singleWing);
        animatedParts.push({ obj: singleWing, kind: "flap", speed: 3.2 });
      } else {
        for (let p = 0; p < wingPairs; p++) {
          for (const side of [1, -1] as const) {
            const w = track(createDemonWing(1.05 - p * 0.2, side));
            w.position.set(side * 0.14, 1.52 - p * 0.26, -0.18 - p * 0.05);
            w.rotation.z = side * (p === 0 ? 0.18 : -0.22);
            modelRoot.add(w);
            animatedParts.push({ obj: w, kind: "flap", speed: 3.6 + p * 0.8 });
          }
        }
      }
    }
    if (level >= 3) {
      // Glowing Black Divider Energy Blade Extension + 5-Leaf Grimoire
      const dividerGlow = track(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 1.65, 0.04),
          new THREE.MeshBasicMaterial({
            color: "#EF4444",
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
          })
        )
      );
      dividerGlow.position.set(0.42, 1.42, 0.55);
      dividerGlow.rotation.set(0.65, 0, -0.28);
      weaponPivot.add(dividerGlow);

      const grimoire = track(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.32, 0.06),
          new THREE.MeshStandardMaterial({ color: "#18181B", emissive: "#DC2626", emissiveIntensity: 0.55 })
        )
      );
      grimoire.position.set(-0.68, 1.25, 0.12);
      grimoire.rotation.set(0.25, 0.4, 0.1);
      modelRoot.add(grimoire);
      animatedParts.push({ obj: grimoire, kind: "bob", speed: 2.4 });
    }
  } else if (characterId === "tanjiro") {
    // Articulated Nichirin Katana (Water Lv1-2, Hinokami Fire Lv3-5)
    const nichirin = track(
      createProceduralSword({
        length: 1.18,
        width: 0.042,
        bladeColor: level >= 4 ? "#991B1B" : "#111827",
        edgeGlow: level >= 3 ? "#F97316" : "#38BDF8",
        hiltColor: "#0F172A",
        guardStyle: "katana",
      })
    );
    nichirin.position.set(0.42, 1.08, 0.38);
    nichirin.rotation.set(0.55, 0, -0.26);
    weaponPivot.add(nichirin);
  } else if (characterId === "doraemon") {
    if (level === 1) {
      // Take-copter spinning propeller on top of head
      const copter = track(new THREE.Group());
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: "#FACC15" })
      );
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.02, 0.08),
        new THREE.MeshStandardMaterial({ color: "#FDE047" })
      );
      blade.position.y = 0.11;
      copter.add(stem, blade);
      copter.position.set(0, 1.56, 0);
      modelRoot.add(copter);
      animatedParts.push({ obj: blade, kind: "spinY", speed: 18 });
    } else if (level === 2) {
      // Big/Small Light flashlight
      const lightTool = track(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.05, 0.28, 12),
          new THREE.MeshStandardMaterial({ color: "#EF4444", emissive: "#2DD4BF", emissiveIntensity: 0.35 })
        )
      );
      lightTool.rotation.x = Math.PI / 2;
      lightTool.position.set(0.48, 0.88, 0.32);
      weaponPivot.add(lightTool);
    } else if (level === 3) {
      // Real 3D Anywhere Door GLB normalized cleanly behind Doraemon
      loadCachedCharacterGlb("/models/characters/doraemon-door.glb")
        .then((gltf) => {
          const door = SkeletonUtils.clone(gltf.scene);
          const rawBox = computeExactRenderedBox(door);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);
          const normScale = rawSize.y > 0.0001 ? 1.85 / rawSize.y : 0.85;
          door.scale.setScalar(normScale);
          const finalBox = computeExactRenderedBox(door);
          const center = new THREE.Vector3();
          finalBox.getCenter(center);
          door.position.set(-1.35 - center.x, -finalBox.min.y, -0.85 - center.z);
          door.rotation.set(0, 0.35, 0);
          modelRoot.add(track(door));
        })
        .catch(() => {});
    } else if (level === 4) {
      // Air Cannon barrel on arm
      const cannon = track(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.11, 0.42, 16),
          new THREE.MeshStandardMaterial({ color: "#F8FAFC", emissive: "#38BDF8", emissiveIntensity: 0.3 })
        )
      );
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(0.48, 0.9, 0.35);
      weaponPivot.add(cannon);
    } else {
      // Lv5 Future Gadget Ring
      const gadgetRing = track(makeAuraRing(0.85, 0.035, "#FACC15", 0.85));
      gadgetRing.position.set(0, 0.92, -0.22);
      modelRoot.add(gadgetRing);
      animatedParts.push({ obj: gadgetRing, kind: "spinY", speed: 1.8 });
    }
  } else if (characterId === "luffy" && level === 5) {
    // Gear 5 Nika floating white cloud hagoromo scarf
    const cloudMat = new THREE.MeshStandardMaterial({
      color: "#F8FAFC",
      emissive: "#E2E8F0",
      emissiveIntensity: 0.35,
      roughness: 0.65,
    });
    const scarf = track(new THREE.Group());
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI * 1.4 - Math.PI * 0.7;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), cloudMat);
      puff.position.set(Math.sin(a) * 0.52, 1.55 + Math.cos(a * 2) * 0.14, -0.18 - Math.cos(a) * 0.2);
      scarf.add(puff);
    }
    modelRoot.add(scarf);
    animatedParts.push({ obj: scarf, kind: "bob", speed: 2.2 });
  } else if (characterId === "gojo") {
    if (level === 3) {
      // Lv3: Thuật Thức: Thương (Lapse Blue) gravity vortex orb beside right hand
      const blueVortex = track(new THREE.Group());
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 20, 16),
        new THREE.MeshBasicMaterial({
          color: "#38BDF8",
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
        })
      );
      const ringA = makeAuraRing(0.32, 0.022, "#7DD3FC", 0.9);
      ringA.rotation.x = Math.PI / 3;
      const ringB = makeAuraRing(0.42, 0.016, "#0284C7", 0.78);
      ringB.rotation.y = Math.PI / 3;
      blueVortex.add(core, ringA, ringB);
      blueVortex.position.set(0.56, 1.48, 0.34);
      modelRoot.add(blueVortex);
      animatedParts.push({ obj: blueVortex, kind: "spinY", speed: 3.4 });
      animatedParts.push({ obj: ringA, kind: "spinZ", speed: 5.5 });
    } else if (level === 4) {
      // Lv4: Shinjuku Song Cực Thương (Blue) & Hách (Red) orbiting dual spheres
      const makeCursedOrb = (col: string, ringCol: string) => {
        const g = new THREE.Group();
        const s = new THREE.Mesh(
          new THREE.SphereGeometry(0.17, 18, 14),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
          })
        );
        const r = makeAuraRing(0.28, 0.02, ringCol, 0.88);
        r.rotation.x = Math.PI / 2.5;
        g.add(s, r);
        return g;
      };
      const blueSphere = track(makeCursedOrb("#38BDF8", "#BAE6FD"));
      blueSphere.position.set(-0.62, 1.42, 0.3);
      const redSphere = track(makeCursedOrb("#EF4444", "#FCA5A5"));
      redSphere.position.set(0.62, 1.42, 0.3);
      modelRoot.add(blueSphere, redSphere);
      animatedParts.push({ obj: blueSphere, kind: "spinY", speed: 4.2 });
      animatedParts.push({ obj: redSphere, kind: "spinY", speed: -4.2 });
    } else if (level >= 5) {
      // Lv5: Vô Lượng Không Xứ (Unlimited Void) — Cosmic Domain Halo & Black Hole Singularity
      const domainHalo = track(new THREE.Group());
      const voidRingOuter = makeAuraRing(1.12, 0.036, "#A855F7", 0.88);
      const voidRingInner = makeAuraRing(0.82, 0.024, "#38BDF8", 0.82);
      const voidSingularity = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.035, 10, 42),
        new THREE.MeshBasicMaterial({ color: "#0B0614", transparent: true, opacity: 0.92 })
      );
      domainHalo.add(voidRingOuter, voidRingInner, voidSingularity);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055, 0),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? "#E879F9" : "#7DD3FC",
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
          })
        );
        star.position.set(Math.cos(ang) * 0.98, Math.sin(ang) * 0.98, 0.04);
        domainHalo.add(star);
      }
      domainHalo.position.set(0, 1.44, -0.34);
      modelRoot.add(domainHalo);
      animatedParts.push({ obj: voidRingOuter, kind: "spinZ", speed: 1.4 });
      animatedParts.push({ obj: voidRingInner, kind: "spinZ", speed: -2.1 });
    }
  }
}

export function createAnimeCharacterRig(
  characterId: string,
  level: number,
  options?: {
    silhouette?: boolean;
    evolutionBranch?: CharizardBranch | null;
    targetScale?: number;
    disablePointLights?: boolean;
  }
): AnimeCharacterRig {
  const root = new THREE.Group();
  const modelRoot = new THREE.Group();
  const weaponPivot = new THREE.Group();
  const auraGroup = new THREE.Group();
  modelRoot.add(weaponPivot);
  root.add(modelRoot, auraGroup);

  const clampedLevel = Math.max(1, Math.min(5, Math.round(level)));
  const silhouette = Boolean(options?.silhouette);
  const spec = resolveCharacterGlb(characterId, clampedLevel, options?.evolutionBranch);

  const auraRings: THREE.Object3D[] = [];
  const orbitOrbs: Array<{
    mesh: THREE.Object3D;
    radius: number;
    speed: number;
    offset: number;
    y: number;
  }> = [];
  const flameMeshes: THREE.Object3D[] = [];
  const animatedParts: Array<{ obj: THREE.Object3D; kind: "spinY" | "spinZ" | "float" | "bob" | "flap"; speed: number }> = [];
  const accessoryDisposables: THREE.Object3D[] = [];

  if (!silhouette) {
    if (clampedLevel >= 2) {
      const baseRing = makeAuraRing(
        0.92,
        0.025 + clampedLevel * 0.008,
        spec.auraColor,
        0.35 + clampedLevel * 0.09
      );
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.06;
      auraGroup.add(baseRing);
      auraRings.push(baseRing);
    }

    if (clampedLevel >= 4) {
      const upperRing = makeAuraRing(
        1.15,
        0.032,
        spec.secondaryAura ?? spec.auraColor,
        0.58
      );
      upperRing.rotation.x = Math.PI / 2;
      upperRing.position.y = 0.14;
      auraGroup.add(upperRing);
      auraRings.push(upperRing);
    }

    const orbCount = clampedLevel === 5 ? 6 : clampedLevel === 4 ? 4 : clampedLevel === 3 ? 2 : 0;
    for (let i = 0; i < orbCount; i++) {
      const isCloud = characterId === "luffy" && clampedLevel === 5;
      const isDualOrb = characterId === "gojo" && clampedLevel >= 4;
      const color = isDualOrb
        ? i % 2 === 0
          ? "#38BDF8"
          : "#EF4444"
        : i % 2 === 0
          ? spec.auraColor
          : spec.secondaryAura ?? spec.auraColor;

      const geo = isCloud
        ? new THREE.DodecahedronGeometry(0.14, 1)
        : new THREE.OctahedronGeometry(0.08, 0);
      const orb = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: isCloud ? 0.78 : 0.85,
          blending: isCloud ? THREE.NormalBlending : THREE.AdditiveBlending,
        })
      );
      auraGroup.add(orb);
      orbitOrbs.push({
        mesh: orb,
        radius: isCloud ? 0.62 : 0.95 + (i % 2) * 0.25,
        speed: isCloud ? 1.1 : 1.7 + i * 0.2,
        offset: (i / Math.max(1, orbCount)) * Math.PI * 2,
        y: isCloud ? 1.48 : 0.6 + (i % 3) * 0.45,
      });
    }

    if (characterId === "charizard" && clampedLevel <= 2) {
      const flameRadius = clampedLevel === 2 ? 0.24 : 0.11;
      const tailFlame = new THREE.Mesh(
        new THREE.ConeGeometry(flameRadius, flameRadius * 2.4, 10),
        new THREE.MeshBasicMaterial({
          color: clampedLevel === 2 ? "#FACC15" : "#FF8C1A",
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
        })
      );
      tailFlame.position.set(0, clampedLevel === 2 ? 0.68 : 0.52, -0.58);
      auraGroup.add(tailFlame);
      flameMeshes.push(tailFlame);
    }

    if (!options?.disablePointLights) {
      if (clampedLevel >= 3 || characterId === "gojo") {
        const auraLight = new THREE.PointLight(spec.auraColor, clampedLevel >= 5 ? 1.5 : 0.9, 5.5, 1.6);
        auraLight.position.set(0, 1.3, 0.2);
        auraGroup.add(auraLight);
      }
      if (characterId === "gojo" || characterId === "ichigo" || characterId === "asta") {
        const frontFill = new THREE.PointLight("#F8FAFC", characterId === "gojo" ? 2.1 : 1.85, 6.5, 1.3);
        frontFill.position.set(characterId === "gojo" ? 0 : 0.4, 1.85, 2.3);
        auraGroup.add(frontFill);
      }
    }
  }

  if (options?.targetScale) {
    root.scale.setScalar(options.targetScale);
  }

  let mixer: THREE.AnimationMixer | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let attackAction: THREE.AnimationAction | null = null;
  let activeClipKind: "idle" | "attack" = "idle";
  let bones: SemanticBones = { restQuat: new Map() };
  let disposed = false;
  let poseMode: CharacterPoseMode = "idle";
  let poseProgress = 0;
  let hadProceduralBonePose = false;

  const ready = loadCachedCharacterGlb(spec.url)
    .then((gltf) => {
      if (disposed) return;

      const cloned = SkeletonUtils.clone(gltf.scene);
      const alignPivot = new THREE.Group();
      alignPivot.add(cloned);
      alignPivot.rotation.y = spec.yawOffset;

      const silMat = silhouette
        ? new THREE.MeshStandardMaterial({
            color: "#090D14",
            roughness: 0.9,
            metalness: 0.08,
          })
        : null;

      cloned.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (silMat) {
            obj.material = silMat;
          } else {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m && "map" in m && m.map instanceof THREE.Texture) {
                m.map.colorSpace = THREE.SRGBColorSpace;
              }
              if (
                characterId === "gojo" &&
                (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) &&
                m.emissive.r === 0 &&
                m.emissive.g === 0 &&
                m.emissive.b === 0
              ) {
                m.emissive = new THREE.Color("#1E2233");
                m.emissiveIntensity = 0.24;
              }
            }
          }
        }
      });

      bones = discoverSkeletonBones(cloned);

      if (!silhouette && gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned);
        const idleClip = pickIdleClip(characterId, gltf.animations);
        const atkClip = pickAttackClip(characterId, gltf.animations);

        if (idleClip) {
          idleAction = mixer.clipAction(idleClip);
          idleAction.play();
          mixer.update(0.05);
        }
        if (atkClip) {
          attackAction = mixer.clipAction(atkClip);
          attackAction.setLoop(THREE.LoopOnce, 1);
          attackAction.clampWhenFinished = true;
        }
      }

      if (!idleAction && !silhouette) {
        relaxHorizontalTPoseArms(alignPivot, bones);
      }

      const rawBox = computeExactRenderedBox(alignPivot);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const normScale = rawSize.y > 0.0001 ? spec.targetHeight / rawSize.y : 1.0;

      alignPivot.scale.setScalar(normScale);

      const finalBox = computeExactRenderedBox(alignPivot);
      const center = new THREE.Vector3();
      finalBox.getCenter(center);

      alignPivot.position.x -= center.x;
      alignPivot.position.z -= center.z;
      alignPivot.position.y -= finalBox.min.y;

      // Remove only previous GLB children while keeping weaponPivot intact
      for (let i = modelRoot.children.length - 1; i >= 0; i--) {
        const child = modelRoot.children[i];
        if (child !== weaponPivot) {
          modelRoot.remove(child);
        }
      }
      modelRoot.add(alignPivot);

      attachStageAccessories({
        characterId,
        level: clampedLevel,
        silhouette,
        modelRoot,
        weaponPivot,
        bones,
        animatedParts,
        disposables: accessoryDisposables,
      });
    })
    .catch((err) => {
      console.error(`[CloudGarden] Failed to load character model ${spec.url}:`, err);
    });

  const switchClipKind = (target: "idle" | "attack") => {
    if (!mixer || activeClipKind === target) return;
    if (target === "attack" && attackAction) {
      attackAction.reset();
      attackAction.setEffectiveTimeScale(1.1);
      attackAction.setEffectiveWeight(1);
      attackAction.play();
      if (idleAction) {
        idleAction.crossFadeTo(attackAction, 0.14, true);
      }
      activeClipKind = "attack";
    } else if (target === "idle" && idleAction) {
      idleAction.reset();
      idleAction.play();
      if (attackAction) {
        attackAction.crossFadeTo(idleAction, 0.28, true);
      }
      activeClipKind = "idle";
    }
  };

  const applySignaturePose = (elapsedTime: number, hoverBase: number) => {
    const k = Math.max(0, Math.min(1, poseProgress));
    const isSwordsman = characterId === "ichigo" || characterId === "asta" || characterId === "tanjiro";
    const useBoneFallback =
      !attackAction || activeClipKind !== "attack" || characterId === "gojo";

    // Default neutral reset before applying pose offsets
    modelRoot.position.set(0, hoverBase, 0);
    modelRoot.rotation.set(0, 0, 0);
    weaponPivot.position.set(0, 0, 0);
    weaponPivot.rotation.set(0, 0, 0);

    if (poseMode === "idle") {
      modelRoot.position.y = hoverBase + Math.sin(elapsedTime * 2.1) * 0.035;
      modelRoot.rotation.z = Math.sin(elapsedTime * 1.1) * 0.018;
      if (hadProceduralBonePose) {
        resetBonesToRest(bones);
        hadProceduralBonePose = false;
      }
      return;
    }

    hadProceduralBonePose = true;

    // Legacy "charge" alias maps cleanly to "windup"
    if (poseMode === "charge" || poseMode === "windup") {
      const ease = 1 - Math.pow(1 - k, 2);
      if (isSwordsman) {
        // Coil right & raise blade high over shoulder
        modelRoot.position.set(-0.08 * ease, hoverBase - 0.05 * ease, -0.15 * ease);
        modelRoot.rotation.set(0.12 * ease, -0.82 * ease, -0.1 * ease);
        weaponPivot.rotation.set(-1.1 * ease, -0.4 * ease, -0.55 * ease);
        applyBoneOffset(bones, bones.spine, 0.12, -0.45, 0, ease);
        applyBoneOffset(bones, bones.rightArm, -1.35, -0.3, 0.45, ease);
        applyBoneOffset(bones, bones.rightForeArm, -0.65, 0, 0, ease);
      } else if (characterId === "goku") {
        // Kamehameha hip-cupped stance
        modelRoot.position.set(0, hoverBase - 0.08 * ease, -0.1 * ease);
        modelRoot.rotation.set(0.14 * ease, -0.92 * ease, 0);
        applyBoneOffset(bones, bones.spine, 0.15, -0.45, 0, ease);
        applyBoneOffset(bones, bones.rightArm, 0.5, 0.45, -0.5, ease);
        applyBoneOffset(bones, bones.leftArm, 0.45, -0.85, 0.4, ease);
      } else if (characterId === "luffy") {
        // Bajrang Gun leap & arm cock-back
        const jump = k < 0.28 ? -0.12 * (k / 0.28) : ((k - 0.28) / 0.72) * 1.55;
        modelRoot.position.set(0, hoverBase + jump, -0.25 * ease);
        modelRoot.rotation.set(-0.18 * ease, -0.48 * ease, 0);
        applyBoneOffset(bones, bones.rightArm, -1.45, 0, 0.65, ease);
      } else if (characterId === "naruto") {
        // Overhead Rasenshuriken windup
        modelRoot.position.set(0, hoverBase + 0.15 * ease, -0.12 * ease);
        modelRoot.rotation.set(0.08 * ease, -0.68 * ease, 0);
        applyBoneOffset(bones, bones.rightArm, -2.15, 0, 0.35, ease);
        applyBoneOffset(bones, bones.leftArm, -1.2, 0.3, -0.2, ease);
      } else if (characterId === "gojo") {
        // Hollow Purple levitation & Blue/Red arm convergence
        modelRoot.position.set(0, hoverBase + 0.52 * ease, 0);
        modelRoot.rotation.set(-0.08 * ease, 0, 0);
        const spread = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
        applyBoneOffset(bones, bones.rightArm, -0.7, 0.4 * (1 - spread), 1.05 * spread, 1, useBoneFallback);
        applyBoneOffset(bones, bones.leftArm, -0.7, -0.4 * (1 - spread), -1.05 * spread, 1, useBoneFallback);
      } else if (characterId === "pikachu") {
        // 100kV Thunderbolt sky leap + tuck flip
        const jump = Math.sin(k * Math.PI * 0.5) * 1.35;
        modelRoot.position.set(0, hoverBase + jump, 0);
        modelRoot.rotation.set(k * Math.PI * 2, 0, 0);
      } else if (characterId === "charizard") {
        // Rear back & flare wings before Blast Burn
        modelRoot.position.set(0, hoverBase + 0.45 * ease, -0.1 * ease);
        modelRoot.rotation.set(-0.34 * ease, 0, 0);
      } else {
        // Doraemon bounce & aim Air Cannon
        modelRoot.position.set(0, hoverBase + Math.abs(Math.sin(k * Math.PI * 2)) * 0.22, 0);
        modelRoot.rotation.set(0.08 * ease, Math.sin(k * Math.PI) * 0.35, 0);
        weaponPivot.rotation.set(-0.35 * ease, 0, 0);
      }
      return;
    }

    if (poseMode === "strike" || poseMode === "finisher") {
      const ease = poseMode === "finisher" ? 1 : 1 - Math.pow(1 - k, 3);
      if (isSwordsman) {
        const spinAdd =
          characterId === "asta"
            ? k * Math.PI * 2
            : characterId === "tanjiro"
              ? k * Math.PI * 2
              : 0;
        modelRoot.position.set(0.08 * ease, hoverBase + Math.sin(k * Math.PI) * 0.32, 0.65 * Math.sin(k * Math.PI * 0.65));
        modelRoot.rotation.set(
          0.18 * ease,
          THREE.MathUtils.lerp(-0.82, 0.88, ease) + spinAdd,
          0.14 * Math.sin(k * Math.PI)
        );
        weaponPivot.rotation.set(
          THREE.MathUtils.lerp(-1.1, 1.35, ease),
          THREE.MathUtils.lerp(-0.4, 0.95, ease),
          THREE.MathUtils.lerp(-0.55, 0.85, ease)
        );
        applyBoneOffset(bones, bones.spine, 0.2, THREE.MathUtils.lerp(-0.45, 0.45, ease), 0, 1);
        applyBoneOffset(bones, bones.rightArm, THREE.MathUtils.lerp(-1.35, 0.85, ease), 0.35, -0.45, 1);
        applyBoneOffset(bones, bones.rightForeArm, -0.25, 0, 0, 1);
      } else if (characterId === "goku") {
        // Snap forward & thrust both arms out for Kamehameha
        modelRoot.position.set(
          Math.sin(elapsedTime * 42) * 0.015,
          hoverBase + 0.08,
          0.32 * ease
        );
        modelRoot.rotation.set(0.12 * ease, THREE.MathUtils.lerp(-0.92, 0.04, ease), 0);
        applyBoneOffset(bones, bones.spine, 0.16, 0, 0, 1);
        applyBoneOffset(bones, bones.rightArm, -1.25, -0.35, -0.2, 1);
        applyBoneOffset(bones, bones.leftArm, -1.25, 0.35, 0.2, 1);
      } else if (characterId === "luffy") {
        // Bajrang Gun meteor slam
        modelRoot.position.set(0, hoverBase + THREE.MathUtils.lerp(1.55, 0, ease), 0.55 * ease);
        modelRoot.rotation.set(0.28 * ease, THREE.MathUtils.lerp(-0.48, 0.22, ease), 0);
        applyBoneOffset(bones, bones.rightArm, 1.15, 0, -0.25, ease);
      } else if (characterId === "naruto") {
        // Overhand Rasenshuriken throw
        modelRoot.position.set(0, hoverBase + Math.sin(k * Math.PI) * 0.25, 0.44 * ease);
        modelRoot.rotation.set(0.15 * ease, THREE.MathUtils.lerp(-0.68, 0.62, ease), 0);
        applyBoneOffset(bones, bones.rightArm, THREE.MathUtils.lerp(-2.15, 0.75, ease), 0, 0.15, 1);
      } else if (characterId === "gojo") {
        // Hollow Purple snap flick
        modelRoot.position.set(0, hoverBase + 0.52, -0.18 * Math.sin(k * Math.PI));
        modelRoot.rotation.set(-0.04, 0, 0);
        applyBoneOffset(bones, bones.rightArm, -1.35, 0, 0.05, 1, useBoneFallback);
      } else if (characterId === "pikachu") {
        modelRoot.position.set(
          Math.sin(elapsedTime * 48) * 0.02,
          hoverBase + Math.max(0.15, 1.35 * (1 - k * 0.75)),
          0.2 * ease
        );
        modelRoot.rotation.set(-0.14 * ease, 0, 0);
      } else if (characterId === "charizard") {
        // Breath sweep
        modelRoot.position.set(0, hoverBase + 0.35, 0.22 * ease);
        modelRoot.rotation.set(0.16, Math.sin(k * Math.PI * 3) * 0.36, 0);
      } else {
        // Doraemon 3-pulse Air Cannon kickback
        const kick = Math.abs(Math.sin(k * Math.PI * 3));
        modelRoot.position.set(0, hoverBase + kick * 0.12, -kick * 0.26);
        modelRoot.rotation.set(-kick * 0.16, 0, 0);
      }
      return;
    }

    if (poseMode === "follow") {
      const decay = 1 - k * 0.55;
      if (isSwordsman) {
        modelRoot.position.set(0.05 * decay, hoverBase + 0.04 * decay, 0.36 * decay);
        modelRoot.rotation.set(0.12 * decay, 0.68 * decay, 0);
        weaponPivot.rotation.set(1.05 * decay, 0.65 * decay, 0.55 * decay);
      } else if (characterId === "gojo") {
        modelRoot.position.set(0, hoverBase + 0.42 * decay, 0);
        applyBoneOffset(bones, bones.rightArm, -1.1, 0, 0, decay, useBoneFallback);
      } else if (characterId === "goku") {
        modelRoot.position.set(Math.sin(elapsedTime * 34) * 0.012 * decay, hoverBase + 0.06, 0.22 * decay);
        applyBoneOffset(bones, bones.rightArm, -1.2, -0.3, 0, decay);
        applyBoneOffset(bones, bones.leftArm, -1.2, 0.3, 0, decay);
      } else {
        modelRoot.position.set(0, hoverBase + 0.08 * decay, 0.18 * decay);
      }
      return;
    }

    // "recover" smoothly settles back to idle
    const settle = 1 - k;
    modelRoot.position.set(0, hoverBase + 0.06 * settle, 0.1 * settle);
    modelRoot.rotation.set(0, 0, 0);
    if (!attackAction) {
      for (const bone of [bones.spine, bones.rightArm, bones.rightForeArm, bones.leftArm]) {
        if (!bone) continue;
        const rest = bones.restQuat.get(bone);
        if (rest) bone.quaternion.slerp(rest, Math.min(1, 0.2 + k * 0.8));
      }
    }
  };

  return {
    root,
    modelRoot,
    auraGroup,
    ready,
    getLocalAttackOrigin() {
      return new THREE.Vector3(...spec.attackOrigin);
    },
    getAttackAnchor() {
      root.updateMatrixWorld(true);
      const worldAnchor = new THREE.Vector3(...spec.attackOrigin);
      root.localToWorld(worldAnchor);
      return worldAnchor;
    },
    setPoseMode(mode, progress = 0) {
      const prev = poseMode;
      poseMode = mode;
      poseProgress = progress;
      if (mode === "windup" || mode === "charge" || mode === "strike" || mode === "finisher") {
        // Gojo keeps procedural Blue+Red -> Hollow Purple arm choreography during windup,
        // and switches to Punch_Cross/cast clip only upon strike release
        const allowAttackClip = characterId !== "gojo" || mode === "strike" || mode === "finisher";
        if (allowAttackClip && (prev === "idle" || prev === "recover" || (characterId === "gojo" && prev === "windup"))) {
          switchClipKind("attack");
        }
      } else if (mode === "idle") {
        switchClipKind("idle");
      }
    },
    update(elapsedTime, dt) {
      if (mixer && dt > 0) {
        const timeScale =
          poseMode === "windup" || poseMode === "charge"
            ? 1.35
            : poseMode === "strike" || poseMode === "finisher"
              ? 1.45
              : 1.0;
        mixer.update(dt * timeScale);
      }

      if (silhouette) {
        modelRoot.position.set(0, 0, 0);
        modelRoot.rotation.set(0, 0, 0);
        return;
      }

      const hoverBase =
        clampedLevel === 5 && (characterId === "goku" || characterId === "gojo" || characterId === "doraemon")
          ? 0.1
          : 0;

      applySignaturePose(elapsedTime, hoverBase);

      for (const part of animatedParts) {
        if (part.kind === "spinY") {
          part.obj.rotation.y = elapsedTime * part.speed;
        } else if (part.kind === "spinZ") {
          part.obj.rotation.z = elapsedTime * part.speed;
        } else if (part.kind === "bob") {
          part.obj.position.y += Math.sin(elapsedTime * part.speed) * 0.002;
        } else if (part.kind === "flap") {
          part.obj.rotation.y = Math.sin(elapsedTime * part.speed) * 0.28;
        }
      }

      for (let i = 0; i < auraRings.length; i++) {
        auraRings[i].rotation.z = elapsedTime * (1.2 + i * 0.55);
        const s = 1 + Math.sin(elapsedTime * 3.2 + i) * 0.07;
        auraRings[i].scale.set(s, s, 1);
      }

      for (let i = 0; i < flameMeshes.length; i++) {
        const pulse = 1 + Math.sin(elapsedTime * 12 + i) * 0.16;
        flameMeshes[i].scale.set(1, pulse, 1);
      }

      for (const orb of orbitOrbs) {
        const a = elapsedTime * orb.speed + orb.offset;
        orb.mesh.position.set(
          Math.cos(a) * orb.radius,
          orb.y + Math.sin(elapsedTime * 2.8 + orb.offset) * 0.11,
          Math.sin(a) * orb.radius
        );
      }
    },
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      mixer = null;
      idleAction = null;
      attackAction = null;
      for (const acc of accessoryDisposables) {
        acc.parent?.remove(acc);
      }
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else if (obj.material) {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
