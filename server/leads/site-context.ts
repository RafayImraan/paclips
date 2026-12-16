import { env } from "@/lib/env";
import { pinnedHttpsRequest, resolvePublicAddress } from "@/server/security/public-network";

export type SiteContext = { title?: string; description?: string };

function decodeHtml(value: string) {
  return value.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&#(\d+);/g, (_, number: string) => String.fromCodePoint(Number(number))).replace(/&#x([0-9a-f]+);/gi, (_, number: string) => String.fromCodePoint(parseInt(number, 16)));
}

function htmlText(html: string): SiteContext {
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  let description: string | undefined;
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const name = tag.match(/\bname\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
    const property = tag.match(/\bproperty\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
    if (name === "description" || property === "og:description") {
      description = tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i)?.[2];
      if (description) break;
    }
  }
  const clean = (value?: string) => value ? decodeHtml(value.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 240) : undefined;
  return { title: clean(title), description: clean(description) };
}

export async function fetchPublicSiteContext(rawUrl?: string): Promise<SiteContext> {
  if (!rawUrl) return {};
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") return {};
    if (env.LEAD_SITE_CONTEXT_PROVIDER === "mock") {
      return { title: `${url.hostname} sample site`, description: `Fictional mock website context for ${url.hostname}; no external request was made.` };
    }
    const address = await resolvePublicAddress(url.hostname);
    const response = await pinnedHttpsRequest(url, {
      address,
      method: "GET",
      timeoutMs: 3500,
      maxResponseBytes: 32_000,
      headers: { "user-agent": "PACLIPS-LeadContext/1.0", accept: "text/html" },
    });
    if (response.status < 200 || response.status >= 300 || !String(response.headers["content-type"] ?? "").toLowerCase().includes("text/html")) return {};
    return htmlText(response.body.toString("utf8"));
  } catch {
    return {};
  }
}
