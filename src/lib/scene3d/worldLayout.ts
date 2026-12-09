import * as THREE from "three";
import type { CatalogCategory, FlightProfile } from "@/lib/catalog";

export interface GroundSlot {
  x: number;
  z: number;
  yaw: number;
}

export interface SampledFlightPose {
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
}

export function isReservedGardenLandmark(x: number, z: number): boolean {
  const distCenter = Math.hypot(x, z);
  if (distCenter < 2.6) return true;

  // Stone-rimmed pond at (7.5, -5.2)
  if (Math.hypot(x - 7.5, z + 5.2) < 3.9) return true;

  // Winding stone walkway in front (+Z)
  if (z >= 1.6 && z <= 16.5) {
    const pathCenterX = Math.sin((z - 2.0) * 0.25) * 1.3;
    if (Math.abs(x - pathCenterX) < 1.85) return true;
  }

  // Garden wooden bench at (-4.8, -2.8)
  if (Math.hypot(x + 4.8, z + 2.8) < 1.9) return true;

  // Garden lantern posts at (-2.5, 2.2) and (4.4, -3.4)
  if (Math.hypot(x + 2.5, z - 2.2) < 1.25) return true;
  if (Math.hypot(x - 4.4, z + 3.4) < 1.25) return true;

  return false;
}

const CURATED_CLEARING_COORDS: ReadonlyArray<[number, number]> = [
  [3.5, 0.2],
  [-4.4, 0.6],
  [2.8, -3.5],
  [-1.6, -4.1],
  [4.4, 2.2],
  [-4.6, 2.8],
];

export function computeGroundCompanionSlots(count: number): GroundSlot[] {
  if (count <= 0) return [];
  const slots: GroundSlot[] = [];

  for (const [cx, cz] of CURATED_CLEARING_COORDS) {
    if (slots.length >= count) break;
    if (!isReservedGardenLandmark(cx, cz)) {
      slots.push({
        x: cx,
        z: cz,
        yaw: Math.atan2(-cx * 0.45, 7.5 - cz),
      });
    }
  }

  const rings = [4.6, 7.2, 9.8, 12.2];
  const goldenAngle = 2.399963229728653;

  let attempt = 0;
  while (slots.length < count && attempt < count * 8 + 28) {
    const ringIdx = Math.floor(attempt / 7) % rings.length;
    const radius = rings[ringIdx] + (attempt % 3) * 0.45;
    const angle = -Math.PI * 0.85 + attempt * goldenAngle;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const tooClose = slots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.35);
    if (!tooClose && !isReservedGardenLandmark(x, z)) {
      const yaw = Math.atan2(-x * 0.45, 7.5 - z);
      slots.push({ x, z, yaw });
    }
    attempt += 1;
  }

  while (slots.length < count) {
    const idx = slots.length;
    const angle = (idx / count) * Math.PI * 2 + 0.5;
    const radius = 8.4 + Math.floor(idx / 8) * 2.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    slots.push({
      x,
      z,
      yaw: Math.atan2(-x * 0.45, 7.5 - z),
    });
  }

  return slots;
}

export function createCompanionPedestal(
  category: Exclude<CatalogCategory, "biome">,
  isHero: boolean
): THREE.Group {
  const group = new THREE.Group();

  if (category === "tree" || category === "flower") {
    const soilMat = new THREE.MeshStandardMaterial({
      color: "#5C432D",
      roughness: 0.94,
    });
    const soilDisc = new THREE.Mesh(new THREE.CircleGeometry(1.02, 20), soilMat);
    soilDisc.rotation.x = -Math.PI / 2;
    soilDisc.position.y = 0.025;
    soilDisc.receiveShadow = true;
    group.add(soilDisc);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: isHero ? "#CBD5E1" : "#94A3B8",
      roughness: 0.82,
    });
    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const ang = (i / stoneCount) * Math.PI * 2;
      const r = 1.04 + (i % 2) * 0.05;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), stoneMat);
      stone.position.set(Math.cos(ang) * r, 0.06, Math.sin(ang) * r);
      stone.scale.set(1.1, 0.55, 0.9);
      stone.rotation.y = ang;
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);
    }
  } else {
    const padMat = new THREE.MeshStandardMaterial({
      color: "#94A3B8",
      roughness: 0.78,
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.04, 0.08, 18), padMat);
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    pad.castShadow = true;
    group.add(pad);

    const ringMat = new THREE.MeshBasicMaterial({
      color: isHero ? "#F59E0B" : "#10B981",
      transparent: true,
      opacity: isHero ? 0.72 : 0.42,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.085;
    group.add(ring);
  }

  return group;
}

export function createFloatingNameplate(
  name: string,
  badge: string,
  options: { isHero: boolean; isFlying?: boolean }
): THREE.Sprite | null {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const rx = 18;
  const ry = 16;
  const rw = 476;
  const rh = 96;
  const radius = 28;

  ctx.beginPath();
  ctx.moveTo(rx + radius, ry);
  ctx.lineTo(rx + rw - radius, ry);
  ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + radius);
  ctx.lineTo(rx + rw, ry + rh - radius);
  ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - radius, ry + rh);
  ctx.lineTo(rx + radius, ry + rh);
  ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - radius);
  ctx.lineTo(rx, ry + radius);
  ctx.quadraticCurveTo(rx, ry, rx + radius, ry);
  ctx.closePath();

  ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
  ctx.fill();

  ctx.lineWidth = options.isHero ? 5 : 3.5;
  ctx.strokeStyle = options.isHero
    ? "#34D399"
    : options.isFlying
      ? "#38BDF8"
      : "rgba(226, 232, 240, 0.75)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 32px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(name.slice(0, 24), canvas.width / 2, 48);

  ctx.fillStyle = options.isHero
    ? "#A7F3D0"
    : options.isFlying
      ? "#BAE6FD"
      : "#E2E8F0";
  ctx.font = "600 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText(badge.slice(0, 32), canvas.width / 2, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.58, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function createSkyFlightCurve(
  profile: FlightProfile,
  slotIndex: number,
  isHero: boolean
): THREE.CatmullRomCurve3 {
  const numPts = 8;
  const points: THREE.Vector3[] = [];
  const radius = isHero
    ? Math.min(2.75, Math.max(1.85, profile.orbitRadius * 0.36))
    : profile.orbitRadius + (slotIndex % 3) * 1.15;
  const baseAlt = isHero
    ? Math.max(2.35, profile.altitude * 0.68)
    : profile.altitude + (slotIndex % 3) * 0.72;
  const angleOffset = slotIndex * 1.15;
  const verticalAmp = profile.mode === "sky-orbit" ? 0.55 : 0.25;

  for (let i = 0; i < numPts; i++) {
    const theta = (i / numPts) * Math.PI * 2 + angleOffset;
    const radialWave = 1 + 0.14 * Math.sin(theta * 2 + slotIndex);
    const r = radius * radialWave;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r * (isHero ? 0.85 : 0.92);
    const y = baseAlt + Math.sin(theta * 2 + slotIndex * 0.9) * verticalAmp;
    points.push(new THREE.Vector3(x, y, z));
  }

  return new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.5);
}

const _tmpPos = new THREE.Vector3();
const _tmpTan = new THREE.Vector3();
const _tmpNextTan = new THREE.Vector3();

export function sampleFlightPose(
  curve: THREE.CatmullRomCurve3,
  u: number,
  bankFactor: number
): SampledFlightPose {
  const normalizedU = ((u % 1) + 1) % 1;
  const aheadU = (normalizedU + 0.025) % 1;

  curve.getPointAt(normalizedU, _tmpPos);
  curve.getTangentAt(normalizedU, _tmpTan);
  curve.getTangentAt(aheadU, _tmpNextTan);

  const yaw = Math.atan2(_tmpTan.x, _tmpTan.z);
  const clampedY = Math.max(-0.45, Math.min(0.45, _tmpTan.y));
  const pitch = -Math.asin(clampedY) * 0.55;
  const crossY = _tmpTan.x * _tmpNextTan.z - _tmpTan.z * _tmpNextTan.x;
  const roll = Math.max(-0.45, Math.min(0.45, crossY * 14 * bankFactor));

  return {
    position: _tmpPos.clone(),
    yaw,
    pitch,
    roll,
  };
}

let cachedShadowBlobTex: THREE.CanvasTexture | null = null;

function getShadowBlobTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedShadowBlobTex) return cachedShadowBlobTex;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, "rgba(8, 16, 12, 0.52)");
  grad.addColorStop(0.55, "rgba(8, 16, 12, 0.24)");
  grad.addColorStop(1, "rgba(8, 16, 12, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedShadowBlobTex = tex;
  return tex;
}

export function createGroundShadowBlob(): THREE.Mesh {
  const tex = getShadowBlobTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex ?? undefined,
    color: tex ? "#FFFFFF" : "#0A1410",
    transparent: true,
    opacity: tex ? 0.85 : 0.28,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}
