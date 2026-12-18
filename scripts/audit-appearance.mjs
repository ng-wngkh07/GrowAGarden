// Run from the repository root with node scripts/audit-appearance.mjs
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = "public/models/characters";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const seen = new Map(), meshes = new Map();
console.log("# Đối chiếu dữ liệu tạo hình theo cấp\n");
console.log("So sánh trong cùng nhân vật bằng SHA-256 của dữ liệu mesh, accessor, bufferView, vật liệu, ảnh và texture nhúng. Bỏ qua tên tệp, clip và biến đổi node. Trùng dữ liệu vẫn có thể khác cách ghép hoặc phụ kiện trong app. Khác dữ liệu chưa chứng minh trang phục khác.\n");
console.log("| GLB | Mesh | Vật liệu | Ảnh | Trùng mesh với | Trùng cả vật liệu và ảnh với |\n|---|---:|---:|---:|---|---|");
for (const file of readdirSync(dir).filter(f => /-(?:lv\d+|mega-[xy]|gmax)\.glb$/.test(f)).sort()) {
  const data = readFileSync(join(dir,file));
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.toString("utf8",20,end));
  const bin = data.subarray(end+8);
  const hashView = ({buffer, byteOffset=0, byteLength}) => {
    if (buffer !== 0 || byteOffset+byteLength > bin.length) throw Error(file);
    return digest(bin.subarray(byteOffset,byteOffset+byteLength));
  };
  const keys = ["meshes","materials","images","textures","samplers"];
  const shape = Object.fromEntries(keys.map(k=>[k,doc[k]]));
  shape.accessors = doc.meshes.flatMap(mesh => mesh.primitives.map(p => {
    const ids = [p.indices, ...Object.values(p.attributes), ...(p.targets ?? []).flatMap(t => Object.values(t))];
    return ids.map(id => doc.accessors[id]);
  }));
  const fingerprint = object => file.split("-")[0]+digest(JSON.stringify(object,(k,v)=>{
    if (k === "name") return undefined;
    if (k === "bufferView" && Number.isInteger(v)) {
      const view = doc.bufferViews[v];
      const compressed = view.extensions?.EXT_meshopt_compression;
      return [view.byteStride, compressed, hashView(compressed ?? view)];
    }
    return v;
  }));
  const key = fingerprint(shape);
  const geometry = fingerprint({ meshes: shape.meshes, accessors: shape.accessors });
  console.log("|",file,"|",doc.meshes.length,"|",doc.materials?.length??0,"|",doc.images?.length??0,"|",meshes.get(geometry)??"—","|",seen.get(key)??"—","|");
  if (!meshes.has(geometry)) meshes.set(geometry,file);
  if(!seen.has(key)) seen.set(key,file);
}
