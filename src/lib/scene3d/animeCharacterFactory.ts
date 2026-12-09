import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { CharizardBranch } from "@/lib/catalog";

export type CharacterPoseMode = "idle" | "charge" | "finisher";

export interface AnimeCharacterRig {
  root: THREE.Group;
  modelRoot: THREE.Group;
  auraGroup: THREE.Group;
  setPoseMode: (mode: CharacterPoseMode) => void;
  update: (elapsedTime: number, dt: number) => void;
  dispose: () => void;
}

interface RigJoints {
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailGroup?: THREE.Group;
  wingLeft?: THREE.Group;
  wingRight?: THREE.Group;
  propSpinners: THREE.Object3D[];
  auraRings: THREE.Object3D[];
  flameMeshes: THREE.Object3D[];
  orbitOrbs: Array<{ mesh: THREE.Object3D; radius: number; speed: number; offset: number; y: number }>;
}

const optionalGlbLoader = new GLTFLoader();

function mat(
  color: string,
  options?: {
    emissive?: string;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options?.roughness ?? 0.55,
    metalness: options?.metalness ?? 0.08,
    emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    side: options?.side ?? THREE.FrontSide,
  });
}

function addHumanoidBase(
  bodyGroup: THREE.Group,
  opts: {
    skinColor: string;
    torsoColor: string;
    pantsColor: string;
    bootsColor: string;
    beltColor?: string;
    bulk?: number;
    emissiveAura?: string;
  }
): RigJoints {
  const bulk = opts.bulk ?? 1;
  const skinMat = mat(opts.skinColor, { roughness: 0.6 });
  const torsoMat = mat(opts.torsoColor, {
    emissive: opts.emissiveAura,
    emissiveIntensity: opts.emissiveAura ? 0.14 : 0,
  });
  const pantsMat = mat(opts.pantsColor);
  const bootMat = mat(opts.bootsColor, { roughness: 0.45 });

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * bulk, 0.2 * bulk, 0.62, 12),
    torsoMat
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  bodyGroup.add(torso);

  if (opts.beltColor) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.215 * bulk, 0.215 * bulk, 0.1, 12),
      mat(opts.beltColor)
    );
    belt.position.y = 0.82;
    bodyGroup.add(belt);
  }

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Expressive 3D eyes
  const eyeMat = mat("#0F172A", { roughness: 0.2 });
  for (const sx of [-0.075, 0.075]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eye.position.set(sx, 0.02, 0.185);
    eye.scale.set(1, 1.2, 0.6);
    headGroup.add(eye);
  }
  bodyGroup.add(headGroup);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (0.28 * bulk), 1.32, 0);
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * bulk, 0.058 * bulk, 0.46, 10),
      skinMat
    );
    upper.position.y = -0.2;
    upper.castShadow = true;
    arm.add(upper);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.072 * bulk, 10, 10), skinMat);
    fist.position.y = -0.45;
    fist.castShadow = true;
    arm.add(fist);
    bodyGroup.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115 * bulk, 0.76, 0);
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085 * bulk, 0.072 * bulk, 0.48, 10),
      pantsMat
    );
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    leg.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14 * bulk, 0.24, 0.22 * bulk), bootMat);
    boot.position.set(0, -0.62, 0.03);
    boot.castShadow = true;
    leg.add(boot);
    bodyGroup.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    propSpinners: [],
    auraRings: [],
    flameMeshes: [],
    orbitOrbs: [],
  };
}

function addSpikyHair(
  headGroup: THREE.Group,
  color: string,
  emissive: string | undefined,
  spikeCount: number,
  longCascade = false
) {
  const hairMat = mat(color, {
    emissive,
    emissiveIntensity: emissive ? 0.55 : 0.05,
    roughness: 0.35,
  });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  cap.position.y = 0.02;
  headGroup.add(cap);

  for (let i = 0; i < spikeCount; i++) {
    const ang = (i / spikeCount) * Math.PI * 2;
    const h = 0.22 + (i % 3) * 0.08;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075, h, 6), hairMat);
    cone.position.set(Math.cos(ang) * 0.13, 0.22, Math.sin(ang) * 0.12 - 0.03);
    cone.rotation.z = -Math.cos(ang) * 0.65;
    cone.rotation.x = Math.sin(ang) * 0.55 - 0.2;
    headGroup.add(cone);
  }

  if (longCascade) {
    for (let i = 0; i < 5; i++) {
      const mane = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.72, 6), hairMat);
      mane.position.set((i - 2) * 0.08, -0.18, -0.2);
      mane.rotation.x = 2.85;
      mane.rotation.z = (i - 2) * 0.12;
      headGroup.add(mane);
    }
  }
}

function addAuraRings(
  auraGroup: THREE.Group,
  joints: RigJoints,
  color: string,
  ringCount: number,
  orbCount = 0
) {
  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < ringCount; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.16, 0.025, 8, 36), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14 + i * 0.34;
    auraGroup.add(ring);
    joints.auraRings.push(ring);
  }

  const orbMat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < orbCount; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), orbMat);
    auraGroup.add(orb);
    joints.orbitOrbs.push({
      mesh: orb,
      radius: 0.68 + (i % 2) * 0.18,
      speed: 2.2 + (i % 3) * 0.6,
      offset: (i / Math.max(1, orbCount)) * Math.PI * 2,
      y: 0.5 + (i % 3) * 0.42,
    });
  }
}

function buildGoku(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const giColor = level >= 3 ? "#EA580C" : "#F97316";
  const joints = addHumanoidBase(body, {
    skinColor: "#F6C5A1",
    torsoColor: giColor,
    pantsColor: giColor,
    bootsColor: "#1E3A8A",
    beltColor: "#1D4ED8",
    bulk: level === 2 ? 1.08 : 1.0,
    emissiveAura: level >= 4 ? "#1D4ED8" : undefined,
  });

  // Blue undershirt collar
  const shirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.245, 0.16, 12),
    mat("#1D4ED8")
  );
  shirt.position.y = 1.32;
  body.add(shirt);

  const hairColors = ["#FACC15", "#FDE047", "#EF4444", "#38BDF8", "#E2E8F0"];
  const hairEmissives = ["#EAB308", "#FACC15", "#DC2626", "#0284C7", "#CBD5E1"];
  addSpikyHair(joints.headGroup, hairColors[level - 1], hairEmissives[level - 1], 9, level === 2);

  const auraColors = ["#FACC15", "#FEF08A", "#EF4444", "#38BDF8", "#E2E8F0"];
  addAuraRings(aura, joints, auraColors[level - 1], level >= 4 ? 3 : 2, level >= 2 ? level + 2 : 0);
  return joints;
}

function buildLuffy(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const isGear4 = level === 4;
  const isGear5 = level === 5;
  const joints = addHumanoidBase(body, {
    skinColor: isGear5 ? "#FFFBEB" : isGear4 ? "#581C87" : "#F3C39D",
    torsoColor: isGear5 ? "#F8FAFC" : "#DC2626",
    pantsColor: isGear5 ? "#FFFFFF" : "#1E40AF",
    bootsColor: "#92400E",
    beltColor: "#FACC15",
    bulk: isGear4 ? 1.34 : 1.0,
  });

  // Hair + Straw Hat
  addSpikyHair(
    joints.headGroup,
    isGear5 ? "#FFFFFF" : "#111827",
    isGear5 ? "#F8FAFC" : undefined,
    isGear5 ? 10 : 6
  );
  if (!isGear5) {
    const hatGroup = new THREE.Group();
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.38, 0.03, 18),
      mat("#FACC15")
    );
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 16), mat("#FACC15"));
    crown.position.y = 0.08;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.222, 0.04, 16), mat("#DC2626"));
    band.position.y = 0.04;
    hatGroup.add(brim, crown, band);
    hatGroup.position.set(0, 0.18, -0.02);
    hatGroup.rotation.x = -0.15;
    joints.headGroup.add(hatGroup);
  }

  if (level === 3) {
    joints.rightArm.scale.set(2.3, 1.85, 2.3);
  }
  if (isGear4 || isGear5) {
    const cloudMat = mat(isGear5 ? "#FFFFFF" : "#CBD5E1", {
      emissive: isGear5 ? "#E2E8F0" : undefined,
      emissiveIntensity: 0.4,
    });
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 10, 24, Math.PI * 1.4), cloudMat);
    scarf.position.set(0, 1.44, -0.08);
    scarf.rotation.y = Math.PI * 0.8;
    body.add(scarf);
  }

  const auraCol = isGear5 ? "#E2E8F0" : isGear4 ? "#A855F7" : level === 2 ? "#FDA4AF" : "#EF4444";
  addAuraRings(aura, joints, auraCol, level >= 2 ? 2 : 1, level >= 4 ? 5 : 2);
  return joints;
}

function buildDoraemon(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const blueMat = mat("#0284C7", { roughness: 0.35 });
  const whiteMat = mat("#FFFFFF", { roughness: 0.4 });
  const redMat = mat("#EF4444", { roughness: 0.35 });

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), blueMat);
  torso.position.y = 0.72;
  torso.scale.set(1, 1.08, 0.96);
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14), whiteMat);
  belly.position.set(0, 0.7, 0.12);
  body.add(belly);

  const pocket = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 16, Math.PI, Math.PI),
    mat("#E2E8F0", { side: THREE.DoubleSide })
  );
  pocket.position.set(0, 0.67, 0.435);
  body.add(pocket);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 10, 24), redMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.07;
  body.add(collar);

  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 10),
    mat("#FACC15", { emissive: "#EAB308", emissiveIntensity: 0.35, metalness: 0.6 })
  );
  bell.position.set(0, 1.02, 0.31);
  body.add(bell);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), blueMat);
  head.castShadow = true;
  headGroup.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), whiteMat);
  face.position.set(0, -0.04, 0.12);
  headGroup.add(face);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), redMat);
  nose.position.set(0, 0.05, 0.47);
  headGroup.add(nose);

  for (const sx of [-0.075, 0.075]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), whiteMat);
    eyeWhite.position.set(sx, 0.14, 0.4);
    eyeWhite.scale.set(0.9, 1.15, 0.6);
    headGroup.add(eyeWhite);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mat("#0F172A"));
    pupil.position.set(sx * 0.85, 0.14, 0.445);
    headGroup.add(pupil);
  }
  body.add(headGroup);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 0.92, 0);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10), blueMat);
    tube.position.y = -0.15;
    arm.add(tube);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), whiteMat);
    hand.position.y = -0.34;
    arm.add(hand);
    body.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.32, 0);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), whiteMat);
    foot.scale.set(1, 0.65, 1.35);
    foot.position.set(0, -0.2, 0.05);
    leg.add(foot);
    body.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const propSpinners: THREE.Object3D[] = [];
  // Lv1+ Takecopter
  const copter = new THREE.Group();
  copter.position.set(0, 0.44, 0);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), mat("#FACC15"));
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.06), mat("#FDE047"));
  blade.position.y = 0.08;
  copter.add(post, blade);
  headGroup.add(copter);
  propSpinners.push(blade);

  if (level === 2) {
    const torch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.04, 0.28, 10),
      mat("#10B981", { emissive: "#34D399", emissiveIntensity: 0.6 })
    );
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0, -0.34, 0.16);
    rightArm.add(torch);
  }

  if (level >= 3) {
    const door = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.7, 0.1), mat("#EC4899"));
    const portal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 1.48),
      mat("#38BDF8", { emissive: "#0EA5E9", emissiveIntensity: 0.8, side: THREE.DoubleSide })
    );
    portal.position.z = 0.06;
    door.add(frame, portal);
    door.position.set(0, 0.9, -0.78);
    body.add(door);
  }

  if (level >= 4) {
    const cannon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.42, 14),
      mat("#38BDF8", { emissive: "#0284C7", emissiveIntensity: 0.45 })
    );
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, -0.34, 0.18);
    rightArm.add(cannon);
  }

  const joints: RigJoints = {
    bodyGroup: body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    propSpinners,
    auraRings: [],
    flameMeshes: [],
    orbitOrbs: [],
  };
  addAuraRings(aura, joints, level >= 5 ? "#FACC15" : "#38BDF8", level >= 4 ? 2 : 1, level >= 5 ? 6 : 2);
  return joints;
}

function buildPikachu(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const scale = level === 1 ? 0.8 : level === 5 ? 1.38 : 1.0;
  body.scale.setScalar(scale);

  const yellowMat = mat("#FACC15", {
    emissive: level >= 4 ? "#F59E0B" : undefined,
    emissiveIntensity: level >= 4 ? 0.25 : 0,
    roughness: 0.4,
  });
  const cheekMat = mat("#EF4444", { emissive: "#F87171", emissiveIntensity: 0.45 });
  const darkMat = mat("#18181B");

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 16), yellowMat);
  torso.position.y = 0.62;
  torso.castShadow = true;
  body.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.12, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), yellowMat);
  head.castShadow = true;
  headGroup.add(head);

  for (const sx of [-0.17, 0.17]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), cheekMat);
    cheek.position.set(sx, -0.05, 0.22);
    cheek.scale.set(1, 1, 0.5);
    headGroup.add(cheek);

    const ear = new THREE.Group();
    ear.position.set(sx * 0.9, 0.22, 0);
    ear.rotation.z = -sx * 2.2;
    const earCone = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 10), yellowMat);
    earCone.position.y = 0.16;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 10), darkMat);
    tip.position.y = 0.3;
    ear.add(earCone, tip);
    headGroup.add(ear);
  }

  for (const sx of [-0.09, 0.09]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), darkMat);
    eye.position.set(sx, 0.04, 0.25);
    headGroup.add(eye);
  }
  body.add(headGroup);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 0.82, 0.05);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.3, 10), yellowMat);
    mesh.position.y = -0.14;
    arm.add(mesh);
    body.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.28, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.24), yellowMat);
    foot.position.set(0, -0.2, 0.06);
    leg.add(foot);
    body.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Jagged 3D lightning bolt tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.42, -0.26);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.05), mat("#92400E"));
  t1.position.set(0.06, 0.16, -0.08);
  t1.rotation.z = -0.45;
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.05), yellowMat);
  t2.position.set(0.18, 0.44, -0.14);
  t2.rotation.z = 0.4;
  tailGroup.add(t1, t2);
  body.add(tailGroup);

  // Gigantamax red storm clouds around tail on Lv5
  if (level === 5) {
    const gmaxMat = mat("#EF4444", { emissive: "#DC2626", emissiveIntensity: 0.7 });
    for (let i = 0; i < 3; i++) {
      const cloud = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 18), gmaxMat);
      cloud.rotation.x = Math.PI / 2;
      cloud.position.set(0, 1.55 + i * 0.18, -0.18);
      body.add(cloud);
    }
  }

  const joints: RigJoints = {
    bodyGroup: body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailGroup,
    propSpinners: [],
    auraRings: [],
    flameMeshes: [],
    orbitOrbs: [],
  };
  addAuraRings(aura, joints, "#FDE047", level >= 3 ? 2 : 1, level >= 2 ? level + 2 : 1);
  return joints;
}

function buildCharizard(
  body: THREE.Group,
  aura: THREE.Group,
  level: number,
  branch?: CharizardBranch | null
): RigJoints {
  const isMegaX = level === 5 && branch === "mega-x";
  const isMegaY = level === 5 && branch === "mega-y";
  const isGmax = level === 5 && branch === "gigantamax";

  const bodyCol =
    level <= 2
      ? "#FB923C"
      : level === 3
        ? "#DC2626"
        : isMegaX
          ? "#1E293B"
          : isGmax
            ? "#B91C1C"
            : "#EA580C";
  const bellyCol = isMegaX ? "#38BDF8" : "#FDE68A";
  const flameCol = isMegaX ? "#38BDF8" : "#F97316";
  const flameCoreCol = isMegaX ? "#E0F2FE" : "#FEF08A";

  const mainMat = mat(bodyCol, { roughness: 0.5 });
  const bellyMat = mat(bellyCol, { emissive: isGmax ? "#FACC15" : undefined, emissiveIntensity: 0.25 });

  const scale = level === 1 ? 0.72 : level === 2 ? 0.8 : level === 3 ? 0.94 : isGmax ? 1.32 : 1.15;
  body.scale.setScalar(scale);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.7, 14), mainMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), bellyMat);
  belly.position.set(0, 0.68, 0.14);
  belly.scale.set(0.95, 1.35, 0.65);
  body.add(belly);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0.06);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mainMat);
  head.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.24), mainMat);
  snout.position.set(0, -0.04, 0.2);
  headGroup.add(head, snout);

  if (level >= 3) {
    const hornCount = level === 3 ? 1 : 2;
    for (let h = 0; h < hornCount; h++) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 8), mainMat);
      horn.position.set(hornCount === 1 ? 0 : h === 0 ? -0.11 : 0.11, 0.22, -0.1);
      horn.rotation.x = -0.65;
      headGroup.add(horn);
    }
  }
  body.add(headGroup);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 0.96, 0.05);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.36, 10), mainMat);
    mesh.position.y = -0.16;
    arm.add(mesh);
    body.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.34, 0);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.34, 10), mainMat);
    mesh.position.y = -0.16;
    leg.add(mesh);
    body.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Tail + Level-scaled 3D Flame (Lv1 small -> Lv2 noticeably bigger!)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.42, -0.26);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.7, 10), mainMat);
  tailMesh.rotation.x = -1.2;
  tailMesh.position.set(0, 0.12, -0.3);
  tailGroup.add(tailMesh);

  const flameScale = level === 1 ? 0.65 : level === 2 ? 1.48 : level === 3 ? 1.65 : 1.9;
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.28, -0.62);
  flameGroup.scale.setScalar(flameScale);

  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.42, 10),
    mat(flameCol, { emissive: flameCol, emissiveIntensity: 0.95 })
  );
  outerFlame.position.y = 0.18;
  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.26, 8),
    mat(flameCoreCol, { emissive: flameCoreCol, emissiveIntensity: 1.2 })
  );
  innerFlame.position.y = 0.12;
  flameGroup.add(outerFlame, innerFlame);
  tailGroup.add(flameGroup);
  body.add(tailGroup);

  let wingLeft: THREE.Group | undefined;
  let wingRight: THREE.Group | undefined;
  if (level >= 4) {
    const wingMembraneCol = isMegaX ? "#0EA5E9" : isGmax ? "#F97316" : "#0D9488";
    const wingMat = mat(wingMembraneCol, {
      emissive: isGmax ? "#EA580C" : isMegaX ? "#0284C7" : undefined,
      emissiveIntensity: isGmax || isMegaX ? 0.7 : 0,
      side: THREE.DoubleSide,
    });
    const makeWing = (side: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.18, 1.02, -0.18);
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.78), wingMat);
      blade.position.set(side * 0.48, 0.18, -0.05);
      blade.rotation.y = side * -0.35;
      blade.castShadow = true;
      wg.add(blade);
      body.add(wg);
      return wg;
    };
    wingLeft = makeWing(-1);
    wingRight = makeWing(1);
  }

  const joints: RigJoints = {
    bodyGroup: body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailGroup,
    wingLeft,
    wingRight,
    propSpinners: [],
    auraRings: [],
    flameMeshes: [flameGroup],
    orbitOrbs: [],
  };
  addAuraRings(aura, joints, flameCol, level >= 4 ? 2 : 1, isMegaX || isMegaY || isGmax ? 6 : 2);
  return joints;
}

function buildIchigo(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const joints = addHumanoidBase(body, {
    skinColor: "#F5D0B5",
    torsoColor: "#111827",
    pantsColor: "#09090B",
    bootsColor: "#F8FAFC",
    beltColor: level >= 2 ? "#DC2626" : "#FFFFFF",
  });

  addSpikyHair(
    joints.headGroup,
    level === 4 ? "#09090B" : "#F97316",
    level === 5 ? "#FB923C" : undefined,
    8,
    level === 4
  );

  if (level === 3) {
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), mat("#FFFFFF"));
    mask.position.set(0, 0, 0.03);
    joints.headGroup.add(mask);
  }
  if (level === 5) {
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.34, 8),
      mat("#F8FAFC", { emissive: "#E2E8F0", emissiveIntensity: 0.7 })
    );
    horn.position.set(-0.12, 0.24, 0.08);
    horn.rotation.z = 0.4;
    joints.headGroup.add(horn);
  }

  // Zangetsu 3D Sword
  const bladeCol = level >= 2 ? "#09090B" : "#CBD5E1";
  const sword = new THREE.Mesh(
    new THREE.BoxGeometry(level >= 2 ? 0.08 : 0.18, 1.45, 0.04),
    mat(bladeCol, { emissive: level >= 3 ? "#DC2626" : "#38BDF8", emissiveIntensity: 0.35 })
  );
  sword.position.set(0, -0.35, 0.65);
  sword.rotation.x = 1.1;
  joints.rightArm.add(sword);

  addAuraRings(aura, joints, level >= 3 ? "#DC2626" : "#38BDF8", level >= 4 ? 3 : 2, level >= 3 ? 5 : 2);
  return joints;
}

function buildAsta(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const joints = addHumanoidBase(body, {
    skinColor: "#F3C6A5",
    torsoColor: level >= 4 ? "#09090B" : "#1F2937",
    pantsColor: "#111827",
    bootsColor: "#111827",
    beltColor: "#DC2626",
  });

  addSpikyHair(joints.headGroup, "#D1D5DB", level >= 2 ? "#EF4444" : undefined, 9);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14), mat("#111827"));
  band.position.y = 0.09;
  joints.headGroup.add(band);

  // Demon-Slayer Sword
  const swordLen = level >= 3 ? 1.85 : 1.35;
  const sword = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, swordLen, 0.05),
    mat("#111827", { emissive: "#DC2626", emissiveIntensity: level >= 2 ? 0.75 : 0.25 })
  );
  sword.position.set(0, -0.35, 0.72);
  sword.rotation.x = 1.05;
  joints.rightArm.add(sword);

  if (level >= 2) {
    const wingMat = mat("#09090B", { emissive: "#DC2626", emissiveIntensity: 0.65, side: THREE.DoubleSide });
    const wingCount = level >= 5 ? 4 : level >= 4 ? 2 : 1;
    for (let w = 0; w < wingCount; w++) {
      const side = w % 2 === 0 ? 1 : -1;
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.52), wingMat);
      wg.position.set(side * 0.52, 1.25 + Math.floor(w / 2) * 0.35, -0.22);
      wg.rotation.y = side * -0.45;
      body.add(wg);
    }
  }

  addAuraRings(aura, joints, "#EF4444", level >= 4 ? 3 : 2, level >= 2 ? 5 : 1);
  return joints;
}

function buildNaruto(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const isKcm = level === 4;
  const isBaryon = level === 5;
  const joints = addHumanoidBase(body, {
    skinColor: isKcm ? "#FEF08A" : "#F6C5A1",
    torsoColor: isBaryon ? "#DC2626" : isKcm ? "#FACC15" : "#EA580C",
    pantsColor: isBaryon ? "#7C2D12" : "#1E293B",
    bootsColor: "#1E293B",
    emissiveAura: isKcm || isBaryon ? "#F97316" : undefined,
  });

  addSpikyHair(joints.headGroup, isKcm ? "#FEF08A" : "#FACC15", isKcm || isBaryon ? "#F59E0B" : undefined, 8);

  if (level >= 2) {
    const tailTotal = isBaryon ? 9 : level === 4 ? 6 : 3;
    const tailMat = mat(isBaryon ? "#EA580C" : level === 2 ? "#DC2626" : "#FACC15", {
      emissive: "#F97316",
      emissiveIntensity: 0.75,
    });
    for (let t = 0; t < tailTotal; t++) {
      const ang = ((t - (tailTotal - 1) / 2) / tailTotal) * Math.PI * 1.1;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.95, 8), tailMat);
      tail.position.set(Math.sin(ang) * 0.45, 0.85 + Math.abs(Math.cos(ang)) * 0.25, -0.35);
      tail.rotation.x = -1.1;
      tail.rotation.z = -ang * 0.6;
      body.add(tail);
    }
  }

  addAuraRings(aura, joints, isBaryon ? "#FB923C" : "#FACC15", level >= 4 ? 3 : 2, level >= 3 ? 6 : 2);
  return joints;
}

function buildGojo(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const joints = addHumanoidBase(body, {
    skinColor: "#F8E3D4",
    torsoColor: "#1E1B4B",
    pantsColor: "#0F172A",
    bootsColor: "#0F172A",
  });

  addSpikyHair(joints.headGroup, "#F8FAFC", level >= 5 ? "#C084FC" : "#93C5FD", 10);

  if (level === 1) {
    const blindfold = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), mat("#09090B"));
    blindfold.position.y = 0.03;
    joints.headGroup.add(blindfold);
  } else {
    const sixEyeMat = mat("#38BDF8", { emissive: "#38BDF8", emissiveIntensity: 1.4 });
    for (const sx of [-0.075, 0.075]) {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), sixEyeMat);
      glow.position.set(sx, 0.02, 0.195);
      joints.headGroup.add(glow);
    }
  }

  if (level >= 3) {
    const blueOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      mat("#38BDF8", { emissive: "#0284C7", emissiveIntensity: 1.3 })
    );
    blueOrb.position.set(0, -0.45, 0.2);
    joints.leftArm.add(blueOrb);
  }
  if (level >= 4) {
    const redOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      mat("#EF4444", { emissive: "#DC2626", emissiveIntensity: 1.3 })
    );
    redOrb.position.set(0, -0.45, 0.2);
    joints.rightArm.add(redOrb);
  }

  addAuraRings(aura, joints, level >= 5 ? "#A855F7" : "#38BDF8", level >= 5 ? 3 : 2, level >= 4 ? 6 : 3);
  return joints;
}

function buildTanjiro(body: THREE.Group, aura: THREE.Group, level: number): RigJoints {
  const joints = addHumanoidBase(body, {
    skinColor: "#F4C7A5",
    torsoColor: "#059669",
    pantsColor: "#111827",
    bootsColor: "#F8FAFC",
    beltColor: "#FFFFFF",
  });

  addSpikyHair(joints.headGroup, "#450A0A", level >= 4 ? "#DC2626" : undefined, 8);

  const bladeCol = level >= 4 ? "#DC2626" : "#18181B";
  const sword = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.25, 0.03),
    mat(bladeCol, {
      emissive: level >= 3 ? "#F97316" : "#38BDF8",
      emissiveIntensity: 0.6,
    })
  );
  sword.position.set(0, -0.35, 0.56);
  sword.rotation.x = 1.08;
  joints.rightArm.add(sword);

  addAuraRings(
    aura,
    joints,
    level >= 3 ? "#F97316" : "#38BDF8",
    level >= 5 ? 3 : 2,
    level >= 2 ? level + 2 : 2
  );
  return joints;
}

function buildProceduralCharacter(
  characterId: string,
  level: number,
  evolutionBranch?: CharizardBranch | null
): { modelRoot: THREE.Group; auraGroup: THREE.Group; joints: RigJoints } {
  const modelRoot = new THREE.Group();
  const auraGroup = new THREE.Group();

  let joints: RigJoints;
  switch (characterId) {
    case "goku":
      joints = buildGoku(modelRoot, auraGroup, level);
      break;
    case "luffy":
      joints = buildLuffy(modelRoot, auraGroup, level);
      break;
    case "doraemon":
      joints = buildDoraemon(modelRoot, auraGroup, level);
      break;
    case "pikachu":
      joints = buildPikachu(modelRoot, auraGroup, level);
      break;
    case "charizard":
      joints = buildCharizard(modelRoot, auraGroup, level, evolutionBranch);
      break;
    case "ichigo":
      joints = buildIchigo(modelRoot, auraGroup, level);
      break;
    case "asta":
      joints = buildAsta(modelRoot, auraGroup, level);
      break;
    case "naruto":
      joints = buildNaruto(modelRoot, auraGroup, level);
      break;
    case "gojo":
      joints = buildGojo(modelRoot, auraGroup, level);
      break;
    case "tanjiro":
    default:
      joints = buildTanjiro(modelRoot, auraGroup, level);
      break;
  }

  return { modelRoot, auraGroup, joints };
}

export function createAnimeCharacterRig(
  characterId: string,
  level: number,
  options?: {
    evolutionBranch?: CharizardBranch | null;
    silhouette?: boolean;
    targetScale?: number;
  }
): AnimeCharacterRig {
  const clampedLevel = Math.max(1, Math.min(5, level));
  const root = new THREE.Group();
  const { modelRoot, auraGroup, joints } = buildProceduralCharacter(
    characterId,
    clampedLevel,
    options?.evolutionBranch
  );

  if (options?.silhouette) {
    auraGroup.visible = false;
    const silhouetteMat = new THREE.MeshStandardMaterial({
      color: "#090E0C",
      roughness: 0.78,
      metalness: 0.12,
      emissive: "#122920",
      emissiveIntensity: 0.25,
    });
    modelRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = silhouetteMat;
      }
    });
  }

  if (options?.targetScale) {
    root.scale.setScalar(options.targetScale);
  }

  root.add(modelRoot);
  root.add(auraGroup);

  // Optional custom .glb character model hook if placed under public/models/characters/<id>.glb
  if (!options?.silhouette && typeof window !== "undefined") {
    fetch(`/models/characters/${encodeURIComponent(characterId)}.glb`, { method: "HEAD" })
      .then((res) => {
        if (!res.ok) return null;
        return new Promise<THREE.Group>((resolve, reject) => {
          optionalGlbLoader.load(
            `/models/characters/${encodeURIComponent(characterId)}.glb`,
            (gltf) => resolve(gltf.scene),
            undefined,
            reject
          );
        });
      })
      .then((glb) => {
        if (!glb) return;
        const box = new THREE.Box3().setFromObject(glb);
        const sz = new THREE.Vector3();
        box.getSize(sz);
        const sc = sz.y > 0.1 ? 2.1 / sz.y : 1;
        glb.scale.setScalar(sc);
        glb.updateMatrixWorld(true);
        const b2 = new THREE.Box3().setFromObject(glb);
        glb.position.y -= b2.min.y;
        modelRoot.clear();
        modelRoot.add(glb);
      })
      .catch(() => {});
  }

  let poseMode: CharacterPoseMode = "idle";

  return {
    root,
    modelRoot,
    auraGroup,
    setPoseMode(mode) {
      poseMode = mode;
    },
    update(elapsedTime, dt) {
      const hoverAmp = clampedLevel === 5 && !options?.silhouette ? 0.11 : 0.04;
      const baseHover = clampedLevel === 5 && !options?.silhouette ? 0.14 : 0;

      if (poseMode === "idle") {
        modelRoot.position.y = baseHover + Math.sin(elapsedTime * 2.2) * hoverAmp;
        joints.leftArm.rotation.x = Math.sin(elapsedTime * 1.8) * 0.12 - 0.15;
        joints.rightArm.rotation.x = -Math.sin(elapsedTime * 1.8) * 0.12 - 0.25;
        joints.leftArm.rotation.z = 0.12;
        joints.rightArm.rotation.z = -0.12;
        joints.headGroup.rotation.y = Math.sin(elapsedTime * 0.9) * 0.08;
      } else if (poseMode === "charge") {
        modelRoot.position.y = baseHover + 0.15 + Math.sin(elapsedTime * 10) * 0.03;
        joints.leftArm.rotation.x = -1.0;
        joints.rightArm.rotation.x = -1.0;
        joints.leftArm.rotation.z = -0.35;
        joints.rightArm.rotation.z = 0.35;
      } else {
        // Finisher strike pose
        modelRoot.position.y = baseHover + 0.22;
        joints.leftArm.rotation.x = -1.55;
        joints.rightArm.rotation.x = -1.55;
        joints.leftArm.rotation.z = 0.08;
        joints.rightArm.rotation.z = -0.08;
      }

      if (joints.tailGroup) {
        joints.tailGroup.rotation.y = Math.sin(elapsedTime * 3.4) * 0.24;
      }
      if (joints.wingLeft && joints.wingRight) {
        const flap = Math.sin(elapsedTime * 4.2) * 0.22;
        joints.wingLeft.rotation.y = -0.2 + flap;
        joints.wingRight.rotation.y = 0.2 - flap;
      }
      for (const sp of joints.propSpinners) {
        sp.rotation.y += dt * 16;
      }
      for (let i = 0; i < joints.flameMeshes.length; i++) {
        const pulse = 1 + Math.sin(elapsedTime * 11 + i) * 0.12;
        joints.flameMeshes[i].scale.y = pulse * (joints.flameMeshes[i].scale.x || 1);
      }
      for (let i = 0; i < joints.auraRings.length; i++) {
        joints.auraRings[i].rotation.z = elapsedTime * (1.2 + i * 0.4);
        const s = 1 + Math.sin(elapsedTime * 3 + i) * 0.08;
        joints.auraRings[i].scale.set(s, s, 1);
      }
      for (const orb of joints.orbitOrbs) {
        const a = elapsedTime * orb.speed + orb.offset;
        orb.mesh.position.set(
          Math.cos(a) * orb.radius,
          orb.y + Math.sin(elapsedTime * 3 + orb.offset) * 0.12,
          Math.sin(a) * orb.radius
        );
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
