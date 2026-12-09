import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AI_GATEWAY_LIMITS, getDefaultAiGatewayService } from "@/lib/ai-gateway";
import { SECURITY_HEADERS, extractClientKey } from "@/lib/security";

export const runtime = "nodejs";

async function readBoundedBytes(req: Request, maxBytes: number): Promise<{ exceeded: boolean; bytes: Uint8Array }> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { exceeded: true, bytes: new Uint8Array(0) };
    }
  }

  if (!req.body) {
    return { exceeded: false, bytes: new Uint8Array(0) };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { exceeded: true, bytes: new Uint8Array(0) };
      }
      chunks.push(value);
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { exceeded: false, bytes: merged };
}

async function handle(req: Request) {
  const requestId = randomUUID();
  const bodyCheck = await readBoundedBytes(req, AI_GATEWAY_LIMITS.maxBodyBytes);
  if (bodyCheck.exceeded) {
    return NextResponse.json(
      { code: "AI_BODY_LIMIT", retryable: false, requestId },
      { status: 413, headers: SECURITY_HEADERS }
    );
  }

  const gateway = getDefaultAiGatewayService();
  const result = await gateway.handleHttpRequest({
    method: req.method,
    contentType: req.headers.get("content-type") ?? "",
    origin: req.headers.get("origin"),
    rawBodyBytes: bodyCheck.bytes,
    clientKey: extractClientKey(req.headers),
    requestId,
  });

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      ...SECURITY_HEADERS,
      ...(result.headers ?? {}),
    },
  });
}

export async function POST(req: Request) {
  return handle(req);
}

export async function GET(req: Request) {
  return handle(req);
}
