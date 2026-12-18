import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";

const source = process.argv[2];
if (!source) throw new Error("Pass the JSONL log produced by the character inspection.");
const subsetArg = process.argv.find((a) => a.startsWith("--subset="));
const subset = subsetArg ? subsetArg.slice(9) : "all";

const newOriginals = new Set([
  "leafboy-lv1.glb",
  "leafboy-lv2.glb",
  "leafboy-lv3.glb",
  "leafboy-lv4.glb",
  "leafboy-lv5.glb",
  "elemental-fox-lv1.glb",
  "elemental-fox-lv2.glb",
  "elemental-fox-lv3.glb",
  "elemental-fox-lv4.glb",
  "elemental-fox-lv5.glb",
]);

const newPokemonPrefixes = new Set([
  "venusaur",
  "blastoise",
  "eevee",
  "mewtwo",
  "greninja",
  "gardevoir",
  "blaziken",
  "swampert",
  "metagross",
  "ninetales",
]);

const isNewPokemon = (name) => newPokemonPrefixes.has(name.split("-")[0]);

const allStageFiles = readdirSync("public/models/characters").filter((name) =>
  /-(lv[1-5]|mega-[xy]|gmax)\.glb$/.test(name)
);
const expected = new Set(
  allStageFiles.filter((name) => {
    if (subset === "52") return !newOriginals.has(name) && !isNewPokemon(name);
    if (subset === "new") return newOriginals.has(name);
    if (subset === "pokemon") return isNewPokemon(name);
    return true;
  })
);

const generatedGrounded = new Set([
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
]);

const generatedFloating = new Set([
  "pikachu-lv4",
  "metagross-lv1",
  "metagross-lv2",
]);

const expectedCount = subset === "52" ? 52 : subset === "new" ? 10 : subset === "pokemon" ? 50 : 112;
assert.equal(expected.size, expectedCount);

const rows = readFileSync(source, "utf8")
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .filter((r) => !r.suffix);

for (const { file, sample: s, inspected, loaded, errors } of rows) {
  assert(expected.delete(file), "Unexpected or duplicate model " + file);
  assert(loaded && inspected && !errors.length && s?.frames === 100, file);
  assert(s.joints > 0 && s.movingFrames > 0 && s.displacement > 0 && s.invalidWeights === 0, file);
  assert.equal(s.shadowReceivers, 0, "Projected shadow on " + file);
  assert.equal(s.garmentMeshes, 0, "Unexpected outfit layer on " + file);
  assert.equal(s.garmentTriangles, 0, "Unexpected outfit triangles on " + file);
  assert.equal(s.addedMeshes, 0, "Unexpected non-GLB mesh on " + file);
  if (s.accessories) {
    assert.equal(s.accessories.shadowReceivers, 0, "Shadow receiver on accessory " + file);
    assert.equal(s.accessories.depthIssues, 0, "Depth issue on accessory " + file);
    assert.equal(s.accessories.faceIntersections, 0, "Face intersection on accessory " + file);
  }
  assert(s.steadyP95Ms > 0 && s.steadyP95Ms <= 1000 / 30, "Slow frames " + file);
  const key = file.slice(0, -4);
  if (generatedGrounded.has(key)) {
    assert(s.feet >= 2 && s.soles >= 2, "Missing anchors " + file);
    assert(s.footDrift < 1e-5 && s.soleDrift < 1e-5, "Sliding feet " + file);
  } else if (generatedFloating.has(key)) {
    assert(s.joints >= 11 && s.displacement > 0, "Static floating rig " + file);
  }
}

assert.deepEqual([...expected], []);
console.log(
  `PASS ${expectedCount} models (${subset}), ${expectedCount * 100} frames, animated surfaces, original meshes only, no shadow receivers, weights, accessories verified`
);
