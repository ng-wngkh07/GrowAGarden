import { fitSkinAsync, restMotion } from "./characterFit";
import { normalizeCharacterMaterials } from "./characterShaderPool";
import { lobbyClipName, pickLobbyClip } from "./lobby";
import {
  buildStageAccessories,
  syncAccessoryAnchors,
  type AnimatedPart,
  type BoneAnchor,
} from "./stageAccessories";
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
  accessoryGroup: THREE.Group;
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
  pitchOffset?: number;
  attackOrigin: [number, number, number];
}

export interface SemanticBones {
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

interface CachedGlbEntry {
  promise: Promise<GLTF>;
  gltf?: GLTF;
  refs: number;
  evicted: boolean;
}

const MAX_GLB_CACHE = 6;
let sharedLoader: GLTFLoader | null = null;
const GLB_CACHE = new Map<string, CachedGlbEntry>();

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

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "alphaMap",
  "bumpMap",
  "displacementMap",
  "lightMap",
  "specularIntensityMap",
  "specularColorMap",
  "sheenColorMap",
  "sheenRoughnessMap",
  "clearcoatMap",
  "clearcoatNormalMap",
  "clearcoatRoughnessMap",
  "anisotropyMap",
  "transmissionMap",
  "thicknessMap",
  "iridescenceMap",
  "iridescenceThicknessMap",
] as const;

function disposeGlbResources(gltf: GLTF) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  gltf.scene.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      obj.skeleton?.dispose();
    }
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const slot of TEXTURE_SLOTS) {
          const tex = rec[slot];
          if (tex instanceof THREE.Texture && !tex.isRenderTargetTexture) {
            textures.add(tex);
          }
        }
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
  for (const t of textures) t.dispose();
}

function pruneUnusedHierarchy(gltf: GLTF) {
  const keep = new Set<THREE.Object3D>([gltf.scene]);
  const markAncestors = (node: THREE.Object3D | null) => {
    let cur = node;
    while (cur && !keep.has(cur)) {
      keep.add(cur);
      cur = cur.parent;
    }
  };

  gltf.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      markAncestors(obj);
      if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
        for (const bone of obj.skeleton.bones) {
          markAncestors(bone);
        }
      }
    }
  });

  const pruneChildren = (parent: THREE.Object3D) => {
    for (let i = parent.children.length - 1; i >= 0; i--) {
      const child = parent.children[i];
      if (!keep.has(child)) {
        parent.remove(child);
      } else {
        pruneChildren(child);
      }
    }
  };
  pruneChildren(gltf.scene);

  if (gltf.animations && gltf.animations.length > 2) {
    const keepClips = new Set<THREE.AnimationClip>();
    const lobby = pickLobbyClip(gltf.animations);
    if (lobby) keepClips.add(lobby);
    for (const clip of gltf.animations) {
      if (
        lobbyClipName(clip.name) ||
        /attack|slash|cast|punch|kamehameha|spirit_bomb|kaioken|impactrueno|thunder|volt|roar|fire|sprint|dodge|victory|cheer|jump|wave|black_divider|spin_swing|dash|sword/i.test(
          clip.name
        )
      ) {
        keepClips.add(clip);
      }
    }
    if (keepClips.size > 0) {
      gltf.animations = gltf.animations.filter((c) => keepClips.has(c));
    }
  }
}

async function computeExactRenderedBox(
  root: THREE.Object3D,
  disposed: () => boolean,
): Promise<THREE.Box3> {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  // Pose fitting can touch hundreds of thousands of vertices. Keep the
  // outgoing hero rendering and abandon stale fits after rapid selections.
  const meshes: THREE.Mesh[] = [];
  root.traverse(obj => { if (obj instanceof THREE.Mesh) meshes.push(obj); });
  let start = performance.now();
  let remaining = 2048;
  for (const obj of meshes) {
    const pos = obj.geometry?.attributes?.position;
    if (!pos) continue;

    const isSkinned = obj instanceof THREE.SkinnedMesh && obj.skeleton;
    if (isSkinned) {
      obj.skeleton.update();
    }

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (isSkinned) {
        (obj as THREE.SkinnedMesh).applyBoneTransform(i, v);
      }
      v.applyMatrix4(obj.matrixWorld);
      box.expandByPoint(v);
      if (--remaining === 0) {
        remaining = 2048;
        if (performance.now() - start >= 3 && typeof requestAnimationFrame === "function") {
          await new Promise<number>(resolve => requestAnimationFrame(resolve));
          if (disposed()) return box;
          start = performance.now();
        }
      }
    }
  }

  if (box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

function acquireCachedCharacterGlb(url: string): { promise: Promise<GLTF>; release: () => void } {
  let entry = GLB_CACHE.get(url);
  if (entry) {
    GLB_CACHE.delete(url);
    GLB_CACHE.set(url, entry);
  } else {
    const nextEntry: CachedGlbEntry = {
      refs: 0,
      evicted: false,
      promise: new Promise<GLTF>((resolve, reject) => {
        getGlbLoader().load(
          url,
          async (gltf) => {
            if (gltf.animations.length > 8 && typeof requestAnimationFrame === "function") {
              await new Promise<number>((r) => requestAnimationFrame(r));
            }
            normalizeCharacterMaterials(gltf.scene);
            pruneUnusedHierarchy(gltf);
            nextEntry.gltf = gltf;
            resolve(gltf);
            if (nextEntry.evicted && nextEntry.refs === 0) {
              disposeGlbResources(gltf);
            }
          },
          undefined,
          (err) => {
            if (GLB_CACHE.get(url) === nextEntry) GLB_CACHE.delete(url);
            reject(err);
          }
        );
      }),
    };
    GLB_CACHE.set(url, nextEntry);
    entry = nextEntry;

    while (GLB_CACHE.size > MAX_GLB_CACHE) {
      const oldestKey = GLB_CACHE.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = GLB_CACHE.get(oldestKey)!;
      GLB_CACHE.delete(oldestKey);
      oldest.evicted = true;
      if (oldest.refs === 0 && oldest.gltf) {
        disposeGlbResources(oldest.gltf);
      }
    }
  }

  entry.refs++;
  let released = false;
  const boundEntry = entry;
  return {
    promise: boundEntry.promise,
    release: () => {
      if (released) return;
      released = true;
      boundEntry.refs = Math.max(0, boundEntry.refs - 1);
      if (boundEntry.evicted && boundEntry.refs === 0 && boundEntry.gltf) {
        disposeGlbResources(boundEntry.gltf);
      }
    },
  };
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
      return {
        url: urls[lv - 1],
        targetHeight: 2.25,
        yawOffset: 0,
        attackOrigin: [0, 1.28, 0.58],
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
      const heights = [2.12, 2.14, 2.22, 2.36, 2.38];
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.62],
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
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: lv === 1 ? Math.PI : 0,
        attackOrigin: [0, 0.92, 0.58],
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
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        pitchOffset: lv === 2 ? -Math.PI / 2 : 0,
        attackOrigin: [0, lv >= 5 ? 1.55 : 0.92, 0.58],
      };
    }

    case "charizard": {
      let url = "/models/characters/charizard-lv4.glb";
      let targetHeight = 2.45;

      if (lv === 1) {
        url = "/models/characters/charizard-lv1.glb";
        targetHeight = 1.22;
      } else if (lv === 2) {
        url = "/models/characters/charizard-lv2.glb";
        targetHeight = 1.42;
      } else if (lv === 3) {
        url = "/models/characters/charizard-lv3.glb";
        targetHeight = 1.78;
      } else if (lv === 4) {
        url = "/models/characters/charizard-lv4.glb";
        targetHeight = 2.42;
      } else {
        const branch = evolutionBranch ?? "mega-x";
        if (branch === "mega-x") {
          url = "/models/characters/charizard-mega-x.glb";
          targetHeight = 2.55;
        } else if (branch === "mega-y") {
          url = "/models/characters/charizard-mega-y.glb";
          targetHeight = 2.6;
        } else {
          url = "/models/characters/charizard-gmax.glb";
          targetHeight = 2.95;
        }
      }

      return {
        url,
        targetHeight,
        yawOffset: 0,
        attackOrigin: [0, targetHeight * 0.62, 0.72],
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
      return {
        url: urls[lv - 1],
        targetHeight: 2.2 + lv * 0.04,
        yawOffset: 0,
        attackOrigin: [0, 1.32, 0.68],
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
      return {
        url: urls[lv - 1],
        targetHeight: 2.15 + lv * 0.04,
        yawOffset: 0,
        attackOrigin: [0, 1.26, 0.68],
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
      return {
        url: urls[lv - 1],
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 1.28, 0.62],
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
      return {
        url: urls[lv - 1],
        targetHeight: 2.32,
        yawOffset: 0,
        attackOrigin: [0, 1.36, 0.64],
      };
    }

    case "leafboy": {
      const urls = [
        "/models/characters/leafboy-lv1.glb",
        "/models/characters/leafboy-lv2.glb",
        "/models/characters/leafboy-lv3.glb",
        "/models/characters/leafboy-lv4.glb",
        "/models/characters/leafboy-lv5.glb",
      ];
      return {
        url: urls[lv - 1],
        targetHeight: 1.85 + lv * 0.04,
        yawOffset: Math.PI,
        attackOrigin: [0, 1.12, 0.56],
      };
    }

    case "elemental-fox": {
      const urls = [
        "/models/characters/elemental-fox-lv1.glb",
        "/models/characters/elemental-fox-lv2.glb",
        "/models/characters/elemental-fox-lv3.glb",
        "/models/characters/elemental-fox-lv4.glb",
        "/models/characters/elemental-fox-lv5.glb",
      ];
      return {
        url: urls[lv - 1],
        targetHeight: 1.25 + lv * 0.06,
        yawOffset: 0,
        attackOrigin: [0, 0.72, 0.68],
      };
    }

    case "venusaur": {
      const heights = [1.05, 1.38, 1.92, 2.18, 2.72];
      return {
        url: `/models/characters/venusaur-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.62, 0.72],
      };
    }

    case "blastoise": {
      const heights = [1.08, 1.44, 1.96, 2.18, 2.75];
      return {
        url: `/models/characters/blastoise-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.66, 0.68],
      };
    }

    case "eevee": {
      const heights = [0.95, 1.35, 1.38, 1.4, 1.42];
      return {
        url: `/models/characters/eevee-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.58, 0.62],
      };
    }

    case "mewtwo": {
      const heights = [2.22, 2.28, 2.34, 2.42, 2.15];
      return {
        url: `/models/characters/mewtwo-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.62, 0.66],
      };
    }

    case "greninja": {
      const heights = [1.08, 1.42, 1.95, 2.04, 2.16];
      return {
        url: `/models/characters/greninja-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.6, 0.68],
      };
    }

    case "gardevoir": {
      const heights = [1.06, 1.44, 2.02, 2.12, 2.16];
      return {
        url: `/models/characters/gardevoir-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.62, 0.64],
      };
    }

    case "blaziken": {
      const heights = [1.04, 1.45, 2.08, 2.18, 2.22];
      return {
        url: `/models/characters/blaziken-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.62, 0.68],
      };
    }

    case "swampert": {
      const heights = [1.02, 1.42, 1.96, 2.22, 2.26];
      return {
        url: `/models/characters/swampert-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.56, 0.72],
      };
    }

    case "metagross": {
      const heights = [1.12, 1.48, 2.05, 2.1, 2.38];
      return {
        url: `/models/characters/metagross-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: lv === 4 ? Math.PI / 2 : 0,
        attackOrigin: [0, heights[lv - 1] * 0.56, 0.75],
      };
    }

    case "ninetales": {
      const heights = [1.15, 1.18, 1.65, 1.68, 1.72];
      return {
        url: `/models/characters/ninetales-lv${lv}.glb`,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, heights[lv - 1] * 0.58, 0.68],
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
      return {
        url: urls[lv - 1],
        targetHeight: 2.18,
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.68],
      };
    }
  }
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
      const hit = allBones.find((b) => pat.test(b.name.replace(/^\d+\s+/, "")));
      if (hit) return hit;
    }
    return undefined;
  };

  bones.head = find([
    /head$/i,
    /mixamorig:head$/i,
    /bip001\s*head(_\d+)?$/i,
    /^head(_joint)?(_\d+)?$/i,
    /head_?\d*$/i,
  ]);
  bones.spine = find([
    /^chest(_\d+)?$/i,
    /spine2(_joint)?(_\d+)?$/i,
    /upperchest/i,
    /spine1(_joint)?(_\d+)?$/i,
    /spine_02(_\d+)?$/i,
    /spine_01(_\d+)?$/i,
    /spine(_\d+)?$/i,
  ]);
  bones.rightArm = find([
    /mixamorig:rightarm/i,
    /bip001\s*r\s*upperarm/i,
    /g_uparm_r/i,
    /^r_clavical_joint/i,
    /^r_shoulder_joint/i,
    /^rightupperarm/i,
    /^r_upperarm/i,
    /^right\s*arm(_\d+)?$/i,
    /^r_arm(_\d+)?$/i,
    /^rarm/i,
    /right_?arm/i,
    /upper_?arm_?r/i,
    /arm\.r$/i,
  ]);
  bones.rightForeArm = find([
    /mixamorig:rightforearm/i,
    /bip001\s*r\s*forearm/i,
    /g_lowarm_r/i,
    /^rightlowerarm/i,
    /^r_forearm/i,
    /^right\s*elbow(_\d+)?$/i,
    /^r_elbow/i,
    /^rforearm/i,
    /right_?forearm/i,
    /lower_?arm_?r/i,
    /forearm\.r$/i,
  ]);
  bones.rightHand = find([
    /mixamorig:righthand/i,
    /bip001\s*r\s*hand/i,
    /g_hand_r/i,
    /^righthand/i,
    /^right\s*wrist(_\d+)?$/i,
    /^r_hand/i,
    /^rhand/i,
    /right_?hand/i,
    /hand\.r$/i,
  ]);
  bones.leftArm = find([
    /mixamorig:leftarm/i,
    /bip001\s*l\s*upperarm/i,
    /g_uparm_l/i,
    /^l_clavical_joint/i,
    /^l_shoulder_joint/i,
    /^leftupperarm/i,
    /^l_upperarm/i,
    /^left\s*arm(_\d+)?$/i,
    /^l_arm(_\d+)?$/i,
    /^larm/i,
    /left_?arm/i,
    /upper_?arm_?l/i,
    /arm\.l$/i,
  ]);
  bones.leftForeArm = find([
    /mixamorig:leftforearm/i,
    /bip001\s*l\s*forearm/i,
    /g_lowarm_l/i,
    /^leftlowerarm/i,
    /^l_forearm/i,
    /^left\s*elbow(_\d+)?$/i,
    /^l_elbow/i,
    /^lforearm/i,
    /left_?forearm/i,
    /lower_?arm_?l/i,
    /forearm\.l$/i,
  ]);
  bones.leftHand = find([
    /mixamorig:lefthand/i,
    /bip001\s*l\s*hand/i,
    /g_hand_l/i,
    /^lefthand/i,
    /^left\s*wrist(_\d+)?$/i,
    /^l_hand/i,
    /^lhand/i,
    /left_?hand/i,
    /hand\.l$/i,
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

    // Relax horizontal T-pose or wide A-pose arms naturally down at sides (skip already-lowered arms)
    if (dir.y > -0.55 && dir.y < 0.52 && Math.abs(dir.x) > 0.42) {
      desired.set(Math.sign(dir.x) * 0.24, -0.96, dir.z > 0.55 ? 0.42 : 0.14).normalize();
      deltaWorld.setFromUnitVectors(dir, desired);
      armBone.parent.getWorldQuaternion(parentWorldQuat);
      invParentQuat.copy(parentWorldQuat).invert();
      deltaLocal.copy(invParentQuat).multiply(deltaWorld).multiply(parentWorldQuat);
      armBone.quaternion.premultiply(deltaLocal);
      bones.restQuat.set(armBone, armBone.quaternion.clone());

      const foreArm = armBone === bones.rightArm ? bones.rightForeArm : bones.leftForeArm;
      if (foreArm) {
        const sign = armBone === bones.rightArm ? -1 : 1;
        _deltaEuler.set(-0.16, sign * 0.08, 0, "XYZ");
        _deltaQuat.setFromEuler(_deltaEuler);
        foreArm.quaternion.multiply(_deltaQuat);
        bones.restQuat.set(foreArm, foreArm.quaternion.clone());
      }
    }
  }
  root.updateMatrixWorld(true);
}

function isStaticPlaceholderClip(clip: THREE.AnimationClip): boolean {
  return clip.tracks.length === 0 || clip.tracks.every((t) => t.times.length <= 2);
}

function pickAttackClip(characterId: string, clips: THREE.AnimationClip[]): THREE.AnimationClip | null {
  if (!clips.length) return null;
  const animated = clips.filter((c) => !isStaticPlaceholderClip(c));
  if (animated.length === 0) return null;
  const patterns: Record<string, RegExp[]> = {
    asta: [/black_divider/i, /jump_spin_swing/i, /spin_swing/i, /attack_combo/i, /^attack$/i],
    ichigo: [/getsuga/i, /slashheavy/i, /slashcombo/i, /slash1/i, /attack_1/i, /slash|swing|attack/i],
    goku: [/kamehameha/i, /spirit_bomb/i, /kaioken/i, /attack|cast/i],
    luffy: [/punch_cross/i, /^punch$/i, /kick_roundhouse/i, /attack/i],
    gojo: [/^cast$/i, /punch_cross/i, /punch_jab/i, /attack/i],
    naruto: [/punch_cross/i, /kick_roundhouse/i, /dash/i, /attack|throw/i],
    pikachu: [/impactrueno/i, /attack|thunder|volt/i],
    charizard: [/attack|fire|roar/i],
    tanjiro: [/attack|slash|sprint|dodge/i],
    doraemon: [/victory|cheer|jump|wave/i],
    "elemental-fox": [/^run$/i, /^walk$/i],
    venusaur: [/fight/i, /attack/i],
    mewtwo: [/attack|psych/i],
    greninja: [/attack|shuriken|slash/i],
  };
  const list = patterns[characterId] ?? [/attack|cast|slash|punch/i];
  for (const pat of list) {
    const found = animated.find((c) => pat.test(c.name));
    if (found) return found;
  }
  return null;
}

function cloneSource(scene: THREE.Group) {
  const instance = SkeletonUtils.clone(scene);
  const clonedMaterials = new Map<THREE.Material, THREE.Material>();
  const cloneMat = (mat: THREE.Material): THREE.Material => {
    const existing = clonedMaterials.get(mat);
    if (existing) return existing;
    const copy = mat.clone();
    copy.userData = { ...copy.userData, cloudGardenClonedMat: true };
    clonedMaterials.set(mat, copy);
    return copy;
  };
  instance.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.userData.cloudGardenSourceMesh = true;
      obj.receiveShadow = false;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneMat);
      } else if (obj.material) {
        obj.material = cloneMat(obj.material);
      }
    }
  });
  return instance;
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
  const accessoryGroup = new THREE.Group();
  const weaponPivot = new THREE.Group();
  const auraGroup = new THREE.Group();
  modelRoot.add(weaponPivot);
  root.add(modelRoot, accessoryGroup, auraGroup);

  const clampedLevel = Math.max(1, Math.min(5, Math.round(level)));
  const silhouette = Boolean(options?.silhouette);
  const spec = resolveCharacterGlb(characterId, clampedLevel, options?.evolutionBranch);

  const accessoryDisposables: THREE.Object3D[] = [];
  const cacheReleases: Array<() => void> = [];

  // Only the supplied meshes should define the character silhouette.
  // Preserve neutral face lighting without tinted overlays or bloom wash.
  if (!silhouette && !options?.disablePointLights) {
    const fill = characterId === "gojo" || characterId === "ichigo" || characterId === "asta";
    const frontFill = new THREE.PointLight("#F8FAFC", fill ? (characterId === "gojo" ? 0.75 : 0.7) : 0, 6.5, 1.3);
    frontFill.position.set(characterId === "gojo" ? 0 : 0.4, 1.85, 2.3);
    auraGroup.add(frontFill);
  }

  if (options?.targetScale) {
    root.scale.setScalar(options.targetScale);
  }

  let mixer: THREE.AnimationMixer | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let attackAction: THREE.AnimationAction | null = null;
  let activeClipKind: "idle" | "attack" = "idle";
  let bones: SemanticBones = { restQuat: new Map() };
  const accessoryAnchors: BoneAnchor[] = [];
  const accessoryAnimated: AnimatedPart[] = [];
  let disposed = false;
  let poseMode: CharacterPoseMode = "idle";
  let poseProgress = 0;
  let hadProceduralBonePose = false;
  let plant: ((time:number)=>void) | undefined;
  let breathe: ((t:number)=>void) | undefined;
  let silMat: THREE.MeshStandardMaterial | null = null;
  const key = spec.url.split("/").pop()!.replace(".glb","");

  const mainHandle = acquireCachedCharacterGlb(spec.url);
  cacheReleases.push(mainHandle.release);

  const ready = mainHandle.promise
    .then(async (gltf) => {
      if (disposed) return;

      const cloned = cloneSource(gltf.scene);
      const alignPivot = new THREE.Group();
      alignPivot.add(cloned);
      alignPivot.rotation.y = spec.yawOffset;
      if (spec.pitchOffset) alignPivot.rotation.x = spec.pitchOffset;
      if (!gltf.scene.getObjectByProperty("isSkinnedMesh", true)) {
        const bounds = await computeExactRenderedBox(alignPivot, () => disposed);
        if (disposed) return;
        plant = await fitSkinAsync(alignPivot, key, bounds, () => disposed);
        if (disposed) return;
      }

      silMat = silhouette
        ? new THREE.MeshStandardMaterial({
            color: "#090D14",
            roughness: 0.9,
            metalness: 0.08,
          })
        : null;

      cloned.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          // Keep the ground shadow, but never project scene or self shadows onto the character.
          obj.receiveShadow = false;
          if (silMat) {
            obj.material = silMat;
          } else {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m && "map" in m && m.map instanceof THREE.Texture) {
                m.map.colorSpace = THREE.SRGBColorSpace;
              }
              if (m instanceof THREE.MeshStandardMaterial && !m.metalnessMap && !m.envMap && m.metalness > 0.55) {
                m.metalness = Math.min(m.metalness, 0.28);
                m.roughness = Math.max(m.roughness, 0.38);
              }
            }
          }
        }
      });

      bones = discoverSkeletonBones(alignPivot);

      if (!silhouette && gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned);
        const idleClip = pickLobbyClip(gltf.animations);
        const atkClip = pickAttackClip(characterId, gltf.animations);

        if (idleClip) {
          idleAction = mixer.clipAction(idleClip);
          const tempo = key === "luffy-lv4" ? .42 : key === "naruto-lv1" ? .62 : .86 + clampedLevel*.034;
          idleAction.setEffectiveTimeScale(tempo);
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
        breathe=restMotion(alignPivot,key,clampedLevel);
      }

      const rawBox = await computeExactRenderedBox(alignPivot, () => disposed);
      if (disposed) return;
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const normScale = rawSize.y > 0.0001 ? spec.targetHeight / rawSize.y : 1.0;

      alignPivot.scale.setScalar(normScale);

      const finalBox = rawBox.clone();
      finalBox.min.multiplyScalar(normScale);
      finalBox.max.multiplyScalar(normScale);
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
      modelRoot.userData.loadedFile = spec.url.split("/").pop();

      await buildStageAccessories({
        characterId,
        level: clampedLevel,
        evolutionBranch: options?.evolutionBranch,
        silhouette,
        modelHeight: finalBox.max.y - finalBox.min.y,
        root,
        modelRoot,
        accessoryGroup,
        bones,
        anchors: accessoryAnchors,
        animated: accessoryAnimated,
        cloneSource,
        acquireGlb: async (url) => {
          const handle = acquireCachedCharacterGlb(url);
          cacheReleases.push(handle.release);
          const loaded = await handle.promise;
          return loaded.scene;
        },
        computeBox: (obj) => computeExactRenderedBox(obj, () => disposed),
        disposed: () => disposed,
      });
      if (!disposed) {
        syncAccessoryAnchors({
          root,
          modelRoot,
          anchors: accessoryAnchors,
          animated: accessoryAnimated,
          elapsedTime: 0,
        });
      }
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
    } else if (target === "idle" && !idleAction) {
      attackAction?.stop();
      activeClipKind = "idle";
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
      if (hoverBase > 0) {
        modelRoot.position.y += Math.sin(elapsedTime * 2.1) * 0.035;
        modelRoot.rotation.z = Math.sin(elapsedTime * 1.1) * 0.018;
      }
      if (hadProceduralBonePose) {
        resetBonesToRest(bones);
        hadProceduralBonePose = false;
      }
      if (!idleAction) {
        breathe?.(elapsedTime);
        applyBoneOffset(bones, bones.spine, 0.019 * Math.sin(elapsedTime * 2.1), 0.036 * Math.sin(elapsedTime * 0.84), 0);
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
      } else if (characterId === "mewtwo" || characterId === "gardevoir") {
        // Levitate & spread psychic palms
        modelRoot.position.set(0, hoverBase + 0.48 * ease, -0.08 * ease);
        modelRoot.rotation.set(-0.1 * ease, 0, 0);
        applyBoneOffset(bones, bones.rightArm, -0.65, 0.25, 0.75, ease, useBoneFallback);
        applyBoneOffset(bones, bones.leftArm, -0.65, -0.25, -0.75, ease, useBoneFallback);
      } else if (characterId === "greninja") {
        // Shinobi crouch & draw Water Shuriken arm back
        modelRoot.position.set(0, hoverBase - 0.14 * ease, -0.18 * ease);
        modelRoot.rotation.set(0.24 * ease, -0.78 * ease, 0);
        applyBoneOffset(bones, bones.rightArm, -1.65, 0, 0.45, ease);
      } else if (characterId === "blaziken") {
        // High flaming kick leap windup
        modelRoot.position.set(0, hoverBase + Math.sin(k * Math.PI * 0.5) * 1.15, -0.12 * ease);
        modelRoot.rotation.set(-0.28 * ease, -0.45 * ease, 0);
      } else if (characterId === "metagross") {
        // Hover & tilt X-core forward to charge Meteor Mash
        modelRoot.position.set(0, hoverBase + 0.4 * ease, -0.16 * ease);
        modelRoot.rotation.set(-0.2 * ease, k * Math.PI * 0.75, 0);
      } else if (characterId === "venusaur" || characterId === "blastoise" || characterId === "swampert") {
        // Brace & crouch before Solar Beam / Hydro Cannon / Earth Slam
        modelRoot.position.set(0, hoverBase - 0.08 * ease, -0.14 * ease);
        modelRoot.rotation.set(-0.14 * ease, 0, 0);
        applyBoneOffset(bones, bones.head, -0.18, 0, 0, ease);
      } else if (characterId === "eevee" || characterId === "ninetales") {
        // Agile crouch + ears/tail poised
        modelRoot.position.set(0, hoverBase + 0.16 * ease, -0.12 * ease);
        modelRoot.rotation.set(-0.15 * ease, 0, 0);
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
      } else if (characterId === "mewtwo" || characterId === "gardevoir") {
        modelRoot.position.set(0, hoverBase + 0.48, 0.24 * ease);
        modelRoot.rotation.set(0.08 * ease, 0, 0);
        applyBoneOffset(bones, bones.rightArm, -1.25, -0.25, 0.1, 1, useBoneFallback);
        applyBoneOffset(bones, bones.leftArm, -1.25, 0.25, -0.1, 1, useBoneFallback);
      } else if (characterId === "greninja") {
        modelRoot.position.set(0, hoverBase + Math.sin(k * Math.PI) * 0.35, 0.5 * ease);
        modelRoot.rotation.set(0.14 * ease, THREE.MathUtils.lerp(-0.78, 0.72, ease), 0);
        applyBoneOffset(bones, bones.rightArm, THREE.MathUtils.lerp(-1.65, 0.85, ease), 0, 0.2, 1);
      } else if (characterId === "blaziken") {
        modelRoot.position.set(0, hoverBase + THREE.MathUtils.lerp(1.15, 0.12, ease), 0.62 * ease);
        modelRoot.rotation.set(0.32 * ease, k * Math.PI * 2, 0.18 * Math.sin(k * Math.PI));
      } else if (characterId === "metagross") {
        modelRoot.position.set(0, hoverBase + THREE.MathUtils.lerp(0.4, 0.04, ease), 0.58 * ease);
        modelRoot.rotation.set(0.18 * ease, THREE.MathUtils.lerp(Math.PI * 0.75, Math.PI * 2, ease), 0);
      } else if (characterId === "venusaur" || characterId === "blastoise" || characterId === "swampert") {
        const recoil = Math.sin(k * Math.PI * 2) * 0.12;
        modelRoot.position.set(0, hoverBase + Math.max(0, Math.sin(k * Math.PI) * 0.2), 0.22 * ease - Math.abs(recoil));
        modelRoot.rotation.set(0.1 * ease, 0, 0);
      } else if (characterId === "eevee" || characterId === "ninetales") {
        modelRoot.position.set(0, hoverBase + Math.sin(k * Math.PI) * 0.32, 0.34 * ease);
        modelRoot.rotation.set(0.12 * ease, Math.sin(k * Math.PI * 2) * 0.18, 0);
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
    accessoryGroup,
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
      // Keep the pose fixed across all slices of the vertex scan.
      if (!modelRoot.userData.loadedFile) return;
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
        (clampedLevel === 5 && (characterId === "goku" || characterId === "gojo" || characterId === "doraemon")) ||
        characterId === "mewtwo" ||
        (characterId === "gardevoir" && clampedLevel >= 4) ||
        (characterId === "metagross" && (clampedLevel <= 2 || clampedLevel === 5)) ||
        (characterId === "pikachu" && clampedLevel === 4)
          ? 0.12
          : 0;

      applySignaturePose(elapsedTime, hoverBase);
      plant?.(poseMode==="idle" && !idleAction ? elapsedTime : 0);
      syncAccessoryAnchors({
        root,
        modelRoot,
        anchors: accessoryAnchors,
        animated: accessoryAnimated,
        elapsedTime,
      });
    },
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      mixer = null;
      idleAction = null;
      attackAction = null;
      // Only dispose rig-owned resources (cloned skeletons, fitSkin geometries,
      // per-instance cloned materials, silhouette material, and procedural accessories).
      // Shared GLB geometries and textures stay safely owned by GLB_CACHE until evicted.
      const disposeClonedMaterials = (obj: THREE.Object3D) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m?.userData?.cloudGardenClonedMat) {
            m.dispose();
          }
        }
      };
      modelRoot.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh) {
          obj.skeleton?.dispose();
          if (obj.userData.cloudGardenFitGeometry) {
            obj.geometry.dispose();
          }
        }
        disposeClonedMaterials(obj);
      });
      accessoryGroup.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh) {
          obj.skeleton?.dispose();
        }
        if (obj instanceof THREE.Mesh && obj.userData.cloudGardenSourceMesh) {
          disposeClonedMaterials(obj);
        }
        if (obj instanceof THREE.Mesh && !obj.userData.cloudGardenSourceMesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            const rec = m as unknown as Record<string, unknown>;
            for (const slot of TEXTURE_SLOTS) {
              const tex = rec[slot];
              if (tex instanceof THREE.Texture && !tex.isRenderTargetTexture) {
                tex.dispose();
              }
            }
            m.dispose();
          }
        }
      });
      silMat?.dispose();
      silMat = null;
      for (const acc of accessoryDisposables) acc.removeFromParent();
      accessoryDisposables.length = 0;
      for (const release of cacheReleases) release();
      cacheReleases.length = 0;
    },
  };
}
