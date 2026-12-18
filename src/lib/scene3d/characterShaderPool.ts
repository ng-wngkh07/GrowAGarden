import * as THREE from "three";

const SHADOW_SIDE: Record<number, THREE.Side> = {
  [THREE.FrontSide]: THREE.BackSide,
  [THREE.BackSide]: THREE.FrontSide,
  [THREE.DoubleSide]: THREE.DoubleSide,
};

const MAX_RETAINED_VARIANTS = 4;

function isAllWhiteVertexColor(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): boolean {
  const size = attr.itemSize;
  const count = attr.count;
  if (!(attr instanceof THREE.InterleavedBufferAttribute) && size >= 3) {
    const arr = attr.array;
    const n = count * size;
    if (arr instanceof Float32Array) {
      for (let i = 0; i < n; i++) {
        if (Math.abs(arr[i] - 1) > 1e-3) return false;
      }
      return true;
    }
    if (attr.normalized && arr instanceof Uint16Array) {
      for (let i = 0; i < n; i++) {
        if (arr[i] !== 65535) return false;
      }
      return true;
    }
    if (attr.normalized && arr instanceof Uint8Array) {
      for (let i = 0; i < n; i++) {
        if (arr[i] !== 255) return false;
      }
      return true;
    }
  }
  for (let i = 0; i < count; i++) {
    if (
      Math.abs(attr.getX(i) - 1) > 1e-3 ||
      Math.abs(attr.getY(i) - 1) > 1e-3 ||
      Math.abs(attr.getZ(i) - 1) > 1e-3 ||
      (size >= 4 && Math.abs(attr.getW(i) - 1) > 1e-3)
    ) {
      return false;
    }
  }
  return true;
}

function hasZeroAvgVertexColor(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): boolean {
  const count = Math.min(attr.count, 512);
  if (count === 0) return false;
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum += attr.getX(i) + attr.getY(i) + attr.getZ(i);
  }
  return sum / (count * 3) < 0.45;
}

function isNeutralPhysicalMaterial(mat: THREE.MeshPhysicalMaterial): boolean {
  return (
    mat.sheen === 0 &&
    mat.clearcoat === 0 &&
    mat.anisotropy === 0 &&
    mat.transmission === 0 &&
    mat.thickness === 0 &&
    mat.iridescence === 0 &&
    !mat.sheenColorMap &&
    !mat.sheenRoughnessMap &&
    !mat.clearcoatMap &&
    !mat.clearcoatRoughnessMap &&
    !mat.clearcoatNormalMap &&
    !mat.anisotropyMap &&
    !mat.transmissionMap &&
    !mat.thicknessMap &&
    !mat.iridescenceMap &&
    !mat.iridescenceThicknessMap &&
    !mat.specularIntensityMap &&
    !mat.specularColorMap &&
    Math.abs(mat.ior - 1.5) < 1e-4 &&
    Math.abs(mat.specularIntensity - 1) < 1e-4 &&
    mat.specularColor.r > 0.99 &&
    mat.specularColor.g > 0.99 &&
    mat.specularColor.b > 0.99
  );
}

function toStandardMaterial(phys: THREE.MeshPhysicalMaterial): THREE.MeshStandardMaterial {
  const std = new THREE.MeshStandardMaterial({
    name: phys.name,
    color: phys.color.clone(),
    roughness: phys.roughness,
    metalness: phys.metalness,
    map: phys.map,
    lightMap: phys.lightMap,
    lightMapIntensity: phys.lightMapIntensity,
    aoMap: phys.aoMap,
    aoMapIntensity: phys.aoMapIntensity,
    emissive: phys.emissive.clone(),
    emissiveIntensity: phys.emissiveIntensity,
    emissiveMap: phys.emissiveMap,
    bumpMap: phys.bumpMap,
    bumpScale: phys.bumpScale,
    normalMap: phys.normalMap,
    normalMapType: phys.normalMapType,
    normalScale: phys.normalScale.clone(),
    displacementMap: phys.displacementMap,
    displacementScale: phys.displacementScale,
    displacementBias: phys.displacementBias,
    roughnessMap: phys.roughnessMap,
    metalnessMap: phys.metalnessMap,
    alphaMap: phys.alphaMap,
    envMap: phys.envMap,
    envMapIntensity: phys.envMapIntensity,
    wireframe: phys.wireframe,
    flatShading: phys.flatShading,
    fog: phys.fog,
    side: phys.side,
    shadowSide: phys.shadowSide,
    transparent: phys.transparent,
    opacity: phys.opacity,
    alphaTest: phys.alphaTest,
    alphaHash: phys.alphaHash,
    depthTest: phys.depthTest,
    depthWrite: phys.depthWrite,
    blending: phys.blending,
    vertexColors: phys.vertexColors,
  });
  std.userData = { ...phys.userData };
  return std;
}

/**
 * Canonicalize compatible character materials and redundant vertex colors so
 * identical render paths reuse the same compiled WebGL shader programs.
 */
export function normalizeCharacterMaterials(root: THREE.Object3D): void {
  const replaced = new Map<THREE.Material, THREE.Material>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const geom = obj.geometry;
    const colorAttr = geom?.attributes?.color;
    let stripVertexColor = false;
    let disableMaskColor = false;

    if (colorAttr) {
      if (isAllWhiteVertexColor(colorAttr)) {
        stripVertexColor = true;
        geom.deleteAttribute("color");
      } else if (
        /asta/i.test(obj.name) &&
        /face/i.test(obj.name) &&
        hasZeroAvgVertexColor(colorAttr)
      ) {
        // Unreal/Unity outline/SDF mask baked into COLOR_0 darkens the face under PBR vertexColors
        disableMaskColor = true;
      }
    }

    const processMat = (mat: THREE.Material): THREE.Material => {
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
        if (stripVertexColor || disableMaskColor || /M_Asta_001_Face_RT/i.test(mat.name)) {
          mat.vertexColors = false;
        }
        if (mat.map && mat.map instanceof THREE.Texture) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
        }
      }
      if (mat instanceof THREE.MeshPhysicalMaterial && isNeutralPhysicalMaterial(mat)) {
        const existing = replaced.get(mat);
        if (existing) return existing;
        const std = toStandardMaterial(mat);
        replaced.set(mat, std);
        return std;
      }
      return mat;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(processMat);
    } else if (obj.material) {
      obj.material = processMat(obj.material);
    }
  });

  for (const oldMat of replaced.keys()) {
    oldMat.dispose();
  }
}

export interface CompileOptions {
  isCancelled?: () => boolean;
  frameBudgetMs?: number;
}

function shaderVariantKey(mesh: THREE.Mesh, mat: THREE.Material): string {
  const geom = mesh.geometry;
  const std = mat as THREE.MeshPhysicalMaterial;
  const maps = [
    std.map ? "m" : "",
    std.normalMap ? "n" : "",
    std.roughnessMap ? "r" : "",
    std.metalnessMap ? "me" : "",
    std.emissiveMap ? "e" : "",
    std.aoMap ? "a" : "",
    std.alphaMap ? "al" : "",
    std.specularIntensityMap ? "si" : "",
  ].join("");
  return [
    mat.type,
    std.side,
    std.transparent ? 1 : 0,
    std.alphaTest > 0 ? 1 : 0,
    std.vertexColors ? (geom?.attributes?.color?.itemSize ?? 3) : 0,
    std.flatShading ? 1 : 0,
    std.sheen ? 1 : 0,
    std.clearcoat ? 1 : 0,
    std.anisotropy ? 1 : 0,
    mesh instanceof THREE.SkinnedMesh ? "sk" : "st",
    geom?.attributes?.tangent ? 1 : 0,
    geom?.morphAttributes?.position?.length ?? 0,
    maps,
  ].join("|");
}

function depthVariantKey(mesh: THREE.Mesh, mat: THREE.Material): string {
  const geom = mesh.geometry;
  const std = mat as THREE.MeshStandardMaterial;
  const side = mat.shadowSide !== null ? mat.shadowSide : SHADOW_SIDE[mat.side];
  return [
    "depth",
    side,
    mat.alphaToCoverage ? 1 : 0,
    mat.alphaTest > 0 ? 1 : 0,
    std.map ? 1 : 0,
    std.alphaMap ? 1 : 0,
    mesh instanceof THREE.SkinnedMesh ? "sk" : "st",
    geom?.morphAttributes?.position?.length ?? 0,
    Boolean(geom?.morphAttributes?.normal?.length) ? 1 : 0,
  ].join("|");
}

function createCompileProxy(mesh: THREE.Mesh, material: THREE.Material): THREE.Mesh {
  if (mesh instanceof THREE.SkinnedMesh && mesh.skeleton) {
    const proxy = new THREE.SkinnedMesh(mesh.geometry, material);
    proxy.skeleton = mesh.skeleton;
    proxy.bindMatrix.copy(mesh.bindMatrix);
    proxy.bindMatrixInverse.copy(mesh.bindMatrixInverse);
    if (mesh.morphTargetInfluences) {
      proxy.morphTargetInfluences = mesh.morphTargetInfluences;
    }
    return proxy;
  }
  const proxy = new THREE.Mesh(mesh.geometry, material);
  if (mesh.morphTargetInfluences) {
    proxy.morphTargetInfluences = mesh.morphTargetInfluences;
  }
  return proxy;
}

export function characterShaderPool(
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  scene: THREE.Scene,
  target: () => THREE.WebGLRenderTarget | null,
) {
  const retained = new Map<string, THREE.Material>();
  const depthScene = new THREE.Scene();
  const depthTarget = new THREE.WebGLRenderTarget(1, 1);
  depthTarget.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  let stopped = false;

  function touchExisting(key: string) {
    const prev = retained.get(key);
    if (!prev) return;
    retained.delete(key);
    retained.set(key, prev);
  }

  function touchRetained(key: string, compiledSentinel: THREE.Material) {
    if (retained.has(key)) {
      touchExisting(key);
      if (retained.get(key) !== compiledSentinel) {
        compiledSentinel.dispose();
      }
      return;
    }
    retained.set(key, compiledSentinel);
    while (retained.size > MAX_RETAINED_VARIANTS) {
      const oldestKey = retained.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = retained.get(oldestKey);
      retained.delete(oldestKey);
      oldest?.dispose();
    }
  }

  function compileTarget(
    obj: THREE.Object3D,
    renderTarget: THREE.WebGLRenderTarget | null,
    targetScene: THREE.Scene,
  ) {
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(renderTarget);
      return renderer.compileAsync(obj, camera, targetScene);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  async function compile(roots: THREE.Object3D | THREE.Object3D[], options?: CompileOptions): Promise<void> {
    if (stopped) return;
    const isCancelled = options?.isCancelled ?? (() => false);
    if (isCancelled()) return;

    const mainTasks = new Map<string, { mesh: THREE.Mesh; mat: THREE.Material }>();
    const depthTasks = new Map<string, { mesh: THREE.Mesh; mat: THREE.Material }>();
    const rootList = Array.isArray(roots) ? roots : [roots];

    for (const root of rootList) {
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          // Compile directly against the character rig's active material instances
          // so multi-material heroes cannot self-evict before motionPhase draws.
          const mKey = `${mat.id}|${shaderVariantKey(obj, mat)}`;
          if (!mainTasks.has(mKey)) {
            mainTasks.set(mKey, { mesh: obj, mat });
          }
          if (obj.castShadow) {
            const dKey = depthVariantKey(obj, mat);
            if (retained.has(dKey)) {
              touchExisting(dKey);
            } else if (!depthTasks.has(dKey)) {
              depthTasks.set(dKey, { mesh: obj, mat });
            }
          }
        }
      });
    }

    if (mainTasks.size === 0 && depthTasks.size === 0) return;

    const pendingDepth: Array<{ key: string; sentinel: THREE.MeshDepthMaterial }> = [];
    const mainBatch = new THREE.Group();
    const depthBatch = new THREE.Group();

    for (const { mesh, mat } of mainTasks.values()) {
      if (!mat.isMaterial) continue;
      mainBatch.add(createCompileProxy(mesh, mat));
    }

    for (const [dKey, { mesh, mat }] of depthTasks) {
      const shadowSide = mat.shadowSide !== null ? mat.shadowSide : SHADOW_SIDE[mat.side];
      const std = mat as THREE.MeshStandardMaterial;
      const depthMat = new THREE.MeshDepthMaterial({
        side: shadowSide,
        alphaTest: mat.alphaToCoverage ? 0.5 : mat.alphaTest,
        map: std.map ?? null,
        alphaMap: std.alphaMap ?? null,
      });
      pendingDepth.push({ key: dKey, sentinel: depthMat });
      depthBatch.add(createCompileProxy(mesh, depthMat));
    }

    const disposePending = () => {
      for (const entry of pendingDepth) entry.sentinel.dispose();
    };

    if (stopped || isCancelled()) {
      disposePending();
      return;
    }

    try {
      const jobs: Promise<unknown>[] = [];
      if (mainBatch.children.length > 0) {
        jobs.push(Promise.resolve(compileTarget(mainBatch, target(), scene)));
      }
      if (pendingDepth.length > 0) {
        jobs.push(Promise.resolve(compileTarget(depthBatch, depthTarget, depthScene)));
      }
      await Promise.all(jobs);
    } catch (err) {
      disposePending();
      throw err;
    }

    if (stopped || isCancelled()) {
      disposePending();
      return;
    }

    for (const { key, sentinel } of pendingDepth) {
      touchRetained(key, sentinel);
    }
  }

  return {
    compile,
    start() {
      // Demand-driven compilation compiles only active character variants;
      // retained for API compatibility without eager 31-variant background spikes.
    },
    retainedCount() {
      return retained.size;
    },
    dispose() {
      stopped = true;
      for (const material of retained.values()) material.dispose();
      retained.clear();
      depthTarget.depthTexture?.dispose();
      depthTarget.dispose();
    },
  };
}
