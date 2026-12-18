import { expect, it } from "vitest";
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, SkinnedMesh, Vector3 } from "three";
import { fitSkin, getFitRigSpec, restMotion, tailor } from "../src/lib/scene3d/characterFit";
import { poseMeter } from "../src/lib/scene3d/poseMeter";

const groundedModels = [
  "charizard-lv2",
  "charizard-mega-x",
  "doraemon-lv1",
  "doraemon-lv4",
  "pikachu-lv5",
  "tanjiro-lv1",
  "tanjiro-lv2",
  "metagross-lv4",
  "ninetales-lv2",
  "ninetales-lv4",
];

const expectedBones: Record<string, number> = {
  humanoid: 20,
  "biped-tailed": 25,
  "dragon-winged": 29,
  quadruped: 23,
  floating: 12,
};

it.each(groundedModels)("binds grounded %s with detailed skeleton independently of transforms and anchors soles", (key) => {
  const spec = getFitRigSpec(key)!;
  expect(spec).toBeTruthy();

  const root = new Group();
  const source = new Mesh(new BoxGeometry(0.6, 2, 0.5, 4, 12, 2), new MeshStandardMaterial());
  source.position.set(3, 1, 2);
  root.add(source);
  const box = new Box3().setFromObject(root);
  const plant = fitSkin(root, key, box)!;
  const skin = root.children.find((c) => c instanceof SkinnedMesh) as SkinnedMesh;
  expect(skin.skeleton.bones.length).toBe(expectedBones[spec.archetype]);
  expect(source.geometry.attributes.skinWeight).toBeUndefined();
  const meter = poseMeter(root);
  expect(meter(0)).toMatchObject({ invalidWeights: 0 });
  const breathe = restMotion(root, key, 2);
  plant(1);
  breathe(1);
  expect(meter(16).displacement).toBeGreaterThan(0);

  const v = new Vector3();
  for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
    const raw = new Vector3().fromBufferAttribute(source.geometry.attributes.position, i);
    if (raw.y === -1) expect(skin.getVertexPosition(i, v).distanceTo(raw)).toBeLessThan(1e-5);
  }

  tailor(root, box, key, 2, "#ffffff");
  expect(skin.material).toBe(source.material);
  const outfit = skin.children[0] as SkinnedMesh;
  expect(outfit.skeleton).toBe(skin.skeleton);
  expect(outfit.geometry).not.toBe(skin.geometry);

  const expectedSoles = spec.archetype === "quadruped" ? 4 : 2;
  for (let i = 0; i < 120; i++) {
    plant(i * 0.13);
    const sample = meter(32 + i * 16);
    expect(sample.soles).toBe(expectedSoles);
    expect(sample.footDrift).toBeLessThan(1e-6);
    expect(sample.soleDrift).toBeLessThan(1e-6);
  }
});

it.each(["pikachu-lv4", "metagross-lv1", "metagross-lv2"])(
  "binds floating %s with 12-bone levitation rig and valid weights",
  (key) => {
    const root = new Group();
    const source = new Mesh(new BoxGeometry(0.6, 1.2, 0.8, 4, 10, 4), new MeshStandardMaterial());
    root.add(source);
    const box = new Box3().setFromObject(root);
    const plant = fitSkin(root, key, box)!;
    const skin = root.children.find((c) => c instanceof SkinnedMesh) as SkinnedMesh;
    expect(skin.skeleton.bones.length).toBe(12);
    const meter = poseMeter(root);
    expect(meter(0)).toMatchObject({ invalidWeights: 0, soles: 0 });
    const breathe = restMotion(root, key, 2);
    plant(0.8);
    breathe(0.8);
    expect(meter(16).displacement).toBeGreaterThan(0);
  }
);

it.each([1, 2, 3, 4, 5])("keeps tier %i cloth fitted when bone scale differs from mesh scale", (level) => {
  const root = new Group();
  root.add(new Mesh(new BoxGeometry(0.5, 2, 0.5, 8, 30, 4), new MeshStandardMaterial()));
  fitSkin(root, "doraemon-lv1", new Box3().setFromObject(root));
  const skin = root.children.find((c) => c instanceof SkinnedMesh) as SkinnedMesh;
  skin.skeleton.bones[0].scale.setScalar(100);
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root, true);
  tailor(root, box, "doraemon-lv1", level, "#ddddff");
  root.updateMatrixWorld(true);
  const outfit = skin.children[0] as SkinnedMesh;
  const fitted = new Box3().setFromObject(outfit, true);
  expect(fitted.max.x).toBeGreaterThan(box.max.x);
  expect(fitted.max.x - box.max.x).toBeLessThan((box.max.y - box.min.y) * 0.004);
  expect(poseMeter(root)(0).invalidWeights).toBe(0);
});
