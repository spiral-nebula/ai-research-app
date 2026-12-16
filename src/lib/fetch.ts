import type { FeedResult, Item, SourceStatus } from "./types";
import type { Source } from "./sources";
import { ARXIV_CATEGORIES, HN_QUERY } from "./sources";
import { parseFeedXml } from "./parse";
import { parseHf } from "./parse";
import { parseHn } from "./parse";
import { parseRssJson } from "./parse";

const RSS2JSON = "https://api.rss2json.com/v1/api.json?rss_url=";
const ALLORIGINS = "https://api.allorigins.win/raw?url=";

// Direct is only a fallback for RSS now: most feeds block browser CORS, while
// rss2json responded for every configured feed in well under a second.
const DIRECT_TIMEOUT_MS = 3000;
const PROXY_TIMEOUT_MS = 10000;
const FALLBACK_TIMEOUT_MS = 6000;
const FEED_COUNT = 50;

async function readWithTimeout(url: string, ms: number, asJson: boolean): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return asJson ? await res.json() : await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch a JSON API, falling back to a CORS proxy only when direct fails. */
export async function fetchJsonFast(url: string, ms = DIRECT_TIMEOUT_MS): Promise<unknown> {
  try {
    return await readWithTimeout(url, ms, true);
  } catch {
    return await readWithTimeout(`${ALLORIGINS}${encodeURIComponent(url)}`, FALLBACK_TIMEOUT_MS, true);
  }
}

/**
 * Fetch an RSS feed through the fast RSS-to-JSON service first. Direct XML and
 * AllOrigins are kept as fallbacks, but are rarely needed.
 */
export async function fetchRssItems(source: Source): Promise<Item[]> {
  if (!source.url) return [];

  const proxyUrl = `${RSS2JSON}${encodeURIComponent(source.url)}&count=${FEED_COUNT}`;
  try {
    const payload = await readWithTimeout(proxyUrl, PROXY_TIMEOUT_MS, true);
    return parseRssJson(payload, source);
  } catch {
    // The JSON service can rate-limit a feed; try the original URL directly.
  }

  try {
    const xml = await readWithTimeout(source.url, DIRECT_TIMEOUT_MS, false);
    return parseFeedXml(xml as string, source);
  } catch {
    const xml = await readWithTimeout(
      `${ALLORIGINS}${encodeURIComponent(source.url)}`,
      FALLBACK_TIMEOUT_MS,
      false
    );
    return parseFeedXml(xml as string, source);
  }
}

export async function fetchSource(source: Source): Promise<{ items: Item[]; status: SourceStatus }> {
  const status: SourceStatus = { id: source.id, name: source.name, ok: false, count: 0 };
  try {
    let items: Item[] = [];

    if (source.kind === "rss" && source.url) {
      items = await fetchRssItems(source);
    } else if (source.kind === "hn") {
      const payload = await fetchJsonFast(
        `https://hn.algolia.com/api/v1/search_by_date?tags=story&query=${encodeURIComponent(HN_QUERY)}&hitsPerPage=100&page=0`
      );
      items = parseHn(payload, source);
    } else if (source.kind === "arxiv") {
      const results = await Promise.allSettled(
        ARXIV_CATEGORIES.map((category) =>
          fetchRssItems({ ...source, url: `https://rss.arxiv.org/rss/${category}` })
        )
      );
      for (const result of results) {
        if (result.status === "fulfilled") items.push(...result.value);
      }
    } else if (source.kind === "hf") {
      const payload = await fetchJsonFast("https://huggingface.co/api/papers?limit=20");
      items = parseHf(payload, source);
    }

    status.ok = true;
    status.count = items.length;
    return { items, status };
  } catch (err) {
    status.error = err instanceof Error ? err.message : String(err);
    return { items: [], status };
  }
}

export async function fetchAllSources(sources: Source[]): Promise<FeedResult> {
  const results = await Promise.allSettled(sources.map((s) => fetchSource(s)));
  const items: Item[] = [];
  const statuses: SourceStatus[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    if (result.status === "fulfilled") {
      items.push(...result.value.items);
      statuses.push(result.value.status);
    } else {
      statuses.push({
        id: sources[i].id,
        name: sources[i].name,
        ok: false,
        count: 0,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  }

  return { items, statuses };
}
