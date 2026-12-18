import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake joint-local parts into one skinned mesh with a shared palette.
export type CompanionMode = "idle" | "focus" | "rest";

type Part = [number, number, number, number, number, number, number, number?];

export function createBudOwl() {
  const root = new THREE.Group();
  root.name = "Cú Mầm";
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const geometries: THREE.BufferGeometry[] = [];
  const pine = 0x14575a, mint = 0x54c498, ivory = 0xffedc2, amber = 0xffa238;
  const bones: THREE.Bone[] = [];
  function joint(name: string, parent: THREE.Object3D, x: number, y: number, z: number, parts: Part[]) {
    const pieces = parts.map(([color, px, py, pz, w, h, d, tilt = 0]) => {
      const geo = new THREE.SphereGeometry(1, 12, 8);
      geo.scale(w,h,d).rotateZ(tilt).translate(px,py,pz);
      const rgb = new THREE.Color(color);
      const colors = new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
      for (let i=0; i<colors.count; i++) colors.setXYZ(i,rgb.r,rgb.g,rgb.b);
      return geo.setAttribute("color",colors);
    });
    const geometry = mergeGeometries(pieces);
    pieces.forEach(g => g.dispose());
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    bone.updateWorldMatrix(true, false);
    geometry.applyMatrix4(bone.matrixWorld);
    const count = geometry.getAttribute("position").count;
    const indices = new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4);
    const weights = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
    for (let i = 0; i < count; i++) {
      indices.setX(i, bones.length);
      weights.setX(i, 1);
    }
    geometry.setAttribute("skinIndex", indices);
    geometry.setAttribute("skinWeight", weights);
    bones.push(bone);
    geometries.push(geometry);
    return bone;
  }
  const sides = [-1,1];
  joint("Feet",root,0,0,0,sides.map(s => [amber,s*.122,.055,.065,.09,.055,.124]));
  const body = joint("Torso",root,0,.07,0,[
    [pine,0,.244,0,.285,.288,.235],[ivory,0,.22,.105,.228,.23,.16],
    [mint,0,.33,.24,.06,.082,.023,.55],
  ]);
  const head = joint("Head",body,0,.46,0,[
    [pine,0,.08,0,.353,.267,.29],
    [ivory,-.126,.065,.166,.18,.175,.129],[ivory,.126,.065,.166,.18,.175,.129],
    [amber,0,.018,.29,.048,.066,.068],
    [mint,-.067,.405,0,.074,.144,.04,.68],[0xb9dc65,.069,.387,0,.06,.117,.034,-.84],
  ]);
  const eyes = joint("Eyes",head,0,.08,.294,sides.flatMap((s):Part[] => [
    [0x182439,s*.128,0,0,.052,.069,.024],[0xffffff,s*.128-.013,.025,.021,.015,.017,.007],
  ]));
  const wings = sides.map(s => joint(s < 0 ? "WingL" : "WingR",body,s*.237,.395,0,[
    [mint,s*.034,-.139,0,.092,.19,.15,s*.16],
    [pine,s*.07,-.209,.037,.059,.118,.096,s*.22],
  ]));
  const geometry = mergeGeometries(geometries);
  geometries.forEach(g => g.dispose());
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = "BudOwl";
  mesh.castShadow = true;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  // Include wing tips during the widest greeting without reskinning on the CPU.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .55, 0), 1);
  let focus = 0, rest = 0, t = 0, celebrationTime = 3;
  return {
    root, mesh,
    step(dt: number, mode: CompanionMode, reduced: boolean, cheer = false) {
      const blend = reduced ? 1 : 1 - Math.exp(-5 * dt);
      focus += (Number(mode === "focus") - focus) * blend;
      rest += (Number(mode === "rest") - rest) * blend;
      if (cheer) celebrationTime = 0;
      if (mode !== "idle" || reduced) celebrationTime = 3;
      celebrationTime = Math.min(3, celebrationTime + dt);
      t = reduced ? 2 : t + dt;
      const joy = Math.sin(Math.PI * celebrationTime / 3) ** 2;
      const idle = (1 - focus - rest) * (1 - joy);
      const wave = Math.max(0, Math.cos(t * .72)) ** 12 * idle;
      const flap = joy * (1.3 + .32 * Math.sin(celebrationTime * 14));
      body.scale.y = 1 + .018 * Math.sin(t * 2.3) - .09 * rest;
      head.rotation.set(
        .27 * focus + .19 * rest + .04 * Math.sin(t * 1.9) - .2 * joy,
        -.32 + idle * .31 * Math.sin(t * .93),
        .15 * wave + .21 * rest
      );
      const blink = Math.max(0, Math.cos(1.77 * t + 2)) ** 94;
      eyes.scale.y = 1 - .94 * (rest + (1 - rest) * blink);
      wings[1].rotation.z = wave * (1.46 + .28 * Math.sin(t * 12)) + flap;
      wings[0].rotation.z = -.045 * (1 + Math.sin(t * 2.3)) - flap;
    },
    dispose() { mesh.skeleton.dispose(); geometry.dispose(); material.dispose(); },
  };
}
