import * as THREE from "three";
import type { CharizardBranch } from "@/lib/catalog";
import type { AnimeCharacterRig } from "./animeCharacterFactory";

export interface FinisherCutsceneHandle {
  update: (dt: number, camera: THREE.PerspectiveCamera, targetOut: THREE.Vector3) => boolean;
  dispose: () => void;
}

const FINISHER_DURATION = 5.6;
const WINDUP_END = 1.35;
const STRIKE_END = 2.15;
const FOLLOW_END = 4.45;

/**
 * Computes the deterministic stage-center attack anchor for a finisher cutscene.
 * Flying characters are staged at (0, 0.15, 0) during finishers, so VFX must
 * anchor to the stage origin rather than reading a stale sky-orbit world matrix.
 */
export function resolveFinisherStageAnchor(
  localAttackOrigin: THREE.Vector3,
  isFlying: boolean
): THREE.Vector3 {
  return new THREE.Vector3(0, isFlying ? 0.15 : 0, 0).add(localAttackOrigin);
}

function createEnergyShaderMaterial(colorHex: string, coreHex = "#FFFFFF"): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uFade: { value: 1 },
      uColor: { value: new THREE.Color(colorHex).multiplyScalar(0.88) },
      uCore: { value: new THREE.Color(coreHex).multiplyScalar(0.96) },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uProgress;
      void main() {
        vUv = uv;
        vec3 p = position;
        float ripple = sin(uv.y * 14.0 - uTime * 18.0) * 0.06 * uProgress;
        p.x += ripple;
        p.z += ripple;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uProgress;
      uniform float uFade;
      uniform vec3 uColor;
      uniform vec3 uCore;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float radial = sin(vUv.x * 3.14159);
        float streak = noise(vec2(vUv.x * 10.0, vUv.y * 16.0 - uTime * 12.0));
        float reveal = smoothstep(0.0, 0.08, uProgress - vUv.y + 0.08);
        float tipFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float intensity = clamp(radial * 0.85 + streak * 0.45, 0.0, 1.4);
        vec3 col = mix(uColor, uCore, pow(radial, 3.0) * 0.75);
        float alpha = intensity * reveal * tipFade * uFade;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, clamp(alpha * 0.84, 0.0, 0.92));
      }
    `,
  });
}

function buildZigzagBolt(start: THREE.Vector3, end: THREE.Vector3, segments: number, jitter: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    if (i > 0 && i < segments) {
      p.x += (Math.random() - 0.5) * jitter;
      p.z += (Math.random() - 0.5) * jitter;
    }
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segments * 2, 0.055, 6, false);
}

function buildCrescentBladeGeometry(radius: number, width: number): THREE.BufferGeometry {
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = (t - 0.5) * Math.PI * 0.95;
    const taper = Math.sin(t * Math.PI);
    const rOuter = radius;
    const rInner = radius - width * taper;

    const xo = Math.sin(ang) * rOuter;
    const zo = Math.cos(ang) * rOuter - radius;
    const xi = Math.sin(ang) * rInner;
    const zi = Math.cos(ang) * rInner - radius;

    positions.push(xi, 0, zi, xo, 0, zo);
    uvs.push(t, 0, t, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createFinisherCutscene(options: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  initialTarget: THREE.Vector3;
  itemId: string;
  evolutionBranch?: CharizardBranch | null;
  isFlying?: boolean;
  characterRig: AnimeCharacterRig | null;
  getCharacterRig?: () => AnimeCharacterRig | null;
}): FinisherCutsceneHandle {
  const {
    scene,
    camera,
    initialTarget,
    itemId,
    evolutionBranch,
    isFlying = false,
    characterRig,
    getCharacterRig,
  } = options;

  const getRig = () => getCharacterRig?.() ?? characterRig;

  const preCamPos = camera.position.clone();
  const preTarget = initialTarget.clone();
  const preFov = camera.fov;

  const initialRig = getRig();
  const localOrigin = initialRig
    ? initialRig.getLocalAttackOrigin()
    : new THREE.Vector3(0, 1.25, 0.58);
  const anchor = resolveFinisherStageAnchor(localOrigin, isFlying);

  const fxGroup = new THREE.Group();
  scene.add(fxGroup);

  let elapsed = 0;
  let disposed = false;

  const isBlueFire = itemId === "charizard" && evolutionBranch === "mega-x";
  const isSwordsman = itemId === "ichigo" || itemId === "asta" || itemId === "tanjiro";
  const primaryCol =
    itemId === "goku" ||
    itemId === "doraemon" ||
    itemId === "blastoise" ||
    itemId === "greninja" ||
    itemId === "swampert" ||
    itemId === "metagross"
      ? "#38BDF8"
      : itemId === "pikachu"
        ? "#FACC15"
        : itemId === "gojo" || itemId === "elemental-fox" || itemId === "mewtwo"
          ? "#A855F7"
          : itemId === "gardevoir" || itemId === "eevee"
            ? "#F472B6"
            : itemId === "leafboy" || itemId === "venusaur"
              ? "#10B981"
              : itemId === "asta" || itemId === "ichigo" || itemId === "luffy" || itemId === "blaziken"
                ? "#EF4444"
                : itemId === "charizard"
                  ? isBlueFire
                    ? "#38BDF8"
                    : "#F97316"
                  : itemId === "naruto"
                    ? "#38BDF8"
                    : "#F97316";

  const flashLight = new THREE.PointLight(primaryCol, 0, 28, 1.3);
  flashLight.position.copy(anchor).add(new THREE.Vector3(0, 0.4, 0.8));
  fxGroup.add(flashLight);

  // Character-specific charge position (never a generic chest orb on swordsmen or Gojo)
  const chargeAnchor = anchor.clone();
  if (itemId === "goku") {
    chargeAnchor.set(anchor.x + 0.42, anchor.y - 0.24, anchor.z - 0.34);
  } else if (itemId === "naruto") {
    chargeAnchor.set(anchor.x + 0.28, anchor.y + 0.92, anchor.z - 0.14);
  } else if (itemId === "luffy") {
    chargeAnchor.set(anchor.x + 0.32, anchor.y + 1.15, anchor.z - 0.12);
  } else if (isSwordsman) {
    chargeAnchor.set(anchor.x + 0.42, anchor.y + 0.58, anchor.z - 0.16);
  }

  const chargeMat = new THREE.MeshBasicMaterial({
    color: primaryCol,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  const chargeCore = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), chargeMat);
  chargeCore.position.copy(chargeAnchor);
  // Gojo uses Red+Blue orbs; swordsmen use blade-edge crescent aura instead of a chest ball
  if (itemId === "gojo" || isSwordsman) {
    chargeCore.visible = false;
  }
  fxGroup.add(chargeCore);

  // Swordsman windup blade aura + sweeping 3D sword-slash arc ribbon during strike
  const swordArcGroup = new THREE.Group();
  swordArcGroup.position.set(0, anchor.y, 0.22);
  swordArcGroup.visible = false;
  fxGroup.add(swordArcGroup);

  const shaderMats: THREE.ShaderMaterial[] = [];
  if (isSwordsman) {
    const slashCol =
      itemId === "asta" ? "#DC2626" : itemId === "tanjiro" ? "#F97316" : "#38BDF8";
    const slashMat = createEnergyShaderMaterial(slashCol, "#FEF08A");
    shaderMats.push(slashMat);
    const arcGeo = buildCrescentBladeGeometry(2.35, 0.65);
    const arc1 = new THREE.Mesh(arcGeo, slashMat);
    arc1.rotation.z = 0.48;
    const arc2 = new THREE.Mesh(arcGeo, slashMat);
    arc2.rotation.z = -0.35;
    arc2.scale.setScalar(0.88);
    swordArcGroup.add(arc1, arc2);
  }

  let blueOrb: THREE.Mesh | null = null;
  let redOrb: THREE.Mesh | null = null;
  if (itemId === "gojo") {
    blueOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14),
      new THREE.MeshBasicMaterial({ color: "#38BDF8", blending: THREE.AdditiveBlending, transparent: true })
    );
    redOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14),
      new THREE.MeshBasicMaterial({ color: "#EF4444", blending: THREE.AdditiveBlending, transparent: true })
    );
    fxGroup.add(blueOrb, redOrb);
  }

  // Pooled 3D Spark Particles (InstancedMesh)
  const sparkCount = 64;
  const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: "#FFFBEB",
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
  });
  const sparksMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  fxGroup.add(sparksMesh);
  const sparkStates = Array.from({ length: sparkCount }, (_, i) => ({
    angle: (i / sparkCount) * Math.PI * 2,
    radius: 0.9 + (i % 5) * 0.45,
    speed: 3 + (i % 7) * 1.4,
    zOff: (i % 8) * 1.6,
  }));
  const dummy = new THREE.Object3D();

  // Signature +Z-Aligned Attack Group
  const beamGroup = new THREE.Group();
  beamGroup.position.copy(anchor);
  beamGroup.visible = false;
  fxGroup.add(beamGroup);

  const spiralRings: THREE.Mesh[] = [];
  const subBolts: THREE.Mesh[] = [];

  const groundShockwave = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.07, 10, 48),
    new THREE.MeshBasicMaterial({
      color: primaryCol,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    })
  );
  groundShockwave.rotation.x = Math.PI / 2;
  groundShockwave.position.set(0, 0.14, 0.2);
  groundShockwave.visible = false;
  fxGroup.add(groundShockwave);

  if (
    itemId === "goku" ||
    itemId === "charizard" ||
    itemId === "venusaur" ||
    itemId === "blastoise" ||
    itemId === "metagross"
  ) {
    const outerMat = createEnergyShaderMaterial(primaryCol, "#FFFFFF");
    const coreMat = createEnergyShaderMaterial("#FFFFFF", "#E0F2FE");
    shaderMats.push(outerMat, coreMat);

    const beamLen = 15;
    const outerGeo = new THREE.CylinderGeometry(0.42, 0.58, beamLen, 28, 8, true);
    outerGeo.translate(0, beamLen / 2 + 0.45, 0);
    outerGeo.rotateX(Math.PI / 2);
    const outerBeam = new THREE.Mesh(outerGeo, outerMat);

    const coreGeo = new THREE.CylinderGeometry(0.16, 0.24, beamLen, 20, 4, true);
    coreGeo.translate(0, beamLen / 2 + 0.45, 0);
    coreGeo.rotateX(Math.PI / 2);
    const coreBeam = new THREE.Mesh(coreGeo, coreMat);

    beamGroup.add(outerBeam, coreBeam);

    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.65 + i * 0.12, 0.045, 10, 32),
        new THREE.MeshBasicMaterial({
          color: primaryCol,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
        })
      );
      ring.position.z = 1.1 + i * 2.2;
      beamGroup.add(ring);
      spiralRings.push(ring);
    }
  } else if (itemId === "doraemon") {
    const doorGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: "#EC4899", roughness: 0.35 });
    const portalMat = createEnergyShaderMaterial("#F472B6", "#FFFFFF");
    shaderMats.push(portalMat);
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.35), portalMat);
    portal.position.set(0, 1.2, 0.02);
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.16), frameMat);
    leftP.position.set(-0.76, 1.25, 0);
    const rightP = leftP.clone();
    rightP.position.x = 0.76;
    const topP = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 0.16), frameMat);
    topP.position.set(0, 2.48, 0);
    doorGroup.add(portal, leftP, rightP, topP);
    doorGroup.position.set(-1.75, 0, -0.5);
    doorGroup.rotation.y = 0.4;
    fxGroup.add(doorGroup);

    for (let i = 0; i < 7; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32 + i * 0.2, 0.055, 12, 36),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? "#38BDF8" : "#E0F2FE",
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
        })
      );
      ring.position.z = 0.6 + i * 1.9;
      beamGroup.add(ring);
      spiralRings.push(ring);
    }
  } else if (itemId === "pikachu") {
    const startCloud = new THREE.Vector3(0, 7.8, 3.8);
    const targetGround = new THREE.Vector3(0, -anchor.y + 0.1, 4.2);
    for (let i = 0; i < 8; i++) {
      const offset = new THREE.Vector3(
        Math.cos((i / 8) * Math.PI * 2) * 1.25,
        0,
        Math.sin((i / 8) * Math.PI * 2) * 1.25
      );
      const boltGeo = buildZigzagBolt(
        startCloud.clone().add(offset.clone().multiplyScalar(0.5)),
        targetGround.clone().add(offset),
        10,
        0.55
      );
      const bolt = new THREE.Mesh(
        boltGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? "#FEF08A" : "#38BDF8",
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        })
      );
      beamGroup.add(bolt);
      subBolts.push(bolt);
    }
    const impactRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.09, 10, 40),
      new THREE.MeshBasicMaterial({ color: "#FACC15", blending: THREE.AdditiveBlending, transparent: true })
    );
    impactRing.rotation.x = Math.PI / 2;
    impactRing.position.copy(targetGround);
    beamGroup.add(impactRing);
    spiralRings.push(impactRing);
  } else if (itemId === "luffy") {
    const fist = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 24, 18),
      new THREE.MeshStandardMaterial({
        color: "#1E1B18",
        emissive: "#EF4444",
        emissiveIntensity: 0.95,
        roughness: 0.3,
      })
    );
    fist.position.set(0, 1.5, 4.6);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 10, 36),
      new THREE.MeshBasicMaterial({
        color: "#F8FAFC",
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.4, 4.6);
    beamGroup.add(fist, halo);
    spiralRings.push(halo);
  } else if (itemId === "ichigo" || itemId === "asta") {
    const bladeMat = createEnergyShaderMaterial(
      itemId === "asta" ? "#DC2626" : "#38BDF8",
      "#FFFFFF"
    );
    shaderMats.push(bladeMat);
    const crescentGeo = buildCrescentBladeGeometry(2.8, 0.85);
    const c1 = new THREE.Mesh(crescentGeo, bladeMat);
    c1.rotation.z = itemId === "asta" ? 0.65 : 0.35;
    c1.position.z = 2.0;
    const c2 = new THREE.Mesh(crescentGeo, bladeMat);
    c2.rotation.z = itemId === "asta" ? -0.65 : -0.35;
    c2.position.z = 2.2;
    const voidCore = new THREE.Mesh(
      crescentGeo,
      new THREE.MeshBasicMaterial({ color: "#090D16", side: THREE.DoubleSide })
    );
    voidCore.scale.setScalar(0.84);
    voidCore.rotation.z = c1.rotation.z;
    voidCore.position.z = 2.02;
    beamGroup.add(c1, c2, voidCore);
    spiralRings.push(c1, c2, voidCore);
  } else if (itemId === "gojo" || itemId === "mewtwo" || itemId === "gardevoir" || itemId === "eevee") {
    const orbCol = itemId === "gardevoir" || itemId === "eevee" ? "#F472B6" : "#A855F7";
    const purpleMat = createEnergyShaderMaterial(orbCol, "#FFFFFF");
    shaderMats.push(purpleMat);

    const purpleOuter = new THREE.Mesh(new THREE.SphereGeometry(1.45, 28, 20), purpleMat);
    const purpleCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 16),
      new THREE.MeshBasicMaterial({ color: "#0B0614" })
    );
    const wakeGeo = new THREE.CylinderGeometry(0.45, 1.35, 12, 24, 6, true);
    wakeGeo.translate(0, 6, 0);
    wakeGeo.rotateX(Math.PI / 2);
    const wake = new THREE.Mesh(wakeGeo, purpleMat);
    beamGroup.add(purpleOuter, purpleCore, wake);

    for (let i = 0; i < 6; i++) {
      const arc = new THREE.Mesh(
        buildZigzagBolt(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3((Math.random() - 0.5) * 3.0, (Math.random() - 0.5) * 3.0, 2.2),
          7,
          0.45
        ),
        new THREE.MeshBasicMaterial({ color: "#E879F9", blending: THREE.AdditiveBlending })
      );
      beamGroup.add(arc);
      subBolts.push(arc);
    }
    spiralRings.push(purpleOuter, purpleCore);
  } else if (itemId === "naruto" || itemId === "greninja") {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 16),
      new THREE.MeshBasicMaterial({ color: "#BAE6FD", blending: THREE.AdditiveBlending })
    );
    const discMat = createEnergyShaderMaterial("#38BDF8", "#FFFFFF");
    shaderMats.push(discMat);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 6), discMat);
      blade.rotation.z = Math.PI / 2;
      blade.rotation.y = (i / 4) * Math.PI * 2;
      blade.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.9, 0, Math.sin((i / 4) * Math.PI * 2) * 0.9);
      beamGroup.add(blade);
    }
    beamGroup.add(core);
  } else {
    // Tanjiro: Hinokami Kagura coiling 3D Fire Dragon along +Z
    const dragonPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      dragonPts.push(
        new THREE.Vector3(
          Math.sin(t * Math.PI * 4) * (0.45 + t * 0.45),
          Math.cos(t * Math.PI * 3) * 0.35 + t * 0.25,
          t * 11.5
        )
      );
    }
    const dragonMat = createEnergyShaderMaterial("#F97316", "#FEF08A");
    shaderMats.push(dragonMat);
    const dragonMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dragonPts), 64, 0.32, 10, false),
      dragonMat
    );
    beamGroup.add(dragonMesh);
  }

  const chargeCam = new THREE.Vector3(-1.85, 1.6, 4.25);
  const chargeLook = new THREE.Vector3(0, 1.38, 0.15);
  const actionCam = new THREE.Vector3(5.45, 2.8, 7.1);
  const actionLook = new THREE.Vector3(0, 1.4, 2.8);

  return {
    update(dt, cam, targetOut) {
      if (disposed) return false;
      elapsed += dt;
      const rig = getRig();

      if (elapsed >= FINISHER_DURATION) {
        rig?.setPoseMode("idle", 0);
        cam.position.copy(preCamPos);
        targetOut.copy(preTarget);
        cam.fov = preFov;
        cam.updateProjectionMatrix();
        return false;
      }

      if (elapsed < WINDUP_END) {
        // Phase 1: Windup & convergence (0 -> 1.35s)
        const k = elapsed / WINDUP_END;
        const ease = 1 - Math.pow(1 - k, 3);
        rig?.setPoseMode("windup", k);

        cam.position.lerpVectors(preCamPos, chargeCam, ease);
        targetOut.lerpVectors(preTarget, chargeLook, ease);
        cam.fov = THREE.MathUtils.lerp(preFov, 36, ease);
        cam.updateProjectionMatrix();

        if (itemId !== "gojo" && !isSwordsman) {
          chargeCore.visible = true;
          chargeCore.scale.setScalar(0.25 + k * 0.95);
        }
        swordArcGroup.visible = false;
        flashLight.intensity = k * 1.4;

        if (blueOrb && redOrb) {
          const sep = (1 - ease) * 1.45;
          blueOrb.visible = true;
          redOrb.visible = true;
          blueOrb.position.set(anchor.x - sep, anchor.y + 0.45, anchor.z);
          redOrb.position.set(anchor.x + sep, anchor.y + 0.45, anchor.z);
        }

        for (let i = 0; i < sparkCount; i++) {
          const st = sparkStates[i];
          const r = st.radius * (1 - k * 0.72);
          const a = st.angle + elapsed * st.speed;
          dummy.position.set(
            chargeAnchor.x + Math.cos(a) * r,
            chargeAnchor.y + Math.sin(elapsed * 5 + i) * 0.55,
            chargeAnchor.z + Math.sin(a) * r
          );
          dummy.scale.setScalar(0.6 + k * 0.8);
          dummy.updateMatrix();
          sparksMesh.setMatrixAt(i, dummy.matrix);
        }
        sparksMesh.instanceMatrix.needsUpdate = true;
      } else {
        // Phases 2, 3, 4: Strike (1.35..2.15), Follow (2.15..4.45), Recover (4.45..5.6)
        const fireT = elapsed - WINDUP_END;
        const activeDur = FINISHER_DURATION - WINDUP_END;
        const p = Math.min(1, fireT / activeDur);
        const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

        if (elapsed < STRIKE_END) {
          rig?.setPoseMode("strike", (elapsed - WINDUP_END) / (STRIKE_END - WINDUP_END));
        } else if (elapsed < FOLLOW_END) {
          rig?.setPoseMode("follow", (elapsed - STRIKE_END) / (FOLLOW_END - STRIKE_END));
        } else {
          rig?.setPoseMode("recover", (elapsed - FOLLOW_END) / (FINISHER_DURATION - FOLLOW_END));
        }

        chargeCore.visible = false;
        if (blueOrb && redOrb) {
          blueOrb.visible = false;
          redOrb.visible = false;
        }

        if (isSwordsman && elapsed < FOLLOW_END) {
          const swingK = Math.min(1, (elapsed - WINDUP_END) / 0.85);
          swordArcGroup.visible = true;
          swordArcGroup.rotation.y = THREE.MathUtils.lerp(-1.2, 1.35, swingK);
          swordArcGroup.scale.setScalar(0.95 + swingK * 0.35);
        } else {
          swordArcGroup.visible = false;
        }

        beamGroup.visible = true;
        groundShockwave.visible = true;
        const shockScale = 1 + fireT * 4.2;
        groundShockwave.scale.setScalar(shockScale);
        (groundShockwave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * fade * (1 - p * 0.65));
        flashLight.intensity = 1.4 * fade;

        for (const sm of shaderMats) {
          sm.uniforms.uTime.value = elapsed;
          sm.uniforms.uProgress.value = Math.min(1, fireT * 2.4);
          sm.uniforms.uFade.value = fade;
        }

        if (
          itemId === "ichigo" ||
          itemId === "asta" ||
          itemId === "naruto" ||
          itemId === "greninja" ||
          itemId === "gojo" ||
          itemId === "mewtwo" ||
          itemId === "gardevoir" ||
          itemId === "eevee"
        ) {
          beamGroup.position.set(anchor.x, anchor.y, anchor.z + Math.min(8.5, fireT * 4.2));
          if (itemId === "naruto" || itemId === "greninja") {
            beamGroup.rotation.y += dt * 14;
            const explode = fireT > 1.2 ? 1 + (fireT - 1.2) * 2.2 : 1;
            beamGroup.scale.setScalar(explode);
          }
        } else if (itemId === "doraemon") {
          spiralRings.forEach((r, idx) => {
            r.position.z = ((fireT * 8.5 + idx * 1.8) % 12.5) + 0.5;
            r.scale.setScalar(0.8 + r.position.z * 0.14);
          });
        } else if (
          itemId === "goku" ||
          itemId === "charizard" ||
          itemId === "venusaur" ||
          itemId === "blastoise" ||
          itemId === "metagross"
        ) {
          const beamGrow = Math.min(1, fireT * 3.8);
          beamGroup.scale.set(fade * 0.9 + 0.1, fade * 0.9 + 0.1, beamGrow);
          if (itemId === "charizard") {
            beamGroup.rotation.y = Math.sin(fireT * 4.5) * 0.26;
          }
          spiralRings.forEach((r, idx) => {
            r.rotation.z = elapsed * (idx % 2 === 0 ? 5 : -5);
          });
        } else if (itemId === "luffy") {
          const slam = Math.min(1, fireT * 2.8);
          beamGroup.position.set(anchor.x, THREE.MathUtils.lerp(4.2, 0.15, slam), anchor.z);
        }

        for (let i = 0; i < sparkCount; i++) {
          const st = sparkStates[i];
          const zTravel = ((elapsed * st.speed * 1.4 + st.zOff) % 14.0);
          dummy.position.set(
            anchor.x + Math.cos(st.angle + elapsed * 4) * (0.45 + zTravel * 0.08),
            anchor.y + Math.sin(st.angle + elapsed * 4) * (0.45 + zTravel * 0.08),
            anchor.z + zTravel
          );
          dummy.scale.setScalar(fade * 1.1);
          dummy.updateMatrix();
          sparksMesh.setMatrixAt(i, dummy.matrix);
        }
        sparksMesh.instanceMatrix.needsUpdate = true;

        if (elapsed < FOLLOW_END) {
          const sweepT = Math.min(1, (elapsed - WINDUP_END) / 0.85);
          const sweepEase = 1 - Math.pow(1 - sweepT, 3);
          cam.position.lerpVectors(chargeCam, actionCam, sweepEase);
          targetOut.lerpVectors(chargeLook, actionLook, sweepEase);
          cam.fov = THREE.MathUtils.lerp(36, 42, sweepEase);

          const shakeAmp = Math.max(0, 0.11 * (1 - (elapsed - WINDUP_END) / 2.2));
          cam.position.x += Math.sin(elapsed * 52) * shakeAmp;
          cam.position.y += Math.cos(elapsed * 46) * shakeAmp * 0.7;
          cam.updateProjectionMatrix();
        } else {
          const retT = (elapsed - FOLLOW_END) / (FINISHER_DURATION - FOLLOW_END);
          const retEase = retT * retT * (3 - 2 * retT);
          cam.position.lerpVectors(actionCam, preCamPos, retEase);
          targetOut.lerpVectors(actionLook, preTarget, retEase);
          cam.fov = THREE.MathUtils.lerp(42, preFov, retEase);
          cam.updateProjectionMatrix();
        }
      }

      cam.lookAt(targetOut);
      return true;
    },
    dispose() {
      disposed = true;
      getRig()?.setPoseMode("idle", 0);
      scene.remove(fxGroup);
      fxGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
