import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

const pad = n => (4 - n % 4) % 4;

// Only operate on the standalone copy. Preserve joint, mesh, animation and attribution data.
// Skip extension-specific byte offsets (e.g. EXT_meshopt_compression).
export async function fitDesktopGlb(bytes, limit = 1024) {
  const jsonLength = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20+jsonLength));
  if (doc.buffers?.length !== 1 || doc.bufferViews?.some(v=>v.extensions) || !doc.images?.length) return bytes;
  const bin = bytes.subarray(28+jsonLength);
  const images = new Map(doc.images.map(image=>[image.bufferView,image.mimeType]));
  const blocks = [], offsets = new Map();
  let size = 0;
  for (const [i,view] of doc.bufferViews.entries()) {
    const start = view.byteOffset ?? 0;
    let part = bin.subarray(start,start+view.byteLength);
    if (part.length !== view.byteLength || view.buffer) throw Error("Invalid GLB buffer view");
    if (images.has(i)) {
      const image = sharp(part);
      const {width,height,format} = await image.metadata();
      if (Math.max(width,height)>limit && ['jpeg','png','webp'].includes(format)) {
        const resized = image.resize(limit,limit,{fit:"inside",withoutEnlargement:true});
        if (format==='jpeg') resized.jpeg({quality:92,chromaSubsampling:"4:4:4"});
        if (format==='webp') resized.webp({quality:94,alphaQuality:100});
        part = await resized.toBuffer();
      }
    }
    const key = createHash('sha256').update(part).digest('hex');
    if (!offsets.has(key)) {
      offsets.set(key,size);
      blocks.push(part,Buffer.alloc(pad(part.length)));
      size+=part.length+pad(part.length);
    }
    view.byteOffset=offsets.get(key);
    view.byteLength=part.length;
  }
  doc.buffers[0].byteLength=size;
  const json=Buffer.from(JSON.stringify(doc));
  const n=json.length+pad(json.length);
  const header=Buffer.from(bytes.subarray(0,20));
  header.writeUInt32LE(28+n+size,8);
  header.writeUInt32LE(n,12);
  const chunk=Buffer.from(bytes.subarray(20+jsonLength,28+jsonLength));
  chunk.writeUInt32LE(size,0);
  return Buffer.concat([header,json,Buffer.alloc(n-json.length,32),chunk,...blocks]);
}

export async function prepareDesktopAssets(dir) {
  const models=path.join(dir,"public/models/characters");
  for (const name of fs.readdirSync(models).filter(n=>n.endsWith('.glb'))) {
    const file=path.join(models,name);
    const bytes=fs.readFileSync(file);
    const result=await fitDesktopGlb(bytes);
    if (bytes!==result) fs.writeFileSync(file,result);
  }
  // The Node worker uses separate .js and .wasm files. Keep every SIMD variant.
  for (const pkg of ["pdfjs-dist","pdf-parse","tesseract.js-core"]) {
    const base=path.join(dir,"node_modules",pkg);
    if(!fs.existsSync(base)) continue;
    for(const name of fs.readdirSync(base,{recursive:true})){
      if(name.endsWith(".map") || (pkg==="tesseract.js-core" && name.endsWith(".wasm.js") &&
         fs.existsSync(path.join(base,name.slice(0,-3))))) fs.unlinkSync(path.join(base,name));
    }
  }
}
