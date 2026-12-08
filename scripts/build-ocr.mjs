import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const projectRoot = process.cwd();
const ocrDataDir = path.join(projectRoot, "ocr-data");

function copyTrainedData(lang) {
  const candidates = [
    path.join(projectRoot, "node_modules", "@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`),
    path.join(projectRoot, "node_modules", "@tesseract.js-data", lang, "4.0.0", `${lang}.traineddata.gz`),
  ];
  const src = candidates.find((candidate) => fs.existsSync(candidate));
  if (!src) {
    throw new Error(`Missing offline tessdata package for "${lang}" under node_modules/@tesseract.js-data/${lang}`);
  }
  fs.mkdirSync(ocrDataDir, { recursive: true });
  const dest = path.join(ocrDataDir, `${lang}.traineddata.gz`);
  fs.copyFileSync(src, dest);
  console.log(`[ocr-data] copied ${lang}.traineddata.gz -> ${path.relative(projectRoot, dest)}`);
}

function main() {
  copyTrainedData("vie");
  copyTrainedData("eng");

  if (process.platform === "darwin") {
    const swiftSrc = path.join(projectRoot, "tools", "evidence-ocr", "main.swift");
    const swiftOut = path.join(projectRoot, "tools", "evidence-ocr", "evidence-ocr");
    fs.mkdirSync(path.dirname(swiftOut), { recursive: true });
    console.log("[ocr-darwin] Compiling Apple Vision + PDFKit OCR helper...");
    execFileSync(
      "swiftc",
      [
        "-O",
        swiftSrc,
        "-o",
        swiftOut,
        "-framework",
        "Vision",
        "-framework",
        "PDFKit",
        "-framework",
        "CoreImage",
        "-framework",
        "ImageIO",
        "-framework",
        "AppKit",
      ],
      { stdio: "inherit" }
    );
    fs.chmodSync(swiftOut, 0o755);
    console.log(`[ocr-darwin] Built ${path.relative(projectRoot, swiftOut)}`);
  } else {
    console.log(
      `[ocr-${process.platform}] Skipping Apple Vision Swift build; using cross-platform offline OCR (pdf-parse + tesseract.js).`
    );
  }
}

main();
