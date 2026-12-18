import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const OUT_DIR = path.join(process.cwd(), "public", "models", "characters");
const SRC_DIR = path.join(process.cwd(), "node_modules", ".cache", "character-sources");

function parseGlb(buf) {
  if (buf.subarray(0, 4).toString("ascii") !== "glTF") {
    throw new Error("Invalid GLB magic");
  }
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const binHeaderOffset = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHeaderOffset);
  const bin = buf.subarray(binHeaderOffset + 8, binHeaderOffset + 8 + binLen);
  return { gltf, bin };
}

function packGlb(gltf, binChunks) {
  const alignedBins = binChunks.map((chunk) => {
    const pad = (4 - (chunk.length % 4)) % 4;
    return pad === 0 ? chunk : Buffer.concat([chunk, Buffer.alloc(pad, 0)]);
  });
  const totalBin = Buffer.concat(alignedBins);
  gltf.buffers[0].byteLength = totalBin.length;

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad > 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  }

  const totalLen = 12 + 8 + jsonBuf.length + 8 + totalBin.length;
  const out = Buffer.alloc(totalLen);
  out.write("glTF", 0, "ascii");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20);
  const binHdr = 20 + jsonBuf.length;
  out.writeUInt32LE(totalBin.length, binHdr);
  out.writeUInt32LE(0x004e4942, binHdr + 4);
  totalBin.copy(out, binHdr + 8);
  return out;
}

function setRgb(data, i, r, g, b) {
  data[i] = Math.max(0, Math.min(255, Math.round(r)));
  data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
  data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
}

async function buildVariant(srcPath, destPath, { maxTex = 1024, useWebp = false, recolor, tweakGltf }) {
  const raw = fs.readFileSync(srcPath);
  const { gltf, bin } = parseGlb(raw);
  const replacements = new Map();

  for (const imgDef of gltf.images || []) {
    if (typeof imgDef.bufferView !== "number") continue;
    const bv = gltf.bufferViews[imgDef.bufferView];
    const oldOff = bv.byteOffset || 0;
    const imgBytes = bin.subarray(oldOff, oldOff + bv.byteLength);
    const img = await loadImage(imgBytes);
    const scale = Math.min(1, maxTex / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    if (recolor) {
      const imgData = ctx.getImageData(0, 0, w, h);
      recolor(imgData.data, w, h);
      ctx.putImageData(imgData, 0, 0);
    }
    const mime = useWebp ? "image/webp" : (imgDef.mimeType || "image/png");
    if (useWebp) imgDef.mimeType = "image/webp";
    const encoded = mime === "image/webp" ? await canvas.encode("webp", 92) : await canvas.encode("png");
    replacements.set(imgDef.bufferView, encoded);
  }

  const ordered = gltf.bufferViews
    .map((bv, idx) => ({ bv, idx, off: bv.byteOffset || 0, len: bv.byteLength }))
    .sort((a, b) => a.off - b.off);

  const chunks = [];
  let cursor = 0;
  for (const item of ordered) {
    const slice = replacements.get(item.idx) ?? bin.subarray(item.off, item.off + item.len);
    const pad = (4 - (slice.length % 4)) % 4;
    const padded = pad === 0 ? slice : Buffer.concat([slice, Buffer.alloc(pad, 0)]);
    item.bv.byteOffset = cursor;
    item.bv.byteLength = slice.length;
    chunks.push(padded);
    cursor += padded.length;
  }

  if (tweakGltf) tweakGltf(gltf);
  const outBuf = packGlb(gltf, chunks);
  fs.writeFileSync(destPath, outBuf);
  const sha = crypto.createHash("sha256").update(outBuf).digest("hex");
  console.log(`${path.basename(destPath)} | ${(outBuf.length / 1024).toFixed(1)} KB | sha256: ${sha}`);
}

function stripVrmAndUnlit(gltf) {
  if (gltf.extensions) delete gltf.extensions.VRM;
  if (Array.isArray(gltf.extensionsUsed)) {
    gltf.extensionsUsed = gltf.extensionsUsed.filter(
      (e) => e !== "VRM" && e !== "KHR_materials_unlit"
    );
    if (gltf.extensionsUsed.length === 0) delete gltf.extensionsUsed;
  }
  if (Array.isArray(gltf.extensionsRequired)) {
    gltf.extensionsRequired = gltf.extensionsRequired.filter(
      (e) => e !== "VRM" && e !== "KHR_materials_unlit"
    );
    if (gltf.extensionsRequired.length === 0) delete gltf.extensionsRequired;
  }
  for (const mat of gltf.materials || []) {
    if (mat.extensions) {
      delete mat.extensions.KHR_materials_unlit;
      if (Object.keys(mat.extensions).length === 0) delete mat.extensions;
    }
    if (mat.pbrMetallicRoughness) {
      mat.pbrMetallicRoughness.roughnessFactor = 0.78;
      mat.pbrMetallicRoughness.metallicFactor = 0.04;
    }
  }
}

function leafboyRecolor(lv) {
  return (data, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        // Preserve face, eyes, blush, and bare leg skin zones
        const isFaceZone = x < w * 0.5 && y < h * 0.36;
        const isLegSkin = x < w * 0.58 && y >= h * 0.64 && r > g + 15;
        if (isFaceZone || isLegSkin) continue;

        const isMintHairOrShorts = g > r + 18 && b > r - 5 && g >= 95;
        const isSproutGreen = g > r + 28 && g > b + 20;
        const isHeadphoneYellow = r > 150 && g > 140 && b < 95;

        if (lv === 1) continue;
        if (lv === 2) {
          // Thanh Phong: richer emerald hair & aqua tunic
          if (isMintHairOrShorts) setRgb(data, i, r * 0.78, Math.min(255, g * 1.05), Math.min(255, b * 1.08));
          else if (isHeadphoneYellow) setRgb(data, i, 245, 190, 52);
        } else if (lv === 3) {
          // Thảo Mộc Hộ Vệ: deep jade-forest hair & leaf cloak
          if (isMintHairOrShorts) setRgb(data, i, r * 0.55, g * 0.96, b * 0.78);
          else if (isSproutGreen) setRgb(data, i, 74, 222, 128);
          else if (isHeadphoneYellow) setRgb(data, i, 217, 155, 38);
        } else if (lv === 4) {
          // Lục Bảo Tinh Linh: sapphire-sky hair & gold-trimmed outfit
          if (isMintHairOrShorts) setRgb(data, i, r * 0.52, g * 0.92, Math.min(255, b * 1.24 + 28));
          else if (isHeadphoneYellow) setRgb(data, i, 250, 204, 21);
        } else if (lv === 5) {
          // Vườn Mây Vĩnh Cửu: celestial silver-mint hair & sunlit ivory-gold trim
          if (isMintHairOrShorts) setRgb(data, i, Math.min(255, r * 1.35 + 88), Math.min(255, g * 1.18 + 56), Math.min(255, b * 1.15 + 52));
          else if (isSproutGreen) setRgb(data, i, 167, 243, 208);
          else if (isHeadphoneYellow) setRgb(data, i, 253, 224, 71);
        }
      }
    }
  };
}

function foxRecolor(lv) {
  return (data, w, h) => {
    for (let i = 0; i < w * h * 4; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const isWhiteFur = r > 205 && g > 200 && b > 195;
      const isDarkPaw = Math.max(r, g, b) < 95;
      if (isWhiteFur || isDarkPaw) continue;

      const isOrangeFur = r > b + 35 && r > 115;
      if (!isOrangeFur) continue;

      const lum = (r * 0.4 + g * 0.45 + b * 0.15) / 210;
      if (lv === 1) {
        // Ember-Amber (subtle saturation boost)
        setRgb(data, i, Math.min(255, r * 1.04), g * 0.96, b * 0.92);
      } else if (lv === 2) {
        // Verdant Wind (emerald-jade fur)
        setRgb(data, i, 56 * lum, 198 * lum, 134 * lum);
      } else if (lv === 3) {
        // Tidal Frost (azure-cyan fur)
        setRgb(data, i, 52 * lum, 178 * lum, 236 * lum);
      } else if (lv === 4) {
        // Thunder Violet (indigo-violet fur)
        setRgb(data, i, 138 * lum, 82 * lum, 232 * lum);
      } else if (lv === 5) {
        // Celestial Solar (radiant sunlit gold fur)
        setRgb(data, i, 250 * lum, 214 * lum, 96 * lum);
      }
    }
  };
}

async function main() {
  const leafSrc = path.join(SRC_DIR, "leafboy-base.glb");
  const foxSrc = path.join(SRC_DIR, "fox-base.glb");

  for (let lv = 1; lv <= 5; lv++) {
    await buildVariant(leafSrc, path.join(OUT_DIR, `leafboy-lv${lv}.glb`), {
      maxTex: 1024,
      useWebp: true,
      recolor: leafboyRecolor(lv),
      tweakGltf: stripVrmAndUnlit,
    });
  }

  for (let lv = 1; lv <= 5; lv++) {
    await buildVariant(foxSrc, path.join(OUT_DIR, `elemental-fox-lv${lv}.glb`), {
      maxTex: 512,
      recolor: foxRecolor(lv),
      tweakGltf: (gltf) => {
        if (lv >= 4 && gltf.materials?.[0]) {
          gltf.materials[0].emissiveFactor = lv === 5 ? [0.06, 0.05, 0.01] : [0.03, 0.01, 0.05];
        }
      },
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
