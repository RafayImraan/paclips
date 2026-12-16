import { env } from "@/lib/env";

export type ViewResult = { supported: true; views: number; source: "YOUTUBE_DATA_API" | "APIFY"; publishedAt?: string } | { supported: false; reason: string };

export interface ViewProvider {
  getViews(url: string, platform: string): Promise<ViewResult>;
}

function youtubeVideoId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtube-nocookie.com") return null;
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const match = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

class ManualViewProvider implements ViewProvider {
  async getViews(): Promise<ViewResult> {
    return { supported: false, reason: "No authorized automatic provider is configured for this platform." };
  }
}

class YouTubeDataProvider implements ViewProvider {
  async getViews(url: string, platform: string): Promise<ViewResult> {
    if (platform !== "YOUTUBE") return { supported: false, reason: "Only YouTube is available from the configured provider." };
    const id = youtubeVideoId(url);
    if (!id || !env.YOUTUBE_DATA_API_KEY) return { supported: false, reason: "A valid public YouTube URL and API key are required." };
    const endpoint = new URL("https://youtube.googleapis.com/youtube/v3/videos");
    endpoint.searchParams.set("part", "statistics,snippet");
    endpoint.searchParams.set("id", id);
    endpoint.searchParams.set("key", env.YOUTUBE_DATA_API_KEY);
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!response.ok) throw new Error(`YouTube Data API returned HTTP ${response.status}.`);
    const payload = await response.json() as { items?: Array<{ statistics?: { viewCount?: string }; snippet?: { publishedAt?: string } }> };
    const rawCount = payload.items?.[0]?.statistics?.viewCount;
    const views = rawCount ? Number(rawCount) : NaN;
    if (!Number.isSafeInteger(views) || views < 0 || views > 2_000_000_000) throw new Error("YouTube Data API response did not contain a view count within the supported database range.");
    return { supported: true, views, source: "YOUTUBE_DATA_API", publishedAt: payload.items?.[0]?.snippet?.publishedAt };
  }
}

function getPath(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, part) => current && typeof current === "object" ? (current as Record<string, unknown>)[part] : undefined, value);
}

export class ApifyViewProvider implements ViewProvider {
  async getViews(url: string, platform: string): Promise<ViewResult> {
    if (platform !== "TIKTOK" && platform !== "INSTAGRAM") return { supported: false, reason: "The configured Apify actor is reserved for TikTok and Instagram." };
    const actorId = env.APIFY_ACTOR_ID;
    const token = env.APIFY_API_TOKEN;
    if (!actorId || !token) return { supported: false, reason: "Apify actor credentials are not configured." };
    if (!/^[A-Za-z0-9~._-]{1,160}$/.test(actorId)) throw new Error("Apify actor ID is invalid.");
    const endpoint = new URL(`https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items`);
    endpoint.searchParams.set("timeout", String(env.APIFY_TIMEOUT_SECONDS));
    endpoint.searchParams.set("maxItems", "1");
    endpoint.searchParams.set("maxTotalChargeUsd", String(env.APIFY_MAX_TOTAL_CHARGE_USD));
    const input = { [env.APIFY_URL_FIELD]: [url], maxItems: 1 };
    let response: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        response = await fetch(endpoint, { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(env.APIFY_TIMEOUT_SECONDS * 1000), headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(input) });
      } catch {
        // Unknown network outcomes are not retried: the actor could already be running and billing.
        throw new Error("Apify view request timed out or failed before a response.");
      }
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await response.body?.cancel().catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      break;
    }
    if (!response?.ok) throw new Error(`Apify view provider returned HTTP ${response?.status ?? "no response"}.`);
    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > 32_000) throw new Error("Apify actor response exceeded the configured size limit.");
    const rawResponse = await response.text();
    if (Buffer.byteLength(rawResponse, "utf8") > 32_000) throw new Error("Apify actor response exceeded the configured size limit.");
    let payload: unknown;
    try { payload = JSON.parse(rawResponse); } catch { throw new Error("Apify actor returned invalid JSON."); }
    if (!Array.isArray(payload) || payload.length === 0) throw new Error("Apify actor returned no dataset result for the post.");
    const rawViews = getPath(payload[0], env.APIFY_VIEWS_FIELD);
    const views = typeof rawViews === "string" && /^\d+$/.test(rawViews) ? Number(rawViews) : rawViews;
    if (typeof views !== "number" || !Number.isSafeInteger(views) || views < 0 || views > 2_000_000_000) throw new Error("Apify actor result did not include a valid configured view-count field.");
    const publishedAt = env.APIFY_PUBLISHED_AT_FIELD ? getPath(payload[0], env.APIFY_PUBLISHED_AT_FIELD) : undefined;
    return { supported: true, views, source: "APIFY", ...(typeof publishedAt === "string" ? { publishedAt } : {}) };
  }
}

export class FakeViewProvider implements ViewProvider {
  constructor(private readonly values: Map<string, number>) {}
  async getViews(url: string, platform: string): Promise<ViewResult> {
    const value = this.values.get(`${platform}:${url}`);
    return value === undefined ? { supported: false, reason: "No fake view value was configured." } : { supported: true, views: value, source: "APIFY" };
  }
}

export const viewProvider: ViewProvider = env.VIEW_PROVIDER === "youtube" ? new YouTubeDataProvider() : env.VIEW_PROVIDER === "apify" ? new ApifyViewProvider() : new ManualViewProvider();
