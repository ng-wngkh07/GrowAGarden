import type { GraphicsQuality } from "@/lib/db";

export type GpuTier = "low" | "medium" | "high" | "ultra";

export interface GpuRenderSettings {
  tier: GpuTier;
  gpuName: string;
  maxDpr: number;
  shadowMapSize: 512 | 1024 | 2048 | 4096;
  grassCount: number;
  rainMaxDrops: number;
  cloudCount: number;
  enableBloom: boolean;
  bloomStrength: number;
  antialias: boolean;
  waterDetail: number;
}

const TIER_PRESETS: Record<GpuTier, Omit<GpuRenderSettings, "tier" | "gpuName">> = {
  low: {
    maxDpr: 1.0,
    shadowMapSize: 512,
    grassCount: 900,
    rainMaxDrops: 900,
    cloudCount: 7,
    enableBloom: false,
    bloomStrength: 0,
    antialias: false,
    waterDetail: 16,
  },
  medium: {
    maxDpr: 1.25,
    shadowMapSize: 1024,
    grassCount: 1800,
    rainMaxDrops: 1600,
    cloudCount: 10,
    enableBloom: true,
    bloomStrength: 0.24,
    antialias: true,
    waterDetail: 24,
  },
  high: {
    maxDpr: 1.75,
    shadowMapSize: 2048,
    grassCount: 3200,
    rainMaxDrops: 2600,
    cloudCount: 14,
    enableBloom: true,
    bloomStrength: 0.34,
    antialias: true,
    waterDetail: 36,
  },
  ultra: {
    maxDpr: 2.0,
    shadowMapSize: 4096,
    grassCount: 5200,
    rainMaxDrops: 3800,
    cloudCount: 18,
    enableBloom: true,
    bloomStrength: 0.42,
    antialias: true,
    waterDetail: 48,
  },
};

export function detectHardwareGpuProfile(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null,
  preferred: GraphicsQuality = "auto"
): GpuRenderSettings {
  let gpuName = "Standard GPU";
  let maxTex = 4096;

  if (gl) {
    try {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rendererStr = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (typeof rendererStr === "string" && rendererStr.trim()) {
          gpuName = rendererStr.trim();
        }
      }
      const paramTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (typeof paramTex === "number" && paramTex > 0) {
        maxTex = paramTex;
      }
    } catch {
      // ignore restricted WebGL debug extension
    }
  }

  if (preferred !== "auto") {
    return {
      tier: preferred,
      gpuName,
      ...TIER_PRESETS[preferred],
    };
  }

  const lower = gpuName.toLowerCase();
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

  const isSoftware =
    lower.includes("swiftshader") || lower.includes("llvmpipe") || lower.includes("basic render");
  const isDiscreteOrAppleSilicon =
    lower.includes("rtx") ||
    lower.includes("gtx") ||
    lower.includes("radeon rx") ||
    lower.includes("apple m1") ||
    lower.includes("apple m2") ||
    lower.includes("apple m3") ||
    lower.includes("apple m4") ||
    lower.includes("apple m5");

  let tier: GpuTier = "medium";
  if (isSoftware) {
    tier = "low";
  } else if (
    (isDiscreteOrAppleSilicon && maxTex >= 16384 && cores >= 8) ||
    (lower.includes("rtx") && maxTex >= 16384)
  ) {
    tier = "ultra";
  } else if (isDiscreteOrAppleSilicon || (maxTex >= 8192 && cores >= 6 && dpr >= 1.5)) {
    tier = "high";
  } else if (maxTex >= 4096 && cores >= 4) {
    tier = "medium";
  } else {
    tier = "low";
  }

  return {
    tier,
    gpuName,
    ...TIER_PRESETS[tier],
  };
}
