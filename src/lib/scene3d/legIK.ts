import { Bone, Quaternion, Vector3 } from "three";

// Generated limbs have two equally long links pointing down in bind space.
// Solve in the pivot's frame so scaling, yaw and translation do not move the sole.
export function plantedLeg(thigh: Bone, shin: Bone, foot: Bone, forward: Vector3) {
  const down = new Vector3(0,-1,0);
  const target = shin.position.clone().add(foot.position);
  const length = shin.position.length();
  const axis = new Vector3(), pole = new Vector3(), knee = new Vector3();
  const lower = new Quaternion();
  return (shift: Vector3) => {
    axis.copy(target).sub(shift);
    const half = Math.min(length, axis.length() * .5);
    axis.normalize();
    pole.copy(forward).addScaledVector(axis,-forward.dot(axis)).normalize();
    const bend = Math.sqrt(Math.max(0,length*length-half*half));
    knee.copy(axis).multiplyScalar(half).addScaledVector(pole,bend);
    thigh.quaternion.setFromUnitVectors(down,knee.normalize());
    knee.copy(axis).multiplyScalar(half).addScaledVector(pole,-bend);
    lower.setFromUnitVectors(down,knee.normalize());
    shin.quaternion.copy(thigh.quaternion).invert().multiply(lower);
    foot.quaternion.copy(lower).invert();
  };
}
