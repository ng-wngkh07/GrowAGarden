import { execFileSync } from "node:child_process";
import { afterEach, expect, it, vi } from "vitest";
import * as T from "three";
import {
  characterShaderPool,
  normalizeCharacterMaterials,
} from "../src/lib/scene3d/characterShaderPool";

afterEach(() => vi.unstubAllGlobals());

function fixture() {
  const screen = new T.WebGLRenderTarget(1, 1);
  const buffer = new T.WebGLRenderTarget(1, 1);
  const scene = new T.Scene();
  const compileAsync = vi.fn(async (root: T.Object3D) => root);
  const setRenderTarget = vi.fn();
  const renderer = {
    compileAsync,
    setRenderTarget,
    getRenderTarget: () => screen,
    extensions: { has: () => true },
  } as unknown as T.WebGLRenderer;
  const pool = characterShaderPool(renderer, new T.Camera(), scene, () => buffer);
  return { pool, scene, screen, buffer, setRenderTarget, compileAsync };
}

it("compiles main and shadow depth shaders on demand and bounds retained variants via LRU", async () => {
  const { pool, compileAsync, scene } = fixture();
  const group = new T.Group();
  const disposedCounts: number[] = [];

  for (let i = 0; i < 10; i++) {
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    const tex = i >= 5 ? new T.Texture() : null;
    const mat = new T.MeshStandardMaterial({
      alphaTest: i * 0.05,
      transparent: i % 2 === 0,
      side: i % 3 === 0 ? T.DoubleSide : i % 3 === 1 ? T.FrontSide : T.BackSide,
      map: tex,
    });
    const mesh = new T.Mesh(geom, mat);
    mesh.castShadow = true;
    group.add(mesh);
    await pool.compile(group);
    group.remove(mesh);
    geom.dispose();
    mat.dispose();
    tex?.dispose();
    disposedCounts.push(pool.retainedCount());
  }

  expect(compileAsync).toHaveBeenCalled();
  expect(disposedCounts.every((c) => c <= 4)).toBe(true);
  expect(pool.retainedCount()).toBe(4);
  expect(scene.children).toHaveLength(0);
  pool.dispose();
  expect(pool.retainedCount()).toBe(0);
});

it("precompiles shadow depth variants with BasicDepthPacking and retains sentinels", async () => {
  const { pool, compileAsync } = fixture();
  const group = new T.Group();
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const mesh = new T.Mesh(geom, new T.MeshStandardMaterial());
  mesh.castShadow = true;
  group.add(mesh);

  await pool.compile(group);
  expect(compileAsync).toHaveBeenCalledTimes(2);
  const depthBatch = compileAsync.mock.calls[1]?.[0] as T.Object3D;
  let checkedDepth = false;
  depthBatch.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material instanceof T.MeshDepthMaterial) {
      checkedDepth = true;
      expect(obj.material.depthPacking).toBe(T.BasicDepthPacking);
    }
  });
  expect(checkedDepth).toBe(true);
  expect(pool.retainedCount()).toBe(1);
  geom.dispose();
  (mesh.material as T.Material).dispose();
  pool.dispose();
});

it("restores the active render target even on a synchronous compiler error", async () => {
  const { pool, compileAsync, setRenderTarget, screen, buffer } = fixture();
  const group = new T.Group();
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
  group.add(new T.Mesh(geom, new T.MeshStandardMaterial()));

  compileAsync.mockImplementationOnce(() => {
    throw new Error("compiler");
  });
  await expect(pool.compile(group)).rejects.toThrow("compiler");
  expect(setRenderTarget.mock.calls).toEqual([[buffer], [screen]]);
  geom.dispose();
  pool.dispose();
});

it("aborts remaining shader compilation immediately when cancelled or disposed", async () => {
  const { pool, compileAsync } = fixture();
  const group = new T.Group();
  for (let i = 0; i < 4; i++) {
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
    const mat = new T.MeshStandardMaterial({ side: i % 2 === 0 ? T.DoubleSide : T.FrontSide, transparent: i > 1 });
    const mesh = new T.Mesh(geom, mat);
    group.add(mesh);
  }
  let cancelled = false;
  compileAsync.mockImplementationOnce(async (root) => {
    cancelled = true;
    return root;
  });
  await pool.compile(group, { isCancelled: () => cancelled, frameBudgetMs: 999 });
  expect(compileAsync).toHaveBeenCalledTimes(1);
  pool.dispose();
});

it("normalizes neutral MeshPhysicalMaterial and strips redundant all-white or face-mask vertex colors", () => {
  const group = new T.Group();
  const whiteGeom = new T.BufferGeometry();
  whiteGeom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
  whiteGeom.setAttribute("color", new T.Float32BufferAttribute([1, 1, 1, 1], 4));
  const neutralPhys = new T.MeshPhysicalMaterial({ roughness: 0.6 });
  neutralPhys.vertexColors = true;
  const m1 = new T.Mesh(whiteGeom, neutralPhys);

  const astaFaceGeom = new T.BufferGeometry();
  astaFaceGeom.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
  astaFaceGeom.setAttribute("color", new T.Float32BufferAttribute([0.1, 0.1, 0.1, 1], 4));
  const astaFaceMat = new T.MeshStandardMaterial({ name: "M_Asta_001_Face_RT" });
  astaFaceMat.vertexColors = true;
  const m2 = new T.Mesh(astaFaceGeom, astaFaceMat);
  m2.name = "sk_hero_asta_001_face";

  const clearcoatMat = new T.MeshPhysicalMaterial({ clearcoat: 0.8 });
  const m3 = new T.Mesh(new T.BufferGeometry(), clearcoatMat);

  group.add(m1, m2, m3);
  normalizeCharacterMaterials(group);

  expect(m1.material).toBeInstanceOf(T.MeshStandardMaterial);
  expect(m1.material).not.toBeInstanceOf(T.MeshPhysicalMaterial);
  expect((m1.material as T.MeshStandardMaterial).vertexColors).toBe(false);
  expect(m1.geometry.attributes.color).toBeUndefined();

  expect((m2.material as T.MeshStandardMaterial).vertexColors).toBe(false);
  expect(m3.material).toBe(clearcoatMat);
  whiteGeom.dispose();
  astaFaceGeom.dispose();
  (m1.material as T.Material).dispose();
  astaFaceMat.dispose();
  clearcoatMat.dispose();
});

it("matches the shader manifest to the installed GLBs", () => {
  execFileSync(process.execPath, ["scripts/character-shaders.mjs", "--check"]);
});
