import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest, type RequestOptions } from "node:https";
import type { IncomingHttpHeaders, IncomingMessage } from "node:http";

export type PublicAddress = { address: string; family: 4 | 6 };

function ipv4Public(address: string) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || b === 0 || b === 2 && c === 0 || b === 88 && c === 99)) return false;
  if (a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

function ipv6Value(address: string): bigint | null {
  const normalized = address.toLowerCase().split("%", 1)[0];
  if (normalized.includes(".")) {
    const lastColon = normalized.lastIndexOf(":");
    const tail = normalized.slice(lastColon + 1);
    if (!ipv4Public(tail)) return null;
    const octets = tail.split(".").map(Number);
    const mapped = `${normalized.slice(0, lastColon)}:${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
    return ipv6Value(mapped);
  }
  if (isIP(normalized) !== 6) return null;
  const [left, right = ""] = normalized.split("::");
  const leftParts = left ? left.split(":") : [];
  const rightParts = right ? right.split(":") : [];
  const zeros = 8 - leftParts.length - rightParts.length;
  if (zeros < 0 || !normalized.includes("::") && zeros !== 0) return null;
  const parts = [...leftParts, ...Array(zeros).fill("0"), ...rightParts];
  if (parts.length !== 8) return null;
  return parts.reduce((value, part) => (value << BigInt(16)) | BigInt(parseInt(part || "0", 16)), BigInt(0));
}

export function isPublicAddress(address: string) {
  const family = isIP(address.split("%", 1)[0]);
  if (family === 4) return ipv4Public(address);
  if (family !== 6) return false;
  const value = ipv6Value(address);
  if (value === null) return false;
  // Only global-unicast 2000::/3 is eligible. Exclude transition/documentation ranges.
  if ((value >> BigInt(125)) !== BigInt(1)) return false;
  if ((value >> BigInt(96)) === BigInt("0x20010db8") || (value >> BigInt(105)) === (BigInt("0x20010000") >> BigInt(9))) return false;
  if ((value >> BigInt(112)) === BigInt("0x2002") || (value >> BigInt(108)) === BigInt("0x3fff0")) return false;
  return true;
}

export async function resolvePublicAddress(hostname: string, resolver = dnsLookup): Promise<PublicAddress> {
  const literalFamily = isIP(hostname);
  const answers = literalFamily
    ? [{ address: hostname, family: literalFamily }]
    : await resolver(hostname, { all: true, verbatim: true });
  if (!answers.length || answers.some((answer) => !isPublicAddress(answer.address))) {
    throw new Error("Host resolves to a non-public network address.");
  }
  const first = answers[0];
  return { address: first.address, family: first.family as 4 | 6 };
}

type PinnedRequestOptions = {
  address: PublicAddress;
  method: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
  maxResponseBytes: number;
};

export type PinnedResponse = { status: number; headers: IncomingHttpHeaders; body: Buffer };

export async function pinnedHttpsRequest(url: URL, options: PinnedRequestOptions): Promise<PinnedResponse> {
  if (url.protocol !== "https:" || url.port && url.port !== "443" || url.username || url.password) {
    throw new Error("Only public HTTPS on the default port is allowed.");
  }
  if (!isPublicAddress(options.address.address)) throw new Error("Pinned destination is not public.");

  const lookup: NonNullable<RequestOptions["lookup"]> = (_hostname, lookupOptions, callback) => {
    if (typeof lookupOptions === "object" && lookupOptions.all) {
      callback(null, [{ address: options.address.address, family: options.address.family }]);
    } else {
      callback(null, options.address.address, options.address.family);
    }
  };
  const requestOptions: RequestOptions = {
    protocol: "https:",
    hostname: url.hostname,
    port: 443,
    path: `${url.pathname}${url.search}`,
    method: options.method,
    headers: options.headers,
    lookup,
    servername: url.hostname,
    rejectUnauthorized: true,
    timeout: options.timeoutMs,
  };

  return new Promise((resolve, reject) => {
    let settled = false;
    let size = 0;
    const chunks: Buffer[] = [];
    const finishError = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const req = httpsRequest(requestOptions, (response: IncomingMessage) => {
      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > options.maxResponseBytes) {
          req.destroy(new Error("Response exceeded the configured size limit."));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => {
        if (settled) return;
        settled = true;
        resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks) });
      });
      response.on("error", finishError);
    });
    req.on("timeout", () => req.destroy(new Error("Request timed out.")));
    req.on("error", finishError);
    if (options.body) req.write(options.body);
    req.end();
  });
}
