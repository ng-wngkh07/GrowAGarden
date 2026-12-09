import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import mammoth from "mammoth";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { PDFParse } from "pdf-parse";
import { createWorker, OEM } from "tesseract.js";
import { resolveTessdataDir } from "./app-paths";
import { getDefaultAiGatewayService } from "./ai-gateway";
import { verifyFileMagicBytes } from "./security";

const execFileAsync = promisify(execFile);

export const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;
export const ALLOWED_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".docx",
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
]);

export interface EvidenceValidationResult {
  valid: boolean;
  method:
    | "ai-gateway"
    | "fast-path-text"
    | "fast-path-docx"
    | "pdf-text-layer"
    | "apple-vision"
    | "tesseract-ocr"
    | "rejected";
  charCount: number;
  confidence: number;
  previewText: string;
  error?: string;
}

interface SwiftOcrOutput {
  ok: boolean;
  kind: string;
  method: string;
  charCount: number;
  wordCount: number;
  avgConfidence: number;
  inkRatio: number;
  isBlank: boolean;
  borderline: boolean;
  previewText: string;
  reason: string | null;
}

export function countMeaningfulChars(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]/gu);
  return matches ? matches.length : 0;
}

export function getOcrBinaryPath(): string {
  const custom = process.env.CLOUD_GARDEN_OCR_BIN;
  if (custom && custom.trim()) {
    return path.resolve(custom);
  }
  return path.resolve(process.cwd(), "tools/evidence-ocr/evidence-ocr");
}

function shouldUseAppleVision(): boolean {
  if (process.platform !== "darwin") {
    return false;
  }
  if (process.env.CLOUD_GARDEN_FORCE_JS_OCR === "1") {
    return false;
  }
  return fs.existsSync(/*turbopackIgnore: true*/ getOcrBinaryPath());
}

export function getActiveOcrEngineLabel(): string {
  return shouldUseAppleVision()
    ? "Apple Vision + PDFKit (offline)"
    : "Tesseract + PDF.js (offline)";
}

export function isAiGatewayConfigured(): boolean {
  if (process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY === "1") {
    return false;
  }
  return Boolean(
    process.env.CLOUD_GARDEN_AI_GATEWAY_URL?.trim() ||
      process.env.CLOUD_GARDEN_GEMINI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim()
  );
}

export function getAiGatewayStatus(): "configured" | "offline-fallback" {
  return isAiGatewayConfigured() ? "configured" : "offline-fallback";
}

function getMimeTypeForExtension(ext: string): string {
  switch (ext) {
    case ".pdf":
      return "application/pdf";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".heic":
      return "image/heic";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case ".md":
      return "text/markdown";
    default:
      return "text/plain";
  }
}

export function inferMimeType(filename: string): string {
  return getMimeTypeForExtension(path.extname(filename).toLowerCase());
}

async function downscaleImageToJpeg(buffer: Buffer, maxDim = 1024): Promise<Buffer> {
  const image = await loadImage(buffer);
  const scale = Math.min(1, maxDim / Math.max(1, image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toBuffer("image/jpeg", 82);
}

async function analyzeBlankAndInkFromImageBuffer(buffer: Buffer): Promise<{
  isBlank: boolean;
  inkRatio: number;
  stdDev: number;
}> {
  const image = await loadImage(buffer);
  const maxDim = 256;
  const width = Math.max(1, Math.min(maxDim, image.width));
  const height = Math.max(1, Math.min(maxDim, image.height));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const total = width * height;
  if (total === 0) {
    return { isBlank: true, inkRatio: 0, stdDev: 0 };
  }

  const luminances = new Float64Array(total);
  let sum = 0;
  let darkCount = 0;
  for (let i = 0; i < total; i += 1) {
    const offset = i * 4;
    const lum =
      0.299 * pixels[offset] + 0.587 * pixels[offset + 1] + 0.114 * pixels[offset + 2];
    luminances[i] = lum;
    sum += lum;
    if (lum < 190) {
      darkCount += 1;
    }
  }

  const mean = sum / total;
  let varianceSum = 0;
  for (let i = 0; i < total; i += 1) {
    const diff = luminances[i] - mean;
    varianceSum += diff * diff;
  }

  const stdDev = Math.sqrt(varianceSum / total);
  const inkRatio = darkCount / total;
  const isBlank = stdDev < 6.0 && inkRatio < 0.002;
  return { isBlank, inkRatio, stdDev };
}

function getOfflineLangPath(): string {
  const tessDir = resolveTessdataDir();
  const vieGz = path.join(tessDir, "vie.traineddata.gz");
  const engGz = path.join(tessDir, "eng.traineddata.gz");
  if (fs.existsSync(vieGz) && fs.existsSync(engGz)) {
    return tessDir;
  }
  throw new Error(
    `Thiếu dữ liệu OCR offline tại ${tessDir}. Hãy chạy \`npm run build:ocr\`.`
  );
}

async function runOfflineTesseractOcr(imageBuffer: Buffer): Promise<{
  text: string;
  charCount: number;
  avgConfidence: number;
}> {
  const langPath = getOfflineLangPath();
  const worker = await createWorker(["vie", "eng"], OEM.LSTM_ONLY, {
    langPath,
    cacheMethod: "none",
    gzip: true,
    logger: () => {},
  });

  try {
    const { data } = await worker.recognize(imageBuffer);
    const text = (data.text || "").replace(/\s+/g, " ").trim();
    const charCount = countMeaningfulChars(text);
    const rawConfidence = typeof data.confidence === "number" ? data.confidence : 0;
    const avgConfidence = Math.max(0, Math.min(1, rawConfidence / 100));
    return { text, charCount, avgConfidence };
  } finally {
    await worker.terminate();
  }
}

function formatGatewayRejection(reasonCode: string | undefined): string {
  switch (reasonCode) {
    case "BLANK_OR_EMPTY":
      return "AI Gateway từ chối: tài liệu trống hoặc không có chữ viết học tập.";
    case "NON_STUDY_IMAGE":
      return "AI Gateway từ chối: ảnh không chứa ghi chép học tập, bài tập hoặc công thức.";
    case "INJECTION_ATTEMPT":
      return "Tài liệu chứa nội dung không hợp lệ và đã bị chặn bởi bộ lọc an toàn.";
    default:
      return "Không phát hiện nội dung học tập rõ ràng trong tài liệu. Vui lòng chụp lại rõ nét hơn.";
  }
}

async function invokeAiGateway(payload: {
  kind: "image" | "text";
  mimeType: string;
  sha256: string;
  base64Data?: string;
  textExcerpt?: string;
}): Promise<{ hasStudyContent: boolean; confidence: number; reasonCode: string } | null> {
  const externalGatewayUrl = process.env.CLOUD_GARDEN_AI_GATEWAY_URL?.trim();
  const bodyObj = {
    version: 1,
    ...payload,
  };

  if (externalGatewayUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11_000);
    try {
      const targetUrl = `${externalGatewayUrl.replace(/\/+$/, "")}/api/ai/validate`;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const gatewayToken = process.env.CLOUD_GARDEN_GATEWAY_TOKEN?.trim();
      if (gatewayToken) {
        headers["x-cloud-garden-token"] = gatewayToken;
      }
      const res = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyObj),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        hasStudyContent?: boolean;
        confidence?: number;
        reasonCode?: string;
      };
      if (typeof data.hasStudyContent !== "boolean" || typeof data.confidence !== "number") {
        return null;
      }
      return {
        hasStudyContent: data.hasStudyContent,
        confidence: data.confidence,
        reasonCode: data.reasonCode || "UNREADABLE",
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  const gateway = getDefaultAiGatewayService();
  if (!gateway.hasProvider()) {
    return null;
  }

  const rawBytes = Buffer.from(JSON.stringify(bodyObj), "utf8");
  const out = await gateway.handleHttpRequest({
    method: "POST",
    contentType: "application/json",
    origin: null,
    rawBodyBytes: rawBytes,
    clientKey: "local-validator",
  });

  if (out.status !== 200) {
    return null;
  }
  const hasStudyContent = out.body.hasStudyContent;
  const confidence = out.body.confidence;
  const reasonCode = out.body.reasonCode;
  if (typeof hasStudyContent !== "boolean" || typeof confidence !== "number") {
    return null;
  }
  return {
    hasStudyContent,
    confidence,
    reasonCode: typeof reasonCode === "string" ? reasonCode : "UNREADABLE",
  };
}

async function tryAiGatewayValidation(options: {
  buffer: Buffer;
  ext: string;
  textPreview?: string;
}): Promise<EvidenceValidationResult | null> {
  if (!isAiGatewayConfigured()) {
    return null;
  }

  const { buffer, ext, textPreview } = options;
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

  try {
    if (ext === ".txt" || ext === ".md" || ext === ".docx") {
      const excerpt = (textPreview || "").trim().slice(0, 2500);
      const charCount = countMeaningfulChars(excerpt);
      if (charCount < 15) {
        return null;
      }
      const res = await invokeAiGateway({
        kind: "text",
        mimeType: ext === ".md" ? "text/markdown" : "text/plain",
        sha256,
        textExcerpt: excerpt,
      });
      if (!res) return null;
      if (!res.hasStudyContent) {
        return {
          valid: false,
          method: "rejected",
          charCount,
          confidence: res.confidence,
          previewText: excerpt.slice(0, 180),
          error: formatGatewayRejection(res.reasonCode),
        };
      }
      return {
        valid: true,
        method: "ai-gateway",
        charCount,
        confidence: res.confidence,
        previewText: excerpt.replace(/\s+/g, " ").slice(0, 240),
      };
    }

    if (ext === ".pdf") {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const textResult = await parser.getText({ first: 5 });
        const joined = (textResult.text || "").replace(/\s+/g, " ").trim();
        const embeddedChars = countMeaningfulChars(joined);
        if (embeddedChars >= 15) {
          const res = await invokeAiGateway({
            kind: "text",
            mimeType: "application/pdf",
            sha256,
            textExcerpt: joined.slice(0, 2500),
          });
          if (!res) return null;
          if (!res.hasStudyContent) {
            return {
              valid: false,
              method: "rejected",
              charCount: embeddedChars,
              confidence: res.confidence,
              previewText: joined.slice(0, 180),
              error: formatGatewayRejection(res.reasonCode),
            };
          }
          return {
            valid: true,
            method: "ai-gateway",
            charCount: embeddedChars,
            confidence: res.confidence,
            previewText: joined.slice(0, 240),
          };
        }

        const shot = await parser.getScreenshot({
          first: 1,
          scale: 1.5,
          imageBuffer: true,
          imageDataUrl: false,
        });
        const firstPage = shot.pages[0]?.data;
        if (!firstPage || firstPage.length === 0) return null;
        const jpeg = await downscaleImageToJpeg(Buffer.from(firstPage));
        const res = await invokeAiGateway({
          kind: "image",
          mimeType: "image/jpeg",
          sha256,
          base64Data: jpeg.toString("base64"),
        });
        if (!res) return null;
        if (!res.hasStudyContent) {
          return {
            valid: false,
            method: "rejected",
            charCount: 0,
            confidence: res.confidence,
            previewText: "",
            error: formatGatewayRejection(res.reasonCode),
          };
        }
        return {
          valid: true,
          method: "ai-gateway",
          charCount: 24,
          confidence: res.confidence,
          previewText: `Đã kiểm duyệt qua AI Gateway (${res.reasonCode})`,
        };
      } finally {
        await parser.destroy().catch(() => {});
      }
    }

    // Images (.png, .jpg, .jpeg, .webp)
    if (ext !== ".heic") {
      const jpeg = await downscaleImageToJpeg(buffer);
      const res = await invokeAiGateway({
        kind: "image",
        mimeType: "image/jpeg",
        sha256,
        base64Data: jpeg.toString("base64"),
      });
      if (!res) return null;
      if (!res.hasStudyContent) {
        return {
          valid: false,
          method: "rejected",
          charCount: 0,
          confidence: res.confidence,
          previewText: "",
          error: formatGatewayRejection(res.reasonCode),
        };
      }
      return {
        valid: true,
        method: "ai-gateway",
        charCount: 24,
        confidence: res.confidence,
        previewText: `Đã kiểm duyệt qua AI Gateway (${res.reasonCode})`,
      };
    }
  } catch {
    return null;
  }

  return null;
}

async function validatePdfCrossPlatform(buffer: Buffer): Promise<EvidenceValidationResult> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const textResult = await parser.getText({ first: 5 });
    const joinedEmbedded = (textResult.text || "").replace(/\s+/g, " ").trim();
    const embeddedChars = countMeaningfulChars(joinedEmbedded);

    if (embeddedChars >= 15) {
      return {
        valid: true,
        method: "pdf-text-layer",
        charCount: embeddedChars,
        confidence: 1,
        previewText: joinedEmbedded.slice(0, 240),
      };
    }

    const shotResult = await parser.getScreenshot({
      first: 3,
      scale: 2,
      imageBuffer: true,
      imageDataUrl: false,
    });

    const ocrTexts: string[] = [];
    let confSum = 0;
    let confCount = 0;
    let allBlank = true;

    for (const page of shotResult.pages) {
      if (!page.data || page.data.length === 0) continue;
      const pageBuffer = Buffer.from(page.data);
      const metrics = await analyzeBlankAndInkFromImageBuffer(pageBuffer);
      if (!metrics.isBlank) {
        allBlank = false;
        const recognized = await runOfflineTesseractOcr(pageBuffer);
        if (recognized.text) {
          ocrTexts.push(recognized.text);
          confSum += recognized.avgConfidence;
          confCount += 1;
        }
      }
    }

    const combined = ocrTexts.join(" ").trim();
    const charCount = countMeaningfulChars(combined);
    const avgConf = confCount > 0 ? confSum / confCount : 0;
    const ok = !allBlank && charCount >= 12 && avgConf >= 0.25;
    const previewText = combined.slice(0, 240);

    if (ok) {
      return {
        valid: true,
        method: "tesseract-ocr",
        charCount,
        confidence: avgConf,
        previewText,
      };
    }

    return {
      valid: false,
      method: "rejected",
      charCount,
      confidence: avgConf,
      previewText,
      error: allBlank
        ? "Trang PDF trống, không phát hiện nội dung chữ viết."
        : "Không nhận diện đủ chữ viết rõ ràng trong bản PDF scan.",
    };
  } catch {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "Không thể mở file PDF hoặc phân tích nội dung PDF.",
    };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function validateImageCrossPlatform(
  buffer: Buffer,
  ext: string
): Promise<EvidenceValidationResult> {
  let metrics: { isBlank: boolean; inkRatio: number; stdDev: number };
  try {
    metrics = await analyzeBlankAndInkFromImageBuffer(buffer);
  } catch {
    if (ext === ".heic") {
      return {
        valid: false,
        method: "rejected",
        charCount: 0,
        confidence: 0,
        previewText: "",
        error:
          "Ảnh định dạng .heic chưa được hỗ trợ trực tiếp trên Windows. Vui lòng chuyển sang .jpg hoặc .png.",
      };
    }
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "Không thể giải mã file ảnh. Ảnh có thể bị hỏng hoặc sai định dạng.",
    };
  }

  if (metrics.isBlank) {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "Ảnh trống hoặc chỉ có một màu nền, không có chữ viết / chữ viết tay.",
    };
  }

  const recognized = await runOfflineTesseractOcr(buffer);
  const { charCount, avgConfidence, text } = recognized;
  const previewText = text.slice(0, 240);
  const ok = charCount >= 12 && avgConfidence >= 0.25;

  if (ok) {
    return {
      valid: true,
      method: "tesseract-ocr",
      charCount,
      confidence: avgConfidence,
      previewText,
    };
  }

  return {
    valid: false,
    method: "rejected",
    charCount,
    confidence: avgConfidence,
    previewText,
    error:
      "Không nhận diện được chữ viết hoặc chữ viết tay đủ rõ (cần ít nhất vài dòng ghi chép rõ nét).",
  };
}

export async function validateEvidenceFile(options: {
  buffer: Buffer;
  originalName: string;
}): Promise<EvidenceValidationResult> {
  const { buffer, originalName } = options;

  if (!buffer || buffer.length === 0) {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "File rỗng (0 byte). Vui lòng tải lên bản ghi chép có nội dung chữ viết.",
    };
  }

  if (buffer.length > MAX_EVIDENCE_BYTES) {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "Dung lượng file vượt quá giới hạn 25 MB.",
    };
  }

  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error:
        "Định dạng file chưa được hỗ trợ. Chỉ chấp nhận ảnh viết tay (.jpg, .png, .webp, .heic) hoặc tài liệu chữ (.pdf, .docx, .txt, .md).",
    };
  }

  // Security Gate: Verify binary magic signature before parsing/OCR/AI
  const magic = verifyFileMagicBytes(buffer, ext);
  if (!magic.ok) {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: magic.reason || "Chữ ký file không khớp với định dạng mở rộng.",
    };
  }

  // Tier 0: Fast-Path text files
  if (ext === ".txt" || ext === ".md") {
    const decoded = buffer.toString("utf8");
    const charCount = countMeaningfulChars(decoded);
    if (charCount < 15) {
      return {
        valid: false,
        method: "rejected",
        charCount,
        confidence: 1,
        previewText: decoded.trim().slice(0, 120),
        error: `Nội dung chữ viết quá ngắn hoặc rỗng (${charCount} ký tự chữ/số, cần tối thiểu 15 ký tự ghi chép).`,
      };
    }

    const aiRes = await tryAiGatewayValidation({ buffer, ext, textPreview: decoded });
    if (aiRes) return aiRes;

    return {
      valid: true,
      method: "fast-path-text",
      charCount,
      confidence: 1,
      previewText: decoded.trim().replace(/\s+/g, " ").slice(0, 240),
    };
  }

  // Tier 0: Fast-Path DOCX
  if (ext === ".docx") {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value ?? "";
      const charCount = countMeaningfulChars(text);
      if (charCount < 15) {
        return {
          valid: false,
          method: "rejected",
          charCount,
          confidence: 1,
          previewText: text.trim().slice(0, 120),
          error: `File Word trống hoặc không đủ chữ viết (${charCount} ký tự, cần tối thiểu 15 ký tự).`,
        };
      }

      const aiRes = await tryAiGatewayValidation({ buffer, ext, textPreview: text });
      if (aiRes) return aiRes;

      return {
        valid: true,
        method: "fast-path-docx",
        charCount,
        confidence: 1,
        previewText: text.trim().replace(/\s+/g, " ").slice(0, 240),
      };
    } catch {
      return {
        valid: false,
        method: "rejected",
        charCount: 0,
        confidence: 0,
        previewText: "",
        error: "Không thể đọc nội dung file .docx. File có thể bị hỏng.",
      };
    }
  }

  // Tier 1: Always attempt Stateless AI Gateway first when configured, with automatic offline fallback
  const aiRes = await tryAiGatewayValidation({ buffer, ext });
  if (aiRes) {
    return aiRes;
  }

  // Tier 2 (Offline fallback on macOS): Apple Vision + PDFKit CLI
  if (shouldUseAppleVision()) {
    const ocrBin = getOcrBinaryPath();
    const tmpPath = path.join(os.tmpdir(), `cg-ocr-${crypto.randomUUID()}${ext}`);
    try {
      fs.writeFileSync(tmpPath, buffer);
      const { stdout } = await execFileAsync(ocrBin, [tmpPath], { timeout: 20000 });
      const ocr = JSON.parse(stdout.trim()) as SwiftOcrOutput;

      if (ocr.ok) {
        return {
          valid: true,
          method: ocr.method === "pdf-text-layer" ? "pdf-text-layer" : "apple-vision",
          charCount: ocr.charCount,
          confidence: ocr.avgConfidence,
          previewText: ocr.previewText,
        };
      }

      return {
        valid: false,
        method: "rejected",
        charCount: ocr.charCount,
        confidence: ocr.avgConfidence,
        previewText: ocr.previewText,
        error:
          ocr.reason ||
          "Không phát hiện chữ viết hoặc chữ viết tay rõ ràng trong tài liệu. Vui lòng chụp lại rõ nét hơn.",
      };
    } catch {
      return {
        valid: false,
        method: "rejected",
        charCount: 0,
        confidence: 0,
        previewText: "",
        error: "Không thể phân tích tài liệu ảnh/PDF. Vui lòng thử file khác.",
      };
    } finally {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
  }

  // Tier 2 (Offline fallback on Windows/Linux or forced JS): pdf-parse + tesseract.js
  try {
    if (ext === ".pdf") {
      return await validatePdfCrossPlatform(buffer);
    }
    return await validateImageCrossPlatform(buffer, ext);
  } catch {
    return {
      valid: false,
      method: "rejected",
      charCount: 0,
      confidence: 0,
      previewText: "",
      error: "Không thể phân tích tài liệu ảnh/PDF. Vui lòng thử file khác.",
    };
  }
}
