import * as THREE from "three";
import type { PlantSpecies } from "@/lib/plants";

export interface SwayPart {
  obj: THREE.Object3D;
  weight: number;
  phase: number;
  baseRotX: number;
  baseRotZ: number;
}

export interface BuiltPlantRig {
  root: THREE.Group;
  swayParts: SwayPart[];
  goldenOrbs: THREE.Mesh[];
  rustleBoost: number;
}

function makeMat(
  color: string,
  options?: { emissive?: string; emissiveIntensity?: number; roughness?: number }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: options?.roughness ?? 0.78,
    metalness: 0.04,
    emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: options?.emissiveIntensity ?? 0,
  });
}

function registerSway(
  list: SwayPart[],
  obj: THREE.Object3D,
  weight: number,
  phase: number
) {
  list.push({
    obj,
    weight,
    phase,
    baseRotX: obj.rotation.x,
    baseRotZ: obj.rotation.z,
  });
}

function createLeafBlade(mat: THREE.Material, scale = 1): THREE.Mesh {
  const geo = new THREE.ConeGeometry(0.18 * scale, 0.56 * scale, 4);
  geo.scale(1.2, 1, 0.35);
  geo.translate(0, 0.28 * scale, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addGoldenOrbs(
  parent: THREE.Object3D,
  positions: Array<[number, number, number]>,
  orbsOut: THREE.Mesh[]
) {
  const geo = new THREE.SphereGeometry(0.14, 10, 8);
  const mat = makeMat("#F5B731", {
    emissive: "#E39B12",
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  for (const [x, y, z] of positions) {
    const orb = new THREE.Mesh(geo, mat);
    orb.position.set(x, y, z);
    orb.castShadow = true;
    parent.add(orb);
    orbsOut.push(orb);
  }
}

export function buildPlantMesh(
  species: PlantSpecies,
  level: number,
  options?: { showGoldenFruits?: boolean; plantId?: string }
): BuiltPlantRig {
  const root = new THREE.Group();
  if (options?.plantId) {
    root.userData.plantId = options.plantId;
  }

  const swayParts: SwayPart[] = [];
  const goldenOrbs: THREE.Mesh[] = [];
  const clampedLevel = Math.max(1, Math.min(5, level));

  const primaryMat = makeMat(species.palette.primary);
  const secondaryMat = makeMat(species.palette.secondary);
  const accentMat = makeMat(species.palette.accent);
  const trunkMat = makeMat(species.palette.trunk, { roughness: 0.9 });
  const soilMat = makeMat("#5D422E", { roughness: 0.95 });

  // Small soil mound at base
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.16, 7), soilMat);
  mound.position.y = 0.06;
  mound.receiveShadow = true;
  root.add(mound);

  const upperPivot = new THREE.Group();
  upperPivot.position.y = 0.1;
  root.add(upperPivot);

  const showGold =
    Boolean(options?.showGoldenFruits) ||
    (clampedLevel === 5 && species.rarity === "legendary");

  // LEVEL 1: Seed & Sprout (shared cozy look)
  if (clampedLevel === 1) {
    const seed = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16, 0),
      makeMat("#A47E58", { roughness: 0.88 })
    );
    seed.position.set(0.08, 0.08, 0.05);
    seed.scale.set(1.2, 0.85, 0.9);
    seed.castShadow = true;
    upperPivot.add(seed);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.55, 6), trunkMat);
    stem.position.y = 0.27;
    stem.castShadow = true;
    upperPivot.add(stem);

    const leafL = createLeafBlade(secondaryMat, 0.9);
    leafL.position.set(0, 0.45, 0);
    leafL.rotation.z = 0.85;
    leafL.rotation.y = 0.3;
    upperPivot.add(leafL);

    const leafR = createLeafBlade(primaryMat, 0.8);
    leafR.position.set(0, 0.5, 0);
    leafR.rotation.z = -0.78;
    leafR.rotation.y = -0.3;
    upperPivot.add(leafR);

    registerSway(swayParts, upperPivot, 0.95, 0.2);
    registerSway(swayParts, leafL, 1.35, 1.1);
    registerSway(swayParts, leafR, 1.35, 2.2);
    return { root, swayParts, goldenOrbs, rustleBoost: 0 };
  }

  // LEVEL 2: Young Shoot
  if (clampedLevel === 2) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1.15, 7), trunkMat);
    stem.position.y = 0.55;
    stem.castShadow = true;
    upperPivot.add(stem);

    const leafAngles = [0.2, 2.2, 4.1];
    leafAngles.forEach((ang, idx) => {
      const leaf = createLeafBlade(idx % 2 === 0 ? primaryMat : secondaryMat, 1.05);
      leaf.position.set(0, 0.45 + idx * 0.18, 0);
      leaf.rotation.y = ang;
      leaf.rotation.z = 0.72;
      upperPivot.add(leaf);
      registerSway(swayParts, leaf, 1.3, idx * 0.9);
    });

    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.32, 0),
      species.kind === "flower" ? secondaryMat : primaryMat
    );
    crown.position.y = 1.22;
    crown.castShadow = true;
    upperPivot.add(crown);

    registerSway(swayParts, upperPivot, 0.8, 0.1);
    registerSway(swayParts, crown, 1.2, 1.4);
    return { root, swayParts, goldenOrbs, rustleBoost: 0 };
  }

  // TREES: Levels 3, 4, 5
  if (species.kind === "tree") {
    const heightScale = clampedLevel === 3 ? 0.72 : clampedLevel === 4 ? 0.92 : 1.15;
    const trunkH = 1.8 * heightScale;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * heightScale, 0.28 * heightScale, trunkH, 7),
      trunkMat
    );
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    upperPivot.add(trunk);

    // Side branches on level 4 & 5
    if (clampedLevel >= 4) {
      const branchL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.11, 0.95 * heightScale, 6),
        trunkMat
      );
      branchL.position.set(-0.35 * heightScale, trunkH * 0.68, 0.08);
      branchL.rotation.z = 0.65;
      branchL.castShadow = true;
      upperPivot.add(branchL);

      const branchR = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.11, 0.85 * heightScale, 6),
        trunkMat
      );
      branchR.position.set(0.36 * heightScale, trunkH * 0.62, -0.06);
      branchR.rotation.z = -0.6;
      branchR.castShadow = true;
      upperPivot.add(branchR);
    }

    const canopyGroup = new THREE.Group();
    canopyGroup.position.y = trunkH * 0.92;
    upperPivot.add(canopyGroup);

    if (species.id === "thong-xanh") {
      const tiers = clampedLevel === 3 ? 2 : clampedLevel === 4 ? 3 : 4;
      for (let t = 0; t < tiers; t++) {
        const radius = (1.15 - t * 0.2) * heightScale;
        const h = (1.1 - t * 0.12) * heightScale;
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(radius, h, 7),
          t % 2 === 0 ? primaryMat : secondaryMat
        );
        cone.position.y = t * 0.56 * heightScale + 0.25;
        cone.rotation.y = t * 0.45;
        cone.castShadow = true;
        cone.receiveShadow = true;
        canopyGroup.add(cone);
        registerSway(swayParts, cone, 0.75 + t * 0.25, t * 0.8);
      }
      if (showGold) {
        addGoldenOrbs(
          canopyGroup,
          [
            [-0.45, 0.35, 0.52],
            [0.5, 0.55, 0.32],
            [-0.18, 1.15, -0.38],
            [0.24, 1.45, 0.25],
          ],
          goldenOrbs
        );
      }
    } else {
      const crownSpecs: Array<[number, number, number, number, THREE.Material]> = [
        [0, 0.55 * heightScale, 0, 0.92 * heightScale, primaryMat],
        [-0.65 * heightScale, 0.28 * heightScale, 0.32, 0.66 * heightScale, secondaryMat],
        [0.68 * heightScale, 0.32 * heightScale, -0.25, 0.64 * heightScale, primaryMat],
        [0.12, 0.22 * heightScale, 0.62 * heightScale, 0.58 * heightScale, secondaryMat],
      ];

      if (clampedLevel >= 4) {
        crownSpecs.push(
          [-0.22, 0.3 * heightScale, -0.58 * heightScale, 0.6 * heightScale, primaryMat],
          [0.32, 0.86 * heightScale, 0.16, 0.54 * heightScale, accentMat]
        );
      }
      if (clampedLevel === 5) {
        crownSpecs.push(
          [-0.88, 0.18, -0.22, 0.5, secondaryMat],
          [0.92, 0.14, 0.24, 0.48, secondaryMat],
          [-0.25, 0.92, -0.1, 0.46, accentMat]
        );
      }

      crownSpecs.forEach(([x, y, z, r, mat], idx) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
        puff.position.set(x, y, z);
        puff.scale.y = 0.85;
        puff.castShadow = true;
        puff.receiveShadow = true;
        canopyGroup.add(puff);
        registerSway(swayParts, puff, 0.9 + (idx % 3) * 0.25, idx * 0.7);
      });

      if (showGold) {
        addGoldenOrbs(
          canopyGroup,
          [
            [-0.68, 0.12, 0.56],
            [0.68, 0.24, 0.48],
            [0.05, 0.85, 0.62],
            [-0.3, 0.65, -0.68],
          ],
          goldenOrbs
        );
      }
    }

    registerSway(swayParts, upperPivot, 0.45, 0);
    registerSway(swayParts, canopyGroup, 0.75, 0.5);
    return { root, swayParts, goldenOrbs, rustleBoost: 0 };
  }

  // FLOWERS: Levels 3, 4, 5
  const stemHeight = clampedLevel === 3 ? 1.35 : clampedLevel === 4 ? 1.75 : 2.1;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, stemHeight, 7), trunkMat);
  stem.position.y = stemHeight / 2;
  stem.castShadow = true;
  upperPivot.add(stem);

  const baseLeaf1 = createLeafBlade(trunkMat, 1.35);
  baseLeaf1.position.set(0, 0.45, 0);
  baseLeaf1.rotation.z = 0.95;
  baseLeaf1.rotation.y = 0.4;
  upperPivot.add(baseLeaf1);
  registerSway(swayParts, baseLeaf1, 1.1, 0.6);

  const baseLeaf2 = createLeafBlade(makeMat("#3B8C5E"), 1.25);
  baseLeaf2.position.set(0, 0.62, 0);
  baseLeaf2.rotation.z = -0.9;
  baseLeaf2.rotation.y = -0.35;
  upperPivot.add(baseLeaf2);
  registerSway(swayParts, baseLeaf2, 1.1, 1.9);

  const buildBlossom = (scale: number, closedBud: boolean) => {
    const head = new THREE.Group();
    const petalCount = closedBud ? 6 : 8;
    const petalGeo = new THREE.ConeGeometry(0.22 * scale, 0.62 * scale, 4);
    petalGeo.scale(1.15, 1, 0.32);
    petalGeo.translate(0, 0.31 * scale, 0);

    for (let i = 0; i < petalCount; i++) {
      const ang = (i / petalCount) * Math.PI * 2;
      const petalHolder = new THREE.Group();
      petalHolder.rotation.y = ang;

      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? primaryMat : secondaryMat);
      petal.rotation.x = closedBud ? 0.32 : 1.05;
      petal.castShadow = true;
      petalHolder.add(petal);
      head.add(petalHolder);
      registerSway(swayParts, petal, 0.85, i * 0.55);
    }

    const core = new THREE.Mesh(
      new THREE.DodecahedronGeometry((closedBud ? 0.18 : 0.28) * scale, 0),
      accentMat
    );
    core.position.y = 0.08 * scale;
    core.castShadow = true;
    head.add(core);

    return head;
  };

  const mainHead = buildBlossom(clampedLevel === 5 ? 1.15 : 0.95, clampedLevel === 3);
  mainHead.position.y = stemHeight;
  mainHead.rotation.x = 0.24;
  upperPivot.add(mainHead);
  registerSway(swayParts, mainHead, 1.15, 0.4);

  if (clampedLevel === 5) {
    const sideOffsets: Array<[number, number, number, number]> = [
      [-0.58, 1.35, 0.18, 0.45],
      [0.56, 1.25, -0.15, -0.45],
    ];
    sideOffsets.forEach(([sx, sy, sz, rz], idx) => {
      const sideStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.05, 0.8, 6),
        trunkMat
      );
      sideStem.position.set(sx * 0.5, sy - 0.35, sz * 0.5);
      sideStem.rotation.z = rz;
      sideStem.castShadow = true;
      upperPivot.add(sideStem);

      const miniHead = buildBlossom(0.65, false);
      miniHead.position.set(sx, sy, sz);
      miniHead.rotation.x = 0.28;
      miniHead.rotation.z = rz * 0.5;
      upperPivot.add(miniHead);
      registerSway(swayParts, miniHead, 1.35, idx * 1.4 + 0.8);
    });
  }

  if (showGold) {
    addGoldenOrbs(
      upperPivot,
      [
        [-0.38, stemHeight - 0.1, 0.35],
        [0.42, stemHeight - 0.15, 0.25],
        [0, stemHeight + 0.32, -0.22],
      ],
      goldenOrbs
    );
  }

  registerSway(swayParts, upperPivot, 0.72, 0);
  return { root, swayParts, goldenOrbs, rustleBoost: 0 };
}

export function buildFloatingIsland(radius: number, mode: "nursery" | "forest"): {
  group: THREE.Group;
  lanternBulbMat: THREE.MeshStandardMaterial;
  lanternLight: THREE.PointLight;
} {
  const group = new THREE.Group();

  // Lush grassy top
  const grassGeo = new THREE.CylinderGeometry(radius, radius * 0.94, 0.52, 12, 2);
  const gPos = grassGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const y = gPos.getY(i);
    const z = gPos.getZ(i);
    if (y > 0) {
      gPos.setY(i, y + Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.12);
    }
    gPos.setX(i, x + Math.sin(z * 1.5) * 0.08);
  }
  grassGeo.computeVertexNormals();
  const grassMat = makeMat("#56A665", { roughness: 0.85 });
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.position.y = -0.26;
  grass.receiveShadow = true;
  group.add(grass);

  // Warm soil rim
  const dirtGeo = new THREE.CylinderGeometry(radius * 0.93, radius * 0.74, 0.65, 11);
  const dirt = new THREE.Mesh(dirtGeo, makeMat("#7A5438", { roughness: 0.95 }));
  dirt.position.y = -0.82;
  dirt.receiveShadow = true;
  group.add(dirt);

  // Faceted rocky underside
  const rockGeo = new THREE.ConeGeometry(radius * 0.73, radius * 0.92, 9);
  rockGeo.rotateX(Math.PI);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    rPos.setX(i, x + Math.sin(z * 1.8) * 0.18);
    rPos.setZ(i, z + Math.cos(x * 1.8) * 0.18);
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, makeMat("#66727F", { roughness: 0.92 }));
  rock.position.y = -1.12 - radius * 0.44;
  group.add(rock);

  // Decorative pebbles & grass tufts
  const pebbleMat = makeMat("#94A1AE", { roughness: 0.88 });
  const tuftMat = makeMat("#3D8A4D");
  const decoCount = mode === "forest" ? 12 : 6;
  for (let i = 0; i < decoCount; i++) {
    const angle = (i / decoCount) * Math.PI * 2 + 0.4;
    const dist = radius * (mode === "forest" ? 0.82 : 0.68);
    if (i % 2 === 0) {
      const pebble = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.04, 0),
        pebbleMat
      );
      pebble.position.set(Math.cos(angle) * dist, 0.03, Math.sin(angle) * dist);
      pebble.scale.y = 0.55;
      pebble.receiveShadow = true;
      group.add(pebble);
    } else {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), tuftMat);
      tuft.position.set(Math.cos(angle) * dist, 0.12, Math.sin(angle) * dist);
      tuft.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.15;
      group.add(tuft);
    }
  }

  // Cozy garden lantern on the edge of the island
  const lanternX = radius * 0.58;
  const lanternZ = radius * 0.36;
  const postMat = makeMat("#4A3525", { roughness: 0.9 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.82, 6), postMat);
  post.position.set(lanternX, 0.4, lanternZ);
  post.castShadow = true;
  group.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), postMat);
  arm.position.set(lanternX - 0.11, 0.8, lanternZ);
  group.add(arm);

  const lanternBulbMat = makeMat("#FFE5A3", {
    emissive: "#FFB830",
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lanternBulbMat);
  bulb.position.set(lanternX - 0.2, 0.68, lanternZ);
  group.add(bulb);

  const lanternLight = new THREE.PointLight("#FFB84D", 0.4, 7, 1.8);
  lanternLight.position.set(lanternX - 0.2, 0.68, lanternZ);
  group.add(lanternLight);

  return { group, lanternBulbMat, lanternLight };
}

export function buildDriftingClouds(): {
  group: THREE.Group;
  cloudMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const cloudMat = makeMat("#FFFFFF", { roughness: 0.95 });

  const cloudLayouts = [
    { x: -7.5, y: 4.5, z: -6.5, s: 1.1 },
    { x: 7.2, y: 5.2, z: -7.5, s: 1.3 },
    { x: -5.5, y: 2.8, z: -9.5, s: 0.85 },
    { x: 6.0, y: 3.4, z: 6.5, s: 0.95 },
  ];

  cloudLayouts.forEach((c) => {
    const cluster = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 0.72],
      [-0.62, -0.1, 0.08, 0.52],
      [0.64, -0.08, -0.05, 0.55],
      [0.12, 0.26, 0.05, 0.48],
    ];
    for (const [px, py, pz, r] of puffs) {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
      mesh.position.set(px, py, pz);
      mesh.scale.y = 0.72;
      cluster.add(mesh);
    }
    cluster.position.set(c.x, c.y, c.z);
    cluster.scale.setScalar(c.s);
    group.add(cluster);
  });

  return { group, cloudMat };
}
