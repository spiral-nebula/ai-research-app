# Pull and Classify Mechanism

This document explains exactly how articles/sources are pulled and how items are classified into panels, following the code in the repo. Nothing here is invented — every behavior is traced to `src/lib/sources.ts`, `src/lib/fetch.ts`, `src/lib/parse.ts`, `src/lib/classify.ts`, `src/lib/text.ts`, `scripts/ingest.ts`, and `src/App.tsx`.

## 1. Source catalog (`src/lib/sources.ts`)

Every feed is declared in the `SOURCES` array. Each source has:

```ts
export type Source = {
  id: string;
  name: string;
  kind: "rss" | "arxiv" | "hn" | "hn-comments" | "hf";
  defaultPanel: Panel;
  url?: string;
  linkHost?: string;          // keep only items whose link is on this host
  requireAiTerms?: boolean;   // drop posts that are not about AI
  requireMarketTerms?: boolean; // drop posts that are not about markets/investing
};
```

### Source kinds
- `rss` — a normal RSS/Atom feed fetched by URL.
- `arxiv` — the shared arXiv source; ingest loops over `ARXIV_CATEGORIES` and fetches `https://rss.arxiv.org/rss/<category>` for each.
- `hn` — Hacker News, fetched from the Algolia API.
- `hf` — Hugging Face papers, fetched from `https://huggingface.co/api/papers`.
- `hn-comments` — exists only as a legacy source id used to filter out comment items (no active URL).

### Source-level filters applied during parsing (`parse.ts` `finish()`)
- `linkHost`: if set, only items whose URL host matches are kept (used for Anthropic feeds, host `anthropic.com`).
- `requireAiTerms`: if set, items whose title+snippet don't match the AI regex are dropped (used for Microsoft Research, NVIDIA, CNBC, BBC, NIST, Ars Security, etc.).
- `requireMarketTerms`: if set, items whose title+snippet don't match the market regex are dropped (used for Yahoo Finance, MarketWatch, CNBC markets, Seeking Alpha, Nasdaq, Investing.com, Cassandra Unchained, Big Technology).

### Source groups used by classification (`src/lib/classify.ts`)
These hard-coded sets override or bias panel assignment regardless of content:
- `CYBER_SOURCE_IDS = { ars-security }`
- `POLITICS_SOURCE_IDS = { eu-digital-strategy, bbc-politics, guardian-politics, nist-news }`
- `MARKET_SOURCE_IDS = { yahoo-finance, marketwatch, cnbc-markets, cnbc-markets-insider, seeking-alpha, nasdaq-markets, investing-com, cassandra-unchained, big-technology }`

### Queries and categories
- `HN_QUERY = 'LLM OR OpenAI OR Anthropic OR xAI OR Grok OR ChatGPT OR "artificial intelligence"'` — passed to the HN Algolia search.
- `ARXIV_CATEGORIES = ["cs.AI", "cs.LG", "cs.CL", "cs.CV"]`.

## 2. Fetch layer (`src/lib/fetch.ts`)

### `fetchJsonFast(url, ms)`
Fetches a JSON API directly with a timeout (default `DIRECT_TIMEOUT_MS = 3000` ms). If direct fails, retries through the CORS proxy `https://api.allorigins.win/raw?url=<encoded>` with `FALLBACK_TIMEOUT_MS = 6000` ms.

### `fetchRssItems(source)` — the RSS transport chain
For a source with a URL, it tries in order:
1. **RSS-to-JSON proxy** `https://api.rss2json.com/v1/api.json?rss_url=<encoded>&count=50` with `PROXY_TIMEOUT_MS = 10000` ms, then `parseRssJson`.
2. If that fails, **direct fetch** of the source URL as XML with `DIRECT_TIMEOUT_MS = 3000` ms, then `parseFeedXml`.
3. If that fails, **AllOrigins proxy** of the source URL as XML with `FALLBACK_TIMEOUT_MS = 6000` ms, then `parseFeedXml`.

Comment in code: "Direct is only a fallback for RSS now: most feeds block browser CORS, while rss2json responded for every configured feed in well under a second."

### `fetchSource(source)` — per-source dispatch
Returns `{ items, status }` where `status = { id, name, ok, count, error? }`. Branches on `source.kind`:
- `rss` + url → `fetchRssItems(source)`.
- `hn` → one Algolia page: `https://hn.algolia.com/api/v1/search_by_date?tags=story&query=<HN_QUERY>&hitsPerPage=100&page=0`, then `parseHn`.
- `arxiv` → `Promise.allSettled` over `ARXIV_CATEGORIES`, each fetching `https://rss.arxiv.org/rss/<category>` via `fetchRssItems` with the arxiv source; fulfilled results are concatenated.
- `hf` → `https://huggingface.co/api/papers?limit=20`, then `parseHf`.

Any error sets `status.ok = false`, `status.error`, and returns empty items.

### `fetchAllSources(sources)` — fan-out
Runs `fetchSource` for every source with `Promise.allSettled` (so one failing source doesn't abort the rest), concatenates all items, and builds a `SourceStatus[]` (with `ok=false` and the error for rejected promises). Returns `{ items, statuses }`. This is used both by `scripts/ingest.ts` (server-side rebuild) and `src/App.tsx` (client-side "Refresh feeds").

## 3. Parse layer (`src/lib/parse.ts`)

### XML parser setup
`fast-xml-parser` `XMLParser` with `ignoreAttributes: false`, `attributeNamePrefix: ""`, `removeNSPrefix: true`, `trimValues: true`, `cdataPropName: "__cdata"`, `processEntities: false`.

### `parseFeedXml(xml, source)`
Detects feed type by scanning the first 800 chars for `<rss`, `<feed`, or `<rdf`; throws "Response was not a feed" otherwise. Parses the XML and produces drafts:

- **RSS (`doc.rss.channel.item`)**: for each item, takes the first `link` href (or `textValue(item.link)`), title, `pubDate`/`date`/`updated` → `toIso`, description/encoded/summary/content → snippet, creator/author → authors, kind `article`.
- **Atom (`doc.feed.entry`) / RDF (`doc.RDF.item`)**: for each entry, picks the alternate link (or first link), detects a PDF link (title "pdf" or type includes "pdf"), extracts arxivId from url or entry `id`, title, `published`/`updated`/`date` → `toIso`, summary/content/description → snippet, authors, pdfUrl, arxivUrl, arxivId, kind = `arxivId ? "paper" : "article"`.

### `parseRssJson(payload, source)` — rss2json format
Validates `body.items` is an array and `body.status === "ok"`. Maps each item to a draft: link/guid → url, title, pubDate → `toIso`, description/content → snippet, author/creator → authors, kind `article`.

### `parseHn(payload, source)` — Hacker News
Takes `payload.hits`, filters out:
- hits with `story_title` (these are comments),
- titles matching `/.{1,40} on ./` (HN comment pattern),
- hits without a title.
Maps each hit: `objectID` → url `https://news.ycombinator.com/item?id=<objectID>` if no `url`, `created_at` → `toIso`, `story_text` → snippet, author → authors, extracts arxivId from url, kind `paper` if arxivId else `article`.

### `parseHf(payload, source)` — Hugging Face papers
Expects an array. For each entry, uses `entry.paper`, strips trailing version (`v\d+$`) from `paper.id`, builds `https://huggingface.co/papers/<id>`, title/summary/publishedAt/authors from paper, arxivId = id, arxivUrl/pdfUrl from id, kind `paper`.

### `finish(drafts, source)` — common finalization (classification + dedupe)
Called by every parser after building drafts. For each draft:
1. `title = cleanText(draft.title)`, `url = canonicalUrl(draft.url)`; skip if no title or URL doesn't start with `http`.
2. If `source.linkHost` set and URL host doesn't match → skip.
3. `snippet = clip(draft.snippet)` (clipped to 320 chars).
4. If `source.requireAiTerms` and title+snippet doesn't match AI regex → skip.
5. If `source.requireMarketTerms` and title+snippet doesn't match market regex → skip.
6. Extract `arxivId` from draft.arxivId, then url, then draft.arxivUrl.
7. `kind = "paper"` if draft.kind === "paper" or arxivId present, else `"article"`.
8. `panel = classifyPanel({ title, snippet, sourceId: source.id, kind, defaultPanel: source.defaultPanel })`.
9. Build `Item` with:
   - `url` = `https://arxiv.org/abs/<arxivId>` for papers with arxivId (unless source kind is `hf`), else canonical url.
   - `pdfUrl` = draft.pdfUrl or `https://arxiv.org/pdf/<arxivId>`.
   - `arxivUrl` = draft.arxivUrl or `https://arxiv.org/abs/<arxivId>`.
   - `authors` cleaned, max 12.
   - `publishedAt` = draft.publishedAt or now.
10. `id = fnv1a(dedupeKey(next))` — stable dedupe id.
11. Return items.

## 4. Classification (`src/lib/classify.ts`)

### `classifyPanel({ title, snippet, sourceId, kind, defaultPanel })`
Combines title + snippet into `text`. Applies rules in priority order:

1. **Explicit papers** — if `kind === "paper"` → return `"research"`. Only items explicitly typed as papers (arXiv, Hugging Face papers, HN links to arXiv) go to Research.
2. **Cyber/AI-safety** — if not a market headline AND (source is cyber source OR defaultPanel is cyber-safety OR title matches `CYBER_TITLE_RE` OR text matches `CYBER_SNIPPET_RE`) → return `"cyber-safety"`. Market headlines beat cyber.
3. **Politics** — if not a market headline AND title doesn't match `COMPANY_POLICY_RE` AND (source is politics source OR defaultPanel is politics OR title matches `POLITICS_TITLE_RE` OR text matches `POLITICS_SNIPPET_RE`) → return `"politics"`.
4. **Market** — if source is a market source OR `defaultPanel === "stock-market"` → return `"stock-market"`.
5. **Market headline** — if title matches `STOCK_TITLE_RE` → return `"stock-market"`.
6. **Default** — return `defaultPanel ?? "silicon-valley"`.

### Regexes used
- `STOCK_TITLE_RE` — stocks/shares/equities/IPO/NASDAQ/S&P/Dow Jones/earnings/price targets/market caps/valuation/bond/debt/analysts/etc.
- `AI_RE` — AI/machine learning/deep learning/LLM/GPT/neural/transformer/generative/foundation model/OpenAI/Anthropic/DeepMind/NVIDIA/GPU/Hugging Face/cybersecurity/ransomware/prompt injection/rogue agents/AI safety/etc.
- `MARKET_RE` — stocks/equities/shares/IPO/NASDAQ/Wall Street/markets/earnings/guidance/analysts/valuation/funding/trade/rally/selloff/portfolio/revenue/profit/ticker/options/etc.
- `POLITICS_TITLE_RE` — Trump/Biden/White House/Congress/Senate/legislation/executive order/regulations/FTC/DOJ/SEC/European Union/AI Act/GDPR/elections/antitrust/tariffs/export controls/NATO/etc. (with exclusions so "Huang" + scandal/congress is caught).
- `COMPANY_POLICY_RE` — usage policy/privacy policy/cookie policy/terms of service/community guidelines/responsible ai policy/policy gradient/etc. (company uses of "policy" are not politics).
- `POLITICS_SNIPPET_RE` — stronger policy phrases from the snippet that can classify a vaguely titled story.
- `CYBER_TITLE_RE` / `CYBER_SNIPPET_RE` — cyberattacks/hacks/breaches/ransomware/phishing/malware/zero-days/vulnerabilities/prompt injection/jailbreaks/rogue agents/AI safety/misalignment/etc.

### Helper predicates
- `mentionsAi(text)` — `AI_RE.test(text)`.
- `mentionsMarket(text)` — `MARKET_RE.test(text)`.
- `isMarketSource(sourceId)`, `isPoliticsSource(sourceId)`, `isCyberSource(sourceId)` — membership in the source-id sets above.

### `normalizeItem(item)` — reclassification
Rebuilds the panel for an archived item using `classifyPanel` with the source's `defaultPanel` looked up from `SOURCES`. Used by `App.tsx` on load to keep older archives (which used a `lane` field) consistent with new items. Returns the item unchanged if the panel is the same, otherwise a copy with the new panel.



## 5. Text / dedupe utilities (`src/lib/text.ts`)

Used heavily by the pull/classify pipeline:
- `cleanText(value)` — decodes HTML entities/CDATA, strips `<script>`/`<style>`, strips HTML tags, collapses whitespace.
- `clip(value, max = 320)` — cleans then truncates to max chars ending at a word boundary with `…`.
- `textValue(node)` — extracts a string from an XML-parsed node (handles strings, arrays, `__cdata`, `#text`).
- `asArray(value)` — normalizes `null`/`undefined`/single value/array to an array.
- `arxivIdFromText(value)` — regex extracts arXiv id (`YYYY.NNNNN` or `archive/NNNNNNN`) from `arxiv.org/(abs|pdf|html)/...`, strips trailing version.
- `canonicalUrl(raw)` — parses URL, lowercases host, strips `www.`, forces `https:`, strips `utm_*`/`ref`/`ref_src` params, sorts query, normalizes arxiv URLs to `https://arxiv.org/abs/<id>`.
- `hostMatches(rawUrl, host)` — compares hostnames (with `www.` stripping and subdomain match).
- `fnv1a(value)` — FNV-1a 32-bit hash, returns 8-char hex.
- `dedupeKey({ arxivId, url, title })` — `arxiv:<id>` if arxivId; else `title:<normalized title>` if title >= 24 chars; else `url:<canonical url>`; else `title:<title>`.
- `toIso(value)` — parses a date string to ISO, returns `""` if unparseable.
- `formatWhen(iso)` / `formatStamp(iso)` — relative-time formatting for display.

## 6. Archive build & merge (`scripts/ingest.ts`)

The server-side ingest orchestrates pull + classify + prune:

1. `loadArchive()` reads `data/archive.json` (if present) into `{ items, generatedAt }`.
2. Builds `existingById` map.
3. Fetches all new items:
   - For each `rss` source in `SOURCES`: `fetchRss(source)` → `fetchRssItems(source)`.
   - For each arXiv category: `fetchArxivCategory(cat, arxivSource)` → `https://rss.arxiv.org/rss/<cat>`.
   - `fetchHnPages(1000)` — paginates the HN Algolia API (`hitsPerPage=100`), stopping when a page returns 0 items or the oldest item on the page is older than the 2-year cutoff; slices to 1000.
   - `fetchHfPapers(500)` — `https://huggingface.co/api/papers?limit=100`, `parseHf`, slices to 500.
4. Merges: for each new item, if no existing item with same id, or the new one's `publishedAt` is newer, it replaces the stored one.
5. `stripComments(items)` — drops items whose `sourceId` is `hn-comments`/`hn-market-comments` or whose title matches `/.{1,40} on .*/`.
6. Retention: drops items older than `TWO_YEARS_MS` (2 years).
7. Sort descending by `publishedAt`.
8. Cap at `ARCHIVE_MAX` (8000).
9. Writes `data/archive.json` = `{ generatedAt: now, items: merged }`.

The client-side refresh in `src/App.tsx` (`handleRefresh`) calls `fetchAllSources(SOURCES)` and merges into local state with `dedupeAndMerge`, applying `normalizeItems` (which runs `normalizeItem` + strips comments) to incoming items, then saves to `localStorage`.

## 7. Extractive trends (`src/lib/trends.ts`)

`buildTrends(items, windowMs?)` produces the top 10 trend keywords shown in the sidebar:
- Filters items to a window (default ~3 months if `windowMs` not provided).
- Tokenizes titles (splits camelCase, lowercases, removes stop words and generic terms).
- Extracts entity/model phrases via regexes (e.g. "GPT-4", "Nvidia stock", "multi-agent system", "export controls").
- Builds 3-grams, 2-grams, and single tokens that pass `isUsefulPhrase`.
- Scores each term: `count * (1 + signal * 0.3) * phraseBonus * panelBonus`, where signal comes from `ANCHOR_PATTERNS` (IPO, earnings, breach, regulation, GPU, benchmark, etc.).
- Filters to terms with `count >= 2` and an anchor.
- De-duplicates overlapping phrases (prefers longer/more specific).
- Returns up to 10 with `term`, `count`, `score`, `why`, and `panels`.

## Summary of data flow

```
Sources (sources.ts)
        │
        ▼
Fetch (fetch.ts)  ──► rss2json → direct → allorigins (RSS)
        │              HN Algolia, arXiv RSS, Hugging Face API
        ▼
Parse (parse.ts)  ──► parseFeedXml / parseRssJson / parseHn / parseHf
        │              (linkHost, requireAiTerms, requireMarketTerms filters)
        ▼
finish() ───────► cleanText, canonicalUrl, arxivId, kind,
                  classifyPanel → panel, fnv1a(dedupeKey) → id
        ▼
Ingest (ingest.ts) ──► merge (newer wins), stripComments,
                  2-year retention, sort desc, cap 8000
        ▼
data/archive.json  ──► copy-archive.mjs ──► public/archive.json
        │
        ▼ (GitHub Actions every 6h)
Vite build → dist/ → GitHub Pages
        │
        ▼ (browser)
App.tsx ──► load localStorage + archive.json → dedupeAndMerge
        │         → group by panel → window filter → search → trends
        ▼
UI: 5 panels × NewsCard + Top 10 trends
```

