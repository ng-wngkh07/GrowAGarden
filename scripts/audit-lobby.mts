// Run with node --import tsx scripts/audit-lobby.mts > docs/lobby-audit.md
import { readFileSync, readdirSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { pickLobbyClip } from "../src/lib/scene3d/lobby";

const dir = "public/models/characters";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const counts = new Map<string,number>();
console.log("# Kiểm tra clip sảnh beta 3\n");
console.log("Đọc track bằng Three.js sau khi tách mesh và texture. Không đánh giá ngoại hình hoặc tiếp đất từ tên xương.\n");
console.log("| GLB | MiB | Khớp riêng | Clip chọn | Hướng xử lý |\n|---|---:|---:|---|---|");
for (const file of readdirSync(dir).filter(f => f.endsWith(".glb")).sort()) {
  const buffer = readFileSync(dir+"/"+file);
  const end = 20 + buffer.readUInt32LE(12);
  const doc = JSON.parse(buffer.toString("utf8",20,end));
  const joints = new Set<number>((doc.skins ?? []).flatMap((s:{joints:number[]})=>s.joints));
  const accessory = /door|zangetsu|demon-slayer/.test(file);
  let selected = "";
  if (doc.animations?.length) {
    // Decode only transform animation data. Keep the original GLB BIN chunk unchanged.
    for (const node of doc.nodes) {
      delete node.mesh;
      delete node.skin;
    }
    for (const prop of ["meshes","materials","images","textures","skins","extensions"]) delete doc[prop];
    for (const a of doc.animations) a.channels = a.channels.filter((c:{target:{path:string}})=>c.target.path!=="weights");
    doc.extensionsRequired = (doc.extensionsRequired ?? []).filter((s:string)=>s.includes("meshopt"));
    doc.extensionsUsed = doc.extensionsRequired;
    const encoded = Buffer.from(JSON.stringify(doc));
    const length = Math.ceil(encoded.length/4)*4;
    const data = Buffer.concat([buffer.subarray(0,20),encoded,Buffer.alloc(length-encoded.length,32),buffer.subarray(end)]);
    data.writeUInt32LE(data.length,8);
    data.writeUInt32LE(length,12);
    const parsed = await loader.parseAsync(Uint8Array.from(data).buffer,"");
    selected = pickLobbyClip(parsed.animations)?.name ?? "";
  }
  const status = accessory ? "Phụ kiện" : selected ? "Kiểm tra vòng lặp" : joints.size ? "Cần kiểm tra tư thế nghỉ" : "Thiếu skin";
  counts.set(status,(counts.get(status)??0)+1);
  console.log("|",file,"|",(buffer.length/1048576).toFixed(2),"|",joints.size,"|",selected.replaceAll("|","/") || "—","|",status,"|");
}
console.log();
for(const [name,n] of counts) console.log("-",name,n);
