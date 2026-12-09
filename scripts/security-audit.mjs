import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const projectRoot = process.cwd();

const FORBIDDEN_GIT_PATH_RE =
  /^(?:\.env(?:\..*)?|data\/|evidence\/|\.evidence-staging\/|dist-desktop\/|ocr-data\/|tools\/evidence-ocr\/evidence-ocr$|.*\.(?:db|db-wal|db-shm|pem|key|p12|pfx)$|(?:credentials|secrets)(?:\..*)?$)/i;

const REAL_GOOGLE_KEY_RE = /AIza[0-9A-Za-z_-]{35}/g;
const PRIVATE_KEY_RE = /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g;
const FORBIDDEN_CLIENT_ENV_RE =
  /(?:CLOUD_GARDEN_GEMINI_API_KEY|GEMINI_API_KEY|x-goog-api-key)/g;

const SKIP_SCAN_DIRS = new Set(["node_modules", ".git", "data", "evidence", ".evidence-staging"]);
const TEXT_EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".yml",
  ".yaml",
  ".md",
  ".html",
  ".css",
  ".swift",
]);

let failures = 0;

function fail(msg) {
  console.error(`[SECURITY AUDIT FAIL] ${msg}`);
  failures += 1;
}

function auditGitTrackedFiles() {
  if (!fs.existsSync(path.join(projectRoot, ".git"))) {
    console.log("[audit] Skipping git ls-files check (.git not present).");
    return [];
  }
  const raw = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" });
  const files = raw.split("\0").filter(Boolean);
  for (const rel of files) {
    if (FORBIDDEN_GIT_PATH_RE.test(rel)) {
      fail(`Forbidden sensitive or user-data path tracked by Git: ${rel}`);
    }
  }
  console.log(`[audit] Checked ${files.length} git-tracked paths.`);
  return files;
}

function scanTextFile(absPath, relLabel, checkClientLeak = false) {
  let content;
  try {
    content = fs.readFileSync(absPath, "utf8");
  } catch {
    return;
  }

  const keyMatches = content.match(REAL_GOOGLE_KEY_RE);
  if (keyMatches) {
    fail(`Detected potential Google API key pattern in ${relLabel} (${keyMatches.length} match)`);
  }
  const pemMatches = content.match(PRIVATE_KEY_RE);
  if (pemMatches) {
    fail(`Detected private key block in ${relLabel}`);
  }
  if (checkClientLeak) {
    const leakMatches = content.match(FORBIDDEN_CLIENT_ENV_RE);
    if (leakMatches) {
      fail(`Detected server-only secret identifier in client code/bundle ${relLabel}: ${leakMatches.join(", ")}`);
    }
  }
}

function walkDir(dir, onFile) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_SCAN_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, onFile);
    } else {
      onFile(full);
    }
  }
}

function main() {
  const tracked = auditGitTrackedFiles();

  // 1. Scan all tracked source files
  for (const rel of tracked) {
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) continue;
    const ext = path.extname(rel).toLowerCase();
    if (!TEXT_EXTS.has(ext)) continue;
    const isClient = rel.startsWith("src/components/");
    scanTextFile(abs, rel, isClient);
  }

  // 2. Also scan src/components and electron directly in case git hasn't staged changes yet
  walkDir(path.join(projectRoot, "src", "components"), (abs) => {
    const ext = path.extname(abs).toLowerCase();
    if (TEXT_EXTS.has(ext)) {
      scanTextFile(abs, path.relative(projectRoot, abs), true);
    }
  });
  walkDir(path.join(projectRoot, "electron"), (abs) => {
    const ext = path.extname(abs).toLowerCase();
    if (TEXT_EXTS.has(ext)) {
      scanTextFile(abs, path.relative(projectRoot, abs), true);
    }
  });

  // 3. Scan built Next.js static client bundles (.next/static) for zero secret leakage
  walkDir(path.join(projectRoot, ".next", "static"), (abs) => {
    if (abs.endsWith(".js") || abs.endsWith(".mjs")) {
      scanTextFile(abs, path.relative(projectRoot, abs), true);
    }
  });

  // 4. Verify packaged macOS / Windows standalone bundles (if built) have zero secrets & zero personal data
  const packagedTargets = [
    path.join(
      projectRoot,
      "dist-desktop",
      "mac-arm64",
      "Cloud Garden.app",
      "Contents",
      "Resources",
      "standalone"
    ),
    path.join(projectRoot, "dist-desktop", "win-unpacked", "resources", "standalone"),
  ];

  for (const packagedStandalone of packagedTargets) {
    if (!fs.existsSync(packagedStandalone)) continue;
    for (const forbidden of ["data", "evidence", ".evidence-staging", ".env", ".env.local"]) {
      if (fs.existsSync(path.join(packagedStandalone, forbidden))) {
        fail(`Packaged app contains forbidden path (${packagedStandalone}): ${forbidden}`);
      }
    }
    walkDir(path.join(packagedStandalone, ".next", "static"), (abs) => {
      if (abs.endsWith(".js") || abs.endsWith(".mjs")) {
        scanTextFile(abs, path.relative(projectRoot, abs), true);
      }
    });
    walkDir(path.join(packagedStandalone, ".next", "server"), (abs) => {
      if (abs.endsWith(".js") || abs.endsWith(".mjs")) {
        scanTextFile(abs, path.relative(projectRoot, abs), false);
      }
    });
  }

  // 5. Run gitleaks if installed
  if (fs.existsSync(path.join(projectRoot, ".git"))) {
    try {
      execFileSync("gitleaks", ["--version"], { stdio: "ignore" });
      execFileSync("gitleaks", ["detect", "--no-banner", "--redact", "--source", projectRoot], {
        stdio: "inherit",
      });
      console.log("[audit] gitleaks repository scan PASSED.");
    } catch (err) {
      if (err && typeof err === "object" && "code" in err && err.code === "ENOENT") {
        console.log("[audit] gitleaks binary not found in PATH; skipping external gitleaks scan.");
      } else {
        fail("gitleaks detected potential secret exposure or failed.");
      }
    }
  }

  if (failures > 0) {
    console.error(`[SECURITY AUDIT] FAILED with ${failures} issue(s).`);
    process.exit(1);
  }
  console.log("[SECURITY AUDIT] ALL CHECKS PASSED (0 secret leaks, 0 forbidden paths).");
}

main();
