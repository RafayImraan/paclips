import { timingSafeEqual } from "node:crypto";

/**
 * Constant-time string comparison to prevent timing side-channels on tokens/secrets.
 */
export function constantTimeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Reads and parses a JSON request body with a strict streaming byte cap
 * to prevent memory-exhaustion DoS on public endpoints.
 */
export async function readBoundedJson(
  request: Request,
  maxBytes = 32_768,
): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string }> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413, error: "Request payload is too large." };
  }
  if (!request.body) {
    return { ok: false, status: 400, error: "Invalid request body." };
  }
  try {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: "Request payload is too large." };
      }
      chunks.push(value);
    }
    const text = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON payload." };
  }
}

/**
 * Verifies actual binary magic bytes for uploaded draft video files so attackers
 * cannot spoof HTML, SVG, or executable payloads with a video Content-Type header.
 */
export function matchesVideoMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.byteLength < 12) return false;

  // ISO Base Media File Format (MP4 / QuickTime MOV): bytes 4..7 == "ftyp" (or "moov"/"mdat"/"wide"/"free" for older MOV)
  if (mimeType === "video/mp4" || mimeType === "video/quicktime") {
    const box = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    if (box === "ftyp") return true;
    if (mimeType === "video/quicktime" && (box === "moov" || box === "wide" || box === "free" || box === "mdat")) {
      return true;
    }
    return false;
  }

  // EBML container header (WebM / Matroska MKV): 0x1A 0x45 0xDF 0xA3
  if (mimeType === "video/webm" || mimeType === "video/x-matroska") {
    return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  }

  return false;
}

/**
 * Prevents open-redirect attacks by allowing only relative same-origin paths.
 */
export function sanitizeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    /[\r\n\t\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
