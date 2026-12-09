import fs from "node:fs";
import path from "node:path";

export const GITHUB_OWNER = "ng-wngkh07";
export const GITHUB_REPO = "GrowAGarden";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/`;
export const RELEASES_PAGE_URL = `${GITHUB_REPO_URL}releases/latest`;
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

const CACHE_TTL_MS = 15 * 60 * 1000;

export interface ReleaseAssetInfo {
  name: string;
  browser_download_url: string;
}

export interface UpdateCheckResult {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  downloadUrl: string;
  assetName: string | null;
  publishedAt: string | null;
  releaseNotes: string | null;
  checkedAt: string;
  offline?: boolean;
}

interface CachedReleaseEntry {
  key: string;
  expiresAt: number;
  result: UpdateCheckResult;
}

let cachedRelease: CachedReleaseEntry | null = null;
let cachedPackageVersion: string | null = null;

export function clearUpdaterCacheForTest(): void {
  cachedRelease = null;
}

export function getCurrentAppVersion(): string {
  if (cachedPackageVersion) {
    return cachedPackageVersion;
  }
  const candidates = [
    path.resolve(process.cwd(), "package.json"),
    path.resolve(__dirname, "..", "..", "package.json"),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8")) as { version?: string };
        if (parsed.version && typeof parsed.version === "string") {
          cachedPackageVersion = parsed.version.replace(/^v/i, "").trim();
          return cachedPackageVersion;
        }
      }
    } catch {
      // keep trying fallback paths
    }
  }
  return "2.2.0";
}

function parseSemverParts(version: string): [number, number, number] {
  const cleaned = version.trim().replace(/^v/i, "").split("-")[0] ?? "0.0.0";
  const parts = cleaned.split(".").map((segment) => {
    const num = Number.parseInt(segment, 10);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function selectReleaseAssetForPlatform(
  assets: ReleaseAssetInfo[],
  platform: string = process.platform,
  arch: string = process.arch
): { name: string; url: string } | null {
  if (!Array.isArray(assets) || assets.length === 0) {
    return null;
  }

  const validAssets = assets.filter(
    (a) =>
      a &&
      typeof a.name === "string" &&
      typeof a.browser_download_url === "string" &&
      a.browser_download_url.startsWith(GITHUB_REPO_URL)
  );

  if (platform === "darwin") {
    const preferredArm =
      arch === "arm64"
        ? validAssets.find((a) => /arm64.*\.dmg$/i.test(a.name))
        : validAssets.find((a) => !/arm64/i.test(a.name) && /\.dmg$/i.test(a.name));
    const anyDmg = preferredArm ?? validAssets.find((a) => /\.dmg$/i.test(a.name));
    if (anyDmg) {
      return { name: anyDmg.name, url: anyDmg.browser_download_url };
    }
  }

  if (platform === "win32") {
    const setupExe =
      validAssets.find((a) => /setup.*\.exe$/i.test(a.name)) ??
      validAssets.find((a) => /\.exe$/i.test(a.name));
    if (setupExe) {
      return { name: setupExe.name, url: setupExe.browser_download_url };
    }
  }

  const fallback =
    validAssets.find((a) => /\.(dmg|exe|zip)$/i.test(a.name)) ?? validAssets[0];
  return fallback ? { name: fallback.name, url: fallback.browser_download_url } : null;
}

export async function checkLatestRelease(options?: {
  force?: boolean;
  fetchImpl?: typeof fetch;
  platform?: string;
  arch?: string;
  currentVersionOverride?: string;
}): Promise<UpdateCheckResult> {
  const currentVersion = (
    options?.currentVersionOverride ?? getCurrentAppVersion()
  ).replace(/^v/i, "");
  const platform = options?.platform ?? process.platform;
  const arch = options?.arch ?? process.arch;
  const cacheKey = `${currentVersion}:${platform}:${arch}`;
  const now = Date.now();

  if (
    !options?.force &&
    !options?.fetchImpl &&
    cachedRelease &&
    cachedRelease.key === cacheKey &&
    cachedRelease.expiresAt > now
  ) {
    return cachedRelease.result;
  }

  const checkedAt = new Date(now).toISOString();
  const fetchFn = options?.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(LATEST_RELEASE_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "CloudGarden-Updater",
      },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        offline: true,
        currentVersion,
        latestVersion: currentVersion,
        updateAvailable: false,
        releaseUrl: RELEASES_PAGE_URL,
        downloadUrl: RELEASES_PAGE_URL,
        assetName: null,
        publishedAt: null,
        releaseNotes: null,
        checkedAt,
      };
    }

    const payload = (await response.json()) as {
      tag_name?: string;
      html_url?: string;
      published_at?: string;
      body?: string;
      assets?: ReleaseAssetInfo[];
    };

    const rawTag = typeof payload.tag_name === "string" ? payload.tag_name : currentVersion;
    const latestVersion = rawTag.replace(/^v/i, "").trim() || currentVersion;
    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;
    const safeReleaseUrl =
      typeof payload.html_url === "string" && payload.html_url.startsWith(GITHUB_REPO_URL)
        ? payload.html_url
        : RELEASES_PAGE_URL;
    const asset = selectReleaseAssetForPlatform(payload.assets ?? [], platform, arch);

    const result: UpdateCheckResult = {
      ok: true,
      currentVersion,
      latestVersion,
      updateAvailable,
      releaseUrl: safeReleaseUrl,
      downloadUrl: asset?.url ?? safeReleaseUrl,
      assetName: asset?.name ?? null,
      publishedAt: typeof payload.published_at === "string" ? payload.published_at : null,
      releaseNotes:
        typeof payload.body === "string" ? payload.body.slice(0, 1200) : null,
      checkedAt,
    };

    if (!options?.fetchImpl) {
      cachedRelease = {
        key: cacheKey,
        expiresAt: now + CACHE_TTL_MS,
        result,
      };
    }
    return result;
  } catch {
    return {
      ok: false,
      offline: true,
      currentVersion,
      latestVersion: currentVersion,
      updateAvailable: false,
      releaseUrl: RELEASES_PAGE_URL,
      downloadUrl: RELEASES_PAGE_URL,
      assetName: null,
      publishedAt: null,
      releaseNotes: null,
      checkedAt,
    };
  }
}
