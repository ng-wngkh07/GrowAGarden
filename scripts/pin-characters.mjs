// node scripts/pin-characters.mjs <character-packs directory> <profile> <character ID> [--remove]
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import fs from "node:fs";
import path from "node:path";
const [source,profile,id,option] = process.argv.slice(2);
if (!source || !profile || !/^[a-z0-9]+$/.test(id??"") || (option && option!=="--remove")) {
  throw Error("Cần thư mục gói, thư mục hồ sơ và mã nhân vật.");
}
const dir=path.join(profile,"character-cache");
const listing=JSON.parse(fs.readFileSync(path.join(source,"manifest.json"),"utf8"));
const names=Object.keys(listing).filter(f=>/^[a-z0-9-]+\.glb$/.test(f) && f.startsWith(id+"-"));
if (!names.length) throw Error("Không có nhân vật này.");
fs.mkdirSync(dir,{recursive:true});
const sha=b=>createHash("sha256").update(b).digest("hex");
for(const file of names){
  const dest=path.join(dir,file),entry=listing[file];
  if(fs.existsSync(dest)){
    if(!fs.lstatSync(dest).isFile() || sha(fs.readFileSync(dest))!==entry.hash) throw Error("Tệp đã thay đổi, giữ nguyên "+file);
    if(option==="--remove")fs.unlinkSync(dest);
    continue;
  }
  if(option==="--remove")continue;
  const compressed=fs.readFileSync(path.join(source,file+".gz"));
  if(sha(compressed)!==entry.gzipHash)throw Error(file);
  const bytes=gunzipSync(compressed,{maxOutputLength:entry.bytes});
  if(sha(bytes)!==entry.hash)throw Error(file);
  fs.writeFileSync(dest,bytes,{flag:"wx"});
}
console.log(id,names.length,option==="--remove"?"đã bỏ ghim":"đã ghim");
