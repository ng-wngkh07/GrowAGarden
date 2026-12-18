import { prepareDesktopAssets } from "./desktop-assets.mjs";
import { packCharacters } from "./character-packs.mjs";
import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const standaloneDir = path.join(projectRoot, ".next", "standalone");

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source path: ${src}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true, dereference: true });
}

function collectPackageTree(pkgName, rootNodeModules, destNodeModules, visited) {
  if (visited.has(pkgName)) return;
  visited.add(pkgName);

  const srcPkgDir = path.join(rootNodeModules, ...pkgName.split("/"));
  if (!fs.existsSync(srcPkgDir)) {
    return;
  }

  const destPkgDir = path.join(destNodeModules, ...pkgName.split("/"));
  fs.mkdirSync(path.dirname(destPkgDir), { recursive: true });
  fs.cpSync(srcPkgDir, destPkgDir, { recursive: true, force: true, dereference: true });

  const pkgJsonPath = path.join(srcPkgDir, "package.json");
  if (!fs.existsSync(pkgJsonPath)) {
    return;
  }

  try {
    const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
    const depNames = [
      ...Object.keys(pkgJson.dependencies || {}),
      ...Object.keys(pkgJson.optionalDependencies || {}),
    ];
    for (const dep of depNames) {
      collectPackageTree(dep, rootNodeModules, destNodeModules, visited);
    }
  } catch {
    // ignore malformed package.json
  }
}

async function main() {
  const serverEntry = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverEntry)) {
    throw new Error(
      `Missing ${serverEntry}. Ensure next.config.ts has output: "standalone" and run "next build" first.`
    );
  }

  // 1. Copy Next static assets and public assets
  copyRecursive(
    path.join(projectRoot, ".next", "static"),
    path.join(standaloneDir, ".next", "static")
  );
  copyRecursive(path.join(projectRoot, "public"), path.join(standaloneDir, "public"));

  // 2. Copy offline OCR traineddata
  const ocrDataSrc = path.join(projectRoot, "ocr-data");
  if (
    !fs.existsSync(path.join(ocrDataSrc, "vie.traineddata.gz")) ||
    !fs.existsSync(path.join(ocrDataSrc, "eng.traineddata.gz"))
  ) {
    throw new Error("Missing offline tessdata in ocr-data/. Run `npm run build:ocr` first.");
  }
  copyRecursive(ocrDataSrc, path.join(standaloneDir, "ocr-data"));

  // 3. Copy macOS Apple Vision binary if on darwin
  if (process.platform === "darwin") {
    const macBinSrc = path.join(projectRoot, "tools", "evidence-ocr", "evidence-ocr");
    const macBinDest = path.join(standaloneDir, "tools", "evidence-ocr", "evidence-ocr");
    if (!fs.existsSync(macBinSrc)) {
      throw new Error(`Missing macOS OCR binary at ${macBinSrc}`);
    }
    copyRecursive(macBinSrc, macBinDest);
    fs.chmodSync(macBinDest, 0o755);
  }

  // 4. Copy external runtime packages and transitive deps that Next tracer may miss
  const rootNodeModules = path.join(projectRoot, "node_modules");
  const destNodeModules = path.join(standaloneDir, "node_modules");
  const visited = new Set();
  const runtimeRoots = [
    "mammoth",
    "tesseract.js",
    "tesseract.js-core",
    "pdf-parse",
    "pdfjs-dist",
    "@napi-rs/canvas",
  ];

  // Include all installed @napi-rs/canvas-* platform packages
  const napiDir = path.join(rootNodeModules, "@napi-rs");
  if (fs.existsSync(napiDir)) {
    for (const entry of fs.readdirSync(napiDir, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith("canvas")) {
        runtimeRoots.push(`@napi-rs/${entry.name}`);
      }
    }
  }

  for (const pkg of runtimeRoots) {
    collectPackageTree(pkg, rootNodeModules, destNodeModules, visited);
  }

  // 5. Ensure zero user data / env leakage inside standalone output
  for (const forbidden of ["data", "evidence", ".evidence-staging", "dist-desktop"]) {
    const target = path.join(standaloneDir, forbidden);
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
  for (const entry of fs.readdirSync(standaloneDir)) {
    if (entry.startsWith(".env")) {
      fs.rmSync(path.join(standaloneDir, entry), { recursive: true, force: true });
    }
  }

  if (process.env.CLOUD_GARDEN_COMPACT_MODELS) {
    copyRecursive(process.env.CLOUD_GARDEN_COMPACT_MODELS, path.join(standaloneDir, "public/models/characters"));
  }
  await prepareDesktopAssets(standaloneDir);
  packCharacters(standaloneDir);
  console.log("[prepare-standalone] Standalone bundle ready at .next/standalone");
}

await main();
