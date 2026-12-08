import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import pngToIco from "png-to-ico";

const projectRoot = process.cwd();
const srcPng = path.join(projectRoot, "public", "logo-512.png");
const buildDir = path.join(projectRoot, "build");

async function main() {
  if (!fs.existsSync(srcPng)) {
    throw new Error(`Missing source icon at ${srcPng}`);
  }
  fs.mkdirSync(buildDir, { recursive: true });

  // 1. PNG
  const destPng = path.join(buildDir, "icon.png");
  fs.copyFileSync(srcPng, destPng);
  console.log("[icons] generated build/icon.png");

  // 2. ICO (Windows)
  const icoBuffer = await pngToIco(srcPng);
  fs.writeFileSync(path.join(buildDir, "icon.ico"), icoBuffer);
  console.log("[icons] generated build/icon.ico");

  // 3. ICNS (macOS)
  if (process.platform === "darwin") {
    const iconsetDir = path.join(buildDir, "icon.iconset");
    fs.rmSync(iconsetDir, { recursive: true, force: true });
    fs.mkdirSync(iconsetDir, { recursive: true });

    const sizes = [
      { size: 16, name: "icon_16x16.png" },
      { size: 32, name: "icon_16x16@2x.png" },
      { size: 32, name: "icon_32x32.png" },
      { size: 64, name: "icon_32x32@2x.png" },
      { size: 128, name: "icon_128x128.png" },
      { size: 256, name: "icon_128x128@2x.png" },
      { size: 256, name: "icon_256x256.png" },
      { size: 512, name: "icon_256x256@2x.png" },
      { size: 512, name: "icon_512x512.png" },
    ];

    for (const item of sizes) {
      execFileSync("sips", [
        "-z",
        String(item.size),
        String(item.size),
        srcPng,
        "--out",
        path.join(iconsetDir, item.name),
      ]);
    }

    const icnsPath = path.join(buildDir, "icon.icns");
    execFileSync("iconutil", ["-c", "icns", iconsetDir, "-o", icnsPath]);
    fs.rmSync(iconsetDir, { recursive: true, force: true });
    console.log("[icons] generated build/icon.icns");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
