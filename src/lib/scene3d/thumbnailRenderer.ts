import * as THREE from "three";
import { getCatalogItemById, type CharizardBranch } from "@/lib/catalog";
import { createAnimeCharacterRig } from "./animeCharacterFactory";
import { createPlantRig, loadCachedGltfModel } from "./realisticPlantFactory";

const CACHE = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;

function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === "undefined") return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 240;
    sharedRenderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    sharedRenderer.setSize(240, 240, false);
    sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    sharedRenderer.toneMappingExposure = 1.1;
    return sharedRenderer;
  } catch {
    return null;
  }
}

function buildBiomePreviewDiorama(biomeId: string, silhouette: boolean): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: silhouette
      ? "#0A0E0C"
      : biomeId === "sakura-shrine"
        ? "#FBCFE8"
        : biomeId === "aurora-snow"
          ? "#E0F2FE"
          : biomeId === "sunset-canyon"
            ? "#FDBA74"
            : biomeId === "sky-island"
              ? "#60A5FA"
              : "#5BA84D",
    roughness: 0.7,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.95, 0.25, 16), baseMat);
  base.position.y = 0.12;
  g.add(base);

  const accentColor = silhouette
    ? "#111A16"
    : biomeId === "sakura-shrine"
      ? "#D93848"
      : biomeId === "aurora-snow"
        ? "#2DD4BF"
        : biomeId === "sunset-canyon"
          ? "#C2410C"
          : biomeId === "sky-island"
            ? "#FACC15"
            : "#1E7A4C";

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: silhouette ? "#000000" : accentColor,
    emissiveIntensity: silhouette ? 0 : 0.25,
    roughness: 0.5,
  });

  if (biomeId === "sakura-shrine") {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8), accentMat);
    l.position.set(-0.45, 0.85, 0);
    const r = l.clone();
    r.position.x = 0.45;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.18), accentMat);
    top.position.set(0, 1.48, 0);
    g.add(l, r, top);
  } else if (biomeId === "aurora-snow") {
    for (let i = 0; i < 3; i++) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9 + i * 0.25, 5), accentMat);
      crystal.position.set((i - 1) * 0.36, 0.68, (i % 2) * 0.2);
      g.add(crystal);
    }
  } else if (biomeId === "sky-island") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.9;
    const rock = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
    rock.position.y = 0.95;
    g.add(ring, rock);
  } else {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.95, 7), accentMat);
    hill.position.y = 0.68;
    g.add(hill);
  }

  return g;
}

export async function renderCatalogThumbnail(options: {
  itemId: string;
  level: number;
  silhouette?: boolean;
  evolutionBranch?: CharizardBranch | null;
}): Promise<string | null> {
  const { itemId, level, silhouette = false, evolutionBranch = null } = options;
  const cacheKey = `${itemId}:${level}:${silhouette ? 1 : 0}:${evolutionBranch ?? "none"}`;
  const hit = CACHE.get(cacheKey);
  if (hit) return hit;

  const renderer = getSharedRenderer();
  if (!renderer) return null;

  const item = getCatalogItemById(itemId);
  if (item.plantSpecies?.modelSource.engine === "gltf") {
    await loadCachedGltfModel(item.plantSpecies.modelSource.url).catch(() => null);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);

  const amb = new THREE.AmbientLight("#FFFFFF", silhouette ? 0.9 : 1.25);
  const key = new THREE.DirectionalLight("#FFF8E8", silhouette ? 0.65 : 1.85);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(silhouette ? "#34D399" : "#93C5FD", silhouette ? 1.15 : 0.7);
  rim.position.set(-3, 2, -4);
  scene.add(amb, key, rim);

  let cleanup: (() => void) | null = null;
  let subject: THREE.Object3D;

  if (item.category === "character") {
    const rig = createAnimeCharacterRig(itemId, level, {
      silhouette,
      evolutionBranch,
    });
    rig.update(0.4, 0.016);
    subject = rig.root;
    cleanup = () => rig.dispose();
  } else if (item.category === "biome") {
    subject = buildBiomePreviewDiorama(itemId, silhouette);
    cleanup = () => {
      subject.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    };
  } else if (item.plantSpecies) {
    const rig = createPlantRig(item.plantSpecies, level, {
      targetMaxHeight: 2.2,
      useLod: true,
    });
    if (silhouette) {
      const silMat = new THREE.MeshStandardMaterial({ color: "#090E0C", roughness: 0.8 });
      rig.root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = silMat;
      });
    }
    subject = rig.root;
    cleanup = () => rig.dispose();
  } else {
    subject = buildBiomePreviewDiorama("cloud-meadow", silhouette);
  }

  scene.add(subject);
  subject.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(subject);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.8);
  const dist = maxDim * 1.95;

  camera.position.set(center.x + dist * 0.25, center.y + dist * 0.18, center.z + dist);
  camera.lookAt(center);

  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL("image/png");
  if (cleanup) cleanup();
  CACHE.set(cacheKey, dataUrl);
  return dataUrl;
}
