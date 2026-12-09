"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { GraphicsQuality } from "@/lib/db";
import type { WeatherState } from "@/lib/xp-engine";
import type { AppState, FinisherEvent, MaturePlant, SerializedCollectionItem } from "@/lib/types";
import {
  createGardenEnvironment,
  getTerrainHeight,
  type GardenEnvironmentHandle,
  type TimeOfDay,
} from "@/lib/scene3d/gardenEnvironment";
import {
  createPlantRig,
  updateSharedFloraWind,
  type RealisticPlantRig,
} from "@/lib/scene3d/realisticPlantFactory";
import {
  createAnimeCharacterRig,
  type AnimeCharacterRig,
} from "@/lib/scene3d/animeCharacterFactory";
import {
  createFinisherCutscene,
  type FinisherCutsceneHandle,
} from "@/lib/scene3d/finisherCutscene";
import { detectHardwareGpuProfile } from "@/lib/scene3d/gpuProfile";

export type { TimeOfDay };

interface GardenScene3DProps {
  viewMode: "nursery" | "forest";
  timeOfDay: TimeOfDay;
  weather: WeatherState;
  activeBiomeId: string;
  graphicsQuality: GraphicsQuality;
  activeCompanion: SerializedCollectionItem | null;
  activePlant: AppState["activePlant"];
  maturePlants: MaturePlant[];
  isStudying: boolean;
  goldenChancePct: number;
  forceSilhouette?: boolean;
  finisherSignal: { key: number; event: FinisherEvent } | null;
  onFinisherFinished: () => void;
  onSelectMaturePlant: (plant: MaturePlant) => void;
  onGpuDetected?: (info: { tier: string; gpuName: string }) => void;
}

const FALLBACK_GRADIENTS: Record<TimeOfDay, string> = {
  dawn: "linear-gradient(180deg, #6E92BE 0%, #FAD1B5 60%, #7BA96D 100%)",
  day: "linear-gradient(180deg, #5AA6E2 0%, #D5EEFA 58%, #5D9C53 100%)",
  sunset: "linear-gradient(180deg, #4B5B8D 0%, #F8A978 60%, #587243 100%)",
  night: "linear-gradient(180deg, #0A1326 0%, #1C2E52 60%, #203A27 100%)",
};

export function GardenScene3D({
  viewMode,
  timeOfDay,
  weather,
  activeBiomeId,
  graphicsQuality,
  activeCompanion,
  activePlant,
  maturePlants,
  isStudying,
  goldenChancePct,
  forceSilhouette = false,
  finisherSignal,
  onFinisherFinished,
  onSelectMaturePlant,
  onGpuDetected,
}: GardenScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const onSelectRef = useRef(onSelectMaturePlant);
  onSelectRef.current = onSelectMaturePlant;

  const onFinisherFinishedRef = useRef(onFinisherFinished);
  onFinisherFinishedRef.current = onFinisherFinished;

  const onGpuDetectedRef = useRef(onGpuDetected);
  onGpuDetectedRef.current = onGpuDetected;

  const matureById = useMemo(
    () => new Map(maturePlants.map((p) => [p.id, p])),
    [maturePlants]
  );
  const matureByIdRef = useRef(matureById);
  matureByIdRef.current = matureById;

  const timeRef = useRef(timeOfDay);
  timeRef.current = timeOfDay;

  const weatherRef = useRef(weather);
  weatherRef.current = weather;

  const studyingRef = useRef(isStudying);
  studyingRef.current = isStudying;

  const heroLevel = activeCompanion?.level ?? activePlant?.level ?? 1;

  const cameraTargetGoals = useRef<{
    camPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    dirty: boolean;
  }>({
    camPos: new THREE.Vector3(0.3, 2.2, 5.8),
    targetPos: new THREE.Vector3(0, 1.05, 0),
    dirty: false,
  });

  useEffect(() => {
    if (viewMode === "forest") {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0, 7.8, 15.2),
        targetPos: new THREE.Vector3(0, 1.2, -1.0),
        dirty: true,
      };
    } else if (activeCompanion?.category === "character") {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.4, 2.1, 5.1),
        targetPos: new THREE.Vector3(0, 1.15, 0),
        dirty: true,
      };
    } else if (heroLevel <= 2) {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.3, 2.0, 5.4),
        targetPos: new THREE.Vector3(0, 0.95, 0),
        dirty: true,
      };
    } else {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.5, 2.8, 7.8),
        targetPos: new THREE.Vector3(0, 1.65, 0),
        dirty: true,
      };
    }
  }, [viewMode, heroLevel, activeCompanion?.category]);

  const heroSignature = useMemo(() => {
    const compSig = activeCompanion
      ? `${activeCompanion.itemId}:${activeCompanion.category}:${activeCompanion.level}:${activeCompanion.evolutionBranch ?? "none"}`
      : "no-comp";
    const activeSig = activePlant
      ? `${activePlant.id}:${activePlant.speciesId}:${activePlant.level}:${goldenChancePct > 0 || activePlant.goldenCount > 0 ? 1 : 0}`
      : "none";
    const matureSig = maturePlants
      .map((p) => `${p.id}:${p.speciesId}:${p.goldenCount > 0 ? 1 : 0}`)
      .join("|");
    return `${compSig}__${activeSig}__${matureSig}__sil:${forceSilhouette ? 1 : 0}`;
  }, [activeCompanion, activePlant, maturePlants, goldenChancePct, forceSilhouette]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const envHandleRef = useRef<GardenEnvironmentHandle | null>(null);
  const rigsRef = useRef<RealisticPlantRig[]>([]);
  const heroCharRigRef = useRef<AnimeCharacterRig | null>(null);
  const finisherRef = useRef<FinisherCutsceneHandle | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gpuProfile = detectHardwareGpuProfile(renderer.getContext(), graphicsQuality);
    onGpuDetectedRef.current?.({ tier: gpuProfile.tier, gpuName: gpuProfile.gpuName });

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gpuProfile.maxDpr));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type =
      gpuProfile.tier === "low" ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 165);
    camera.position.copy(cameraTargetGoals.current.camPos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.target.copy(cameraTargetGoals.current.targetPos);
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 3.2;
    controls.maxDistance = 26;

    const envHandle = createGardenEnvironment(scene, gpuProfile);
    envHandle.setBiome(activeBiomeId);
    envHandleRef.current = envHandle;

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (gpuProfile.enableBloom) {
      try {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          gpuProfile.bloomStrength,
          0.55,
          0.86
        );
        composer.addPass(bloomPass);
      } catch {
        composer = null;
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const findRigForObj = (obj: THREE.Object3D | null): RealisticPlantRig | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        const hit = rigsRef.current.find((r) => r.root === cur);
        if (hit) return hit;
        cur = cur.parent;
      }
      return null;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      cameraTargetGoals.current.dirty = false;
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        rigsRef.current.map((r) => r.root),
        true
      );
      renderer.domElement.style.cursor = hits.length > 0 ? "pointer" : "grab";
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        rigsRef.current.map((r) => r.root),
        true
      );

      if (hits.length > 0) {
        const rig = findRigForObj(hits[0].object);
        if (rig) {
          rig.rustleBoost = 1.0;
          const pid = rig.root.userData.plantId as string | undefined;
          if (pid) {
            const matched = matureByIdRef.current.get(pid);
            if (matched) {
              onSelectRef.current(matched);
            }
          }
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer?.setSize(w, h);
        bloomPass?.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const reduceMotion = reducedMotionQuery.matches;

      if (finisherRef.current) {
        controls.enabled = false;
        const keepGoing = finisherRef.current.update(dt, camera, controls.target);
        if (!keepGoing) {
          finisherRef.current.dispose();
          finisherRef.current = null;
          controls.enabled = true;
          cameraTargetGoals.current.dirty = true;
          onFinisherFinishedRef.current();
        }
      } else {
        controls.enabled = true;
        if (cameraTargetGoals.current.dirty) {
          camera.position.lerp(cameraTargetGoals.current.camPos, 0.08);
          controls.target.lerp(cameraTargetGoals.current.targetPos, 0.08);
          if (camera.position.distanceTo(cameraTargetGoals.current.camPos) < 0.05) {
            cameraTargetGoals.current.dirty = false;
          }
        }
      }

      const w = weatherRef.current;
      const weatherWind =
        w === "clear" ? 1.0 : w === "drizzle" ? 1.25 : w === "rain" ? 1.7 : 2.55;
      const studyWind = studyingRef.current ? 1.15 : 1.0;
      const totalWind = weatherWind * studyWind;

      envHandle.updateAtmosphere(timeRef.current, w, t, dt, reduceMotion);

      if (!reduceMotion) {
        updateSharedFloraWind(t, totalWind);
        for (const rig of rigsRef.current) {
          rig.update(t, totalWind, dt);
        }
        heroCharRigRef.current?.update(t, dt);
      }

      controls.update();
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      finisherRef.current?.dispose();
      finisherRef.current = null;
      heroCharRigRef.current?.dispose();
      heroCharRigRef.current = null;
      for (const rig of rigsRef.current) {
        scene.remove(rig.root);
        rig.dispose();
      }
      rigsRef.current = [];
      envHandle.dispose();
      envHandleRef.current = null;
      composer?.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      sceneRef.current = null;
      renderer.dispose();
    };
    // Recreate renderer only when graphicsQuality tier changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphicsQuality]);

  // Switch biome live without destroying WebGL context
  useEffect(() => {
    envHandleRef.current?.setBiome(activeBiomeId);
  }, [activeBiomeId]);

  // Populate center hero (Anime Character OR Plant) & matured forest plants
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (heroCharRigRef.current) {
      scene.remove(heroCharRigRef.current.root);
      heroCharRigRef.current.dispose();
      heroCharRigRef.current = null;
    }

    for (const oldRig of rigsRef.current) {
      scene.remove(oldRig.root);
      oldRig.dispose();
    }
    rigsRef.current = [];

    const nextRigs: RealisticPlantRig[] = [];

    if (activeCompanion && activeCompanion.category === "character") {
      const charRig = createAnimeCharacterRig(activeCompanion.itemId, activeCompanion.level, {
        evolutionBranch: activeCompanion.evolutionBranch,
        silhouette: Boolean(forceSilhouette),
      });
      charRig.root.position.set(0, 0, 0);
      scene.add(charRig.root);
      heroCharRigRef.current = charRig;
    } else if (activeCompanion && activeCompanion.item.plantSpecies) {
      const heroRig = createPlantRig(activeCompanion.item.plantSpecies, activeCompanion.level, {
        showGoldenFruits: goldenChancePct > 0 || Boolean(activePlant && activePlant.goldenCount > 0),
        targetMaxHeight: 4.8,
        useLod: false,
        phaseOffset: 0.2,
        silhouette: Boolean(forceSilhouette),
      });
      heroRig.root.position.set(0, 0, 0);
      scene.add(heroRig.root);
      nextRigs.push(heroRig);
    } else if (activePlant) {
      const heroRig = createPlantRig(activePlant.species, activePlant.level, {
        showGoldenFruits: goldenChancePct > 0 || activePlant.goldenCount > 0,
        targetMaxHeight: 4.8,
        useLod: false,
        phaseOffset: 0.2,
        silhouette: Boolean(forceSilhouette),
      });
      heroRig.root.position.set(0, 0, 0);
      scene.add(heroRig.root);
      nextRigs.push(heroRig);
    }

    // Matured plants placed organically in the outer forest rings
    maturePlants.forEach((plant, idx) => {
      const ringCap = 6;
      const ringIdx = Math.floor(idx / ringCap);
      const posInRing = idx % ringCap;
      const angle = (posInRing / ringCap) * Math.PI * 2 + ringIdx * 0.55 + 0.4;
      const radius = 5.4 + ringIdx * 3.4;
      const px = Math.cos(angle) * radius;
      const pz = Math.sin(angle) * radius;
      const py = getTerrainHeight(px, pz);

      const mRig = createPlantRig(plant.species, 5, {
        plantId: plant.id,
        showGoldenFruits: plant.goldenCount > 0,
        targetMaxHeight: 4.5,
        useLod: true,
        phaseOffset: idx * 0.85 + 0.5,
      });
      mRig.root.position.set(px, py, pz);
      mRig.root.rotation.y = angle + Math.PI * 0.3;
      scene.add(mRig.root);
      nextRigs.push(mRig);
    });

    rigsRef.current = nextRigs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroSignature, graphicsQuality]);

  // Trigger 3D Zoom Finisher Cutscene
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !camera || !controls || !finisherSignal) return;
    finisherRef.current?.dispose();
    finisherRef.current = createFinisherCutscene({
      scene,
      camera,
      initialTarget: controls.target,
      itemId: finisherSignal.event.itemId,
      evolutionBranch: finisherSignal.event.evolutionBranch,
      characterRig: heroCharRigRef.current,
    });
  }, [finisherSignal]);

  if (webglFailed) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3 text-white transition-colors duration-700"
        style={{ background: FALLBACK_GRADIENTS[timeOfDay] }}
      >
        <p className="rounded-2xl bg-black/40 px-5 py-3 text-sm font-medium backdrop-blur-sm">
          Trình duyệt/GPU hiện chưa hỗ trợ WebGL 3D. Vui lòng bật tăng tốc phần cứng để xem khu vườn 3D.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      style={{ background: FALLBACK_GRADIENTS[timeOfDay] }}
      aria-label="Khu vườn 3D tương tác"
    />
  );
}
