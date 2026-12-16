import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SOURCES, ARXIV_CATEGORIES, HN_QUERY } from "../src/lib/sources";
import { fetchJsonFast, fetchRssItems } from "../src/lib/fetch";
import { parseHn } from "../src/lib/parse";
import { parseHf } from "../src/lib/parse";
import type { Item } from "../src/lib/types";
import type { Source } from "../src/lib/sources";
import { ARCHIVE_MAX, TWO_YEARS_MS } from "../src/lib/types";

// Drop any HN-style comment items ("Author on Story Title") or items from the
// removed hn-comments / hn-market-comments sources, even if they came from
// cached data built before this cleanup.
const COMMENT_TITLE_RE = /^.{1,40} on .+/;
const COMMENT_SOURCE_IDS = new Set(["hn-comments", "hn-market-comments"]);

function stripComments(items: Item[]): Item[] {
  return items.filter((item) => {
    if (COMMENT_SOURCE_IDS.has(item.sourceId)) return false;
    if (COMMENT_TITLE_RE.test(item.title.trim())) return false;
    return true;
  });
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const archivePath = path.join(dataDir, "archive.json");
async function fetchRss(source: Source): Promise<Item[]> {
  return fetchRssItems(source);
}

async function fetchArxivCategory(category: string, source: Source): Promise<Item[]> {
  const url = `https://rss.arxiv.org/rss/${category}`;
  try {
    return await fetchRssItems({ ...source, url });
  } catch (err) {
    console.error(`arXiv ${category} failed:`, err);
    return [];
  }
}

async function fetchHnPages(maxItems: number): Promise<Item[]> {
  const source = SOURCES.find((s) => s.id === "hacker-news")!;
  const allItems: Item[] = [];
  let offset = 0;
  const hitsPerPage = 100;

  while (allItems.length < maxItems) {
    const url = `https://hn.algolia.com/api/v1/search_by_date?tags=story&query=${encodeURIComponent(HN_QUERY)}&hitsPerPage=${hitsPerPage}&page=${offset}`;
    try {
      const payload = await fetchJsonFast(url);
      const items = parseHn(payload, source);
      if (items.length === 0) break;
      allItems.push(...items);

      const oldest = items[items.length - 1];
      const oldestTime = Date.parse(oldest.publishedAt);
      const cutoff = Date.now() - TWO_YEARS_MS;
      if (!Number.isNaN(oldestTime) && oldestTime < cutoff) break;

      offset += 1;
    } catch (err) {
      console.error(`HN page ${offset} failed:`, err);
      break;
    }
  }

  return allItems.slice(0, maxItems);
}

async function fetchHfPapers(maxItems: number): Promise<Item[]> {
  const source = SOURCES.find((s) => s.id === "hf-papers")!;
  try {
    const payload = await fetchJsonFast("https://huggingface.co/api/papers?limit=100");
    const items = parseHf(payload, source);
    return items.slice(0, maxItems);
  } catch (err) {
    console.error(`HF papers failed:`, err);
    return [];
  }
}

function loadArchive(): { items: Item[]; generatedAt: string | null } {
  if (!existsSync(archivePath)) {
    return { items: [], generatedAt: null };
  }
  try {
    const raw = readFileSync(archivePath, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      generatedAt: parsed.generatedAt ?? null,
    };
  } catch {
    return { items: [], generatedAt: null };
  }
}

async function main() {
  console.log("Starting ingest...");
  const { items: existing } = loadArchive();
  const existingById = new Map<string, Item>();
  for (const item of existing) existingById.set(item.id, item);

  const allNew: Item[] = [];

  for (const source of SOURCES) {
    if (source.kind !== "rss") continue;
    try {
      const items = await fetchRss(source);
      console.log(`RSS ${source.name}: ${items.length} items`);
      for (const item of items) allNew.push(item);
    } catch (err) {
      console.error(`RSS ${source.name} failed:`, err);
    }
  }

  for (const cat of ARXIV_CATEGORIES) {
    const source = SOURCES.find((s) => s.id === "arxiv")!;
    const items = await fetchArxivCategory(cat, source);
    console.log(`arXiv ${cat}: ${items.length} items`);
    for (const item of items) allNew.push(item);
  }

  try {
    const hnItems = await fetchHnPages(1000);
    console.log(`HN: ${hnItems.length} items`);
    for (const item of hnItems) allNew.push(item);
  } catch (err) {
    console.error("HN failed:", err);
  }

  try {
    const hfItems = await fetchHfPapers(500);
    console.log(`HF papers: ${hfItems.length} items`);
    for (const item of hfItems) allNew.push(item);
  } catch (err) {
    console.error("HF papers failed:", err);
  }

  const byId = new Map<string, Item>(existingById);
  for (const item of allNew) {
    const existingItem = byId.get(item.id);
    if (!existingItem || Date.parse(item.publishedAt) > Date.parse(existingItem.publishedAt)) {
      byId.set(item.id, item);
    }
  }

  let merged = stripComments(Array.from(byId.values()));
  const cutoff = Date.now() - TWO_YEARS_MS;
  merged = merged.filter((item) => {
    const t = Date.parse(item.publishedAt);
    return !Number.isNaN(t) && t >= cutoff;
  });

  merged.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  if (merged.length > ARCHIVE_MAX) {
    merged = merged.slice(0, ARCHIVE_MAX);
  }

  mkdirSync(dataDir, { recursive: true });
  const archive = {
    generatedAt: new Date().toISOString(),
    items: merged,
  };
  writeFileSync(archivePath, JSON.stringify(archive, null, 2));

  console.log(`Ingest complete: ${merged.length} items in archive (${allNew.length} new)`);
}

main().catch((err) => {
  console.error("Ingest failed:", err);
  process.exit(1);
});