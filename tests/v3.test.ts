import { expect, it } from "vitest";
import { Box3 } from "three";
import { createBudOwl } from "../src/lib/scene3d/budOwl";
import { nextLesson, sessionCsv } from "../src/lib/studyExchange";

const calendar = String.raw`BEGIN:VEVENT
DTSTART;TZID=Asia/Ho_Chi_Minh:20261201T090000
DTEND;TZID=Asia/Ho_Chi_Minh:20261201T100000
RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261231T165959Z
SUMMARY:Toán\,
  Logic
END:VEVENT`;
it("selects the current or next ARYM occurrence and respects UNTIL", () => {
  const current = Date.parse("2026-12-22T02:00:00Z");
  expect(nextLesson(calendar,current+1000)).toEqual({start:current,end:current+3600000,title:"Toán, Logic"});
  expect(nextLesson(calendar,current+3600000)?.start).toBe(current+604800000);
  expect(nextLesson(calendar,Date.parse("2027-01-01"))).toBeUndefined();
  expect(nextLesson("invalid",0)).toBeUndefined();
});
it("exports metrics only", () => {
  expect(sessionCsv([{id:"private",startedAt:"2026-12-01T00:00:00Z",endedAt:null,effectiveMinutes:25,
    subjects:["=private"],totalXp:30,evidenceCount:1,baseXp:30,subjectBonusXp:0,streakBonusXp:0,goldenChance:0,goldenTriggered:false}]))
    .toBe("started_at,minutes,xp,subjects,evidence_count\r\n2026-12-01T00:00:00.000Z,25,30,1,1");
});
it("keeps the owl grounded in idle and focus with one skinned mesh", () => {
  const owl = createBudOwl();
  const { mesh } = owl;
  expect(mesh.skeleton.bones.map(b => b.name)).toEqual(["Feet","Torso","Head","Eyes","WingL","WingR"]);
  expect(mesh.geometry.groups).toHaveLength(0);
  const weights = mesh.geometry.getAttribute("skinWeight");
  const indices = mesh.geometry.getAttribute("skinIndex");
  expect(weights.count).toBe(mesh.geometry.getAttribute("position").count);
  for (let i=0; i<weights.count; i++) {
    if (weights.getX(i) !== 1 || indices.getX(i) >= 6) throw Error("Invalid weight");
  }
  for (let i=0;i<180;i++) {
    owl.step(1/30, i < 30 ? "focus" : i < 60 ? "rest" : "idle", false, i===60);
    owl.root.updateMatrixWorld(true);
    expect(new Box3().setFromObject(owl.root,true).min.y).toBeCloseTo(0,4);
  }
  owl.dispose();
});

it("settles into distinct poses and respects reduced motion", () => {
  const owl = createBudOwl();
  const pose = () => {
    owl.root.updateMatrixWorld();
    const values: number[] = [];
    owl.root.traverse(o => values.push(...o.matrixWorld.elements));
    return values;
  };
  owl.step(.03,"idle",true);
  const idle = pose();
  owl.step(.03,"focus",true);
  expect(pose()).not.toEqual(idle);
  const focus = pose();
  owl.step(.03,"rest",true);
  expect(pose()).not.toEqual(focus);
  owl.step(.03,"idle",true,true);
  expect(pose()).toEqual(idle);
  const other = createBudOwl();
  for(let i=0;i<90;i++){
    owl.step(1/60,"idle",false,i===0);
    other.step(1/60,"idle",false);
  }
  expect(owl.mesh.skeleton.getBoneByName("WingR")!.rotation.z).toBeGreaterThan(1);
  expect(other.mesh.skeleton.getBoneByName("WingR")!.rotation.z).toBeLessThan(.1);
  owl.dispose();
  other.dispose();
});

import { AnimationClip, NumberKeyframeTrack } from "three";
import { nextLobbyFrame, pickLobbyClip } from "../src/lib/scene3d/lobby";

it("keeps the lobby near 60 draws per second at different refresh rates", () => {
  for (const hz of [60,90,120,144,165]) {
    let deadline = 0, frames = 0;
    for (let i=0;i<hz*10;i++) {
      const next = nextLobbyFrame(i*1000/hz,deadline);
      if (next !== null) { deadline = next; frames++; }
    }
    expect(frames).toBe(600);
  }
});
it("rejects locomotion, bind poses and empty tracks as lobby loops", () => {
  const make = (name:string, y=1) => new AnimationClip(name,1,[
    new NumberKeyframeTrack(".position[y]",[0,.5,1],[0,y,0]),
  ]);
  const unsafe = ["Running","Walking","Falling Idle","Attack","Dizzy","mixamo.com"].map(n => make(n));
  expect(pickLobbyClip([...unsafe, make("Idle",0)])).toBeNull();
  const idle = make("Idle");
  expect(pickLobbyClip([...unsafe, make("WaitingAnimation"),idle])).toBe(idle);
});

import { poseMeter } from "../src/lib/scene3d/poseMeter";
import { Group } from "three";

it("separates local skeletal motion from moving the entire subject", () => {
  const owl = createBudOwl();
  const sample = poseMeter(owl.root);
  expect(sample(0)).toMatchObject({ joints: 6, movingFrames: 0 });
  owl.root.rotation.y = 1;
  expect(sample(16).movingFrames).toBe(0);
  owl.step(1/60, "focus", false);
  expect(sample(34)).toMatchObject({ frames: 3, movingFrames: 1, maxGapMs: 18 });
  expect(poseMeter(new Group())(0).joints).toBe(0);
  owl.dispose();
});

it("does not interpret a static nonunit quaternion as rotation", () => {
  const owl = createBudOwl();
  owl.mesh.skeleton.bones[1].quaternion.set(0,0,0,.9999);
  const measure = poseMeter(owl.root);
  measure(0);
  expect(measure(20)).toMatchObject({movingFrames:0,peakDegrees:0});
  owl.dispose();
});

it("checks weighted vertices in model space and flags invalid weights", () => {
  const owl = createBudOwl();
  const sample = poseMeter(owl.root);
  expect(sample(0)).toMatchObject({invalidWeights:0, probes:32});
  owl.root.position.z = 10;
  expect(sample(16).displacement).toBe(0);
  owl.step(.05,"rest",false);
  expect(sample(32).displacement).toBeGreaterThan(.001);
  owl.mesh.geometry.attributes.skinWeight.setX(0,0);
  expect(poseMeter(owl.root)(0).invalidWeights).toBe(1);
  owl.dispose();
});
