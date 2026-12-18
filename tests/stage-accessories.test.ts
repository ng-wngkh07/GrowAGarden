import { expect, it } from "vitest";
import * as THREE from "three";
import { buildStageAccessories, syncAccessoryAnchors } from "../src/lib/scene3d/stageAccessories";
import { inspectAccessories, poseMeter } from "../src/lib/scene3d/poseMeter";

it.each([
  ["gojo", 3],
  ["gojo", 4],
  ["gojo", 5],
  ["doraemon", 1],
  ["doraemon", 2],
  ["doraemon", 4],
  ["doraemon", 5],
  ["asta", 2],
  ["asta", 3],
  ["asta", 4],
  ["asta", 5],
  ["tanjiro", 1],
  ["tanjiro", 2],
  ["tanjiro", 3],
  ["tanjiro", 4],
  ["tanjiro", 5],
  ["luffy", 2],
  ["luffy", 3],
  ["luffy", 4],
  ["luffy", 5],
  ["leafboy", 2],
  ["leafboy", 3],
  ["leafboy", 4],
  ["leafboy", 5],
  ["elemental-fox", 1],
  ["elemental-fox", 2],
  ["elemental-fox", 3],
  ["elemental-fox", 4],
  ["elemental-fox", 5],
  ["venusaur", 1], ["venusaur", 2], ["venusaur", 3], ["venusaur", 4], ["venusaur", 5],
  ["blastoise", 1], ["blastoise", 2], ["blastoise", 3], ["blastoise", 4], ["blastoise", 5],
  ["eevee", 1], ["eevee", 2], ["eevee", 3], ["eevee", 4], ["eevee", 5],
  ["mewtwo", 1], ["mewtwo", 2], ["mewtwo", 3], ["mewtwo", 4], ["mewtwo", 5],
  ["greninja", 1], ["greninja", 2], ["greninja", 3], ["greninja", 4], ["greninja", 5],
  ["gardevoir", 1], ["gardevoir", 2], ["gardevoir", 3], ["gardevoir", 4], ["gardevoir", 5],
  ["blaziken", 1], ["blaziken", 2], ["blaziken", 3], ["blaziken", 4], ["blaziken", 5],
  ["swampert", 1], ["swampert", 2], ["swampert", 3], ["swampert", 4], ["swampert", 5],
  ["metagross", 1], ["metagross", 2], ["metagross", 3], ["metagross", 4], ["metagross", 5],
  ["ninetales", 1], ["ninetales", 2], ["ninetales", 3], ["ninetales", 4], ["ninetales", 5],
])("anchors %s lv%i stage accessories cleanly with zero face occlusion or body mesh pollution", async (characterId, level) => {
  const root = new THREE.Group();
  const modelRoot = new THREE.Group();
  const accessoryGroup = new THREE.Group();
  root.add(modelRoot, accessoryGroup);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 0.35), new THREE.MeshStandardMaterial());
  body.position.y = 1.0;
  body.userData.cloudGardenSourceMesh = true;
  modelRoot.add(body);

  const head = new THREE.Bone();
  head.position.set(0, 1.75, 0);
  const spine = new THREE.Bone();
  spine.position.set(0, 1.2, 0);
  const rightHand = new THREE.Bone();
  rightHand.position.set(0.4, 1.0, 0.1);
  const rightForeArm = new THREE.Bone();
  rightForeArm.position.set(0.35, 1.15, 0.05);
  const leftForeArm = new THREE.Bone();
  leftForeArm.position.set(-0.35, 1.15, 0.05);
  modelRoot.add(head, spine, rightHand, rightForeArm, leftForeArm);

  const anchors: Parameters<typeof buildStageAccessories>[0]["anchors"] = [];
  const animated: Parameters<typeof buildStageAccessories>[0]["animated"] = [];
  await buildStageAccessories({
    characterId,
    level,
    silhouette: false,
    modelHeight: 2.0,
    root,
    modelRoot,
    accessoryGroup,
    bones: { head, spine, rightHand, rightForeArm, leftForeArm },
    anchors,
    animated,
    cloneSource: (s) => s.clone(),
    acquireGlb: async () => new THREE.Group(),
    computeBox: async (o) => new THREE.Box3().setFromObject(o),
    disposed: () => false,
  });

  syncAccessoryAnchors({ root, modelRoot, anchors, animated, elapsedTime: 0.5 });

  const bodyStats = poseMeter(modelRoot)(0);
  expect(bodyStats.addedMeshes).toBe(0);
  expect(bodyStats.shadowReceivers).toBe(0);

  const accStats = inspectAccessories(accessoryGroup, modelRoot);
  expect(accStats.count).toBeGreaterThan(0);
  expect(accStats.shadowReceivers).toBe(0);
  expect(accStats.depthIssues).toBe(0);
  expect(accStats.faceIntersections).toBe(0);
});
