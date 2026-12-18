import * as THREE from "three";
import type { CharizardBranch } from "@/lib/catalog";

export interface AccessoryBones {
  head?: THREE.Bone;
  spine?: THREE.Bone;
  rightArm?: THREE.Bone;
  rightForeArm?: THREE.Bone;
  rightHand?: THREE.Bone;
  leftArm?: THREE.Bone;
  leftForeArm?: THREE.Bone;
  leftHand?: THREE.Bone;
}

export interface BoneAnchor {
  obj: THREE.Object3D;
  bone: THREE.Bone;
  offset: THREE.Vector3;
  rotation: THREE.Euler;
}

export interface AnimatedPart {
  obj: THREE.Object3D;
  kind: "spinY" | "spinZ" | "bob" | "flap" | "pulse";
  speed: number;
  basePos?: THREE.Vector3;
  baseRotZ?: number;
  phase?: number;
}

export interface StageAccessoryContext {
  characterId: string;
  level: number;
  evolutionBranch?: CharizardBranch | null;
  silhouette: boolean;
  modelHeight: number;
  root: THREE.Group;
  modelRoot: THREE.Group;
  accessoryGroup: THREE.Group;
  bones: AccessoryBones;
  anchors: BoneAnchor[];
  animated: AnimatedPart[];
  cloneSource: (scene: THREE.Group) => THREE.Object3D;
  acquireGlb: (url: string) => Promise<THREE.Group>;
  computeBox: (obj: THREE.Object3D) => Promise<THREE.Box3>;
  disposed: () => boolean;
}

function makeGlowMat(color: string, opacity = 0.8, additive = true): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

function makeAuraRing(
  radius: number,
  tube: number,
  color: string,
  opacity = 0.82
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 10, 48),
    makeGlowMat(color, opacity, true)
  );
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function makeSolidMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(params);
}

function finalizeAccessoryTree(tree: THREE.Object3D, castShadow = false, allowHeadZone = false) {
  tree.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.receiveShadow = false;
      const isTransparent = Boolean((obj.material as THREE.Material)?.transparent);
      obj.castShadow = isTransparent ? false : castShadow;
      if (allowHeadZone) obj.userData.allowHeadZone = true;
    }
  });
}

function createProceduralSword(opts: {
  length: number;
  width: number;
  bladeColor: string;
  edgeGlow?: string;
  hiltColor: string;
  guardStyle: "katana" | "cleaver";
}): THREE.Group {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.02, 0.24, 8),
    makeSolidMat({ color: opts.hiltColor, roughness: 0.72 })
  );
  hilt.position.y = 0.1;
  g.add(hilt);

  const guard = new THREE.Mesh(
    opts.guardStyle === "katana"
      ? new THREE.CylinderGeometry(0.055, 0.055, 0.018, 12)
      : new THREE.BoxGeometry(opts.width * 1.9, 0.032, 0.05),
    makeSolidMat({ color: "#D97706", metalness: 0.65, roughness: 0.32 })
  );
  guard.position.y = 0.23;
  g.add(guard);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width, opts.length, 0.014),
    makeSolidMat({
      color: opts.bladeColor,
      metalness: 0.75,
      roughness: 0.28,
      emissive: opts.edgeGlow ?? "#000000",
      emissiveIntensity: opts.edgeGlow ? 0.32 : 0,
    })
  );
  blade.position.y = 0.24 + opts.length * 0.5;
  g.add(blade);

  finalizeAccessoryTree(g, true, true);
  return g;
}

function createDemonWing(scale: number, side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const mat = makeSolidMat({
    color: "#111218",
    emissive: "#7F1D1D",
    emissiveIntensity: 0.25,
    roughness: 0.45,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.075 * scale, (0.72 - i * 0.11) * scale, 5),
      mat
    );
    feather.position.set(side * (0.28 + i * 0.15) * scale, (0.22 - i * 0.12) * scale, -0.08);
    feather.rotation.z = side * -(0.95 + i * 0.22);
    g.add(feather);
  }
  const rib = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02 * scale, 0.028 * scale, 0.68 * scale, 6),
    mat
  );
  rib.position.set(side * 0.22 * scale, 0.18 * scale, -0.06);
  rib.rotation.z = side * -0.92;
  g.add(rib);
  finalizeAccessoryTree(g, false, false);
  return g;
}

function createCheckeredHaoriTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cell = 16;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#10B981" : "#111827";
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function addBoneOrFallback(
  ctx: StageAccessoryContext,
  obj: THREE.Object3D,
  bone: THREE.Bone | undefined,
  boneOffset: [number, number, number],
  boneRot: [number, number, number],
  fallbackPos: [number, number, number],
  fallbackRot: [number, number, number]
) {
  ctx.accessoryGroup.add(obj);
  if (bone) {
    ctx.anchors.push({
      obj,
      bone,
      offset: new THREE.Vector3(...boneOffset),
      rotation: new THREE.Euler(...boneRot),
    });
  } else {
    obj.position.set(...fallbackPos);
    obj.rotation.set(...fallbackRot);
  }
}

export function syncAccessoryAnchors(ctx: {
  root: THREE.Group;
  modelRoot: THREE.Group;
  anchors: BoneAnchor[];
  animated: AnimatedPart[];
  elapsedTime: number;
}) {
  if (ctx.anchors.length > 0) {
    ctx.root.updateMatrixWorld(true);
    const invRoot = _invRoot.copy(ctx.root.matrixWorld).invert();
    const rootQuatInv = _rootQuatInv.setFromRotationMatrix(invRoot);
    for (const a of ctx.anchors) {
      a.bone.updateWorldMatrix(true, false);
      _pos.setFromMatrixPosition(a.bone.matrixWorld).applyMatrix4(invRoot);
      a.bone.getWorldQuaternion(_boneQuat);
      _boneQuat.premultiply(rootQuatInv);
      _localRot.setFromEuler(a.rotation);
      _offsetVec.copy(a.offset).applyQuaternion(_boneQuat);
      a.obj.position.copy(_pos).add(_offsetVec);
      a.obj.quaternion.copy(_boneQuat).multiply(_localRot);
    }
  }
  const t = ctx.elapsedTime;
  for (const part of ctx.animated) {
    if (part.kind === "spinY") {
      part.obj.rotation.y = t * part.speed;
    } else if (part.kind === "spinZ") {
      part.obj.rotation.z = t * part.speed;
    } else if (part.kind === "bob" && part.basePos) {
      part.obj.position.y = part.basePos.y + Math.sin(t * part.speed + (part.phase ?? 0)) * 0.045;
    } else if (part.kind === "flap") {
      part.obj.rotation.y = Math.sin(t * part.speed + (part.phase ?? 0)) * 0.22;
    } else if (part.kind === "pulse") {
      const s = 1 + Math.sin(t * part.speed + (part.phase ?? 0)) * 0.06;
      part.obj.scale.setScalar(s);
    }
  }
}

const _invRoot = new THREE.Matrix4();
const _rootQuatInv = new THREE.Quaternion();
const _boneQuat = new THREE.Quaternion();
const _localRot = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _offsetVec = new THREE.Vector3();

export async function buildStageAccessories(ctx: StageAccessoryContext): Promise<void> {
  if (ctx.silhouette || ctx.disposed()) return;
  const { characterId, level, modelHeight, bones, accessoryGroup, animated } = ctx;
  const h = Math.max(1.0, modelHeight);

  if (characterId === "gojo") {
    if (level === 3) {
      // Lapse Blue (Thuật Thức: Thương) orbiting vortex cleanly beside right hand
      const blueVortex = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 20, 16),
        makeGlowMat("#38BDF8", 0.88, true)
      );
      const ringA = makeAuraRing(0.21, 0.018, "#7DD3FC", 0.88);
      ringA.rotation.x = Math.PI / 3;
      const ringB = makeAuraRing(0.27, 0.014, "#0284C7", 0.78);
      ringB.rotation.y = Math.PI / 3;
      blueVortex.add(core, ringA, ringB);
      finalizeAccessoryTree(blueVortex, false, false);
      blueVortex.position.set(0.56, h * 0.56, 0.22);
      accessoryGroup.add(blueVortex);
      animated.push({ obj: blueVortex, kind: "bob", speed: 2.4, basePos: blueVortex.position.clone() });
      animated.push({ obj: ringA, kind: "spinZ", speed: 4.5 });
      animated.push({ obj: ringB, kind: "spinY", speed: -3.2 });
    } else if (level === 4) {
      // Shinjuku: Dual Lapse Blue & Reversal Red spheres flanking sides
      const makeOrb = (col: string, ringCol: string) => {
        const g = new THREE.Group();
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), makeGlowMat(col, 0.9, true));
        const r = makeAuraRing(0.26, 0.018, ringCol, 0.86);
        r.rotation.x = Math.PI / 2.5;
        g.add(s, r);
        finalizeAccessoryTree(g, false, false);
        return { g, r };
      };
      const blue = makeOrb("#38BDF8", "#BAE6FD");
      const red = makeOrb("#EF4444", "#FCA5A5");
      blue.g.position.set(-0.62, h * 0.61, 0.18);
      red.g.position.set(0.62, h * 0.61, 0.18);
      accessoryGroup.add(blue.g, red.g);
      animated.push({ obj: blue.r, kind: "spinZ", speed: 4.2 });
      animated.push({ obj: red.r, kind: "spinZ", speed: -4.2 });
    } else if (level >= 5) {
      // Unlimited Void Domain Halo cleanly behind back
      const domain = new THREE.Group();
      const outer = makeAuraRing(1.04, 0.028, "#8B5CF6", 0.58);
      const inner = makeAuraRing(0.76, 0.02, "#38BDF8", 0.52);
      const voidRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.03, 10, 42),
        makeGlowMat("#1E1B4B", 0.85, false)
      );
      domain.add(outer, inner, voidRing);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.05, 0),
          makeGlowMat(i % 2 === 0 ? "#E879F9" : "#7DD3FC", 0.86, true)
        );
        star.position.set(Math.cos(ang) * 0.92, Math.sin(ang) * 0.92, -0.02);
        domain.add(star);
      }
      finalizeAccessoryTree(domain, false, false);
      domain.position.set(0, h * 0.56, -0.46);
      accessoryGroup.add(domain);
      animated.push({ obj: outer, kind: "spinZ", speed: 1.4 });
      animated.push({ obj: inner, kind: "spinZ", speed: -2.1 });
    }
    return;
  }

  if (characterId === "doraemon") {
    if (level === 1) {
      // Take-copter (chong chóng tre) cleanly on top of head
      const copter = new THREE.Group();
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.095, 0.045, 12),
        makeSolidMat({ color: "#F59E0B", roughness: 0.35, metalness: 0.15 })
      );
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8),
        makeSolidMat({ color: "#FACC15", roughness: 0.35 })
      );
      stem.position.y = 0.09;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.018, 0.068),
        makeSolidMat({ color: "#FDE047", roughness: 0.3 })
      );
      blade.position.y = 0.18;
      copter.add(cap, stem, blade);
      finalizeAccessoryTree(copter, true, true);
      copter.position.set(0, h + 0.01, 0);
      accessoryGroup.add(copter);
      animated.push({ obj: blade, kind: "spinY", speed: 18 });
    } else if (level === 2) {
      // Big/Small Light flashlight in right hand
      const tool = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.044, 0.24, 12),
        makeSolidMat({ color: "#EF4444", roughness: 0.38, metalness: 0.15 })
      );
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.054, 0.09, 14),
        makeSolidMat({ color: "#E2E8F0", roughness: 0.28, metalness: 0.55 })
      );
      nozzle.position.y = 0.14;
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.076, 0.076, 0.018, 14),
        makeSolidMat({ color: "#5EEAD4", emissive: "#2DD4BF", emissiveIntensity: 0.65, roughness: 0.2 })
      );
      lens.position.y = 0.185;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.52, 16, 1, true),
        makeGlowMat("#2DD4BF", 0.28, true)
      );
      beam.position.y = 0.45;
      beam.rotation.x = Math.PI;
      tool.add(body, nozzle, lens, beam);
      finalizeAccessoryTree(tool, true, true);
      addBoneOrFallback(
        ctx,
        tool,
        bones.rightHand,
        [0, 0.04, 0.06],
        [Math.PI / 2, 0, -0.2],
        [0.46, h * 0.52, 0.26],
        [Math.PI / 2, 0, -0.2]
      );
    } else if (level === 3) {
      // Real 3D Anywhere Door GLB behind Doraemon
      try {
        const doorScene = await ctx.acquireGlb("/models/characters/doraemon-door.glb");
        if (ctx.disposed()) return;
        const door = ctx.cloneSource(doorScene);
        const rawBox = await ctx.computeBox(door);
        if (ctx.disposed()) return;
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const normScale = rawSize.y > 0.0001 ? 1.82 / rawSize.y : 0.85;
        door.scale.setScalar(normScale);
        const finalBox = await ctx.computeBox(door);
        if (ctx.disposed()) return;
        const center = new THREE.Vector3();
        finalBox.getCenter(center);
        door.position.set(-1.28 - center.x, -finalBox.min.y, -0.82 - center.z);
        door.rotation.set(0, 0.35, 0);
        finalizeAccessoryTree(door, true, false);
        accessoryGroup.add(door);
      } catch {
        // ignore optional door load error
      }
    } else if (level === 4) {
      // Air Cannon barrel sleeve on right arm/hand
      const cannon = new THREE.Group();
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.092, 0.36, 16),
        makeSolidMat({ color: "#F8FAFC", roughness: 0.32, metalness: 0.25 })
      );
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.045, 16),
        makeSolidMat({ color: "#0284C7", roughness: 0.35 })
      );
      band.position.y = 0.09;
      const muzzleRing = makeAuraRing(0.11, 0.018, "#38BDF8", 0.86);
      muzzleRing.rotation.x = Math.PI / 2;
      muzzleRing.position.y = 0.185;
      cannon.add(barrel, band, muzzleRing);
      finalizeAccessoryTree(cannon, true, true);
      addBoneOrFallback(
        ctx,
        cannon,
        bones.rightHand ?? bones.rightForeArm,
        [0, 0.04, 0.06],
        [Math.PI / 2, 0, -0.15],
        [0.44, h * 0.52, 0.26],
        [Math.PI / 2, 0, -0.15]
      );
    } else {
      // Lv5 Future Gadget Gold Ring rotating behind Doraemon
      const gadgetRing = new THREE.Group();
      const ring = makeAuraRing(0.86, 0.032, "#FACC15", 0.84);
      const inner = makeAuraRing(0.68, 0.018, "#38BDF8", 0.68);
      gadgetRing.add(ring, inner);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055, 0),
          makeSolidMat({ color: "#FDE047", emissive: "#F59E0B", emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.25 })
        );
        orb.position.set(Math.cos(ang) * 0.86, Math.sin(ang) * 0.86, 0);
        gadgetRing.add(orb);
      }
      finalizeAccessoryTree(gadgetRing, false, false);
      gadgetRing.position.set(0, h * 0.56, -0.36);
      accessoryGroup.add(gadgetRing);
      animated.push({ obj: gadgetRing, kind: "spinZ", speed: 1.5 });
    }
    return;
  }

  if (characterId === "asta") {
    if (level === 1) {
      try {
        const swordScene = await ctx.acquireGlb("/models/characters/asta-demon-slayer.glb");
        if (ctx.disposed()) return;
        const sword = ctx.cloneSource(swordScene);
        sword.scale.setScalar(0.82);
        finalizeAccessoryTree(sword, true, true);
        addBoneOrFallback(
          ctx,
          sword,
          bones.rightHand,
          [0.02, 0.04, 0.06],
          [0.45, 0, -0.35],
          [0.44, h * 0.5, 0.24],
          [0.35, 0, -0.45]
        );
      } catch {
        // ignore optional sword load failure
      }
      return;
    }

    // Devil Horns on Head bone (1 at Lv2-3, 2 at Lv4, 4 at Lv5)
    const hornCount = level >= 5 ? 4 : level >= 4 ? 2 : 1;
    const hornMat = makeSolidMat({
      color: "#111218",
      emissive: "#991B1B",
      emissiveIntensity: 0.22,
      roughness: 0.35,
      metalness: 0.25,
    });
    const hornCluster = new THREE.Group();
    for (let i = 0; i < hornCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const tier = Math.floor(i / 2);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.21 - tier * 0.04, 7), hornMat);
      horn.position.set(
        hornCount === 1 ? 0.09 : side * (0.09 + tier * 0.06),
        0.18 + tier * 0.04,
        0.03 - tier * 0.04
      );
      horn.rotation.set(0.32, 0, (hornCount === 1 ? 1 : side) * -0.42);
      hornCluster.add(horn);
    }
    finalizeAccessoryTree(hornCluster, false, true);
    addBoneOrFallback(
      ctx,
      hornCluster,
      bones.head,
      [0, 0.04, 0],
      [0, 0, 0],
      [0, h * 0.86, 0],
      [0, 0, 0]
    );

    // Demon Wings behind shoulders (1 wing Lv2-3, 2 wings Lv4, 4 wings Lv5)
    const wingsGroup = new THREE.Group();
    if (level <= 3) {
      const w = createDemonWing(0.95, 1);
      w.position.set(0.12, 0.04, -0.18);
      wingsGroup.add(w);
      animated.push({ obj: w, kind: "flap", speed: 3.1 });
    } else {
      const pairs = level >= 5 ? 2 : 1;
      for (let p = 0; p < pairs; p++) {
        for (const side of [1, -1] as const) {
          const w = createDemonWing(1.05 - p * 0.22, side);
          w.position.set(side * 0.12, 0.06 - p * 0.24, -0.18 - p * 0.04);
          w.rotation.z = side * (p === 0 ? 0.16 : -0.2);
          wingsGroup.add(w);
          animated.push({ obj: w, kind: "flap", speed: 3.5 + p * 0.7, phase: p * 0.8 });
        }
      }
    }
    wingsGroup.position.set(0, h * 0.64, -0.26);
    accessoryGroup.add(wingsGroup);

    // Lv3+: Black Divider extended Anti-Magic edge + 5-Leaf Grimoire
    if (level >= 3) {
      const divider = new THREE.Group();
      const coreBlade = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 1.35, 0.03),
        makeSolidMat({
          color: "#18181B",
          emissive: "#B91C1C",
          emissiveIntensity: 0.42,
          roughness: 0.35,
          metalness: 0.4,
        })
      );
      coreBlade.position.y = 0.72;
      const edgeGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 1.4, 0.02),
        makeGlowMat("#EF4444", 0.45, true)
      );
      edgeGlow.position.y = 0.72;
      divider.add(coreBlade, edgeGlow);
      finalizeAccessoryTree(divider, false, true);
      addBoneOrFallback(
        ctx,
        divider,
        bones.rightHand,
        [0.02, 0.05, 0.08],
        [0.55, 0, -0.28],
        [0.42, h * 0.48, 0.32],
        [0.55, 0, -0.28]
      );

      let grimoire: THREE.Object3D;
      try {
        const grimScene = await ctx.acquireGlb("/models/characters/asta-grimoire.glb");
        if (ctx.disposed()) return;
        const clonedGrim = ctx.cloneSource(grimScene);
        const box = await ctx.computeBox(clonedGrim);
        const size = new THREE.Vector3();
        box.getSize(size);
        if (size.lengthSq() > 1e-4) {
          clonedGrim.scale.setScalar(0.32 / Math.max(size.x, size.y, size.z));
          grimoire = clonedGrim;
        } else {
          throw new Error("empty grimoire");
        }
      } catch {
        grimoire = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.3, 0.055),
          makeSolidMat({
            color: "#18181B",
            emissive: "#DC2626",
            emissiveIntensity: 0.4,
            roughness: 0.55,
          })
        );
      }
      finalizeAccessoryTree(grimoire, true, false);
      grimoire.position.set(-0.66, h * 0.56, 0.1);
      grimoire.rotation.set(0.35, 0.45, 0.15);
      accessoryGroup.add(grimoire);
      animated.push({ obj: grimoire, kind: "bob", speed: 2.3, basePos: grimoire.position.clone() });
    }

    if (level >= 5) {
      const starHalo = makeAuraRing(0.82, 0.022, "#DC2626", 0.62);
      starHalo.position.set(0, h * 0.64, -0.38);
      accessoryGroup.add(starHalo);
      animated.push({ obj: starHalo, kind: "spinZ", speed: 1.6 });
    }
    return;
  }

  if (characterId === "tanjiro") {
    // Nichirin Katana (Black Lv1-3, Crimson Red Lv4-5)
    const nichirin = createProceduralSword({
      length: 1.12,
      width: 0.038,
      bladeColor: level >= 4 ? "#991B1B" : "#111827",
      edgeGlow: level >= 4 ? "#EF4444" : level >= 3 ? "#F97316" : level >= 2 ? "#38BDF8" : undefined,
      hiltColor: "#0F172A",
      guardStyle: "katana",
    });
    addBoneOrFallback(
      ctx,
      nichirin,
      bones.rightHand,
      [0.01, 0.03, 0.04],
      [0.62, 0, -0.22],
      [0.42, h * 0.48, 0.28],
      [0.55, 0, -0.24]
    );

    if (level === 1) {
      // Sculpted checkered green-black Haori coat behind shoulders/back
      const haoriTex = createCheckeredHaoriTexture();
      const haoriMat = makeSolidMat({
        color: haoriTex ? "#FFFFFF" : "#10B981",
        map: haoriTex,
        roughness: 0.8,
        side: THREE.DoubleSide,
      });
      const cape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.36, 0.78, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        haoriMat
      );
      cape.position.set(0, -0.18, -0.05);
      finalizeAccessoryTree(cape, true, false);
      addBoneOrFallback(
        ctx,
        cape,
        bones.spine,
        [0, 0.08, 0],
        [0, 0, 0],
        [0, h * 0.56, -0.05],
        [0, 0, 0]
      );
    }

    if (level === 2) {
      // Water Dragon (Rồng nước) 3D crescent wave behind shoulders/sword
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = -Math.PI * 0.85 + (i / 24) * Math.PI * 1.7;
        pts.push(
          new THREE.Vector3(
            Math.sin(a) * 0.72,
            h * 0.54 + Math.cos(a) * 0.44,
            -0.34 - Math.sin(a * 2) * 0.08
          )
        );
      }
      const waterArc = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.048, 8, false),
        makeGlowMat("#38BDF8", 0.76, true)
      );
      finalizeAccessoryTree(waterArc, false, false);
      accessoryGroup.add(waterArc);
      animated.push({ obj: waterArc, kind: "bob", speed: 2.1, basePos: waterArc.position.clone() });
    } else if (level >= 3) {
      // Hinokami Kagura solar fire arc cleanly behind back
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 22; i++) {
        const a = -Math.PI * 0.88 + (i / 22) * Math.PI * 1.76;
        pts.push(
          new THREE.Vector3(
            Math.sin(a) * 0.76,
            h * 0.56 + Math.cos(a) * 0.46,
            -0.36 - Math.sin(a * 2) * 0.07
          )
        );
      }
      const fireArc = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.046, 8, false),
        makeGlowMat(level >= 4 ? "#EF4444" : "#F97316", 0.78, true)
      );
      finalizeAccessoryTree(fireArc, false, false);
      accessoryGroup.add(fireArc);
      animated.push({ obj: fireArc, kind: "bob", speed: 2.4, basePos: fireArc.position.clone() });
    }

    if (level >= 4) {
      // Demon Slayer Forehead Mark anchored to Head bone
      const mark = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.012, 6, 12, Math.PI * 1.35),
        makeSolidMat({
          color: "#991B1B",
          emissive: "#EF4444",
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      finalizeAccessoryTree(mark, false, true);
      addBoneOrFallback(
        ctx,
        mark,
        bones.head,
        [-0.045, 0.095, 0.11],
        [0, 0, 0.4],
        [-0.05, h * 0.89, 0.12],
        [0, 0, 0.4]
      );
    }

    if (level >= 5) {
      // Radiant Sun Ring (Vòng mặt trời) behind back
      const sunGroup = new THREE.Group();
      const sunRing = makeAuraRing(0.88, 0.032, "#F59E0B", 0.82);
      const innerFlare = makeAuraRing(0.68, 0.018, "#EF4444", 0.72);
      sunGroup.add(sunRing, innerFlare);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(
          new THREE.ConeGeometry(0.05, 0.22, 5),
          makeGlowMat("#FACC15", 0.78, true)
        );
        ray.position.set(Math.cos(ang) * 0.96, Math.sin(ang) * 0.96, 0);
        ray.rotation.z = ang - Math.PI / 2;
        sunGroup.add(ray);
      }
      finalizeAccessoryTree(sunGroup, false, false);
      sunGroup.position.set(0, h * 0.62, -0.36);
      accessoryGroup.add(sunGroup);
      animated.push({ obj: sunGroup, kind: "spinZ", speed: 1.2 });
    }
    return;
  }

  if (characterId === "luffy") {
    if (level === 2) {
      // Gear 2 rising pink steam puffs behind shoulders
      const steamGroup = new THREE.Group();
      const steamMat = makeGlowMat("#F472B6", 0.48, false);
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), steamMat);
        puff.position.set(side * (0.28 + (i % 3) * 0.09), h * 0.56 + Math.floor(i / 2) * 0.14, -0.22);
        steamGroup.add(puff);
        animated.push({ obj: puff, kind: "bob", speed: 2.5, basePos: puff.position.clone(), phase: i * 0.9 });
      }
      finalizeAccessoryTree(steamGroup, false, false);
      accessoryGroup.add(steamGroup);
    } else if (level === 3) {
      // Gear 3 Giant Inflated Armament Fist on right hand
      const giantFist = new THREE.Group();
      const fistSphere = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 1),
        makeSolidMat({ color: "#1E1B24", roughness: 0.32, metalness: 0.45, emissive: "#7F1D1D", emissiveIntensity: 0.18 })
      );
      const cuff = makeAuraRing(0.2, 0.024, "#F43F5E", 0.65);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.14;
      giantFist.add(fistSphere, cuff);
      finalizeAccessoryTree(giantFist, true, true);
      addBoneOrFallback(
        ctx,
        giantFist,
        bones.rightHand,
        [0, 0.06, 0.04],
        [0, 0, 0],
        [0.48, h * 0.48, 0.24],
        [0, 0, 0]
      );
    } else if (level === 4) {
      // Gear 4 Haki Armament Gauntlets + Haki smoke collar behind shoulders
      const makeCuff = () => {
        const g = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.072, 0.22, 12),
          makeSolidMat({ color: "#14141A", emissive: "#991B1B", emissiveIntensity: 0.28, metalness: 0.5, roughness: 0.3 })
        );
        finalizeAccessoryTree(g, true, true);
        return g;
      };
      addBoneOrFallback(ctx, makeCuff(), bones.rightForeArm, [0, 0.05, 0], [0, 0, 0], [0.46, h * 0.52, 0.12], [0, 0, 0]);
      addBoneOrFallback(ctx, makeCuff(), bones.leftForeArm, [0, 0.05, 0], [0, 0, 0], [-0.46, h * 0.52, 0.12], [0, 0, 0]);
      const hakiRing = makeAuraRing(0.72, 0.035, "#DC2626", 0.65);
      hakiRing.position.set(0, h * 0.68, -0.26);
      accessoryGroup.add(hakiRing);
      animated.push({ obj: hakiRing, kind: "pulse", speed: 2.2 });
    } else if (level === 5) {
      // Gear 5 Nika white cloud hagoromo scarf looping cleanly behind shoulders
      const cloudMat = makeSolidMat({
        color: "#F8FAFC",
        emissive: "#CBD5E1",
        emissiveIntensity: 0.2,
        roughness: 0.72,
      });
      const scarf = new THREE.Group();
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI * 1.25 - Math.PI * 0.625;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 1), cloudMat);
        puff.position.set(
          Math.sin(a) * 0.48,
          h * 0.68 + Math.cos(a * 2) * 0.11,
          -0.2 - Math.cos(a) * 0.18
        );
        scarf.add(puff);
      }
      finalizeAccessoryTree(scarf, true, false);
      accessoryGroup.add(scarf);
      animated.push({ obj: scarf, kind: "bob", speed: 2.1, basePos: scarf.position.clone() });
    }
    return;
  }

  if (characterId === "ichigo") {
    if (level === 1) {
      try {
        const swordScene = await ctx.acquireGlb("/models/characters/zangetsu-hd.glb");
        if (ctx.disposed()) return;
        const sword = ctx.cloneSource(swordScene);
        sword.scale.setScalar(0.55);
        finalizeAccessoryTree(sword, true, true);
        addBoneOrFallback(
          ctx,
          sword,
          bones.rightHand,
          [0, 0.05, 0],
          [0.2, 0, -0.35],
          [0.45, h * 0.52, 0.22],
          [0.2, 0, -0.35]
        );
      } catch {
        // ignore optional weapon load failure
      }
    } else if (level === 2) {
      const bankaiAura = makeAuraRing(0.74, 0.022, "#DC2626", 0.68);
      bankaiAura.position.set(0, h * 0.56, -0.36);
      accessoryGroup.add(bankaiAura);
      animated.push({ obj: bankaiAura, kind: "spinZ", speed: 1.8 });
    } else if (level === 3) {
      const reiatsu = makeAuraRing(0.78, 0.026, "#EF4444", 0.76);
      reiatsu.position.set(0, h * 0.58, -0.36);
      accessoryGroup.add(reiatsu);
      animated.push({ obj: reiatsu, kind: "spinZ", speed: 2.2 });
    } else if (level === 4) {
      const mugetsuRing = makeAuraRing(0.8, 0.026, "#7C3AED", 0.74);
      mugetsuRing.position.set(0, h * 0.58, -0.36);
      const innerRing = makeAuraRing(0.62, 0.018, "#DC2626", 0.68);
      innerRing.position.set(0, h * 0.58, -0.36);
      accessoryGroup.add(mugetsuRing, innerRing);
      animated.push({ obj: mugetsuRing, kind: "spinZ", speed: 1.6 });
      animated.push({ obj: innerRing, kind: "spinZ", speed: -2.4 });
    } else {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.32, 8),
        makeSolidMat({ color: "#F8FAFC", emissive: "#E2E8F0", emissiveIntensity: 0.25, roughness: 0.35 })
      );
      finalizeAccessoryTree(horn, true, true);
      addBoneOrFallback(ctx, horn, bones.head, [-0.075, 0.14, 0.05], [0.4, 0, -0.42], [-0.12, h * 0.94, 0.06], [0.4, 0, -0.42]);
      const mainBlade = createProceduralSword({
        length: 1.32,
        width: 0.088,
        bladeColor: "#111827",
        edgeGlow: "#FACC15",
        hiltColor: "#F8FAFC",
        guardStyle: "cleaver",
      });
      addBoneOrFallback(ctx, mainBlade, bones.leftHand ?? bones.rightHand, [0, 0.04, 0.04], [0.5, 0, 0.3], [-0.46, h * 0.5, 0.26], [0.5, 0, 0.3]);
      const sunHalo = makeAuraRing(0.84, 0.022, "#FACC15", 0.72);
      sunHalo.position.set(0, h * 0.58, -0.38);
      accessoryGroup.add(sunHalo);
      animated.push({ obj: sunHalo, kind: "spinZ", speed: 1.5 });
    }
    return;
  }

  if (characterId === "naruto") {
    if (level === 2) {
      const rasengan = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 18, 14),
        makeGlowMat("#38BDF8", 0.85, true)
      );
      finalizeAccessoryTree(rasengan, false, true);
      addBoneOrFallback(ctx, rasengan, bones.rightHand, [0, 0.06, 0.06], [0, 0, 0], [0.45, h * 0.52, 0.24], [0, 0, 0]);
      animated.push({ obj: rasengan, kind: "pulse", speed: 4.0 });
    } else if (level >= 3) {
      const color = level === 5 ? "#F97316" : level === 4 ? "#FACC15" : "#FB923C";
      const chakraRing = makeAuraRing(0.76, 0.024, color, 0.72);
      chakraRing.position.set(0, h * 0.58, -0.34);
      accessoryGroup.add(chakraRing);
      animated.push({ obj: chakraRing, kind: "spinZ", speed: 1.8 });
    }
    return;
  }

  if (characterId === "goku") {
    const colors = ["#FACC15", "#FDE047", "#EF4444", "#38BDF8", "#E2E8F0"];
    const col = colors[Math.max(0, Math.min(4, level - 1))];
    const kiRing = makeAuraRing(0.78, 0.024, col, 0.72);
    kiRing.position.set(0, h * 0.54, -0.36);
    accessoryGroup.add(kiRing);
    animated.push({ obj: kiRing, kind: "spinZ", speed: 1.6 + level * 0.25 });
    return;
  }

  if (characterId === "pikachu") {
    if (level >= 5) {
      // Gigantamax 3 red storm cloud rings cleanly encircling towering tail
      const cloudMat = makeGlowMat("#EF4444", 0.58, false);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36 - i * 0.05, 0.038, 8, 28), cloudMat);
        ring.rotation.x = Math.PI / 2.15;
        ring.position.set(0, h * 0.96 + i * 0.13, -0.64);
        accessoryGroup.add(ring);
        animated.push({ obj: ring, kind: "spinZ", speed: (i % 2 === 0 ? 1 : -1) * 1.4 });
      }
    } else {
      const spark = makeAuraRing(0.42, 0.015, level === 4 ? "#38BDF8" : "#FACC15", 0.65);
      spark.position.set(0, h * 0.45, -0.3);
      accessoryGroup.add(spark);
      animated.push({ obj: spark, kind: "spinZ", speed: 2.4 });
    }
    return;
  }

  if (characterId === "charizard") {
    const branch = ctx.evolutionBranch;
    const col =
      level >= 5 && branch === "mega-x"
        ? "#38BDF8"
        : level >= 5 && branch === "gigantamax"
          ? "#EF4444"
          : "#F97316";
    const flameRing = makeAuraRing(0.56, 0.02, col, 0.68);
    flameRing.position.set(0, h * 0.48, -0.52);
    accessoryGroup.add(flameRing);
    animated.push({ obj: flameRing, kind: "spinZ", speed: 1.8 });
    return;
  }

  if (characterId === "leafboy") {
    if (level >= 3) {
      try {
        const flowerScene = await ctx.acquireGlb("/models/characters/flower-prop.glb");
        if (ctx.disposed()) return;
        const flower = ctx.cloneSource(flowerScene);
        flower.scale.setScalar(0.32);
        finalizeAccessoryTree(flower, true, true);
        addBoneOrFallback(
          ctx,
          flower,
          bones.rightHand,
          [0, 0.04, 0.04],
          [0.25, 0, -0.25],
          [0.36, h * 0.5, 0.2],
          [0.25, 0, -0.25]
        );
      } catch {
        // ignore optional prop load failure
      }
    }
    if (level === 2) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 12),
        makeGlowMat("#34D399", 0.78, true)
      );
      finalizeAccessoryTree(orb, false, true);
      addBoneOrFallback(ctx, orb, bones.rightHand, [0, 0.08, 0.06], [0, 0, 0], [0.36, h * 0.54, 0.22], [0, 0, 0]);
      animated.push({ obj: orb, kind: "pulse", speed: 3.0 });
    } else if (level >= 3) {
      const ringCol = level >= 5 ? "#FACC15" : level === 4 ? "#38BDF8" : "#10B981";
      const ring = makeAuraRing(0.68, 0.024, ringCol, 0.74);
      ring.position.set(0, h * 0.58, -0.34);
      accessoryGroup.add(ring);
      animated.push({ obj: ring, kind: "spinZ", speed: 1.5 });
      if (level >= 4) {
        const inner = makeAuraRing(0.48, 0.016, "#34D399", 0.72);
        inner.position.set(0, h * 0.58, -0.34);
        accessoryGroup.add(inner);
        animated.push({ obj: inner, kind: "spinZ", speed: -2.2 });
      }
    }
    return;
  }

  if (characterId === "elemental-fox") {
    const colors = ["#F97316", "#10B981", "#38BDF8", "#A855F7", "#FACC15"];
    const col = colors[Math.max(0, Math.min(4, level - 1))];
    const halo = makeAuraRing(0.46 + level * 0.05, 0.02, col, 0.75);
    halo.position.set(0, h * 0.52, -0.48);
    accessoryGroup.add(halo);
    animated.push({ obj: halo, kind: "spinZ", speed: 1.7 });
    if (level >= 3) {
      for (let i = 0; i < Math.min(4, level); i++) {
        const ang = (i / Math.min(4, level)) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055, 0),
          makeGlowMat(col, 0.85, true)
        );
        shard.position.set(Math.cos(ang) * 0.52, h * 0.52 + Math.sin(ang) * 0.32, -0.44);
        finalizeAccessoryTree(shard, false, false);
        accessoryGroup.add(shard);
        animated.push({ obj: shard, kind: "bob", speed: 2.2, basePos: shard.position.clone(), phase: i * 1.1 });
      }
    }
    return;
  }

  // 10 Pokémon Companion Stage Accessories (Lv1..5, zero face occlusion)
  if (characterId === "venusaur") {
    const col = level >= 5 ? "#EF4444" : level === 4 ? "#F43F5E" : "#10B981";
    const ring = makeAuraRing(0.55 + level * 0.08, 0.022, col, 0.72);
    ring.position.set(0, h * 0.58, -0.68);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.4 });
    if (level >= 5) {
      const cloudMat = makeGlowMat("#EF4444", 0.54, false);
      for (let i = 0; i < 3; i++) {
        const cr = new THREE.Mesh(new THREE.TorusGeometry(0.52 - i * 0.07, 0.04, 8, 28), cloudMat);
        cr.rotation.x = Math.PI / 2.2;
        cr.position.set(0, h * 1.06 + i * 0.14, -0.2);
        accessoryGroup.add(cr);
        animated.push({ obj: cr, kind: "spinZ", speed: (i % 2 === 0 ? 1 : -1) * 1.3 });
      }
    }
    return;
  }

  if (characterId === "blastoise") {
    const col = level >= 5 ? "#EF4444" : level >= 3 ? "#38BDF8" : "#7DD3FC";
    const ring = makeAuraRing(0.52 + level * 0.08, 0.022, col, 0.74);
    ring.position.set(0, h * 0.52, -0.58);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.7 });
    if (level >= 5) {
      const cloudMat = makeGlowMat("#EF4444", 0.54, false);
      for (let i = 0; i < 3; i++) {
        const cr = new THREE.Mesh(new THREE.TorusGeometry(0.46 - i * 0.06, 0.038, 8, 28), cloudMat);
        cr.rotation.x = Math.PI / 2.2;
        cr.position.set(0, h * 1.08 + i * 0.14, -0.18);
        accessoryGroup.add(cr);
        animated.push({ obj: cr, kind: "spinZ", speed: (i % 2 === 0 ? 1 : -1) * 1.5 });
      }
    }
    return;
  }

  if (characterId === "eevee") {
    const colors = ["#F59E0B", "#38BDF8", "#A855F7", "#FACC15", "#F472B6"];
    const col = colors[Math.max(0, Math.min(4, level - 1))];
    const ring = makeAuraRing(0.48 + level * 0.04, 0.018, col, 0.74);
    ring.position.set(0, h * 0.5, -0.44);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.8 });
    return;
  }

  if (characterId === "mewtwo") {
    const col = level === 2 ? "#F97316" : level === 3 ? "#38BDF8" : level === 4 ? "#60A5FA" : "#C084FC";
    const halo = makeAuraRing(0.76, 0.024, col, 0.74);
    halo.position.set(0, h * 0.58, -0.42);
    accessoryGroup.add(halo);
    animated.push({ obj: halo, kind: "spinZ", speed: 1.8 });
    const psiOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), makeGlowMat(col, 0.85, true));
    finalizeAccessoryTree(psiOrb, false, true);
    addBoneOrFallback(ctx, psiOrb, bones.rightHand, [0, 0.05, 0.06], [0, 0, 0], [0.46, h * 0.52, 0.2], [0, 0, 0]);
    animated.push({ obj: psiOrb, kind: "pulse", speed: 3.4 });
    return;
  }

  if (characterId === "greninja") {
    const col = level >= 4 ? "#38BDF8" : "#60A5FA";
    const ring = makeAuraRing(0.5 + level * 0.05, 0.02, col, 0.72);
    ring.position.set(0, h * 0.54, -0.44);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 2.2 });
    if (level >= 3) {
      // Spinning 3D Water Shuriken cleanly behind shoulders
      const shuriken = new THREE.Group();
      const shurikenMat = makeGlowMat("#38BDF8", 0.82, true);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 4), shurikenMat);
        const a = (i / 4) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
        blade.rotation.z = a - Math.PI / 2;
        shuriken.add(blade);
      }
      const core = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 8, 24), shurikenMat);
      shuriken.add(core);
      finalizeAccessoryTree(shuriken, false, false);
      shuriken.position.set(0, h * 0.62, -0.42);
      shuriken.scale.setScalar(level >= 4 ? 1.25 : 0.85);
      accessoryGroup.add(shuriken);
      animated.push({ obj: shuriken, kind: "spinZ", speed: 6.5 });
    }
    return;
  }

  if (characterId === "gardevoir") {
    const col = level >= 5 ? "#38BDF8" : level >= 4 ? "#F472B6" : "#34D399";
    const ring = makeAuraRing(0.68, 0.02, col, 0.74);
    ring.position.set(0, h * 0.58, -0.38);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.5 });
    if (level >= 3) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), makeGlowMat(col, 0.82, true));
        gem.position.set(Math.cos(a) * 0.62, h * 0.58 + Math.sin(a) * 0.34, -0.36);
        finalizeAccessoryTree(gem, false, false);
        accessoryGroup.add(gem);
        animated.push({ obj: gem, kind: "bob", speed: 2.3, basePos: gem.position.clone(), phase: i * 1.2 });
      }
    }
    return;
  }

  if (characterId === "blaziken") {
    const col = level >= 5 ? "#FACC15" : "#F97316";
    const ring = makeAuraRing(0.66, 0.022, col, 0.76);
    ring.position.set(0, h * 0.56, -0.38);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 2.1 });
    if (level >= 3) {
      const makeWrist = () => {
        const r = makeAuraRing(0.085, 0.014, "#FB923C", 0.86);
        r.rotation.x = Math.PI / 2;
        return r;
      };
      addBoneOrFallback(ctx, makeWrist(), bones.rightHand, [0, 0.02, 0], [0, 0, 0], [0.46, h * 0.52, 0.14], [0, 0, 0]);
      addBoneOrFallback(ctx, makeWrist(), bones.leftHand, [0, 0.02, 0], [0, 0, 0], [-0.46, h * 0.52, 0.14], [0, 0, 0]);
    }
    return;
  }

  if (characterId === "swampert") {
    const col = level >= 5 ? "#A855F7" : "#0EA5E9";
    const ring = makeAuraRing(0.64 + level * 0.04, 0.022, col, 0.74);
    ring.position.set(0, h * 0.52, -0.46);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.6 });
    return;
  }

  if (characterId === "metagross") {
    const col = level === 4 ? "#FACC15" : "#38BDF8";
    const gyroA = makeAuraRing(0.66, 0.02, col, 0.76);
    gyroA.position.set(0, h * 0.54, -0.46);
    accessoryGroup.add(gyroA);
    animated.push({ obj: gyroA, kind: "spinZ", speed: 2.0 });
    if (level >= 3) {
      const gyroB = makeAuraRing(0.52, 0.015, "#BAE6FD", 0.68);
      gyroB.position.set(0, h * 0.54, -0.48);
      accessoryGroup.add(gyroB);
      animated.push({ obj: gyroB, kind: "spinZ", speed: -2.6 });
    }
    return;
  }

  if (characterId === "ninetales") {
    const col = level === 2 || level === 5 ? "#7DD3FC" : level === 4 ? "#C084FC" : "#F59E0B";
    const ring = makeAuraRing(0.58 + level * 0.05, 0.02, col, 0.76);
    ring.position.set(0, h * 0.56, -0.58);
    accessoryGroup.add(ring);
    animated.push({ obj: ring, kind: "spinZ", speed: 1.5 });
  }
}
