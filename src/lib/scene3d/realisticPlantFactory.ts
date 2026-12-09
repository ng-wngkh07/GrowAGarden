import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Tree } from "@dgreenheck/ez-tree";
import type { PlantSpecies } from "@/lib/plants";

export interface RealisticPlantRig {
  root: THREE.Group;
  goldenOrbs: THREE.Mesh[];
  rustleBoost: number;
  update: (elapsedTime: number, windFactor: number, dt: number) => void;
  dispose: () => void;
}

let gltfLoader: GLTFLoader | null = null;
const gltfTemplateCache = new Map<string, Promise<THREE.Group>>();
const flowerWindUniforms = {
  uTime: { value: 0 },
  uWindStrength: { value: 1.0 },
};

export function updateSharedFloraWind(elapsedTime: number, windStrength: number) {
  flowerWindUniforms.uTime.value = elapsedTime;
  flowerWindUniforms.uWindStrength.value = windStrength;
}

function hashSeed(input: string, offset = 0): number {
  let h = 2166136261 + offset;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 90000) + 1000;
}

function injectWindSwayShader(mat: THREE.Material) {
  if (!(mat instanceof THREE.MeshStandardMaterial) && !(mat instanceof THREE.MeshPhysicalMaterial)) {
    return;
  }
  if (mat.userData.__windHooked) return;
  mat.userData.__windHooked = true;
  mat.side = THREE.DoubleSide;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = flowerWindUniforms.uTime;
    shader.uniforms.uWindStrength = flowerWindUniforms.uWindStrength;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\n` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float hFactor = clamp(position.y, 0.0, 2.5);
        float swayX = sin(uTime * 1.9 + position.x * 3.1 + position.z * 2.4) * 0.055 * hFactor * uWindStrength;
        float swayZ = cos(uTime * 1.45 + position.z * 2.7) * 0.04 * hFactor * uWindStrength;
        transformed.x += swayX;
        transformed.z += swayZ;`
      );
  };
  mat.needsUpdate = true;
}

export function loadCachedGltfModel(url: string): Promise<THREE.Group> {
  const existing = gltfTemplateCache.get(url);
  if (existing) return existing;

  if (!gltfLoader) {
    gltfLoader = new GLTFLoader();
  }

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    gltfLoader!.load(
      url,
      (gltf) => {
        const scene = gltf.scene;
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (Array.isArray(obj.material)) {
              obj.material.forEach(injectWindSwayShader);
            } else if (obj.material) {
              injectWindSwayShader(obj.material);
            }
          }
        });
        resolve(scene);
      },
      undefined,
      (err) => {
        gltfTemplateCache.delete(url);
        reject(err);
      }
    );
  });

  gltfTemplateCache.set(url, promise);
  return promise;
}

function attachGoldenOrbs(
  parent: THREE.Object3D,
  box: THREE.Box3,
  orbsOut: THREE.Mesh[]
) {
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const geo = new THREE.SphereGeometry(Math.max(0.09, size.x * 0.042), 10, 8);
  const mat = new THREE.MeshStandardMaterial({
    color: "#F5B731",
    emissive: "#E39B12",
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.15,
  });

  const offsets: Array<[number, number, number]> = [
    [-size.x * 0.22, center.y + size.y * 0.18, size.z * 0.18],
    [size.x * 0.24, center.y + size.y * 0.08, size.z * 0.14],
    [0.02, center.y + size.y * 0.28, -size.z * 0.16],
    [-size.x * 0.14, center.y - size.y * 0.02, -size.z * 0.2],
  ];

  for (const [ox, oy, oz] of offsets) {
    const orb = new THREE.Mesh(geo, mat);
    orb.position.set(center.x + ox, Math.max(0.45, oy), center.z + oz);
    orb.castShadow = true;
    parent.add(orb);
    orbsOut.push(orb);
  }
}

function applySilhouetteToGroup(group: THREE.Object3D) {
  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: "#0B0E14",
    roughness: 0.92,
    metalness: 0.05,
  });
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else if (obj.material) {
        obj.material.dispose();
      }
      obj.material = silhouetteMat;
    }
  });
}

export function createRealisticTree(
  species: PlantSpecies,
  level: number,
  options?: {
    plantId?: string;
    showGoldenFruits?: boolean;
    targetMaxHeight?: number;
    useLod?: boolean;
    phaseOffset?: number;
    silhouette?: boolean;
  }
): RealisticPlantRig {
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  if (options?.plantId) {
    root.userData.plantId = options.plantId;
  }

  const clampedLevel = Math.max(1, Math.min(5, level));
  const modelSource = species.modelSource;
  if (modelSource.engine !== "ez-tree") {
    return {
      root,
      goldenOrbs: [],
      rustleBoost: 0,
      update: () => {},
      dispose: () => {},
    };
  }

  const tree = new Tree();
  tree.loadPreset(modelSource.preset);
  tree.options.seed = hashSeed(options?.plantId ?? species.id, modelSource.seedOffset);
  tree.options.leaves.tint = modelSource.leafTint;

  // Adjust branching density and leaf size cleanly per growth stage 1..5
  if (clampedLevel === 1) {
    tree.options.branch.levels = 1;
    tree.options.leaves.count = Math.min(tree.options.leaves.count, 10);
    tree.options.leaves.size *= 0.8;
  } else if (clampedLevel === 2) {
    tree.options.branch.levels = 2;
    tree.options.leaves.count = Math.max(8, Math.round(tree.options.leaves.count * 0.7));
  } else if (clampedLevel === 3) {
    tree.options.branch.levels = Math.min(tree.options.branch.levels, 2);
  }

  if (options?.useLod) {
    tree.options.branch.levels = Math.min(tree.options.branch.levels, 2);
    tree.options.leaves.count = Math.max(8, Math.round(tree.options.leaves.count * 0.75));
  }
  tree.generate();

  tree.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Normalize scale based on growth level
  const rawBox = new THREE.Box3().setFromObject(tree);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const maxHeight = options?.targetMaxHeight ?? 5.1;
  const levelMultipliers = [0.22, 0.42, 0.64, 0.84, 1.0];
  const desiredHeight = maxHeight * levelMultipliers[clampedLevel - 1];
  const scale = rawSize.y > 0.01 ? desiredHeight / rawSize.y : 0.12;

  tree.scale.setScalar(scale);
  tree.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(tree);
  tree.position.y -= scaledBox.min.y;
  swayPivot.add(tree);

  const goldenOrbs: THREE.Mesh[] = [];
  const showGold =
    Boolean(options?.showGoldenFruits) ||
    (clampedLevel === 5 && species.rarity === "legendary");
  if (showGold && clampedLevel >= 3 && !options?.silhouette) {
    const finalBox = new THREE.Box3().setFromObject(tree);
    attachGoldenOrbs(swayPivot, finalBox, goldenOrbs);
  }

  if (options?.silhouette) {
    applySilhouetteToGroup(root);
  }

  const phase = options?.phaseOffset ?? ((modelSource.seedOffset % 17) * 0.45);
  let windClock = phase;

  const rig: RealisticPlantRig = {
    root,
    goldenOrbs,
    rustleBoost: 0,
    update(elapsedTime, windFactor, dt) {
      if (rig.rustleBoost > 0.001) {
        rig.rustleBoost = Math.max(0, rig.rustleBoost - dt * 1.45);
      }
      const combinedWind = windFactor + rig.rustleBoost * 1.8;
      windClock += dt * combinedWind;

      // EZ-Tree built-in GPU leaf wind shader
      tree.update(windClock);

      // Gentle whole-trunk organic sway in wind
      const trunkAmp = (0.014 * windFactor) + rig.rustleBoost * 0.055;
      swayPivot.rotation.z =
        (Math.sin(elapsedTime * 1.15 + phase) * 0.72 +
          Math.sin(elapsedTime * 2.4 + phase * 1.6) * 0.28) *
        trunkAmp;
      swayPivot.rotation.x = Math.cos(elapsedTime * 0.9 + phase) * trunkAmp * 0.55;

      for (let i = 0; i < goldenOrbs.length; i++) {
        const pulse = 1 + Math.sin(elapsedTime * 2.5 + i) * 0.12;
        goldenOrbs[i].scale.setScalar(pulse);
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };

  return rig;
}

function createCurvedPetalGeometry(
  width: number,
  length: number,
  cupDepth = 0.09
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 5, 7);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / length));
    const widthProfile = Math.sin(t * Math.PI) * 0.85 + 0.25 * (1 - t);
    pos.setX(i, x * widthProfile);
    const cup = Math.sin(t * Math.PI) * cupDepth - Math.abs(x / (width * 0.5)) * cupDepth * 0.45;
    pos.setZ(i, cup);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildProceduralPbrFlower(
  species: PlantSpecies,
  style: "rose" | "lotus" | "sunflower" | "lavender",
  level: number
): THREE.Group {
  const cluster = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({
    color: species.palette.trunk,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: species.palette.primary,
    emissive: species.palette.primary,
    emissiveIntensity: level >= 5 ? 0.16 : 0.04,
    roughness: 0.45,
    metalness: 0.02,
    clearcoat: 0.2,
    side: THREE.DoubleSide,
  });
  const innerPetalMat = new THREE.MeshPhysicalMaterial({
    color: species.palette.secondary,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: species.palette.accent,
    emissive: species.palette.accent,
    emissiveIntensity: level >= 5 ? 0.28 : 0.08,
    roughness: 0.65,
  });

  injectWindSwayShader(stemMat);
  injectWindSwayShader(petalMat);
  injectWindSwayShader(innerPetalMat);

  const count = level <= 2 ? 1 : level === 3 ? 2 : level === 4 ? 3 : 5;
  const heightScale = [0.42, 0.62, 0.82, 1.0, 1.22][level - 1];
  const offsets: Array<[number, number, number]> = [
    [0, 0, 0],
    [-0.3, 0, 0.2],
    [0.32, 0, -0.18],
    [-0.22, 0, -0.28],
    [0.24, 0, 0.28],
  ];

  for (let idx = 0; idx < count; idx++) {
    const [ox, , oz] = offsets[idx];
    const stemGroup = new THREE.Group();
    const h = (1.15 + (idx === 0 ? 0.25 : 0)) * heightScale;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((idx % 2 === 0 ? 1 : -1) * 0.05, h * 0.45, 0.04),
      new THREE.Vector3(0, h, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.032, 7, false), stemMat);
    stem.castShadow = true;
    stemGroup.add(stem);

    // Stem leaves
    const leafGeo = createCurvedPetalGeometry(0.18, 0.42, 0.06);
    for (let li = 0; li < 2; li++) {
      const leaf = new THREE.Mesh(leafGeo, stemMat);
      leaf.position.y = h * (0.3 + li * 0.24);
      leaf.rotation.y = li * Math.PI + idx;
      leaf.rotation.x = 0.85;
      leaf.castShadow = true;
      stemGroup.add(leaf);
    }

    if (level >= 2) {
      const head = new THREE.Group();
      head.position.y = h;
      const bloomScale = level === 2 ? 0.45 : level === 3 ? 0.72 : level === 4 ? 0.95 : 1.12;
      head.scale.setScalar(bloomScale * (idx === 0 ? 1 : 0.84));

      if (style === "rose") {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), innerPetalMat);
        head.add(core);
        const pGeo = createCurvedPetalGeometry(0.24, 0.34, 0.14);
        for (let r = 0; r < 3; r++) {
          const ringPetals = 5 + r * 3;
          for (let p = 0; p < ringPetals; p++) {
            const petal = new THREE.Mesh(pGeo, r === 0 ? innerPetalMat : petalMat);
            const ang = (p / ringPetals) * Math.PI * 2 + r * 0.45;
            petal.rotation.order = "YXZ";
            petal.rotation.y = ang;
            petal.rotation.x = 0.35 + r * 0.28;
            petal.position.set(Math.sin(ang) * (0.04 + r * 0.045), -r * 0.01, Math.cos(ang) * (0.04 + r * 0.045));
            petal.castShadow = true;
            head.add(petal);
          }
        }
      } else if (style === "lotus") {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.1, 10), centerMat);
        pod.position.y = 0.05;
        head.add(pod);
        const pGeo = createCurvedPetalGeometry(0.22, 0.46, 0.12);
        for (let layer = 0; layer < 2; layer++) {
          const n = 8 + layer * 4;
          for (let p = 0; p < n; p++) {
            const petal = new THREE.Mesh(pGeo, layer === 0 ? innerPetalMat : petalMat);
            const ang = (p / n) * Math.PI * 2 + layer * 0.25;
            petal.rotation.order = "YXZ";
            petal.rotation.y = ang;
            petal.rotation.x = 0.55 + layer * 0.38;
            petal.position.set(Math.sin(ang) * 0.09, 0.01, Math.cos(ang) * 0.09);
            petal.castShadow = true;
            head.add(petal);
          }
        }
      } else if (style === "sunflower") {
        head.rotation.x = 0.35;
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.07, 16), centerMat);
        disc.rotation.x = Math.PI / 2;
        head.add(disc);
        const pGeo = createCurvedPetalGeometry(0.11, 0.32, 0.04);
        for (let p = 0; p < 18; p++) {
          const petal = new THREE.Mesh(pGeo, p % 2 === 0 ? petalMat : innerPetalMat);
          const ang = (p / 18) * Math.PI * 2;
          petal.position.set(Math.cos(ang) * 0.18, Math.sin(ang) * 0.18, (p % 2) * 0.01);
          petal.rotation.z = ang - Math.PI / 2;
          petal.castShadow = true;
          head.add(petal);
        }
      } else {
        // Lavender spike
        const floretGeo = new THREE.SphereGeometry(0.065, 8, 6);
        for (let tier = 0; tier < 8; tier++) {
          const floretsInTier = tier < 6 ? 4 : 3;
          for (let f = 0; f < floretsInTier; f++) {
            const fl = new THREE.Mesh(floretGeo, tier % 2 === 0 ? petalMat : innerPetalMat);
            const ang = (f / floretsInTier) * Math.PI * 2 + tier * 0.6;
            const rad = 0.07 * (1 - tier * 0.07);
            fl.position.set(Math.cos(ang) * rad, tier * 0.085, Math.sin(ang) * rad);
            fl.scale.set(0.9, 1.3, 0.9);
            fl.castShadow = true;
            head.add(fl);
          }
        }
      }

      stemGroup.add(head);
    }

    stemGroup.position.set(ox, 0.06, oz);
    stemGroup.rotation.y = idx * 1.1;
    cluster.add(stemGroup);
  }

  return cluster;
}

export function createRealisticFlower(
  species: PlantSpecies,
  level: number,
  options?: {
    plantId?: string;
    showGoldenFruits?: boolean;
    phaseOffset?: number;
    silhouette?: boolean;
  }
): RealisticPlantRig {
  const root = new THREE.Group();
  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  if (options?.plantId) {
    root.userData.plantId = options.plantId;
  }

  const clampedLevel = Math.max(1, Math.min(5, level));
  const goldenOrbs: THREE.Mesh[] = [];
  let disposed = false;

  // Lightweight soil mound at base while loading or beneath stems
  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.58, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: "#583E2B", roughness: 0.95 })
  );
  mound.position.y = 0.05;
  mound.receiveShadow = true;
  root.add(mound);

  const modelSource = species.modelSource;
  const phase = options?.phaseOffset ?? (species.id.length * 0.7);

  if (modelSource.engine === "procedural-flower") {
    const flowerCluster = buildProceduralPbrFlower(species, modelSource.flowerStyle, clampedLevel);
    swayPivot.add(flowerCluster);

    const showGold =
      Boolean(options?.showGoldenFruits) ||
      (clampedLevel === 5 && species.rarity === "legendary");
    if (showGold && clampedLevel >= 3 && !options?.silhouette) {
      const box = new THREE.Box3().setFromObject(swayPivot);
      attachGoldenOrbs(swayPivot, box, goldenOrbs);
    }
    if (options?.silhouette) {
      applySilhouetteToGroup(root);
    }
  } else if (modelSource.engine === "gltf") {
    loadCachedGltfModel(modelSource.url)
      .then((template) => {
        if (disposed) return;

        const levelScales = [0.38, 0.62, 0.82, 1.0, 1.18];
        const s = modelSource.baseScale * levelScales[clampedLevel - 1];
        const clusterCount = clampedLevel >= 5 ? 3 : clampedLevel === 4 ? 2 : 1;
        const offsets: Array<[number, number, number]> =
          clusterCount === 1
            ? [[0, 0, 0]]
            : clusterCount === 2
              ? [
                  [-0.22, 0, 0.1],
                  [0.24, 0, -0.12],
                ]
              : [
                  [0, 0, 0],
                  [-0.36, 0, 0.2],
                  [0.34, 0, -0.18],
                ];

        offsets.forEach(([ox, oy, oz], idx) => {
          const clone = template.clone();
          const subScale = idx === 0 ? s : s * 0.78;
          clone.scale.setScalar(subScale);
          clone.rotation.y = idx * 2.1;
          clone.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(clone);
          clone.position.set(ox, oy - box.min.y + 0.04, oz);
          swayPivot.add(clone);
        });

        const showGold =
          Boolean(options?.showGoldenFruits) ||
          (clampedLevel === 5 && species.rarity === "legendary");
        if (showGold && clampedLevel >= 3 && !options?.silhouette) {
          const box = new THREE.Box3().setFromObject(swayPivot);
          attachGoldenOrbs(swayPivot, box, goldenOrbs);
        }
        if (options?.silhouette) {
          applySilhouetteToGroup(root);
        }
      })
      .catch(() => {
        // Silent fallback: keep mound if asset fails
      });
  }

  const rig: RealisticPlantRig = {
    root,
    goldenOrbs,
    rustleBoost: 0,
    update(elapsedTime, windFactor, dt) {
      if (rig.rustleBoost > 0.001) {
        rig.rustleBoost = Math.max(0, rig.rustleBoost - dt * 1.45);
      }
      const amp = 0.032 * windFactor + rig.rustleBoost * 0.1;
      swayPivot.rotation.z = Math.sin(elapsedTime * 1.6 + phase) * amp;
      swayPivot.rotation.x = Math.cos(elapsedTime * 1.3 + phase) * amp * 0.65;

      for (let i = 0; i < goldenOrbs.length; i++) {
        const pulse = 1 + Math.sin(elapsedTime * 2.5 + i) * 0.14;
        goldenOrbs[i].scale.setScalar(pulse);
      }
    },
    dispose() {
      disposed = true;
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };

  return rig;
}

export function createPlantRig(
  species: PlantSpecies,
  level: number,
  options?: {
    plantId?: string;
    showGoldenFruits?: boolean;
    targetMaxHeight?: number;
    useLod?: boolean;
    phaseOffset?: number;
    silhouette?: boolean;
  }
): RealisticPlantRig {
  if (species.modelSource.engine === "ez-tree") {
    return createRealisticTree(species, level, options);
  }
  return createRealisticFlower(species, level, options);
}
