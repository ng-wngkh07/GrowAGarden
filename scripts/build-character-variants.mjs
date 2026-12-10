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

function buildIchigoRecolor(variant) {
  return (data, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const lum = (r + g + b) / 3;
        const isNeutral = max - min < 32;
        const isBright = isNeutral && lum > 175;
        const isDark = isNeutral && lum < 85;
        const isYellowEye = r > 180 && g > 170 && r - b > 24 && x < 160 && y > 200 && y < 320;
        const isSkinZone = y >= 400 && x < 280;
        const isHiltZone = x >= 335 && y >= 395;
        const isRobeRightPanel = x >= 420 && y >= 170 && y < 400;

        if (variant === "lv1") {
          // Canonical Shinigami Ichigo: orange hair, warm skin, black robes, white obi
          if (isYellowEye) {
            setRgb(data, i, 195, 110, 40);
          } else if (isSkinZone && isBright) {
            setRgb(data, i, r * 0.98, g * 0.81, b * 0.68);
          } else if (isHiltZone) {
            if (isBright) setRgb(data, i, 240, 232, 215);
          } else if (isRobeRightPanel && isBright) {
            setRgb(data, i, 28, 30, 38);
          } else if (isBright) {
            // Spiky hair / top markings -> iconic Ichigo orange
            setRgb(data, i, 238, 102, 28);
          } else if (isDark) {
            setRgb(data, i, 22, 24, 31);
          }
        } else if (variant === "lv2") {
          // Bankai Tensa Zangetsu: orange hair, deep black coat + crimson inner lining
          if (isYellowEye) {
            setRgb(data, i, 220, 68, 38);
          } else if (isSkinZone && isBright) {
            setRgb(data, i, r * 0.96, g * 0.79, b * 0.66);
          } else if (isHiltZone) {
            if (isBright) setRgb(data, i, 210, 36, 44);
            else setRgb(data, i, 20, 20, 24);
          } else if (isRobeRightPanel && isBright) {
            setRgb(data, i, 18, 18, 22);
          } else if (isBright) {
            setRgb(data, i, 244, 112, 32);
          } else if (isDark) {
            setRgb(data, i, 14, 14, 18);
          }
        } else if (variant === "lv4") {
          // Dangai / Mugetsu: jet-black hair, ash-grey bandages, crimson eyes
          if (isYellowEye) {
            setRgb(data, i, 245, 38, 48);
          } else if (isSkinZone && isBright) {
            setRgb(data, i, r * 0.93, g * 0.84, b * 0.78);
          } else if (isHiltZone) {
            if (isBright) setRgb(data, i, 115, 118, 136);
            else setRgb(data, i, 14, 14, 20);
          } else if (isRobeRightPanel && isBright) {
            setRgb(data, i, 36, 38, 52);
          } else if (isBright) {
            setRgb(data, i, 20, 22, 28);
          } else if (isDark) {
            setRgb(data, i, 18, 20, 28);
          }
        } else if (variant === "lv5") {
          // True Bankai (Horn of Salvation): glowing orange hair, ivory-gold spiritual armor trim
          if (isYellowEye) {
            setRgb(data, i, 255, 208, 64);
          } else if (isSkinZone && isBright) {
            setRgb(data, i, r * 0.98, g * 0.83, b * 0.72);
          } else if (isHiltZone) {
            if (isBright) setRgb(data, i, 252, 232, 168);
            else setRgb(data, i, 26, 30, 44);
          } else if (isRobeRightPanel && isBright) {
            setRgb(data, i, 245, 242, 232);
          } else if (isBright) {
            setRgb(data, i, 250, 128, 42);
          } else if (isDark) {
            setRgb(data, i, 26, 28, 38);
          }
        }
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
        // Top-left eye iris region is green-tinted
        const isEyeZone = x < w * 0.45 && y < h * 0.35;
        const isGreenEye = isEyeZone && g > r + 12 && g > b + 12;

        if (variant === "lv3") {
          // Black Divider: glowing crimson eyes, deeper charcoal-crimson outfit
          if (isGreenEye) {
            setRgb(data, i, 235, 34, 48);
          } else {
            setRgb(data, i, r * 0.86 + 18, g * 0.68, b * 0.7);
          }
        } else if (variant === "lv4") {
          // Devil Union: obsidian armor + crimson energy veins
          if (isGreenEye) {
            setRgb(data, i, 255, 28, 48);
          } else if (r > 180 && g > 155 && b > 125 && Math.abs(r - b) < 70) {
            // Keep skin readable with dramatic shadow
            setRgb(data, i, r * 0.9, g * 0.84, b * 0.82);
          } else {
            const lum = (r + g + b) / 3;
            setRgb(data, i, lum * 0.45 + 32, lum * 0.25, lum * 0.28);
          }
        } else if (variant === "lv5") {
          // True Devil Union: pure pitch obsidian + blazing star crimson + silver-white hair contrast
          if (isGreenEye) {
            setRgb(data, i, 255, 50, 75);
          } else if (r > 195 && g > 175 && b > 150) {
            setRgb(data, i, Math.min(255, r * 1.05), Math.min(255, g * 0.98), Math.min(255, b * 0.98));
          } else {
            const lum = (r + g + b) / 3;
            setRgb(data, i, lum * 0.36 + 52, lum * 0.16, lum * 0.2);
          }
        }
      }
    }
  };
}

async function main() {
  const ichigoBase = path.join(SRC_DIR, "ichigo-white-base.glb");
  const astaBase = path.join(SRC_DIR, "asta-base.glb");
  const astaWeaponBase = path.join(SRC_DIR, "asta-weapon-base.glb");

  // 1. Ichigo (5 distinct GLB files)
  await transformGlbTexture(ichigoBase, path.join(OUT_DIR, "ichigo-lv1.glb"), {
    recolorPixels: buildIchigoRecolor("lv1"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        if (m.pbrMetallicRoughness) {
          m.pbrMetallicRoughness.roughnessFactor = 0.72;
        }
      }
    },
  });
  await transformGlbTexture(ichigoBase, path.join(OUT_DIR, "ichigo-lv2.glb"), {
    recolorPixels: buildIchigoRecolor("lv2"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        if (m.pbrMetallicRoughness) {
          m.pbrMetallicRoughness.roughnessFactor = 0.62;
          m.pbrMetallicRoughness.metallicFactor = 0.12;
        }
      }
    },
  });
  copyExact(ichigoBase, path.join(OUT_DIR, "ichigo-lv3.glb"));
  await transformGlbTexture(ichigoBase, path.join(OUT_DIR, "ichigo-lv4.glb"), {
    recolorPixels: buildIchigoRecolor("lv4"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        m.emissiveFactor = [0.05, 0.01, 0.03];
        if (m.pbrMetallicRoughness) {
          m.pbrMetallicRoughness.roughnessFactor = 0.52;
        }
      }
    },
  });
  await transformGlbTexture(ichigoBase, path.join(OUT_DIR, "ichigo-lv5.glb"), {
    recolorPixels: buildIchigoRecolor("lv5"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        m.emissiveFactor = [0.06, 0.05, 0.02];
        if (m.pbrMetallicRoughness) {
          m.pbrMetallicRoughness.roughnessFactor = 0.45;
          m.pbrMetallicRoughness.metallicFactor = 0.15;
        }
      }
    },
  });

  // 2. Asta (5 distinct GLB files)
  copyExact(astaBase, path.join(OUT_DIR, "asta-lv1.glb"));
  copyExact(astaWeaponBase, path.join(OUT_DIR, "asta-lv2.glb"));
  await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv3.glb"), {
    recolorPixels: buildAstaRecolor("lv3"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        if (/Body/i.test(m.name || "")) {
          m.emissiveFactor = [0.05, 0.0, 0.01];
        }
      }
    },
  });
  await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv4.glb"), {
    recolorPixels: buildAstaRecolor("lv4"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        if (/Body/i.test(m.name || "")) {
          m.emissiveFactor = [0.08, 0.01, 0.02];
          if (m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.metallicFactor = 0.45;
            m.pbrMetallicRoughness.roughnessFactor = 0.36;
            m.pbrMetallicRoughness.baseColorFactor = [0.78, 0.65, 0.68, 1];
          }
        }
      }
    },
  });
  await transformGlbTexture(astaWeaponBase, path.join(OUT_DIR, "asta-lv5.glb"), {
    recolorPixels: buildAstaRecolor("lv5"),
    tweakMaterials: (mats) => {
      for (const m of mats) {
        if (/Hair/i.test(m.name || "")) {
          m.emissiveFactor = [0.12, 0.12, 0.14];
        } else if (/Body/i.test(m.name || "")) {
          m.emissiveFactor = [0.14, 0.02, 0.03];
          if (m.pbrMetallicRoughness) {
            m.pbrMetallicRoughness.metallicFactor = 0.58;
            m.pbrMetallicRoughness.roughnessFactor = 0.28;
            m.pbrMetallicRoughness.baseColorFactor = [0.68, 0.52, 0.55, 1];
          }
        }
      }
    },
  });

  // 3. Luffy Lv5 Gear 5 Nika (snow-white hair, white outfit, crimson Nika eyes)
  const luffyBase = path.join(SRC_DIR, "luffy-game-base.glb");
  if (fs.existsSync(luffyBase)) {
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

  // 4. Gojo Lv3: Unmasked Shibuya Gojo (blindfold removed, glowing cloud-blue Six Eyes, crisp indigo coat & bright silver hair)
  const gojoAngelBase = path.join(SRC_DIR, "gojo-angel-base.glb");
  if (fs.existsSync(gojoAngelBase)) {
    await transformGlbTextures(gojoAngelBase, path.join(OUT_DIR, "gojo-lv3.glb"), {
      matchImage: (imgDef, idx) => {
        // Check which texture index corresponds to clothes/inside_clothes/hair in AngelZ1305 Gojo
        if (idx === 0 || idx === 7) {
          // clothes & inside_clothes -> rich navy-indigo so folds and silhouette read clearly
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              setRgb(
                data,
                i,
                Math.min(255, data[i] * 2.1 + 26),
                Math.min(255, data[i + 1] * 2.4 + 44),
                Math.min(255, data[i + 2] * 3.1 + 88)
              );
            }
          };
        }
        if (idx === 9) {
          // hair -> luminous silver-white anime hair
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              setRgb(
                data,
                i,
                Math.min(255, data[i] * 1.15 + 48),
                Math.min(255, data[i + 1] * 1.18 + 56),
                Math.min(255, data[i + 2] * 1.25 + 72)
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
            m.emissiveFactor = [0.35, 0.78, 1.0];
          } else if (m.name === "hair") {
            m.emissiveFactor = [0.22, 0.28, 0.38];
          } else if (m.name === "clothes" || m.name === "inside_clothes") {
            m.emissiveFactor = [0.06, 0.1, 0.22];
          } else if (m.name === "face") {
            m.emissiveFactor = [0.08, 0.06, 0.06];
          }
        }
      },
    });
  }

  // 5. Gojo Lv5: Unlimited Void (Unmasked flowing hair + glowing Six Eyes + Cosmic Violet Coat)
  const gojoGameBase = path.join(SRC_DIR, "gojo-game-base.glb");
  if (fs.existsSync(gojoGameBase)) {
    await transformGlbTextures(gojoGameBase, path.join(OUT_DIR, "gojo-lv5.glb"), {
      matchImage: (imgDef) => {
        const name = imgDef.name || "";
        if (/uniform_albedo/i.test(name)) {
          return (data, w, h) => {
            for (let i = 0; i < w * h * 4; i += 4) {
              setRgb(
                data,
                i,
                Math.min(255, data[i] * 1.45 + 22),
                Math.min(255, data[i + 1] * 0.9 + 10),
                Math.min(255, data[i + 2] * 2.1 + 48)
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
            m.emissiveFactor = [0.45, 0.85, 1.0];
          } else if (m.name === "Mat_Hair_Gojo") {
            m.emissiveFactor = [0.22, 0.26, 0.34];
          } else if (m.name === "Mat_Uniform_Cloth") {
            m.emissiveFactor = [0.09, 0.04, 0.22];
            if (m.pbrMetallicRoughness) {
              m.pbrMetallicRoughness.metallicFactor = 0.28;
              m.pbrMetallicRoughness.roughnessFactor = 0.42;
            }
          } else if (m.name === "Mat_Spiral_Button") {
            m.emissiveFactor = [0.42, 0.25, 0.72];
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
