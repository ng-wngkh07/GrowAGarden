// Generate canonical shader keys only. No geometry, colors or texture data enters the manifest.
import fs from "node:fs";
import path from "node:path";

const dir = "public/models/characters";
const variants = new Map();

function isAllWhiteColor(doc, bin, accessorIndex) {
  if (accessorIndex == null) return false;
  const acc = doc.accessors?.[accessorIndex];
  const bv = doc.bufferViews?.[acc?.bufferView];
  if (!acc || !bv || bv.extensions) return false;
  const stride = acc.type === "VEC4" ? 4 : 3;
  const off = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const count = acc.count ?? 0;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < stride; k++) {
      let v = 1;
      if (acc.componentType === 5123) v = bin.readUInt16LE(off + (i * stride + k) * 2) / 65535;
      else if (acc.componentType === 5121) v = bin.readUInt8(off + (i * stride + k)) / 255;
      else if (acc.componentType === 5126) v = bin.readFloatLE(off + (i * stride + k) * 4);
      if (Math.abs(v - 1) > 1e-3) return false;
    }
  }
  return true;
}

for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".glb")).sort()) {
  const bytes = fs.readFileSync(path.join(dir, file));
  const jsonLen = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLen));
  const bin = bytes.subarray(28 + jsonLen);
  for (const mesh of doc.meshes) for (const p of mesh.primitives) {
    const mat = doc.materials?.[p.material] ?? {};
    const pbr = mat.pbrMetallicRoughness ?? {};
    const maps = [];
    if (pbr.baseColorTexture) maps.push("map");
    if (pbr.metallicRoughnessTexture) maps.push("metalnessMap", "roughnessMap");
    if (mat.normalTexture) maps.push("normalMap");
    if (mat.emissiveTexture) maps.push("emissiveMap");
    if (mat.occlusionTexture) maps.push("aoMap");
    const ext = mat.extensions ?? {};
    if (ext.KHR_materials_specular?.specularTexture) maps.push("specularIntensityMap");
    const sheen = !!ext.KHR_materials_sheen;
    const clearcoat = (ext.KHR_materials_clearcoat?.clearcoatFactor ?? 0) > 0;
    const anisotropy = (ext.KHR_materials_anisotropy?.anisotropyStrength ?? 0) > 0;
    const specExt = ext.KHR_materials_specular;
    const specColor = specExt?.specularColorFactor;
    const hasCustomSpec = !!specExt && (
      !!specExt.specularTexture ||
      !!specExt.specularColorTexture ||
      Math.abs((specExt.specularFactor ?? 1) - 1) > 1e-4 ||
      (Array.isArray(specColor) && specColor.some(c => Math.abs(c - 1) > 1e-4))
    );
    const hasColorAttr = p.attributes.COLOR_0 != null &&
      !isAllWhiteColor(doc, bin, p.attributes.COLOR_0) &&
      !/M_Asta_001_Face_RT/i.test(mat.name || "");
    const options = {
      physical: hasCustomSpec || sheen || clearcoat || anisotropy || !!ext.KHR_materials_ior,
      sheen, clearcoat, anisotropy,
      double: !!mat.doubleSided,
      blend: mat.alphaMode === "BLEND",
      mask: mat.alphaMode === "MASK",
      color: hasColorAttr ? (doc.accessors[p.attributes.COLOR_0]?.type === "VEC4" ? 4 : 3) : 0,
      tangent: p.attributes.TANGENT != null && (!!mat.normalTexture || anisotropy),
      flat: p.attributes.NORMAL == null,
      morph: p.targets?.length ?? 0,
      morphNormals: p.targets?.[0]?.NORMAL != null,
      maps,
    };
    const key = JSON.stringify(options);
    variants.set(key, (variants.get(key) ?? 0) + 1);
  }
}
const keys = [...variants].sort((a,b) => b[1] - a[1]).map(([key]) => key);
const data = "[\n  " + keys.join(",\n  ") + "\n]\n";
const target = "src/lib/scene3d/characterShaders.json";
if (process.argv.includes("--check")) {
  if (fs.readFileSync(target,"utf8").replace(/\r\n/g,"\n") !== data) throw new Error("Run node scripts/character-shaders.mjs");
} else fs.writeFileSync(target, data);
console.log(keys.length, "shader variants");
