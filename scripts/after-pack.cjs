"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function collectBinaries(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectBinaries(full, out);
    } else if (
      entry.name.endsWith(".node") ||
      entry.name === "evidence-ocr" ||
      entry.name.endsWith(".dylib")
    ) {
      out.push(full);
    }
  }
  return out;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") {
    return;
  }

  const appName = `${context.packager.appInfo.productFilename}.app`;
  const appPath = path.join(context.appOutDir, appName);
  if (!fs.existsSync(appPath)) {
    throw new Error(`[afterPack] Expected macOS bundle missing at ${appPath}`);
  }

  const standaloneDir = path.join(appPath, "Contents", "Resources", "standalone");
  const embeddedBins = collectBinaries(standaloneDir);

  for (const binPath of embeddedBins) {
    console.log(`[afterPack] Ad-hoc signing embedded binary: ${path.relative(appPath, binPath)}`);
    execFileSync("codesign", ["--force", "--sign", "-", binPath], { stdio: "inherit" });
  }

  console.log(`[afterPack] Deep ad-hoc signing macOS bundle: ${appPath}`);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", appPath], { stdio: "inherit" });

  console.log(`[afterPack] Verifying strict deep signature: ${appPath}`);
  execFileSync("codesign", ["--verify", "--deep", "--strict", "--verbose=2", appPath], {
    stdio: "inherit",
  });
};
