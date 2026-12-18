import { Bone, Box3, InterleavedBufferAttribute, Material, Matrix4, Mesh, Object3D, Quaternion, SkinnedMesh, Vector3 } from "three";

export interface AccessoryInspection {
  count: number;
  shadowReceivers: number;
  depthIssues: number;
  faceIntersections: number;
}

export function inspectAccessories(accessoryGroup: Object3D, modelRoot: Object3D): AccessoryInspection {
  let count = 0;
  let shadowReceivers = 0;
  let depthIssues = 0;
  let faceIntersections = 0;

  modelRoot.updateMatrixWorld(true);
  accessoryGroup.updateMatrixWorld(true);
  const bodyBox = new Box3().setFromObject(modelRoot);
  const bodySize = new Vector3();
  const bodyCenter = new Vector3();
  bodyBox.getSize(bodySize);
  bodyBox.getCenter(bodyCenter);

  const faceZone = new Box3(
    new Vector3(bodyCenter.x - 0.14, bodyBox.min.y + bodySize.y * 0.72, bodyCenter.z + 0.04),
    new Vector3(bodyCenter.x + 0.14, bodyBox.min.y + bodySize.y * 0.94, bodyCenter.z + 0.45)
  );
  const meshBox = new Box3();

  accessoryGroup.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    count++;
    if (obj.receiveShadow) shadowReceivers++;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof Material && m.transparent && (m.depthWrite || !m.depthTest)) {
        depthIssues++;
      }
    }
    if (!obj.userData.allowHeadZone && !bodyBox.isEmpty()) {
      meshBox.setFromObject(obj);
      if (!meshBox.isEmpty() && meshBox.intersectsBox(faceZone)) {
        faceIntersections++;
      }
    }
  });

  return { count, shadowReceivers, depthIssues, faceIntersections };
}

// Inspect skinning independently of camera motion, flight and unbound effects.
export function poseMeter(root: Object3D) {
  const bones = new Set<Bone>();
  const probes: { mesh: SkinnedMesh; index: number; start: Vector3 }[] = [];
  const feet=new Map<Bone,Vector3>();
  const soles=new Map<Bone,{mesh:SkinnedMesh;index:number;y:number;start:Vector3}>();
  const local=new Vector3(), localInverse=new Matrix4();
  root.updateWorldMatrix(true,true);
  localInverse.copy(root.matrixWorld).invert();
  let soleDrift=0;
  let footDrift=0, garmentMeshes=0, garmentTriangles=0;
  let vertices = 0, invalidWeights = 0;
  let addedMeshes = 0;
  let shadowReceivers = 0, shadowCasters = 0;
  root.traverse(mesh => {
    if (mesh instanceof Mesh) {
      if (!mesh.userData.cloudGardenSourceMesh) addedMeshes++;
      if (mesh.receiveShadow) shadowReceivers++;
      if (mesh.castShadow) shadowCasters++;
    }
    if (!(mesh instanceof SkinnedMesh)) return;
    mesh.updateMatrixWorld(true);
    if(mesh.name.startsWith("GardenOutfit-")){
      garmentMeshes++;
      garmentTriangles+=(mesh.geometry.index?.count??0)/3;
    }
    for(const b of mesh.skeleton.bones){
      if(b.userData.planted) feet.set(b,new Vector3());
    }
    const { skinWeight, skinIndex, position } = mesh.geometry.attributes;
    const hasPlanted = mesh.skeleton.bones.some((b) => b.userData.planted) && !mesh.name.startsWith("GardenOutfit-");
    const skeletonBones = mesh.skeleton.bones;
    const directWeightArr =
      !(skinWeight instanceof InterleavedBufferAttribute) && skinWeight.itemSize === 4
        ? skinWeight.array
        : null;
    const directIndexArr =
      !(skinIndex instanceof InterleavedBufferAttribute) && skinIndex.itemSize === 4
        ? skinIndex.array
        : null;
    const weightScale =
      directWeightArr && skinWeight.normalized
        ? directWeightArr instanceof Uint8Array
          ? 1 / 255
          : directWeightArr instanceof Uint16Array
            ? 1 / 65535
            : 1
        : 1;
    for (let i = 0; i < position.count; i++) {
      vertices++;
      let sum = 0;
      const base = i * 4;
      for (let j = 0; j < 4; j++) {
        const w = directWeightArr ? directWeightArr[base + j] * weightScale : skinWeight.getComponent(i, j);
        if (!w) {
          if (!Number.isFinite(w)) sum = NaN;
          continue;
        }
        const bone = skeletonBones[directIndexArr ? directIndexArr[base + j] : skinIndex.getComponent(i, j)];
        if (!bone || w < 0) sum = NaN;
        else {
          sum += w;
          if (hasPlanted && w === 1 && bone.userData.planted) {
            mesh.getVertexPosition(i, local).applyMatrix4(mesh.matrixWorld).applyMatrix4(localInverse);
            if (local.y < (soles.get(bone)?.y ?? Infinity)) soles.set(bone, { mesh, index: i, y: local.y, start: new Vector3() });
          }
          // An unweighted parent may move a weighted child.
          for (let p: Object3D | null = bone; p instanceof Bone && !bones.has(p); p = p.parent) bones.add(p);
        }
      }
      if (!Number.isFinite(sum) || Math.abs(sum - 1) > .001) invalidWeights++;
    }
    const count = Math.min(32, position.count);
    for (let i = 0; i < count; i++) {
      probes.push({ mesh, index: Math.floor(i * position.count / count), start: new Vector3() });
    }
  });
  const joints = [...bones].map(b => ({ b, q: new Quaternion(), p: new Vector3(), s: new Vector3() }));
  const rotation = new Quaternion(), point = new Vector3(), inverse = new Matrix4();
  let frames = 0, elapsed = 0, movingFrames = 0, peak = 0, maxGap = 0, displacement = 0;
  const gaps:number[]=[];
  return (now: number) => {
    if(frames>=10) gaps.push(now-elapsed);
    if (frames) maxGap = Math.max(maxGap, now - elapsed);
    elapsed = now;
    let moved = false;
    for (const { b, q, p, s } of joints) {
      rotation.copy(b.quaternion).normalize();
      if (frames) {
        const angle = q.angleTo(rotation);
        if (angle > 1e-5 || p.distanceToSquared(b.position) > 1e-10 || s.distanceToSquared(b.scale) > 1e-10) moved = true;
        peak = Math.max(peak, angle);
      }
      q.copy(rotation);
      p.copy(b.position);
      s.copy(b.scale);
    }
    if (probes.length) {
      root.updateWorldMatrix(true, true);
      inverse.copy(root.matrixWorld).invert();
      for(const [foot,start] of feet){
        point.setFromMatrixPosition(foot.matrixWorld).applyMatrix4(inverse);
        if(!frames)start.copy(point);
        else footDrift=Math.max(footDrift,start.distanceTo(point));
      }
      for (const { mesh, index, start } of probes) {
        // Attached skins use the current world inverse, updated by updateMatrixWorld.
        if (!index) mesh.updateMatrixWorld(true);
        mesh.getVertexPosition(index, point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        if (!frames) start.copy(point);
        else if(!mesh.name.startsWith("GardenOutfit-")) displacement = Math.max(displacement, start.distanceTo(point));
      }
      for(const {mesh,index,start} of soles.values()){
        mesh.getVertexPosition(index,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        if(!frames)start.copy(point);
        else soleDrift=Math.max(soleDrift,start.distanceTo(point));
      }
    }
    if (moved) movingFrames++;
    frames++;
    return {
      shadowReceivers, shadowCasters, addedMeshes,
      garmentMeshes,garmentTriangles,feet:feet.size,footDrift,soles:soles.size,soleDrift,
      joints: joints.length, vertices, invalidWeights, probes: probes.length,
      steadyP95Ms: frames===100 ? +gaps.sort((a,b)=>a-b)[Math.ceil(.95*gaps.length)-1].toFixed(2) : undefined,
      displacement: +displacement.toFixed(6), frames, movingFrames,
      peakDegrees: +(peak * 180 / Math.PI).toFixed(3), maxGapMs: +maxGap.toFixed(2),
    };
  };
}
