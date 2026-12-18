import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";

const sha = data => createHash("sha256").update(data).digest("hex");
export function packCharacters(standaloneDir) {
  const source = path.join(standaloneDir,"public/models/characters");
  const dest = path.join(standaloneDir,"character-packs");
  fs.mkdirSync(dest,{recursive:true});
  const entries = {};
  for (const file of fs.readdirSync(source).sort()) {
    if (!/^[a-z0-9-]+\.glb$/.test(file)) continue;
    const bytes = fs.readFileSync(path.join(source,file));
    const gzip = gzipSync(bytes,{level:9});
    if (!gunzipSync(gzip).equals(bytes)) throw Error(file);
    fs.writeFileSync(path.join(dest,file+".gz"),gzip);
    entries[file]={bytes:bytes.length,hash:sha(bytes),gzipHash:sha(gzip),gzipBytes:gzip.length};
  }
  if (Object.keys(entries).length !== 117) throw Error("Expected 117 character assets, got " + Object.keys(entries).length);
  fs.writeFileSync(path.join(dest,"manifest.json"), JSON.stringify(entries,null,2));
  for(const file of Object.keys(entries)) fs.unlinkSync(path.join(source,file));
}
