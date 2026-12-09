import { describe, it, expect } from "vitest";
import {
  GITHUB_REPO_URL,
  checkLatestRelease,
  compareSemver,
  selectReleaseAssetForPlatform,
} from "@/lib/app-updater";

describe("app-updater", () => {
  it("compares semantic versions accurately", () => {
    expect(compareSemver("2.2.0", "2.1.2")).toBe(1);
    expect(compareSemver("v2.2.0", "2.2.0")).toBe(0);
    expect(compareSemver("2.1.9", "2.2.0")).toBe(-1);
    expect(compareSemver("3.0.0", "2.9.9")).toBe(1);
  });

  it("selects official GitHub OS-matched installer assets and rejects third-party origins", () => {
    const assets = [
      {
        name: "Cloud.Garden-2.3.0-arm64.dmg",
        browser_download_url: `${GITHUB_REPO_URL}releases/download/v2.3.0/Cloud.Garden-2.3.0-arm64.dmg`,
      },
      {
        name: "Cloud.Garden.Setup.2.3.0.exe",
        browser_download_url: `${GITHUB_REPO_URL}releases/download/v2.3.0/Cloud.Garden.Setup.2.3.0.exe`,
      },
      {
        name: "malicious.dmg",
        browser_download_url: "https://evil.example.com/malicious.dmg",
      },
    ];

    expect(selectReleaseAssetForPlatform(assets, "darwin", "arm64")).toEqual({
      name: "Cloud.Garden-2.3.0-arm64.dmg",
      url: `${GITHUB_REPO_URL}releases/download/v2.3.0/Cloud.Garden-2.3.0-arm64.dmg`,
    });
    expect(selectReleaseAssetForPlatform(assets, "win32", "x64")).toEqual({
      name: "Cloud.Garden.Setup.2.3.0.exe",
      url: `${GITHUB_REPO_URL}releases/download/v2.3.0/Cloud.Garden.Setup.2.3.0.exe`,
    });

    expect(
      selectReleaseAssetForPlatform(
        [{ name: "bad.dmg", browser_download_url: "https://evil.example.com/bad.dmg" }],
        "darwin",
        "arm64"
      )
    ).toBeNull();
  });

  it("detects available update, up-to-date state, and handles offline errors gracefully", async () => {
    const mockFetchUpgrade = (async () =>
      new Response(
        JSON.stringify({
          tag_name: "v2.3.0",
          html_url: `${GITHUB_REPO_URL}releases/tag/v2.3.0`,
          published_at: "2026-12-10T00:00:00Z",
          body: "Release notes",
          assets: [
            {
              name: "Cloud.Garden-2.3.0-arm64.dmg",
              browser_download_url: `${GITHUB_REPO_URL}releases/download/v2.3.0/Cloud.Garden-2.3.0-arm64.dmg`,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )) as unknown as typeof fetch;

    const upgrade = await checkLatestRelease({
      force: true,
      fetchImpl: mockFetchUpgrade,
      platform: "darwin",
      arch: "arm64",
      currentVersionOverride: "2.2.0",
    });
    expect(upgrade.ok).toBe(true);
    expect(upgrade.updateAvailable).toBe(true);
    expect(upgrade.latestVersion).toBe("2.3.0");
    expect(upgrade.assetName).toBe("Cloud.Garden-2.3.0-arm64.dmg");

    const upToDate = await checkLatestRelease({
      force: true,
      fetchImpl: mockFetchUpgrade,
      platform: "darwin",
      arch: "arm64",
      currentVersionOverride: "2.3.0",
    });
    expect(upToDate.ok).toBe(true);
    expect(upToDate.updateAvailable).toBe(false);

    const mockFetchOffline = (async () => {
      throw new Error("ENOTFOUND");
    }) as unknown as typeof fetch;

    const offline = await checkLatestRelease({
      force: true,
      fetchImpl: mockFetchOffline,
      currentVersionOverride: "2.2.0",
    });
    expect(offline.ok).toBe(false);
    expect(offline.offline).toBe(true);
    expect(offline.updateAvailable).toBe(false);
  });
});
