import crypto from "node:crypto";
import http from "node:http";
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  AI_GATEWAY_LIMITS,
  AiEvidenceGatewayService,
  createGeminiEvidenceProvider,
} from "@/lib/ai-gateway";
import { verifyFileMagicBytes } from "@/lib/security";
import { validateEvidenceFile } from "@/lib/evidence-validator";

describe("ai-gateway & security defenses", () => {
  afterEach(() => {
    delete process.env.CLOUD_GARDEN_AI_GATEWAY_URL;
    delete process.env.CLOUD_GARDEN_DISABLE_AI_GATEWAY;
    delete process.env.CLOUD_GARDEN_FORCE_JS_OCR;
  });

  function makeValidTextBody(text = "Ghi chép Toán Cao Cấp: Tích phân từng phần và chuỗi Fourier.") {
    const sha256 = crypto.createHash("sha256").update(text).digest("hex");
    return Buffer.from(
      JSON.stringify({
        version: 1,
        kind: "text",
        mimeType: "text/plain",
        sha256,
        textExcerpt: text,
      }),
      "utf8"
    );
  }

  it("enforces 405, 415, 403 origin, 413 body limit, and 400 strict schema before provider calls", async () => {
    const evaluateMock = vi.fn().mockResolvedValue({
      hasStudyContent: true,
      confidence: 0.95,
      reasonCode: "VALID_NOTES",
    });
    const service = new AiEvidenceGatewayService({
      allowedOrigins: ["http://127.0.0.1:4319"],
      provider: { name: "mock", evaluate: evaluateMock },
    });

    const validBody = makeValidTextBody();

    const r405 = await service.handleHttpRequest({
      method: "GET",
      contentType: "application/json",
      origin: "http://127.0.0.1:4319",
      rawBodyBytes: validBody,
      clientKey: "c1",
    });
    expect(r405.status).toBe(405);

    const r415 = await service.handleHttpRequest({
      method: "POST",
      contentType: "text/plain",
      origin: "http://127.0.0.1:4319",
      rawBodyBytes: validBody,
      clientKey: "c1",
    });
    expect(r415.status).toBe(415);

    const r403 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: "https://attacker.example.com",
      rawBodyBytes: validBody,
      clientKey: "c1",
    });
    expect(r403.status).toBe(403);

    const huge = new Uint8Array(AI_GATEWAY_LIMITS.maxBodyBytes + 10);
    const r413 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: "http://127.0.0.1:4319",
      rawBodyBytes: huge,
      clientKey: "c1",
    });
    expect(r413.status).toBe(413);

    const r400 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: "http://127.0.0.1:4319",
      rawBodyBytes: Buffer.from(JSON.stringify({ version: 1, extraEvilField: true }), "utf8"),
      clientKey: "c1",
    });
    expect(r400.status).toBe(400);
    expect(evaluateMock).not.toHaveBeenCalled();
  });

  it("enforces 429 rate limiting and 24h SHA-256 digest cache with 0 extra provider calls", async () => {
    const evaluateMock = vi.fn().mockResolvedValue({
      hasStudyContent: true,
      confidence: 0.92,
      reasonCode: "VALID_NOTES",
    });
    const service = new AiEvidenceGatewayService({
      perMinuteLimit: 2,
      perDayLimit: 10,
      provider: { name: "mock", evaluate: evaluateMock },
    });

    const body1 = makeValidTextBody("Note 1: Matrix eigenvalues and eigenvectors");
    const r1 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: null,
      rawBodyBytes: body1,
      clientKey: "client-a",
    });
    expect(r1.status).toBe(200);
    expect(r1.body.cached).toBe(false);
    expect(evaluateMock).toHaveBeenCalledTimes(1);

    // Exact same digest hits cache without consuming rate limit or calling provider
    const r1Cached = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: null,
      rawBodyBytes: body1,
      clientKey: "client-a",
    });
    expect(r1Cached.status).toBe(200);
    expect(r1Cached.body.cached).toBe(true);
    expect(evaluateMock).toHaveBeenCalledTimes(1);

    // Second unique request allowed
    const r2 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: null,
      rawBodyBytes: makeValidTextBody("Note 2: Operating Systems paging and virtual memory"),
      clientKey: "client-a",
    });
    expect(r2.status).toBe(200);
    expect(evaluateMock).toHaveBeenCalledTimes(2);

    // Third unique request within minute triggers 429
    const r3 = await service.handleHttpRequest({
      method: "POST",
      contentType: "application/json",
      origin: null,
      rawBodyBytes: makeValidTextBody("Note 3: TCP congestion control"),
      clientKey: "client-a",
    });
    expect(r3.status).toBe(429);
    expect(r3.headers?.["Retry-After"]).toBeDefined();
    expect(evaluateMock).toHaveBeenCalledTimes(2);
  });

  it("sends API key strictly in x-goog-api-key header and never in URL", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    const fakeKey = "test-server-secret-token-never-in-url";

    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      hasStudyContent: true,
                      confidence: 0.98,
                      reasonCode: "VALID_FORMULAS",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const provider = createGeminiEvidenceProvider(fakeKey, mockFetch as unknown as typeof fetch);
    expect(provider).toBeDefined();

    const controller = new AbortController();
    const out = await provider!.evaluate(
      {
        version: 1,
        kind: "text",
        mimeType: "text/plain",
        sha256: "a".repeat(64),
        textExcerpt: "f(x) = x^2 + 2x + 1",
      },
      controller.signal
    );

    expect(out.hasStudyContent).toBe(true);
    expect(out.reasonCode).toBe("VALID_FORMULAS");
    expect(capturedUrl.includes("key=")).toBe(false);
    expect(capturedUrl.includes(fakeKey)).toBe(false);
    expect(capturedHeaders["x-goog-api-key"]).toBe(fakeKey);
  });

  it("blocks disguised/spoofed files via magic bytes and falls back cleanly when AI Gateway is down", async () => {
    const spoofedPng = Buffer.from("<script>alert('xss')</script>", "utf8");
    expect(verifyFileMagicBytes(spoofedPng, ".png").ok).toBe(false);

    const exeAsPdf = Buffer.from("MZ\x90\x00\x03\x00\x00\x00", "latin1");
    expect(verifyFileMagicBytes(exeAsPdf, ".pdf").ok).toBe(false);

    const rejectedSpoof = await validateEvidenceFile({
      buffer: spoofedPng,
      originalName: "fake-note.png",
    });
    expect(rejectedSpoof.valid).toBe(false);
    expect(rejectedSpoof.error).toContain("PNG");

    // Start local mock external gateway server that approves a text note, then stops for fallback test
    const gwServer = http.createServer((req, res) => {
      if (req.url === "/api/ai/validate" && req.method === "POST") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: true,
            hasStudyContent: true,
            confidence: 0.96,
            reasonCode: "VALID_NOTES",
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => gwServer.listen(0, "127.0.0.1", resolve));
    const addr = gwServer.address() as { port: number };
    process.env.CLOUD_GARDEN_AI_GATEWAY_URL = `http://127.0.0.1:${addr.port}`;

    const viaGateway = await validateEvidenceFile({
      buffer: Buffer.from("Ghi chép môn Hệ Điều Hành: Lập lịch CPU Round-Robin và Semaphore."),
      originalName: "os-notes.txt",
    });
    expect(viaGateway.valid).toBe(true);
    expect(viaGateway.method).toBe("ai-gateway");

    // Shut down gateway -> must automatically fall back to local fast-path offline without failing user
    await new Promise<void>((resolve) => gwServer.close(() => resolve()));
    const offlineFallback = await validateEvidenceFile({
      buffer: Buffer.from("Ghi chép môn Hệ Điều Hành: Lập lịch CPU Round-Robin và Semaphore."),
      originalName: "os-notes.txt",
    });
    expect(offlineFallback.valid).toBe(true);
    expect(offlineFallback.method).toBe("fast-path-text");
  });
});
