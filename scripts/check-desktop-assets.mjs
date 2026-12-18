// Run after build:standalone, or pass the packaged Contents/Resources/standalone.
import fs from "node:fs";
import path from "node:path";
import { strict as assert } from "node:assert";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";

function parse(data) {
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(8),data.length);
  const n=data.readUInt32LE(12);
  const doc=JSON.parse(data.subarray(20,20+n));
  const bin=data.subarray(28+n);
  const views=doc.bufferViews.map(view=>{
    // Meshopt reserves virtual decoded buffers. Compare the compressed payload.
    const span=view.extensions?.EXT_meshopt_compression ?? view;
    assert.equal(span.buffer,0);
    const start=span.byteOffset ?? 0;
    const part=bin.subarray(start,start+span.byteLength);
    assert.equal(part.length,span.byteLength);
    delete view.byteOffset;
    delete view.byteLength;
    return part;
  });
  delete doc.buffers[0].byteLength;
  return {doc,views};
}

const dir=path.join(process.argv[2] ?? '.next/standalone','character-packs');
const files=fs.readdirSync('public/models/characters').filter(f=>f.endsWith('.glb'));
assert.equal(files.length, 117);
let scaled=0, unchanged=0, buffers=0;
for(const file of files){
  const src=parse(fs.readFileSync(path.join('public/models/characters',file)));
  const dest=parse(gunzipSync(fs.readFileSync(path.join(dir,file+'.gz'))));
  assert.deepEqual(JSON.parse(JSON.stringify(src.doc)),dest.doc,file); // Normalize signed zero after GLB JSON serialization.
  for(const [i,bytes] of src.views.entries()){
    const out=dest.views[i];
    if(!src.doc.images?.some(image=>image.bufferView===i)){
      assert(bytes.equals(out),file+' view '+i);
      buffers++;
    }else if(bytes.equals(out)) unchanged++;
    else{
      const a=await sharp(bytes).metadata(), b=await sharp(out).metadata();
      assert(Math.max(a.width,a.height)>1024 && Math.max(b.width,b.height)===1024,file);
      assert.equal(a.format,b.format);
      assert.equal(a.hasAlpha,b.hasAlpha);
      assert(Math.abs(a.width*b.height-a.height*b.width)<=Math.max(a.width,a.height),file);
      scaled++;
    }
  }
}
console.log({models:files.length, scaled, unchanged, buffers});
