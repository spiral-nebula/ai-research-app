import { classifyPanel, mentionsAi, mentionsMarket } from "./classify";
import type { Source } from "./sources";
import {
  arxivIdFromText,
  asArray,
  canonicalUrl,
  cleanText,
  clip,
  dedupeKey,
  fnv1a,
  hostMatches,
  textValue,
  toIso,
} from "./text";
import type { Item } from "./types";
import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  trimValues: true,
  cdataPropName: "__cdata",
  processEntities: false,
});

type Draft = {
  title: string;
  url: string;
  publishedAt: string;
  snippet: string;
  authors?: string[];
  pdfUrl?: string;
  arxivUrl?: string;
  arxivId?: string;
  kind: "paper" | "article";
};

function finish(drafts: Draft[], source: Source): Item[] {
  const items: Item[] = [];
  for (const draft of drafts) {
    const title = cleanText(draft.title);
    const url = canonicalUrl(draft.url);
    if (!title || !url.startsWith("http")) continue;
    if (source.linkHost && !hostMatches(url, source.linkHost)) continue;
    const snippet = clip(draft.snippet);
    if (source.requireAiTerms && !mentionsAi(`${title} ${snippet}`)) continue;
    if (source.requireMarketTerms && !mentionsMarket(`${title} ${snippet}`)) continue;
    const arxivId = draft.arxivId || arxivIdFromText(url) || (draft.arxivUrl ? arxivIdFromText(draft.arxivUrl) : undefined);
    const kind = draft.kind === "paper" || arxivId ? "paper" : "article";
    const panel = classifyPanel({
      title,
      snippet,
      sourceId: source.id,
      kind,
      defaultPanel: source.defaultPanel,
    });
    const next: Item = {
      id: "",
      title,
      url: kind === "paper" && arxivId && source.kind !== "hf" ? `https://arxiv.org/abs/${arxivId}` : url,
      source: source.name,
      sourceId: source.id,
      publishedAt: draft.publishedAt || new Date().toISOString(),
      snippet,
      authors: draft.authors?.map(cleanText).filter(Boolean).slice(0, 12),
      pdfUrl: draft.pdfUrl || (arxivId ? `https://arxiv.org/pdf/${arxivId}` : undefined),
      arxivUrl: draft.arxivUrl || (arxivId ? `https://arxiv.org/abs/${arxivId}` : undefined),
      arxivId,
      panel,
      kind,
    };
    next.id = fnv1a(dedupeKey(next));
    items.push(next);
  }
  return items;
}

function linkHref(node: unknown): { href: string; rel?: string; title?: string; type?: string }[] {
  return asArray(node)
    .map((entry) => {
      if (typeof entry === "string") return { href: entry };
      if (!entry || typeof entry !== "object") return { href: "" };
      const record = entry as Record<string, unknown>;
      return {
        href: textValue(record.href) || textValue(record),
        rel: textValue(record.rel) || undefined,
        title: textValue(record.title) || undefined,
        type: textValue(record.type) || undefined,
      };
    })
    .filter((link) => link.href.startsWith("http"));
}

function authorsFrom(node: unknown): string[] {
  const names: string[] = [];
  for (const author of asArray(node)) {
    if (typeof author === "string") {
      names.push(author);
      continue;
    }
    if (!author || typeof author !== "object") continue;
    const record = author as Record<string, unknown>;
    const name = textValue(record.name) || textValue(record);
    if (name) names.push(name);
  }
  return names;
}

export function parseFeedXml(xml: string, source: Source): Item[] {
  const lowered = xml.slice(0, 800).toLowerCase();
  if (!lowered.includes("<rss") && !lowered.includes("<feed") && !lowered.includes("<rdf")) {
    throw new Error("Response was not a feed");
  }
  const doc = parser.parse(xml) as Record<string, unknown>;
  const rss = doc.rss as { channel?: { item?: unknown } } | undefined;
  const atom = doc.feed as { entry?: unknown } | undefined;
  const rdf = doc.RDF as { item?: unknown } | undefined;
  const drafts: Draft[] = [];

  if (rss?.channel?.item) {
    for (const item of asArray<Record<string, unknown>>(rss.channel.item as Record<string, unknown>)) {
      const links = linkHref(item.link);
      const url = links[0]?.href || textValue(item.link);
      drafts.push({
        title: textValue(item.title),
        url,
        publishedAt: toIso(textValue(item.pubDate) || textValue(item.date) || textValue(item.updated)),
        snippet: textValue(item.description) || textValue(item.encoded) || textValue(item.summary) || textValue(item.content),
        authors: authorsFrom(item.creator || item.author),
        kind: "article",
      });
    }
  } else if (atom?.entry || rdf?.item) {
    const entries = asArray<Record<string, unknown>>((atom?.entry ?? rdf?.item) as Record<string, unknown>);
    for (const entry of entries) {
      const links = linkHref(entry.link);
      const alternate = links.find((link) => !link.rel || link.rel === "alternate") ?? links[0];
      const pdf = links.find((link) => link.title === "pdf" || (link.type ?? "").includes("pdf"));
      const url = alternate?.href || "";
      const arxivId = arxivIdFromText(url) || arxivIdFromText(textValue(entry.id));
      drafts.push({
        title: textValue(entry.title),
        url,
        publishedAt: toIso(textValue(entry.published) || textValue(entry.updated) || textValue(entry.date)),
        snippet: textValue(entry.summary) || textValue(entry.content) || textValue(entry.description),
        authors: authorsFrom(entry.author),
        pdfUrl: pdf?.href,
        arxivUrl: arxivId ? `https://arxiv.org/abs/${arxivId}` : undefined,
        arxivId,
        kind: arxivId ? "paper" : "article",
      });
    }
  }

  return finish(drafts, source);
}

type RssJsonItem = {
  title?: unknown;
  link?: unknown;
  guid?: unknown;
  pubDate?: unknown;
  description?: unknown;
  content?: unknown;
  author?: unknown;
  creator?: unknown;
};

type RssJsonResponse = {
  status?: string;
  message?: unknown;
  items?: RssJsonItem[];
};

/** Parse the fast rss2json response used as the primary RSS transport. */
export function parseRssJson(payload: unknown, source: Source): Item[] {
  const body = payload as RssJsonResponse | null;
  if (!body || !Array.isArray(body.items)) {
    throw new Error("Unexpected RSS JSON response");
  }
  if (body.status && body.status !== "ok") {
    throw new Error(textValue(body.message) || `RSS JSON status: ${body.status}`);
  }

  const drafts: Draft[] = body.items.map((item) => {
    const url = textValue(item.link) || textValue(item.guid);
    const author = textValue(item.author) || textValue(item.creator);
    return {
      title: textValue(item.title),
      url,
      publishedAt: toIso(textValue(item.pubDate)),
      snippet: textValue(item.description) || textValue(item.content),
      authors: author ? [author] : undefined,
      kind: "article",
    };
  });

  return finish(drafts, source);
}

type HnHit = {
  title?: string;
  url?: string | null;
  story_text?: string | null;
  story_title?: string | null;
  created_at?: string;
  objectID?: string;
  author?: string;
};

export function parseHn(payload: unknown, source: Source): Item[] {
  const hits = (payload as { hits?: HnHit[] } | null)?.hits;
  if (!Array.isArray(hits)) throw new Error("Unexpected Hacker News response");
  const drafts: Draft[] = hits
    .filter((hit) => {
      // Skip anything that is actually a comment (has story_title) or whose
      // title matches the HN-comment pattern "Author on Story Title".
      if (hit.story_title) return false;
      if (hit.title && /^.{1,40} on .+/.test(hit.title.trim())) return false;
      return Boolean(hit.title);
    })
    .map((hit) => {
      const objectId = hit.objectID ?? "";
      const url = hit.url || (objectId ? `https://news.ycombinator.com/item?id=${objectId}` : "");
      const arxivId = arxivIdFromText(url);
      return {
        title: hit.title ?? "",
        url,
        publishedAt: toIso(hit.created_at),
        snippet: hit.story_text ?? "",
        authors: hit.author ? [hit.author] : undefined,
        arxivId,
        arxivUrl: arxivId ? `https://arxiv.org/abs/${arxivId}` : undefined,
        kind: arxivId ? "paper" : "article",
      };
    });
  return finish(drafts, source);
}

type HfAuthor = { name?: string };
type HfEntry = {
  title?: string;
  summary?: string;
  publishedAt?: string;
  paper?: {
    id?: string;
    title?: string;
    summary?: string;
    publishedAt?: string;
    authors?: HfAuthor[];
  };
};

export function parseHf(payload: unknown, source: Source): Item[] {
  if (!Array.isArray(payload)) throw new Error("Unexpected Hugging Face papers response");
  const drafts: Draft[] = (payload as HfEntry[]).map((entry) => {
    const paper = entry.paper ?? {};
    const id = paper.id?.replace(/v\d+$/i, "");
    const hfUrl = id ? `https://huggingface.co/papers/${id}` : "";
    return {
      title: paper.title || entry.title || "",
      url: hfUrl,
      publishedAt: toIso(paper.publishedAt || entry.publishedAt),
      snippet: paper.summary || entry.summary || "",
      authors: (paper.authors ?? []).map((author) => author.name ?? "").filter(Boolean),
      arxivId: id,
      arxivUrl: id ? `https://arxiv.org/abs/${id}` : undefined,
      pdfUrl: id ? `https://arxiv.org/pdf/${id}` : undefined,
      kind: "paper",
    };
  });
  return finish(drafts, source);
}
