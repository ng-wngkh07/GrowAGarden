import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { gunzip } from "node:zlib";
import { promisify } from "node:util";
const unpack = promisify(gunzip);

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Entry = { bytes:number; hash:string; gzipHash:string; gzipBytes:number };
const sha = (b:Buffer) => createHash("sha256").update(b).digest("hex");

export async function GET(_req:Request, ctx:{params:Promise<{file:string}>}) {
  const {file} = await ctx.params;
  if (!/^[a-z0-9-]+\.glb$/.test(file)) return new Response(null,{status:404});
  const dir = join(/*turbopackIgnore: true*/ process.cwd(), "character-packs");
  let entry: Entry;
  try {
    const catalog = JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
    entry = catalog[file];
    if (!entry) return new Response(null,{status:404});
  } catch {
    return new Response(null,{status:404});
  }
  const headers = new Headers({
    "Content-Type":"model/gltf-binary", "Cache-Control":"private, max-age=3600",
    "Vary":"Accept-Encoding",
  });
  // A pinned, expanded model is optional. Never serve a mismatched file.
  const data = process.env.CLOUD_GARDEN_DATA_DIR;
  if (data) {
    try {
      const local = join(data,"character-cache",file);
      const info = await stat(local);
      if (info.isFile() && info.size===entry.bytes) {
        const bytes = await readFile(local);
        if (sha(bytes)===entry.hash) {
          headers.set("X-Garden-Pack","local");
          return new Response(new Uint8Array(bytes),{headers});
        }
      }
    } catch { /* Unavailable optional cache. */ }
  }
  try {
    const compressed = await readFile(join(dir,file+".gz"));
    if (compressed.length!==entry.gzipBytes || sha(compressed)!==entry.gzipHash) throw Error();
    headers.set("X-Garden-Pack","bundled");
    const bytes = await unpack(compressed,{maxOutputLength:entry.bytes});
    if (sha(bytes)!==entry.hash) throw Error();
    return new Response(new Uint8Array(bytes),{headers});
  } catch {
    return new Response("Gói nhân vật bị thiếu hoặc sai mã kiểm tra.",{status:503});
  }
}
