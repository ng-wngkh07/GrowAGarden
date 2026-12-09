import * as THREE from "three";
import type { CharizardBranch } from "@/lib/catalog";
import type { AnimeCharacterRig } from "./animeCharacterFactory";

export interface FinisherCutsceneHandle {
  update: (dt: number, camera: THREE.PerspectiveCamera, targetOut: THREE.Vector3) => boolean;
  dispose: () => void;
}

const FINISHER_DURATION = 5.5;

export function createFinisherCutscene(options: {
  scene: THREE.Scene;
  itemId: string;
  evolutionBranch?: CharizardBranch | null;
  characterRig: AnimeCharacterRig | null;
}): FinisherCutsceneHandle {
  const { scene, itemId, evolutionBranch, characterRig } = options;
  const fxGroup = new THREE.Group();
  scene.add(fxGroup);

  let elapsed = 0;
  let disposed = false;

  const isBlueFire = itemId === "charizard" && evolutionBranch === "mega-x";
  const primaryCol =
    itemId === "goku" || itemId === "doraemon"
      ? "#38BDF8"
      : itemId === "pikachu"
        ? "#FACC15"
        : itemId === "gojo"
          ? "#A855F7"
          : itemId === "asta" || itemId === "ichigo" || itemId === "luffy"
            ? "#EF4444"
            : itemId === "charizard"
              ? isBlueFire
                ? "#38BDF8"
                : "#F97316"
              : "#F59E0B";

  const flashLight = new THREE.PointLight(primaryCol, 0, 26, 1.4);
  flashLight.position.set(0, 1.5, 1.2);
  fxGroup.add(flashLight);

  // Charge Sphere
  const chargeCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 20, 16),
    new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.92 })
  );
  chargeCore.position.set(0, 1.25, 0.55);
  fxGroup.add(chargeCore);

  // Signature 3D Attack Meshes
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  fxGroup.add(beamGroup);

  const shockwave = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.08, 10, 40),
    new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.85 })
  );
  shockwave.rotation.x = Math.PI / 2;
  shockwave.position.y = 0.25;
  shockwave.visible = false;
  fxGroup.add(shockwave);

  if (itemId === "goku" || itemId === "doraemon" || itemId === "charizard" || itemId === "gojo") {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.72, 16, 20),
      new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.88 })
    );
    beam.rotation.x = Math.PI / 2;
    beam.position.set(0, 1.25, 8.2);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#FFFFFF" })
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.25, 8.2);
    beamGroup.add(beam, core);
  } else if (itemId === "pikachu") {
    for (let i = 0; i < 6; i++) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.14, 14, 8),
        new THREE.MeshBasicMaterial({ color: "#FEF08A" })
      );
      bolt.position.set(Math.cos((i / 6) * Math.PI * 2) * 1.4, 7.2, Math.sin((i / 6) * Math.PI * 2) * 1.4);
      bolt.rotation.z = (Math.random() - 0.5) * 0.25;
      beamGroup.add(bolt);
    }
  } else if (itemId === "ichigo" || itemId === "asta" || itemId === "tanjiro") {
    const slash = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.24, 10, 36, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.92 })
    );
    slash.position.set(0, 1.5, 2.2);
    slash.rotation.z = -0.35;
    beamGroup.add(slash);
  } else if (itemId === "luffy") {
    const fist = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 20, 16),
      new THREE.MeshBasicMaterial({ color: "#18181B" })
    );
    const fistAura = new THREE.Mesh(
      new THREE.SphereGeometry(1.82, 18, 14),
      new THREE.MeshBasicMaterial({ color: "#EF4444", transparent: true, opacity: 0.45 })
    );
    fist.position.set(0, 3.2, 1.4);
    fistAura.position.copy(fist.position);
    beamGroup.add(fist, fistAura);
  } else {
    // Naruto Rasenshuriken / Botanical Golden Burst
    const disc = new THREE.Mesh(
      new THREE.TorusGeometry(1.8, 0.18, 8, 32),
      new THREE.MeshBasicMaterial({ color: primaryCol })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 1.6, 1.8);
    beamGroup.add(disc);
  }

  return {
    update(dt, camera, targetOut) {
      if (disposed) return false;
      elapsed += dt;
      const t = elapsed / FINISHER_DURATION;

      // Zoom camera cleanly around the active character/plant
      const orbitAng = 0.2 + elapsed * 0.45;
      const dist = t < 0.32 ? 5.6 - t * 6.5 : 3.5 + (t - 0.32) * 3.2;
      const camGoal = new THREE.Vector3(
        Math.sin(orbitAng) * dist,
        1.75 + Math.sin(t * Math.PI) * 0.65,
        Math.cos(orbitAng) * dist
      );
      camera.position.lerp(camGoal, Math.min(1, dt * 4.5));
      targetOut.lerp(new THREE.Vector3(0, 1.25, 0), Math.min(1, dt * 6));

      if (t < 0.38) {
        characterRig?.setPoseMode("charge");
        const s = 0.25 + (t / 0.38) * 1.4;
        chargeCore.scale.setScalar(s);
        flashLight.intensity = 3.5 * (t / 0.38);
      } else {
        characterRig?.setPoseMode("finisher");
        chargeCore.scale.setScalar(0.8);
        beamGroup.visible = true;
        shockwave.visible = true;
        const releaseT = (t - 0.38) / 0.62;
        flashLight.intensity = Math.max(0, 7.5 * (1 - releaseT));
        shockwave.scale.setScalar(1 + releaseT * 7.5);
        (shockwave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - releaseT));

        if (itemId === "luffy") {
          beamGroup.position.y = Math.max(-2.2, -releaseT * 2.4);
        } else {
          beamGroup.rotation.z += dt * 4.5;
        }
      }

      if (elapsed >= FINISHER_DURATION) {
        characterRig?.setPoseMode("idle");
        return false;
      }
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      characterRig?.setPoseMode("idle");
      scene.remove(fxGroup);
      fxGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
