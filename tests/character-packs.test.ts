import { it, expect, vi } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { GET } from "../src/app/models/characters/[file]/route";

it("serves decoded GLB, checks optional copies, rejects a broken bundle and unknown paths", async()=>{
  const dir=mkdtempSync(join(tmpdir(),"garden-test-"));
  const packs=join(dir,"character-packs"),cache=join(dir,"character-cache");
  const file="test-lv2.glb";
  const data=Buffer.from("glTF test fixture"), gzip=gzipSync(data);
  const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
  mkdirSync(packs);
  mkdirSync(cache);
  writeFileSync(join(packs,"manifest.json"),JSON.stringify({
    [file]:{bytes:data.length,hash:sha(data),gzipBytes:gzip.length,gzipHash:sha(gzip)}
  }));
  writeFileSync(join(packs,file+".gz"),gzip);
  const read=(name=file)=>GET(new Request("http://localhost/",{headers:{"Accept-Encoding":"gzip"}}),{params:Promise.resolve({file:name})});
  vi.spyOn(process,"cwd").mockReturnValue(dir);
  vi.stubEnv("CLOUD_GARDEN_DATA_DIR",dir);
  try {
    const res=await read();
    expect(res.headers.has("Content-Encoding")).toBe(false);
    expect(Buffer.from(await res.arrayBuffer())).toEqual(data);
    writeFileSync(join(cache,file),data);
    expect((await read()).headers.get("X-Garden-Pack")).toBe("local");
    writeFileSync(join(cache,file),Buffer.alloc(data.length));
    expect((await read()).headers.get("X-Garden-Pack")).toBe("bundled");
    writeFileSync(join(packs,file+".gz"),Buffer.alloc(gzip.length));
    expect((await read()).status).toBe(503);
    expect((await read("../test-lv2.glb")).status).toBe(404);
    expect((await read("missing.glb")).status).toBe(404);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
});
