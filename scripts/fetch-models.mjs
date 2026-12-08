import fs from "node:fs";
import path from "node:path";

const MODELS = [
  "flower_gazania",
  "periwinkle_plant",
  "flower_ursinia",
  "anthurium_botany_01",
  "dandelion_01",
  "flower_heliophila",
  "fern_02",
  "celandine_01",
];

const PUBLIC_MODELS_DIR = path.resolve(process.cwd(), "public/models");

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
    return false;
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return true;
}

async function fetchModel(id) {
  const apiUrl = `https://api.polyhaven.com/files/${id}`;
  const res = await fetch(apiUrl);
  if (!res.ok) {
    throw new Error(`Poly Haven metadata failed for ${id}: ${res.status}`);
  }
  const json = await res.json();
  const gltfEntry = json?.gltf?.["1k"]?.gltf;
  if (!gltfEntry?.url) {
    throw new Error(`Missing 1k gltf entry for ${id}`);
  }

  const modelDir = path.join(PUBLIC_MODELS_DIR, id);
  const gltfPath = path.join(modelDir, `${id}_1k.gltf`);
  const dlMain = await downloadFile(gltfEntry.url, gltfPath);
  let count = dlMain ? 1 : 0;

  const includes = gltfEntry.include || {};
  for (const [relPath, info] of Object.entries(includes)) {
    const safeRel = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
    const targetPath = path.join(modelDir, safeRel);
    const downloaded = await downloadFile(info.url, targetPath);
    if (downloaded) count += 1;
  }

  console.log(`[ok] ${id}: ${count} new files downloaded (${Object.keys(includes).length + 1} total)`);
}

async function main() {
  fs.mkdirSync(PUBLIC_MODELS_DIR, { recursive: true });
  for (const id of MODELS) {
    await fetchModel(id);
  }
  console.log("All Poly Haven CC0 1k models ready.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
