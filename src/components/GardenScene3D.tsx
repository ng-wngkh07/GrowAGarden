"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { characterShaderPool } from "@/lib/scene3d/characterShaderPool";
import { inspectAccessories, poseMeter } from "@/lib/scene3d/poseMeter";
import { nextLobbyFrame } from "@/lib/scene3d/lobby";
import { createBudOwl, type CompanionMode } from "@/lib/scene3d/budOwl";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  getEffectiveFlightProfile,
  type FlightProfile,
} from "@/lib/catalog";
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
import {
  computeGroundCompanionSlots,
  createCompanionPedestal,
  createFloatingNameplate,
  createGroundShadowBlob,
  createSkyFlightCurve,
  sampleFlightPose,
} from "@/lib/scene3d/worldLayout";

export type { TimeOfDay };

interface GardenScene3DProps {
  viewMode: "nursery" | "forest";
  timeOfDay: TimeOfDay;
  weather: WeatherState;
  activeBiomeId: string;
  graphicsQuality: GraphicsQuality;
  activeCompanion: SerializedCollectionItem | null;
  collection?: SerializedCollectionItem[];
  inspectModel?: boolean;
  ensembleMode?: boolean;
  activePlant: AppState["activePlant"];
  maturePlants: MaturePlant[];
  companionMode?: CompanionMode;
  celebration?: number;
  isStudying: boolean;
  goldenChancePct: number;
  forceSilhouette?: boolean;
  finisherSignal: { key: number; event: FinisherEvent } | null;
  onFinisherFinished: () => void;
  onSelectMaturePlant: (plant: MaturePlant) => void;
  onSelectCompanion?: (itemId: string) => void;
  onGpuDetected?: (info: { tier: string; gpuName: string }) => void;
}

interface ActiveCharEntry {
  itemId: string;
  isHero: boolean;
  rig: AnimeCharacterRig;
  nameplate?: THREE.Sprite | null;
  nameplateHeight?: number;
  flight?: {
    profile: FlightProfile;
    curve: THREE.CatmullRomCurve3;
    phase: number;
    shadowBlob: THREE.Mesh;
  };
}

const FALLBACK_GRADIENTS: Record<TimeOfDay, string> = {
  dawn: "linear-gradient(180deg, #6E92BE 0%, #FAD1B5 60%, #7BA96D 100%)",
  day: "linear-gradient(180deg, #5AA6E2 0%, #D5EEFA 58%, #5D9C53 100%)",
  sunset: "linear-gradient(180deg, #4B5B8D 0%, #F8A978 60%, #587243 100%)",
  night: "linear-gradient(180deg, #0A1326 0%, #1C2E52 60%, #203A27 100%)",
};

// Keep at most one outgoing hero while the replacement is loading.
function releasePrevious(slot: { current: AnimeCharacterRig | null }) {
  const rig = slot.current;
  if (!rig) return;
  slot.current = null;
  rig.root.removeFromParent();
  rig.dispose();
}

async function uploadTextures(renderer: THREE.WebGLRenderer, roots: THREE.Object3D[], current: () => boolean) {
  const textures = new Set<THREE.Texture>();
  for (const root of roots) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!material) continue;
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture && value.image && !value.isRenderTargetTexture) textures.add(value);
        }
      }
    });
  }
  let started = performance.now();
  let pixels = 0;
  let uploadedInSlice = 0;
  for (const texture of textures) {
    if (!current()) return;
    if (uploadedInSlice > 0 && (pixels >= 2_097_152 || performance.now() - started >= 4.0)) {
      pixels = 0;
      uploadedInSlice = 0;
      await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      if (!current()) return;
      started = performance.now();
    }
    renderer.initTexture(texture);
    uploadedInSlice++;
    const image = texture.image as { width?: number; height?: number };
    pixels += (image.width ?? 0) * (image.height ?? 0);
  }
}

export function GardenScene3D({
  viewMode,
  timeOfDay,
  weather,
  activeBiomeId,
  graphicsQuality,
  activeCompanion,
  collection,
  companionMode,
  celebration = 0,
  inspectModel = false,
  ensembleMode = false,
  activePlant,
  maturePlants,
  isStudying,
  goldenChancePct,
  forceSilhouette = false,
  finisherSignal,
  onFinisherFinished,
  onSelectMaturePlant,
  onSelectCompanion,
  onGpuDetected,
}: GardenScene3DProps) {
  const meterRef = useRef<ReturnType<typeof poseMeter> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const onSelectRef = useRef(onSelectMaturePlant);
  onSelectRef.current = onSelectMaturePlant;

  const onSelectCompanionRef = useRef(onSelectCompanion);
  onSelectCompanionRef.current = onSelectCompanion;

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

  const companionRef = useRef({ companionMode, celebration });
  companionRef.current = { companionMode, celebration };
  const studyingRef = useRef(isStudying);
  studyingRef.current = isStudying;

  const visibleCompanions = useMemo(() => {
    const map = new Map<string, SerializedCollectionItem>();
    if (activeCompanion && activeCompanion.category !== "biome") {
      map.set(activeCompanion.itemId, activeCompanion);
    }
    if (collection && collection.length > 0) {
      for (const entry of collection) {
        if (entry.category !== "biome" && !map.has(entry.itemId)) {
          map.set(entry.itemId, entry);
        }
      }
    }
    return Array.from(map.values());
  }, [activeCompanion, collection]);

  const heroFlightProfile = useMemo(() => {
    if (inspectModel || !activeCompanion || activeCompanion.category !== "character" || forceSilhouette) {
      return null;
    }
    return getEffectiveFlightProfile(
      activeCompanion.item,
      activeCompanion.level,
      activeCompanion.evolutionBranch
    );
  }, [activeCompanion, forceSilhouette, inspectModel]);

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
    if (inspectModel) {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0, 1.75, 6.6),
        targetPos: new THREE.Vector3(0, 1.35, 0),
        dirty: true,
      };
    } else if (viewMode === "forest") {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0, 7.8, 15.2),
        targetPos: new THREE.Vector3(0, 1.2, -1.0),
        dirty: true,
      };
    } else if (ensembleMode || visibleCompanions.length >= 4) {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.8, 5.4, 14.4),
        targetPos: new THREE.Vector3(0, 2.0, -0.4),
        dirty: true,
      };
    } else if (visibleCompanions.length > 1) {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.2, 3.9, 11.2),
        targetPos: new THREE.Vector3(0, 1.45, -0.2),
        dirty: true,
      };
    } else if (heroFlightProfile) {
      cameraTargetGoals.current = {
        camPos: new THREE.Vector3(0.7, 3.9, 10.2),
        targetPos: new THREE.Vector3(0, 2.55, 0),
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
  }, [
    viewMode,
    inspectModel,
    activeCompanion?.itemId,
    heroLevel,
    activeCompanion?.category,
    ensembleMode,
    visibleCompanions.length,
    heroFlightProfile,
  ]);

  const heroSignature = useMemo(() => {
    const heroId = activeCompanion?.itemId ?? "no-hero";
    const colSig = visibleCompanions
      .map(
        (c) =>
          `${c.itemId}:${c.category}:${c.level}:${c.xp}:${c.evolutionBranch ?? "none"}:${c.itemId === heroId ? "H" : "C"}`
      )
      .join(",");
    const activeSig = activePlant
      ? `${activePlant.id}:${activePlant.speciesId}:${activePlant.level}:${goldenChancePct > 0 || activePlant.goldenCount > 0 ? 1 : 0}`
      : "none";
    const matureSig = maturePlants
      .map((p) => `${p.id}:${p.speciesId}:${p.goldenCount > 0 ? 1 : 0}`)
      .join("|");
    return `${heroId}__${colSig}__${activeSig}__${matureSig}__inspect:${inspectModel}__ens:${ensembleMode ? 1 : 0}__sil:${forceSilhouette ? 1 : 0}`;
  }, [
    activeCompanion?.itemId,
    visibleCompanions,
    activePlant,
    maturePlants,
    goldenChancePct,
    ensembleMode,
    inspectModel,
    forceSilhouette,
  ]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const envHandleRef = useRef<GardenEnvironmentHandle | null>(null);
  const rigsRef = useRef<RealisticPlantRig[]>([]);
  const charEntriesRef = useRef<ActiveCharEntry[]>([]);
  const auxObjectsRef = useRef<THREE.Object3D[]>([]);
  const shaderPool = useRef<ReturnType<typeof characterShaderPool> | null>(null);
  const previousHero = useRef<AnimeCharacterRig | null>(null);
  const heroCharRigRef = useRef<AnimeCharacterRig | null>(null);
  const finisherRef = useRef<FinisherCutsceneHandle | null>(null);
  const finisherItemIdRef = useRef<string | null>(null);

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
    renderer.debug.checkShaderErrors = false;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, gpuProfile.maxDpr));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type =
      gpuProfile.tier === "low" ? THREE.BasicShadowMap : THREE.PCFShadowMap;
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
    rendererRef.current = renderer;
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
    controls.maxDistance = 38;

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

    shaderPool.current = characterShaderPool(renderer, camera, scene, () => composer?.readBuffer ?? null);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getInteractiveRoots = () => [
      ...rigsRef.current.map((r) => r.root),
      ...charEntriesRef.current.map((c) => c.rig.root),
      ...auxObjectsRef.current,
    ];

    const findInteractiveMeta = (
      obj: THREE.Object3D | null
    ): { rig?: RealisticPlantRig; plantId?: string; companionItemId?: string } => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        const matchedRig = rigsRef.current.find((r) => r.root === cur);
        const plantId = cur.userData.plantId as string | undefined;
        const companionItemId = cur.userData.companionItemId as string | undefined;
        if (matchedRig || plantId || companionItemId) {
          return { rig: matchedRig, plantId, companionItemId };
        }
        cur = cur.parent;
      }
      return {};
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
      const hits = raycaster.intersectObjects(getInteractiveRoots(), true);
      renderer.domElement.style.cursor = hits.length > 0 ? "pointer" : "grab";
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(getInteractiveRoots(), true);

      if (hits.length > 0) {
        const meta = findInteractiveMeta(hits[0].object);
        if (meta.rig) {
          meta.rig.rustleBoost = 1.0;
        }
        if (meta.plantId) {
          const matched = matureByIdRef.current.get(meta.plantId);
          if (matched) {
            onSelectRef.current(matched);
            return;
          }
        }
        if (meta.companionItemId) {
          onSelectCompanionRef.current?.(meta.companionItemId);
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
    const owl = createBudOwl();
    owl.root.position.set(1.06, getTerrainHeight(1.06, .52), .52);
    scene.add(owl.root);
    let lastCelebration = companionRef.current.celebration;
    let t = 0, lastFrame = 0, deadline = 0;
    let rafId = 0;

    const animate = (now = performance.now()) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden) return;

      const next = nextLobbyFrame(now, deadline);
      if (next === null && !finisherRef.current) return;
      deadline = finisherRef.current ? now : next ?? now;
      const dt = THREE.MathUtils.clamp((now - lastFrame) / 1000, 0, 0.05);
      lastFrame = now;
      t += dt;
      const reduceMotion = reducedMotionQuery.matches;

      const finisherRunning = Boolean(finisherRef.current);
      const companion = companionRef.current;
      owl.root.visible = !!companion.companionMode && !finisherRunning;
      if (owl.root.visible && companion.companionMode) {
        const cheer = lastCelebration !== companion.celebration;
        lastCelebration = companion.celebration;
        owl.step(dt, companion.companionMode, reduceMotion, cheer);
      }
      if (finisherRef.current) {
        controls.enabled = false;
        const activeEntry =
          charEntriesRef.current.find((e) => e.itemId === finisherItemIdRef.current) ??
          charEntriesRef.current.find((e) => e.isHero);
        if (activeEntry) {
          activeEntry.rig.root.position.set(0, activeEntry.flight ? 0.15 : 0, 0);
          activeEntry.rig.root.rotation.set(0, 0, 0);
          activeEntry.rig.root.updateMatrixWorld(true);
          if (activeEntry.flight) activeEntry.flight.shadowBlob.visible = false;
          if (activeEntry.nameplate) activeEntry.nameplate.visible = false;
        }
        const keepGoing = finisherRef.current.update(dt, camera, controls.target);
        if (activeEntry) {
          activeEntry.rig.update(t, dt);
        }
        if (!keepGoing) {
          finisherRef.current.dispose();
          finisherRef.current = null;
          finisherItemIdRef.current = null;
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

      envHandle.updateAtmosphere(timeRef.current, w, t, dt, reduceMotion, charEntriesRef.current.length > 0);

      if (!reduceMotion) {
        updateSharedFloraWind(t, totalWind);
        for (const rig of rigsRef.current) {
          rig.update(t, totalWind, dt);
        }
        for (const entry of charEntriesRef.current) {
          const isFinisherActor =
            finisherRunning &&
            (entry.itemId === finisherItemIdRef.current || entry.isHero);
          if (isFinisherActor) continue;

          entry.rig.update(t, dt);
          if (entry.isHero && meterRef.current && !finisherRunning) {
            const sample = meterRef.current(now);
            if (sample.frames % 10 === 0) {
              const payload =
                sample.frames >= 100
                  ? {
                      ...sample,
                      accessories: inspectAccessories(entry.rig.accessoryGroup, entry.rig.modelRoot),
                    }
                  : sample;
              container.dataset.poseSample = JSON.stringify(payload);
            }
            if (sample.frames >= 100) meterRef.current = null;
          }
          if (entry.flight) {
            const u = ((t * entry.flight.profile.speed) / (Math.PI * 2) + entry.flight.phase) % 1;
            const pose = sampleFlightPose(entry.flight.curve, u, entry.flight.profile.bankFactor);
            entry.rig.root.position.copy(pose.position);
            entry.rig.root.rotation.order = "YXZ";
            entry.rig.root.rotation.set(pose.pitch, pose.yaw, pose.roll);

            const groundY = getTerrainHeight(pose.position.x, pose.position.z);
            const alt = Math.max(0.2, pose.position.y - groundY);
            const blobScale = Math.max(0.55, 1.35 - alt * 0.08);
            entry.flight.shadowBlob.visible = true;
            entry.flight.shadowBlob.position.set(pose.position.x, groundY + 0.04, pose.position.z);
            entry.flight.shadowBlob.scale.setScalar(blobScale);
            const mat = entry.flight.shadowBlob.material as THREE.MeshBasicMaterial;
            mat.opacity = Math.max(0.18, 0.72 - alt * 0.06);
            if (entry.nameplate) {
              entry.nameplate.visible = true;
              entry.nameplate.position.set(
                pose.position.x,
                pose.position.y + (entry.nameplateHeight ?? 2.55),
                pose.position.z
              );
            }
          }
        }
      }

      if (previousHero.current && !reduceMotion) previousHero.current.update(t, dt);
      controls.update();
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      (window as unknown as Record<string, unknown>).__cloudGardenMetrics = {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        retainedShaders: shaderPool.current?.retainedCount() ?? 0,
      };
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      scene.remove(owl.root);
      owl.dispose();
      controls.dispose();
      finisherRef.current?.dispose();
      finisherRef.current = null;
      heroCharRigRef.current = null;
      releasePrevious(previousHero);
      for (const entry of charEntriesRef.current) {
        scene.remove(entry.rig.root);
        entry.rig.dispose();
        if (entry.flight) {
          scene.remove(entry.flight.shadowBlob);
          entry.flight.shadowBlob.geometry.dispose();
          if (Array.isArray(entry.flight.shadowBlob.material)) {
            entry.flight.shadowBlob.material.forEach((m) => m.dispose());
          } else {
            entry.flight.shadowBlob.material.dispose();
          }
        }
      }
      charEntriesRef.current = [];
      for (const rig of rigsRef.current) {
        scene.remove(rig.root);
        rig.dispose();
      }
      rigsRef.current = [];
      for (const aux of auxObjectsRef.current) {
        scene.remove(aux);
        aux.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material?.dispose();
          } else if (obj instanceof THREE.Sprite) {
            obj.material.map?.dispose();
            obj.material.dispose();
          }
        });
      }
      auxObjectsRef.current = [];
      envHandle.dispose();
      envHandleRef.current = null;
      shaderPool.current?.dispose();
      shaderPool.current = null;
      composer?.dispose();
      rendererRef.current = null;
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

  // Populate center hero + ALL unlocked companions simultaneously (ground & flying) + matured plants
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    meterRef.current = null;
    if (containerRef.current) {
      delete containerRef.current.dataset.inspectedModel;
      delete containerRef.current.dataset.poseSample;
    }
    const canHold = activeCompanion?.category === "character" && !heroFlightProfile &&
      !forceSilhouette && !ensembleMode && !finisherRef.current;
    if (!canHold) releasePrevious(previousHero);
    heroCharRigRef.current = null;
    for (const entry of charEntriesRef.current) {
      if (canHold && entry.isHero && !entry.flight && entry.rig.modelRoot.visible &&
          entry.rig.modelRoot.userData.loadedFile && !previousHero.current) {
        previousHero.current = entry.rig;
        entry.rig.auraGroup.visible = false;
        entry.rig.accessoryGroup.visible = false;
        continue;
      }
      scene.remove(entry.rig.root);
      entry.rig.dispose();
      if (entry.flight) {
        scene.remove(entry.flight.shadowBlob);
        entry.flight.shadowBlob.geometry.dispose();
        if (Array.isArray(entry.flight.shadowBlob.material)) {
          entry.flight.shadowBlob.material.forEach((m) => m.dispose());
        } else {
          entry.flight.shadowBlob.material.dispose();
        }
      }
    }
    charEntriesRef.current = [];

    for (const oldRig of rigsRef.current) {
      scene.remove(oldRig.root);
      oldRig.dispose();
    }
    rigsRef.current = [];

    for (const oldAux of auxObjectsRef.current) {
      scene.remove(oldAux);
      oldAux.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
    }
    auxObjectsRef.current = [];

    const nextRigs: RealisticPlantRig[] = [];
    const nextCharEntries: ActiveCharEntry[] = [];
    const nextAuxObjects: THREE.Object3D[] = [];

    const computePlantLabelHeight = (level: number, isFlower: boolean) => {
      const mult = [0.22, 0.42, 0.64, 0.84, 1.0][Math.max(0, Math.min(4, level - 1))];
      const maxH = isFlower ? 2.5 : 4.6;
      return Math.min(3.85, Math.max(1.75, maxH * mult + 0.35));
    };

    const heroItemId = activeCompanion?.itemId ?? null;
    const groundedOthers: SerializedCollectionItem[] = [];
    const flyingCompanions: SerializedCollectionItem[] = [];

    for (const comp of visibleCompanions) {
      const flightProfile =
        comp.category === "character" && !inspectModel && !forceSilhouette
          ? getEffectiveFlightProfile(comp.item, comp.level, comp.evolutionBranch)
          : null;
      if (flightProfile) {
        flyingCompanions.push(comp);
      } else if (comp.itemId !== heroItemId) {
        groundedOthers.push(comp);
      }
    }

    const totalExtraGroundSlots =
      groundedOthers.length +
      (activePlant &&
      !visibleCompanions.some((c) => c.itemId === activePlant.speciesId) &&
      activeCompanion &&
      activeCompanion.category === "character"
        ? 1
        : 0);
    const groundSlots = computeGroundCompanionSlots(totalExtraGroundSlots);
    let nextSlotIdx = 0;

    // 1. Place Grounded Hero at center (0, 0, 0) if activeCompanion is grounded
    if (activeCompanion && !heroFlightProfile) {
      if (activeCompanion.category === "character") {
        const charRig = createAnimeCharacterRig(activeCompanion.itemId, activeCompanion.level, {
          evolutionBranch: activeCompanion.evolutionBranch,
          silhouette: Boolean(forceSilhouette),
        });
        charRig.root.position.set(0, 0, 0);
        charRig.root.userData.companionItemId = activeCompanion.itemId;
        charRig.modelRoot.visible = false;
        charRig.accessoryGroup.visible = false;
        scene.add(charRig.root);
        heroCharRigRef.current = charRig;
        nextCharEntries.push({ itemId: activeCompanion.itemId, isHero: true, rig: charRig });
        void charRig.ready.then(async () => {
          const file = charRig.modelRoot.userData.loadedFile;
          const renderer = rendererRef.current, camera = cameraRef.current;
          const current = () => heroCharRigRef.current === charRig;
          if (!current()) return;
          try {
            if (file && renderer && camera) {
              const isCancelled = () => !current();
              await Promise.all([
                shaderPool.current?.compile([charRig.modelRoot, charRig.accessoryGroup], { isCancelled }),
                uploadTextures(renderer, [charRig.modelRoot, charRig.accessoryGroup], current),
              ]);
            }
          } catch (error) {
            console.warn("Character warmup failed", error);
          }
          if (!current()) return;
          if (!file) {
            charRig.auraGroup.visible = false;
            return;
          }
          charRig.modelRoot.visible = true;
          charRig.accessoryGroup.visible = true;
          releasePrevious(previousHero);
          if (inspectModel && heroCharRigRef.current === charRig && containerRef.current) {
            meterRef.current = poseMeter(charRig.modelRoot);
            containerRef.current.dataset.inspectedModel = file;
          }
        });
        if (!inspectModel && !forceSilhouette) {
          const badge = `Lv.${activeCompanion.level}/5 · ${activeCompanion.xp} XP`;
          const plate = createFloatingNameplate(activeCompanion.item.name, badge, { isHero: true });
          if (plate) {
            plate.position.set(0, 2.75, 0);
            plate.userData.companionItemId = activeCompanion.itemId;
            scene.add(plate);
            nextAuxObjects.push(plate);
          }
        }
      } else if (activeCompanion.item.plantSpecies) {
        const heroRig = createPlantRig(activeCompanion.item.plantSpecies, activeCompanion.level, {
          showGoldenFruits:
            goldenChancePct > 0 || Boolean(activePlant && activePlant.goldenCount > 0),
          targetMaxHeight: 4.8,
          useLod: false,
          phaseOffset: 0.2,
          silhouette: Boolean(forceSilhouette),
        });
        heroRig.root.position.set(0, 0, 0);
        heroRig.root.userData.companionItemId = activeCompanion.itemId;
        scene.add(heroRig.root);
        nextRigs.push(heroRig);
        if (!forceSilhouette) {
          const badge = `Lv.${activeCompanion.level}/5 · ${activeCompanion.xp} XP`;
          const plate = createFloatingNameplate(activeCompanion.item.name, badge, { isHero: true });
          if (plate) {
            plate.position.set(
              0,
              computePlantLabelHeight(activeCompanion.level, activeCompanion.category === "flower"),
              0
            );
            plate.userData.companionItemId = activeCompanion.itemId;
            scene.add(plate);
            nextAuxObjects.push(plate);
          }
        }
      }
    } else if (!activeCompanion && activePlant) {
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

    // 2. Place remaining grounded unlocked companions (anime heroes, trees, flowers) with cultivated stone beds & 3D nameplates
    for (const comp of groundedOthers) {
      const slot = groundSlots[nextSlotIdx++] ?? { x: -3.4, z: -0.4, yaw: 0 };
      const y = getTerrainHeight(slot.x, slot.z);

      if (!forceSilhouette && comp.category !== "biome") {
        const pedestal = createCompanionPedestal(comp.category, false);
        pedestal.position.set(slot.x, y, slot.z);
        pedestal.userData.companionItemId = comp.itemId;
        scene.add(pedestal);
        nextAuxObjects.push(pedestal);
      }

      if (comp.category === "character") {
        const charRig = createAnimeCharacterRig(comp.itemId, comp.level, {
          evolutionBranch: comp.evolutionBranch,
          silhouette: Boolean(forceSilhouette),
          disablePointLights: true,
        });
        charRig.root.position.set(slot.x, y, slot.z);
        charRig.root.rotation.y = slot.yaw;
        charRig.root.userData.companionItemId = comp.itemId;
        scene.add(charRig.root);
        nextCharEntries.push({ itemId: comp.itemId, isHero: false, rig: charRig });
        if (!forceSilhouette) {
          const badge = `Lv.${comp.level}/5 · ${comp.xp} XP`;
          const plate = createFloatingNameplate(comp.item.name, badge, { isHero: false });
          if (plate) {
            plate.position.set(slot.x, y + 2.75, slot.z);
            plate.userData.companionItemId = comp.itemId;
            scene.add(plate);
            nextAuxObjects.push(plate);
          }
        }
      } else if (comp.item.plantSpecies) {
        const pRig = createPlantRig(comp.item.plantSpecies, comp.level, {
          showGoldenFruits: false,
          targetMaxHeight: comp.category === "flower" ? 2.5 : 4.5,
          useLod: false,
          phaseOffset: nextSlotIdx * 0.7,
          silhouette: Boolean(forceSilhouette),
        });
        pRig.root.position.set(slot.x, y, slot.z);
        pRig.root.rotation.y = slot.yaw;
        pRig.root.userData.companionItemId = comp.itemId;
        scene.add(pRig.root);
        nextRigs.push(pRig);
        if (!forceSilhouette) {
          const badge = `Lv.${comp.level}/5 · ${comp.xp} XP`;
          const plate = createFloatingNameplate(comp.item.name, badge, { isHero: false });
          if (plate) {
            plate.position.set(
              slot.x,
              y + computePlantLabelHeight(comp.level, comp.category === "flower"),
              slot.z
            );
            plate.userData.companionItemId = comp.itemId;
            scene.add(plate);
            nextAuxObjects.push(plate);
          }
        }
      }
    }

    // 3. Place ALL flying companions along sky CatmullRomCurve3 flight loops + radial blob shadows + upright floating nameplate
    flyingCompanions.forEach((comp, flyIdx) => {
      const isHero = comp.itemId === heroItemId;
      const profile = getEffectiveFlightProfile(comp.item, comp.level, comp.evolutionBranch);
      if (!profile) return;

      const charRig = createAnimeCharacterRig(comp.itemId, comp.level, {
        evolutionBranch: comp.evolutionBranch,
        silhouette: false,
        disablePointLights: !isHero,
      });
      const curve = createSkyFlightCurve(profile, flyIdx, isHero);
      const phase = ((flyIdx * 0.31) % 1 + 1) % 1;
      const initialPose = sampleFlightPose(curve, phase, profile.bankFactor);
      charRig.root.position.copy(initialPose.position);
      charRig.root.rotation.order = "YXZ";
      charRig.root.rotation.set(initialPose.pitch, initialPose.yaw, initialPose.roll);
      charRig.root.userData.companionItemId = comp.itemId;
      scene.add(charRig.root);

      const shadowBlob = createGroundShadowBlob();
      const shadowGroundY = getTerrainHeight(initialPose.position.x, initialPose.position.z);
      shadowBlob.position.set(initialPose.position.x, shadowGroundY + 0.04, initialPose.position.z);
      scene.add(shadowBlob);

      let flyPlate: THREE.Sprite | null = null;
      const flyPlateHeight = 2.45;
      if (!forceSilhouette) {
        flyPlate = createFloatingNameplate(comp.item.name, `Lv.${comp.level}/5 · Đang bay`, {
          isHero,
          isFlying: true,
        });
        if (flyPlate) {
          flyPlate.position.set(
            initialPose.position.x,
            initialPose.position.y + flyPlateHeight,
            initialPose.position.z
          );
          flyPlate.userData.companionItemId = comp.itemId;
          scene.add(flyPlate);
          nextAuxObjects.push(flyPlate);
        }
      }

      if (isHero) {
        heroCharRigRef.current = charRig;
      }

      nextCharEntries.push({
        itemId: comp.itemId,
        isHero,
        rig: charRig,
        nameplate: flyPlate,
        nameplateHeight: flyPlateHeight,
        flight: {
          profile,
          curve,
          phase,
          shadowBlob,
        },
      });
    });

    // 4. Render activePlant separately only if it isn't already shown in visibleCompanions
    if (
      activePlant &&
      activeCompanion &&
      !visibleCompanions.some((c) => c.itemId === activePlant.speciesId)
    ) {
      const slot = groundSlots[nextSlotIdx++];
      const px = slot ? slot.x : 0;
      const pz = slot ? slot.z : 0;
      const py = slot ? getTerrainHeight(px, pz) : 0;
      const aRig = createPlantRig(activePlant.species, activePlant.level, {
        showGoldenFruits: goldenChancePct > 0 || activePlant.goldenCount > 0,
        targetMaxHeight: 4.5,
        useLod: false,
        phaseOffset: 0.4,
        silhouette: Boolean(forceSilhouette),
      });
      aRig.root.position.set(px, py, pz);
      if (slot) aRig.root.rotation.y = slot.yaw;
      scene.add(aRig.root);
      nextRigs.push(aRig);
    }

    // 5. Matured plants placed in outer forest rings
    const outerBaseRadius = groundedOthers.length > 0 ? 10.6 : 5.6;
    maturePlants.forEach((plant, idx) => {
      const ringCap = 6;
      const ringIdx = Math.floor(idx / ringCap);
      const posInRing = idx % ringCap;
      const angle = (posInRing / ringCap) * Math.PI * 2 + ringIdx * 0.55 + 0.4;
      const radius = outerBaseRadius + ringIdx * 3.4;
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

    charEntriesRef.current = nextCharEntries;
    rigsRef.current = nextRigs;
    auxObjectsRef.current = nextAuxObjects;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroSignature, graphicsQuality]);

  // Trigger 3D Zoom Finisher Cutscene
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !camera || !controls) return;

    if (!finisherSignal) {
      finisherRef.current?.dispose();
      finisherRef.current = null;
      finisherItemIdRef.current = null;
      controls.enabled = true;
      return;
    }

    finisherRef.current?.dispose();
    finisherItemIdRef.current = finisherSignal.event.itemId;

    const finisherEntry =
      charEntriesRef.current.find((e) => e.itemId === finisherSignal.event.itemId) ??
      charEntriesRef.current.find((e) => e.isHero) ??
      null;

    if (finisherEntry) {
      finisherEntry.rig.root.position.set(0, finisherEntry.flight ? 0.15 : 0, 0);
      finisherEntry.rig.root.rotation.set(0, 0, 0);
      finisherEntry.rig.root.updateMatrixWorld(true);
      if (finisherEntry.flight) finisherEntry.flight.shadowBlob.visible = false;
      if (finisherEntry.nameplate) finisherEntry.nameplate.visible = false;
    }

    finisherRef.current = createFinisherCutscene({
      scene,
      camera,
      initialTarget: controls.target,
      itemId: finisherSignal.event.itemId,
      evolutionBranch: finisherSignal.event.evolutionBranch,
      isFlying: Boolean(finisherEntry?.flight),
      characterRig: finisherEntry?.rig ?? heroCharRigRef.current,
      getCharacterRig: () =>
        charEntriesRef.current.find((e) => e.itemId === finisherSignal.event.itemId)?.rig ??
        heroCharRigRef.current,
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
