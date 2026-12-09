import * as THREE from "three";
import type { FlightProfile } from "@/lib/catalog";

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

  return false;
}

export function computeGroundCompanionSlots(count: number): GroundSlot[] {
  if (count <= 0) return [];
  const slots: GroundSlot[] = [];
  const rings = [3.9, 6.4, 9.1, 11.8];
  const goldenAngle = 2.399963229728653;

  let attempt = 0;
  while (slots.length < count && attempt < count * 8 + 24) {
    const ringIdx = Math.floor(attempt / 7) % rings.length;
    const radius = rings[ringIdx] + (attempt % 3) * 0.45;
    const angle = -Math.PI * 0.85 + attempt * goldenAngle;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const tooClose = slots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.35);
    if (!tooClose && !isReservedGardenLandmark(x, z)) {
      // Face toward viewer camera at front (+Z) with subtle inward turn toward garden center
      const yaw = Math.atan2(-x * 0.45, 7.5 - z);
      slots.push({ x, z, yaw });
    }
    attempt += 1;
  }

  // Fallback slots if candidate count is extreme
  while (slots.length < count) {
    const idx = slots.length;
    const angle = (idx / count) * Math.PI * 2 + 0.5;
    const radius = 8.0 + Math.floor(idx / 8) * 2.5;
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
