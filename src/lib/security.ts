export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

export function verifyFileMagicBytes(
  buffer: Buffer,
  ext: string
): { ok: boolean; reason?: string } {
  if (!buffer || buffer.length === 0) {
    return { ok: false, reason: "File rỗng (0 byte)." };
  }

  const lower = ext.toLowerCase();
  if (lower === ".png") {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buffer.length < 8 || !sig.every((b, i) => buffer[i] === b)) {
      return { ok: false, reason: "Chữ ký nhị phân file PNG không hợp lệ (nghi giả mạo định dạng)." };
    }
    return { ok: true };
  }

  if (lower === ".jpg" || lower === ".jpeg") {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, reason: "Chữ ký nhị phân file JPEG không hợp lệ." };
    }
    return { ok: true };
  }

  if (lower === ".webp") {
    const riff = buffer.subarray(0, 4).toString("ascii") === "RIFF";
    const webp = buffer.subarray(8, 12).toString("ascii") === "WEBP";
    if (buffer.length < 12 || !riff || !webp) {
      return { ok: false, reason: "Chữ ký nhị phân file WebP không hợp lệ." };
    }
    return { ok: true };
  }

  if (lower === ".heic") {
    const ftyp = buffer.subarray(4, 8).toString("ascii") === "ftyp";
    if (buffer.length < 12 || !ftyp) {
      return { ok: false, reason: "Chữ ký nhị phân file HEIC không hợp lệ." };
    }
    return { ok: true };
  }

  if (lower === ".pdf") {
    const head = buffer.subarray(0, 16).toString("latin1");
    if (!head.includes("%PDF-")) {
      return { ok: false, reason: "File không có header %PDF- hợp lệ." };
    }
    return { ok: true };
  }

  if (lower === ".docx") {
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      ((buffer[2] === 0x03 && buffer[3] === 0x04) || (buffer[2] === 0x05 && buffer[3] === 0x06));
    if (!isZip) {
      return { ok: false, reason: "File .docx không đúng cấu trúc ZIP/OOXML hợp lệ." };
    }
    return { ok: true };
  }

  if (lower === ".txt" || lower === ".md") {
    if (buffer.includes(0x00)) {
      return { ok: false, reason: "File văn bản chứa dữ liệu nhị phân không hợp lệ." };
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      return { ok: true };
    } catch {
      return { ok: false, reason: "File văn bản không phải mã hóa UTF-8 hợp lệ." };
    }
  }

  return { ok: false, reason: "Định dạng file không được phép." };
}

export class SlidingWindowRateLimiter {
  private readonly perMinute: number;
  private readonly perDay: number;
  private readonly maxClients: number;
  private readonly now: () => number;
  private readonly minuteWindow = new Map<string, number[]>();
  private readonly dayWindow = new Map<string, number[]>();

  constructor(options: {
    perMinute: number;
    perDay: number;
    maxClients?: number;
    now?: () => number;
  }) {
    this.perMinute = options.perMinute;
    this.perDay = options.perDay;
    this.maxClients = options.maxClients ?? 2048;
    this.now = options.now ?? (() => Date.now());
  }

  private pruneWindow(map: Map<string, number[]>, cutoffMs: number): void {
    for (const [key, events] of map) {
      if ((events.at(-1) ?? -Infinity) > cutoffMs) break;
      map.delete(key);
    }
    while (map.size > this.maxClients) {
      const oldestKey = map.keys().next().value;
      if (!oldestKey) break;
      map.delete(oldestKey);
    }
  }

  check(clientKey: string): { allowed: true } | { allowed: false; retryAfterSec: number } {
    const key = clientKey || "anonymous";
    const nowMs = this.now();
    this.pruneWindow(this.minuteWindow, nowMs - 60_000);
    this.pruneWindow(this.dayWindow, nowMs - 86_400_000);

    const minEvents = (this.minuteWindow.get(key) ?? []).filter((ts) => nowMs - ts < 60_000);
    if (minEvents.length >= this.perMinute) {
      const oldest = minEvents[0] ?? nowMs;
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((60_000 - (nowMs - oldest)) / 1000)),
      };
    }

    const dayEvents = (this.dayWindow.get(key) ?? []).filter((ts) => nowMs - ts < 86_400_000);
    if (dayEvents.length >= this.perDay) {
      return { allowed: false, retryAfterSec: 3600 };
    }

    minEvents.push(nowMs);
    dayEvents.push(nowMs);
    this.minuteWindow.delete(key);
    this.dayWindow.delete(key);
    this.minuteWindow.set(key, minEvents);
    this.dayWindow.set(key, dayEvents);
    return { allowed: true };
  }
}

export class ConcurrencyLimiter {
  private active = 0;
  private readonly maxConcurrent: number;

  constructor(maxConcurrent = 4) {
    this.maxConcurrent = maxConcurrent;
  }

  tryAcquire(): boolean {
    if (this.active >= this.maxConcurrent) {
      return false;
    }
    this.active += 1;
    return true;
  }

  release(): void {
    if (this.active > 0) {
      this.active -= 1;
    }
  }
}

export function isAllowedOrigin(
  origin: string | null | undefined,
  allowedOrigins: Set<string> = new Set()
): boolean {
  if (!origin || origin.trim() === "" || origin === "null") {
    return true;
  }
  const trimmed = origin.trim();
  if (allowedOrigins.has(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]")
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function extractClientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  const host = headers.get("host")?.trim();
  return host ? `local:${host.slice(0, 64)}` : "local";
}
