import { afterEach, beforeAll, describe, it, expect } from "vitest";
import { createCanvas } from "@napi-rs/canvas";
import { validateEvidenceFile } from "@/lib/evidence-validator";

function buildMinimalPdfBuffer(text: string): Buffer {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const streamContent = `BT\n/F1 18 Tf\n50 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function renderStudyNotePng(text?: string): Buffer {
  const canvas = createCanvas(960, 340);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 960, 340);

  if (text) {
    ctx.fillStyle = "#111111";
    ctx.font = "bold 30px sans-serif";
    const lines = text.split("\n");
    lines.forEach((line, idx) => {
      ctx.fillText(line, 40, 90 + idx * 54);
    });
  }

  return canvas.toBuffer("image/png");
}

describe("evidence-validator", () => {
  let blankPng: Buffer;
  let textPng: Buffer;
  let studyPdf: Buffer;

  beforeAll(() => {
    blankPng = renderStudyNotePng();
    textPng = renderStudyNotePng(
      "Toán cao cấp - Bài tập Đạo hàm và Tích phân\nf(x) = x^2 + 3x + 5\nf'(x) = 2x + 3"
    );
    studyPdf = buildMinimalPdfBuffer(
      "Calculus Study Notes: Derivatives, Integrals, and Differential Equations"
    );
  });

  afterEach(() => {
    delete process.env.CLOUD_GARDEN_FORCE_JS_OCR;
    delete process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY;
  });

  it("rejects 0-byte and whitespace-only text files immediately", async () => {
    process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY = "1";
    const emptyRes = await validateEvidenceFile({
      buffer: Buffer.alloc(0),
      originalName: "empty.txt",
    });
    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.error).toContain("rỗng");

    const wsRes = await validateEvidenceFile({
      buffer: Buffer.from("   \n\t   "),
      originalName: "spaces.txt",
    });
    expect(wsRes.valid).toBe(false);
  });

  it("accepts real Vietnamese text notes via fast-path", async () => {
    process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY = "1";
    const res = await validateEvidenceFile({
      buffer: Buffer.from("Ghi chép môn Giải tích 1: Đạo hàm cấp cao và khai triển Taylor."),
      originalName: "giai-tich.txt",
    });
    expect(res.valid).toBe(true);
    expect(res.method).toBe("fast-path-text");
    expect(res.charCount).toBeGreaterThanOrEqual(15);
  });

  if (process.platform === "darwin") {
    it("rejects blank PNG and accepts text PNG via Apple Vision on macOS", async () => {
      process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY = "1";
      const blankRes = await validateEvidenceFile({
        buffer: blankPng,
        originalName: "blank-page.png",
      });
      expect(blankRes.valid).toBe(false);

      const textRes = await validateEvidenceFile({
        buffer: textPng,
        originalName: "handwritten-note.png",
      });
      expect(textRes.valid).toBe(true);
      expect(textRes.method).toBe("apple-vision");
      expect(textRes.charCount).toBeGreaterThanOrEqual(12);
    });
  }

  it("rejects blank PNG, accepts text PNG via offline Tesseract, and accepts PDF text layer", async () => {
    process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY = "1";
    process.env.CLOUD_GARDEN_FORCE_JS_OCR = "1";

    const blankRes = await validateEvidenceFile({
      buffer: blankPng,
      originalName: "blank-page.png",
    });
    expect(blankRes.valid).toBe(false);

    const textRes = await validateEvidenceFile({
      buffer: textPng,
      originalName: "handwritten-note.png",
    });
    expect(textRes.valid).toBe(true);
    expect(textRes.method).toBe("tesseract-ocr");
    expect(textRes.charCount).toBeGreaterThanOrEqual(12);

    const pdfRes = await validateEvidenceFile({
      buffer: studyPdf,
      originalName: "calculus-notes.pdf",
    });
    expect(pdfRes.valid).toBe(true);
    expect(pdfRes.method).toBe("pdf-text-layer");
    expect(pdfRes.charCount).toBeGreaterThanOrEqual(15);
  }, 30000);
});
