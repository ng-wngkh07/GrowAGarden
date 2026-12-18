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
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) {
    throw new Error("Missing JSON chunk");
  }
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const binHeaderOffset = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHeaderOffset);
  const binType = buf.readUInt32LE(binHeaderOffset + 4);
  if (binType !== 0x004e4942) {
    throw new Error("Missing BIN chunk");
  }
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

/**
 * Replaces one or more embedded image bufferViews inside a GLB cleanly,
 * recomputing bufferView byteOffsets and buffer byteLength.
 */
async function transformGlbTextures(srcPath, destPath, options) {
  const raw = fs.readFileSync(srcPath);
  const { gltf, bin } = parseGlb(raw);
  const images = gltf.images || [];
  if (!images.length) {
    throw new Error(`No embedded image in ${srcPath}`);
  }

  const replacements = new Map();
  for (let idx = 0; idx < images.length; idx++) {
    const imgDef = images[idx];
    if (typeof imgDef.bufferView !== "number") continue;
    const rule = options.matchImage ? options.matchImage(imgDef, idx) : idx === 0;
    if (!rule) continue;

    const targetBv = gltf.bufferViews[imgDef.bufferView];
    const oldOff = targetBv.byteOffset || 0;
    const oldLen = targetBv.byteLength;
    const oldImgBytes = bin.subarray(oldOff, oldOff + oldLen);

    const img = await loadImage(oldImgBytes);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, img.width, img.height);
    if (typeof rule === "function") {
      rule(imgData.data, img.width, img.height);
    } else {
      options.recolorPixels(imgData.data, img.width, img.height);
    }
    ctx.putImageData(imgData, 0, 0);

    const mime = imgDef.mimeType || "image/png";
    const newImgBytes =
      mime === "image/webp" ? await canvas.encode("webp") : await canvas.encode("png");
    replacements.set(imgDef.bufferView, newImgBytes);
  }

  // Rebuild BIN chunk in original bufferView order (handling shared or arbitrary offsets safely)
  const ordered = gltf.bufferViews
    .map((bv, idx) => ({ bv, idx, off: bv.byteOffset || 0, len: bv.byteLength }))
    .sort((a, b) => a.off - b.off);

  const rebuiltChunks = [];
  let cursor = 0;
  for (const item of ordered) {
    const slice =
      replacements.get(item.idx) ??
      bin.subarray(item.off, item.off + item.len);
    const pad = (4 - (slice.length % 4)) % 4;
    const padded = pad === 0 ? slice : Buffer.concat([slice, Buffer.alloc(pad, 0)]);
    item.bv.byteOffset = cursor;
    item.bv.byteLength = slice.length;
    rebuiltChunks.push(padded);
    cursor += padded.length;
  }

  if (options.tweakMaterials && Array.isArray(gltf.materials)) {
    options.tweakMaterials(gltf.materials, gltf);
  }

  if (Array.isArray(options.unlinkNodeNames) && options.unlinkNodeNames.length > 0 && Array.isArray(gltf.nodes)) {
    const removeSet = new Set();
    const targetNames = new Set(options.unlinkNodeNames);
    gltf.nodes.forEach((n, idx) => {
      if (n && targetNames.has(n.name)) {
        removeSet.add(idx);
        delete n.mesh;
      }
    });
    if (removeSet.size > 0) {
      for (const n of gltf.nodes) {
        if (Array.isArray(n.children)) {
          n.children = n.children.filter((ci) => !removeSet.has(ci));
        }
      }
      for (const sc of gltf.scenes || []) {
        if (Array.isArray(sc.nodes)) {
          sc.nodes = sc.nodes.filter((ni) => !removeSet.has(ni));
        }
      }
    }
  }

  if (options.pruneAstaDeadSkins && Array.isArray(gltf.skins) && gltf.skins.length > 1) {
    const deadPrefix = /^(Armature\.\d+|cs_grp)$/;
    const deadRoots = new Set();
    (gltf.nodes || []).forEach((n, idx) => {
      if (n && deadPrefix.test(n.name || "")) deadRoots.add(idx);
    });
    for (const sc of gltf.scenes || []) {
      if (Array.isArray(sc.nodes)) {
        sc.nodes = sc.nodes.filter((ni) => !deadRoots.has(ni));
      }
    }
    const usedSkins = new Set();
    for (const n of gltf.nodes || []) {
      if (typeof n.skin === "number") usedSkins.add(n.skin);
    }
    if (usedSkins.has(0)) {
      gltf.skins = [gltf.skins[0]];
    }
    if (Array.isArray(gltf.animations)) {
      gltf.animations = gltf.animations.filter((a) => !/^Action\.\d+$/i.test(a.name || ""));
    }
  }

  const outBuf = packGlb(gltf, rebuiltChunks);
  fs.writeFileSync(destPath, outBuf);
  const sha = crypto.createHash("sha256").update(outBuf).digest("hex").slice(0, 10);
  console.log(`[build] ${path.basename(destPath)} -> ${(outBuf.length / 1024 / 1024).toFixed(2)} MB (sha:${sha})`);
}

async function transformGlbTexture(srcPath, destPath, options) {
  return transformGlbTextures(srcPath, destPath, options);
}

function copyExact(srcPath, destPath) {
  const buf = fs.readFileSync(srcPath);
  fs.writeFileSync(destPath, buf);
  const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
  console.log(`[copy]  ${path.basename(destPath)} -> ${(buf.length / 1024 / 1024).toFixed(2)} MB (sha:${sha})`);
}

function setRgb(data, i, r, g, b) {
  data[i] = Math.max(0, Math.min(255, Math.round(r)));
  data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
  data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
}

function buildIchigo3dImg0Recolor(variant) {
  return (data, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const isOrangeHair = r > 170 && g > 75 && b < 95 && r - b > 85;
        if (variant === "lv4") {
          // Dangai / Mugetsu: jet-black hair, pale resolved skin, crimson glint
          if (isOrangeHair) {
            const lum = (r + g + b) / 3;
            const v = Math.max(12, Math.min(34, lum * 0.16));
            setRgb(data, i, v, v, v + 4);
          }
        } else if (variant === "lv5") {
          // True Bankai (Horn of Salvation): bright luminous orange hair
          if (isOrangeHair) {
            setRgb(data, i, Math.min(255, r * 1.06 + 12), Math.min(255, g * 1.08 + 8), b * 0.85);
          }
        }
      }
    }
  };
}

function buildIchigo3dCoatRecolor(variant) {
  return (data, w, h) => {
    for (let i = 0; i < w * h * 4; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (r + g + b) / 3;
      if (variant === "lv1") {
        // Classic Shinigami Shihakusho: deep matte black cloth + crisp white trim
        if (lum < 140) setRgb(data, i, r * 0.72, g * 0.72, b * 0.78);
      } else if (variant === "lv2") {
        // Bankai Tensa Zangetsu: obsidian coat with subtle crimson edge highlight
        if (lum > 140) setRgb(data, i, Math.min(255, r * 0.96), g * 0.35, b * 0.38);
        else setRgb(data, i, r * 0.7, g * 0.62, b * 0.66);
      } else if (variant === "lv4") {
        // Dangai / Mugetsu: ash-slate wrappings and dark midnight coat
        if (lum > 140) setRgb(data, i, r * 0.45, g * 0.47, b * 0.56);
        else setRgb(data, i, r * 0.55, g * 0.58, b * 0.72);
      } else if (variant === "lv5") {
        // True Bankai: ivory-gold spiritual armor trim
        if (lum > 140) setRgb(data, i, Math.min(255, r * 1.02), Math.min(255, g * 0.95), b * 0.72);
      }
    }
  };
}

function buildAstaRecolor(variant) {
  return (data, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        // Top-left eye iris region is green-tinted (columns 2..4, top 30%)
        const isEyeZone = x >= w * 0.18 && x < w * 0.5 && y < h * 0.31;
        const isGreenEye = isEyeZone && g > r + 12 && g > b + 12;
        // Skin palette cells in left 50% (warm peach/tan tones, excluding eye iris)
        const isSkinCell =
          !isEyeZone &&
          x < w * 0.5 &&
          r > 120 &&
          g > 82 &&
          b > 60 &&
          r - b > 14 &&
          r >= g &&
          g >= b * 0.82;
        // Hair / white shirt bright neutral cells
        const isLightNeutral = x < w * 0.5 && max - min < 36 && min > 118;
        // Gold/tan Black Bulls skull emblem on right half
        const isEmblemAccent = x >= w * 0.5 && r > 90 && g > 75 && b < 85;

        if (variant === "lv3") {
          // Black Divider: glowing crimson eyes, deeper obsidian cloak while preserving skin/hair/shirt
          if (isGreenEye) {
            setRgb(data, i, 235, 34, 48);
          } else if (isSkinCell || isLightNeutral) {
            continue;
          } else if (isEmblemAccent) {
            setRgb(data, i, Math.min(255, r * 1.15), g * 0.55, b * 0.45);
          } else if (max < 85) {
            setRgb(data, i, r * 0.72 + 8, g * 0.68 + 4, b * 0.74 + 6);
          }
        } else if (variant === "lv4") {
          // Devil Union: obsidian armor + crisp crimson accents, clean readable face & silver hair
          if (isGreenEye) {
            setRgb(data, i, 255, 28, 48);
          } else if (isSkinCell) {
            continue;
          } else if (isLightNeutral) {
            setRgb(data, i, Math.min(255, r * 1.03), Math.min(255, g * 1.03), Math.min(255, b * 1.06));
          } else if (isEmblemAccent) {
            setRgb(data, i, 195, 28, 42);
          } else {
            const lum = (r + g + b) / 3;
            setRgb(data, i, lum * 0.24 + 14, lum * 0.22 + 12, lum * 0.26 + 16);
          }
        } else if (variant === "lv5") {
          // True Devil Union: pitch obsidian armor + crimson star emblem + bright silver-white hair
          if (isGreenEye) {
            setRgb(data, i, 255, 42, 68);
          } else if (isSkinCell) {
            continue;
          } else if (isLightNeutral) {
            const v = Math.min(255, Math.max(r, g, b) * 1.08 + 12);
            setRgb(data, i, v, v, Math.min(255, v + 6));
          } else if (isEmblemAccent) {
            setRgb(data, i, 220, 32, 48);
          } else {
            const lum = (r + g + b) / 3;
            setRgb(data, i, lum * 0.16 + 10, lum * 0.14 + 9, lum * 0.18 + 12);
          }
        }
      }
    }
  };
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const onlySet = onlyArg ? new Set(onlyArg.slice(7).split(",")) : null;
  const want = (id) => !onlySet || onlySet.has(id);

  const ichigoBase = path.join(SRC_DIR, "ichigo3d-base.glb");
  const astaBase = path.join(SRC_DIR, "asta-base.glb");
  const astaWeaponBase = path.join(SRC_DIR, "asta-weapon-base.glb");

  // 1. Ichigo (5 stage-accurate GLBs from humanoid ichigo3d-base.glb)
  if (want("ichigo") && fs.existsSync(ichigoBase)) {
    const cleanFaceNodes = ["Object_13", "Object_20", "Object_6"];
    await transformGlbTextures(ichigoBase, path.join(OUT_DIR, "ichigo-lv1.glb"), {
      unlinkNodeNames: [...cleanFaceNodes, "Object_24"],
      matchImage: (_im, idx) => (idx === 5 || idx === 6 ? buildIchigo3dCoatRecolor("lv1") : false),
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.pbrMetallicRoughness) m.pbrMetallicRoughness.roughnessFactor = 0.75;
        }
      },
    });
    await transformGlbTextures(ichigoBase, path.join(OUT_DIR, "ichigo-lv2.glb"), {
      unlinkNodeNames: cleanFaceNodes,
      matchImage: (_im, idx) => (idx === 5 || idx === 6 ? buildIchigo3dCoatRecolor("lv2") : false),
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.roughnessFactor = 0.6;
            m.pbrMetallicRoughness.metallicFactor = 0.14;
          }
        }
      },
    });
    // Lv3 keeps the sculpted Half Hollow Mask & Evil Eye intact
    copyExact(ichigoBase, path.join(OUT_DIR, "ichigo-lv3.glb"));
    await transformGlbTextures(ichigoBase, path.join(OUT_DIR, "ichigo-lv4.glb"), {
      unlinkNodeNames: cleanFaceNodes,
      matchImage: (_im, idx) => {
        if (idx === 0) return buildIchigo3dImg0Recolor("lv4");
        if (idx === 5 || idx === 6) return buildIchigo3dCoatRecolor("lv4");
        return false;
      },
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.pbrMetallicRoughness) m.pbrMetallicRoughness.roughnessFactor = 0.52;
        }
      },
    });
    await transformGlbTextures(ichigoBase, path.join(OUT_DIR, "ichigo-lv5.glb"), {
      unlinkNodeNames: cleanFaceNodes,
      matchImage: (_im, idx) => {
        if (idx === 0) return buildIchigo3dImg0Recolor("lv5");
        if (idx === 5 || idx === 6) return buildIchigo3dCoatRecolor("lv5");
        return false;
      },
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.roughnessFactor = 0.45;
            m.pbrMetallicRoughness.metallicFactor = 0.18;
          }
        }
      },
    });
  }

  // 2. Asta (5 distinct GLB files, dead skins/Armature.001..013 pruned)
  if (want("asta")) {
    await transformGlbTextures(astaBase, path.join(OUT_DIR, "asta-lv1.glb"), {
      pruneAstaDeadSkins: true,
      matchImage: () => false,
    });
    await transformGlbTextures(astaWeaponBase, path.join(OUT_DIR, "asta-lv2.glb"), {
      pruneAstaDeadSkins: true,
      matchImage: () => false,
    });
    await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv3.glb"), {
      pruneAstaDeadSkins: true,
      recolorPixels: buildAstaRecolor("lv3"),
      tweakMaterials: (mats) => {
        for (const m of mats) {
          delete m.emissiveFactor;
        }
      },
    });
    await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv4.glb"), {
      pruneAstaDeadSkins: true,
      recolorPixels: buildAstaRecolor("lv4"),
      tweakMaterials: (mats) => {
        for (const m of mats) {
          delete m.emissiveFactor;
          if (/Body/i.test(m.name || "") && m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.metallicFactor = 0.24;
            m.pbrMetallicRoughness.roughnessFactor = 0.44;
          }
        }
      },
    });
    await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv5.glb"), {
      pruneAstaDeadSkins: true,
      recolorPixels: buildAstaRecolor("lv5"),
      tweakMaterials: (mats) => {
        for (const m of mats) {
          delete m.emissiveFactor;
          if (/Hair/i.test(m.name || "")) {
            m.emissiveFactor = [0.04, 0.04, 0.05];
          } else if (/Body/i.test(m.name || "") && m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.metallicFactor = 0.3;
            m.pbrMetallicRoughness.roughnessFactor = 0.38;
          }
        }
      },
    });
  }

  // 3. Luffy Lv1 (Gear 1), Lv2 (Gear 2 pink steam skin), Lv4 (Gear 4 Boundman Haki), Lv5 (Gear 5 Nika)
  const luffyFarazBase = path.join(SRC_DIR, "luffy-faraz-base.glb");
  if (want("luffy") && fs.existsSync(luffyFarazBase)) {
    copyExact(luffyFarazBase, path.join(OUT_DIR, "luffy-lv1.glb"));
    await transformGlbTextures(luffyFarazBase, path.join(OUT_DIR, "luffy-lv2.glb"), {
      matchImage: (_im, idx) => {
        if (idx !== 0) return false;
        return (data, w, h) => {
          for (let i = 0; i < w * h * 4; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Flush warm peach skin pixels into Gear 2 heated pink-crimson
            const isSkin = r > 155 && g > 105 && b > 80 && r - b > 28 && r >= g && g >= b;
            if (isSkin) {
              setRgb(data, i, Math.min(255, r * 1.12), g * 0.72, b * 0.76);
            }
          }
        };
      },
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.name === "LuffyD") {
            m.emissiveFactor = [0.05, 0.012, 0.018];
            if (m.pbrMetallicRoughness) m.pbrMetallicRoughness.roughnessFactor = 0.36;
          }
        }
      },
    });
  }
  const luffyBase = path.join(SRC_DIR, "luffy-game-base.glb");
  if (want("luffy") && fs.existsSync(luffyBase)) {
    await transformGlbTextures(luffyBase, path.join(OUT_DIR, "luffy-lv4.glb"), {
      matchImage: (imgDef) => {
        const name = imgDef.name || "";
        if (/body_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
              // Glossy obsidian Armament Haki body coating with crimson sheen
              setRgb(data, i, 26 + lum * 0.16, 16 + lum * 0.08, 22 + lum * 0.12);
            }
          };
        }
        if (/cloth_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const isGoldSash = r > 150 && g > 110 && b < 110;
              if (isGoldSash) {
                setRgb(data, i, 235, 172, 42);
              } else {
                setRgb(data, i, Math.min(255, r * 0.95 + 16), g * 0.32, b * 0.34);
              }
            }
          };
        }
        if (/eyeball_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
              if (lum < 150 && lum > 15) {
                setRgb(data, i, 245, 78, 32);
              }
            }
          };
        }
        return false;
      },
      tweakMaterials: (mats, gltf) => {
        for (const m of mats) {
          const texIdx = m.pbrMetallicRoughness?.baseColorTexture?.index;
          const imgIdx = typeof texIdx === "number" ? gltf.textures?.[texIdx]?.source : undefined;
          const imgName = typeof imgIdx === "number" ? gltf.images?.[imgIdx]?.name || "" : "";
          if (/body_c/i.test(imgName)) {
            m.emissiveFactor = [0.06, 0.01, 0.018];
            if (m.pbrMetallicRoughness) {
              m.pbrMetallicRoughness.metallicFactor = 0.42;
              m.pbrMetallicRoughness.roughnessFactor = 0.28;
            }
          } else if (/cloth_c/i.test(imgName)) {
            m.emissiveFactor = [0.05, 0.01, 0.01];
          }
        }
      },
    });
    await transformGlbTextures(luffyBase, path.join(OUT_DIR, "luffy-lv5.glb"), {
      matchImage: (imgDef) => {
        const name = imgDef.name || "";
        if (/hair_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
              const v = Math.min(255, 226 + lum * 0.18);
              setRgb(data, i, v, v, Math.min(255, v + 6));
            }
          };
        }
        if (/cloth_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const isGoldSash = r > 150 && g > 110 && b < 110;
              if (isGoldSash) {
                // Keep iconic Gear 5 pale lavender-purple sash
                setRgb(data, i, 198, 178, 245);
              } else {
                const lum = (r + g + b) / 3;
                const v = Math.min(255, 212 + lum * 0.22);
                setRgb(data, i, v, v, Math.min(255, v + 6));
              }
            }
          };
        }
        if (/eyeball_c/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const lum = (r + g + b) / 3;
              // Turn dark iris rings into glowing Gear 5 crimson-pink
              if (lum < 150 && lum > 15) {
                setRgb(data, i, 235, 58, 92);
              }
            }
          };
        }
        return false;
      },
      tweakMaterials: (mats, gltf) => {
        for (const m of mats) {
          const texIdx = m.pbrMetallicRoughness?.baseColorTexture?.index;
          const imgIdx = typeof texIdx === "number" ? gltf.textures?.[texIdx]?.source : undefined;
          const imgName = typeof imgIdx === "number" ? gltf.images?.[imgIdx]?.name || "" : "";
          if (/hair_c/i.test(imgName)) {
            m.emissiveFactor = [0.22, 0.22, 0.25];
          } else if (/cloth_c/i.test(imgName)) {
            m.emissiveFactor = [0.08, 0.08, 0.1];
          }
        }
      },
    });
  }

  // 4. Gojo Lv3: Unmasked Shibuya Gojo (blindfold removed, glowing cloud-blue Six Eyes, crisp dark navy uniform & clean silver hair)
  const gojoAngelBase = path.join(SRC_DIR, "gojo-angel-base.glb");
  if (want("gojo") && fs.existsSync(gojoAngelBase)) {
    await transformGlbTextures(gojoAngelBase, path.join(OUT_DIR, "gojo-lv3.glb"), {
      matchImage: (_imgDef, idx) => {
        if (idx === 0 || idx === 7) {
          // Preserve skin hand region in top-right (high r,g,b); keep uniform deep crisp navy
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              if (r > 140 && g > 110 && b > 85) continue;
              setRgb(
                data,
                i,
                Math.min(255, r * 1.12 + 4),
                Math.min(255, g * 1.16 + 6),
                Math.min(255, b * 1.42 + 16)
              );
            }
          };
        }
        return false;
      },
      unlinkNodeNames: ["Object_14"],
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.name === "eyewhite" || m.name === "material") {
            m.emissiveFactor = [0.22, 0.62, 0.88];
          } else if (m.name === "hair") {
            m.emissiveFactor = [0.03, 0.04, 0.06];
          } else if (m.name === "clothes" || m.name === "inside_clothes") {
            m.emissiveFactor = [0.015, 0.025, 0.055];
          } else if (m.name === "face") {
            delete m.emissiveFactor;
          }
        }
      },
    });
  }

  // 5. Gojo Lv5: Unlimited Void (Unmasked flowing hair + glowing Six Eyes + Deep Cosmic Indigo Uniform)
  const gojoGameBase = path.join(SRC_DIR, "gojo-game-base.glb");
  if (want("gojo") && fs.existsSync(gojoGameBase)) {
    await transformGlbTextures(gojoGameBase, path.join(OUT_DIR, "gojo-lv5.glb"), {
      matchImage: (imgDef) => {
        const name = imgDef.name || "";
        if (/uniform_albedo/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              setRgb(
                data,
                i,
                Math.min(255, data[i] * 1.2 + 10),
                Math.min(255, data[i + 1] * 0.85 + 6),
                Math.min(255, data[i + 2] * 1.45 + 24)
              );
            }
          };
        }
        return false;
      },
      unlinkNodeNames: ["Gojo_Blindfold", "Gojo_Hair_Masked"],
      tweakMaterials: (mats) => {
        for (const m of mats) {
          if (m.name === "Mat_SixEyes") {
            m.emissiveFactor = [0.28, 0.68, 0.92];
          } else if (m.name === "Mat_Hair_Gojo") {
            m.emissiveFactor = [0.04, 0.05, 0.08];
          } else if (m.name === "Mat_Uniform_Cloth") {
            m.emissiveFactor = [0.03, 0.015, 0.08];
            if (m.pbrMetallicRoughness) {
              m.pbrMetallicRoughness.metallicFactor = 0.22;
              m.pbrMetallicRoughness.roughnessFactor = 0.48;
            }
          } else if (m.name === "Mat_Spiral_Button") {
            m.emissiveFactor = [0.25, 0.14, 0.48];
          }
        }
      },
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
