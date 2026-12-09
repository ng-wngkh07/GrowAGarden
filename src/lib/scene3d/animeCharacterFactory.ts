import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CharizardBranch } from "@/lib/catalog";

export type CharacterPoseMode = "idle" | "charge" | "finisher";

export interface AnimeCharacterRig {
  root: THREE.Group;
  modelRoot: THREE.Group;
  auraGroup: THREE.Group;
  ready: Promise<void>;
  getAttackAnchor: () => THREE.Vector3;
  setPoseMode: (mode: CharacterPoseMode) => void;
  update: (elapsedTime: number, dt: number) => void;
  dispose: () => void;
}

interface CharacterGlbSpec {
  url: string;
  targetHeight: number;
  yawOffset: number;
  attackOrigin: [number, number, number];
  auraColor: string;
  secondaryAura?: string;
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
        attackOrigin: [0, 1.28, 0.55],
        auraColor: colors[lv - 1],
        secondaryAura: lv === 5 ? "#93C5FD" : undefined,
      };
    }

    case "luffy": {
      const heights = [2.05, 2.1, 2.22, 2.34, 2.38];
      const colors = ["#DC2626", "#F87171", "#F59E0B", "#991B1B", "#F8FAFC"];
      return {
        url: "/models/characters/luffy.glb",
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.6],
        auraColor: colors[lv - 1],
        secondaryAura: lv >= 4 ? "#EF4444" : undefined,
      };
    }

    case "doraemon": {
      const heights = [1.45, 1.5, 1.55, 1.6, 1.68];
      return {
        url: "/models/characters/doraemon.glb",
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, 0.88, 0.55],
        auraColor: lv >= 5 ? "#FACC15" : "#38BDF8",
        secondaryAura: lv >= 3 ? "#EC4899" : undefined,
      };
    }

    case "pikachu": {
      const url =
        lv === 1
          ? "/models/characters/pikachu-lv1.glb"
          : lv === 4
            ? "/models/characters/pikachu-lv4.glb"
            : lv === 5
              ? "/models/characters/pikachu-lv5.glb"
              : "/models/characters/pikachu-lv2.glb";
      const heights = [1.08, 1.32, 1.48, 1.85, 2.55];
      return {
        url,
        targetHeight: heights[lv - 1],
        yawOffset: 0,
        attackOrigin: [0, lv >= 5 ? 1.55 : 0.85, 0.58],
        auraColor: "#FACC15",
        secondaryAura: lv >= 4 ? "#FEF08A" : undefined,
      };
    }

    case "charizard": {
      let url = "/models/characters/charizard-lv4.glb";
      let targetHeight = 2.45;
      let auraColor = "#F97316";

      if (lv <= 2) {
        url = "/models/characters/charizard-lv1.glb";
        targetHeight = lv === 1 ? 1.22 : 1.45;
        auraColor = lv === 2 ? "#FB923C" : "#F97316";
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
      return {
        url: "/models/characters/ichigo.glb",
        targetHeight: 2.2 + lv * 0.05,
        yawOffset: 0,
        attackOrigin: [0, 1.32, 0.62],
        auraColor: lv >= 4 ? "#EF4444" : "#38BDF8",
        secondaryAura: lv === 5 ? "#1E293B" : undefined,
      };
    }

    case "asta": {
      return {
        url: "/models/characters/asta.glb",
        targetHeight: 2.15 + lv * 0.04,
        yawOffset: 0,
        attackOrigin: [0, 1.26, 0.65],
        auraColor: "#EF4444",
        secondaryAura: "#111827",
      };
    }

    case "naruto": {
      const isBaryon = lv >= 4;
      return {
        url: isBaryon
          ? "/models/characters/naruto-baryon.glb"
          : "/models/characters/naruto-base.glb",
        targetHeight: isBaryon ? 2.28 : 2.18,
        yawOffset: 0,
        attackOrigin: [0, 1.28, 0.6],
        auraColor: lv === 5 ? "#EF4444" : "#F59E0B",
        secondaryAura: lv >= 3 ? "#38BDF8" : undefined,
      };
    }

    case "gojo": {
      return {
        url: "/models/characters/gojo.glb",
        targetHeight: 2.32,
        yawOffset: 0,
        attackOrigin: [0, 1.36, 0.6],
        auraColor: lv >= 5 ? "#A855F7" : "#38BDF8",
        secondaryAura: lv >= 4 ? "#EF4444" : undefined,
      };
    }

    case "tanjiro":
    default: {
      return {
        url: "/models/characters/tanjiro.glb",
        targetHeight: 2.18,
        yawOffset: 0,
        attackOrigin: [0, 1.25, 0.62],
        auraColor: lv >= 4 ? "#F97316" : "#38BDF8",
        secondaryAura: lv === 5 ? "#FACC15" : undefined,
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
  const auraGroup = new THREE.Group();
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

  // Subtle stage-specific 3D energy accents (keep silhouettes pure & clean when locked)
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

    // Orbiting stage particles / ki wisps / Gojo Red+Blue orbs / Gear 5 clouds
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

    // Charmander Level 2 bigger tail flame indicator
    if (characterId === "charizard" && clampedLevel <= 2) {
      const flameRadius = clampedLevel === 2 ? 0.22 : 0.11;
      const tailFlame = new THREE.Mesh(
        new THREE.ConeGeometry(flameRadius, flameRadius * 2.3, 10),
        new THREE.MeshBasicMaterial({
          color: "#FF8C1A",
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );
      tailFlame.position.set(0, clampedLevel === 2 ? 0.65 : 0.52, -0.58);
      auraGroup.add(tailFlame);
      flameMeshes.push(tailFlame);
    }

    // Subtle hero rim & front fill light for dark outfits like Gojo / Asta / Ichigo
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
  let disposed = false;
  let poseMode: CharacterPoseMode = "idle";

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
                (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial)
              ) {
                m.emissive = new THREE.Color("#1E2233");
                m.emissiveIntensity = 0.24;
              }
            }
          }
        }
      });

      const shouldAutoPlay =
        !silhouette &&
        gltf.animations &&
        gltf.animations.length > 0 &&
        !(characterId === "pikachu" && /impactrueno/i.test(gltf.animations[0].name));

      if (shouldAutoPlay) {
        mixer = new THREE.AnimationMixer(cloned);
        const preferred =
          gltf.animations.find((clip) =>
            /idle|wait|stand|breath/i.test(clip.name)
          ) ?? gltf.animations[0];
        const action = mixer.clipAction(preferred);
        action.play();
        mixer.update(0.05);
      }

      // Normalize uniform height & ground flush to y = 0 using actual post-skinning vertex bounds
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

      modelRoot.clear();
      modelRoot.add(alignPivot);
    })
    .catch((err) => {
      console.error(`[CloudGarden] Failed to load character model ${spec.url}:`, err);
    });

  return {
    root,
    modelRoot,
    auraGroup,
    ready,
    getAttackAnchor() {
      const worldAnchor = new THREE.Vector3(...spec.attackOrigin);
      root.localToWorld(worldAnchor);
      return worldAnchor;
    },
    setPoseMode(mode) {
      poseMode = mode;
    },
    update(elapsedTime, dt) {
      if (mixer && dt > 0) {
        mixer.update(dt * (poseMode === "charge" ? 1.5 : 1.0));
      }

      if (silhouette) {
        // Locked roster item stands crisp & still in dark silhouette pose
        modelRoot.position.y = 0;
        modelRoot.rotation.set(0, 0, 0);
        return;
      }

      const hoverBase =
        clampedLevel === 5 && (characterId === "goku" || characterId === "gojo" || characterId === "doraemon")
          ? 0.1
          : 0;

      if (poseMode === "idle") {
        modelRoot.position.y = hoverBase + Math.sin(elapsedTime * 2.1) * 0.035;
        modelRoot.rotation.x = 0;
        modelRoot.rotation.z = Math.sin(elapsedTime * 1.1) * 0.018;
      } else if (poseMode === "charge") {
        modelRoot.position.y = hoverBase + 0.08 + Math.sin(elapsedTime * 14) * 0.015;
        modelRoot.rotation.x = 0.09; // Lean forward charging energy
        modelRoot.rotation.z = Math.sin(elapsedTime * 18) * 0.025;
      } else {
        // Finisher release stance: braced forward toward +Z
        modelRoot.position.y = hoverBase + 0.12;
        modelRoot.rotation.x = -0.06;
        modelRoot.rotation.z = 0;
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
