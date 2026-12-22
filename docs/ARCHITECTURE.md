# Architecture

## Overview

AI News & Research App is a static AI news and research desk that deploys to GitHub Pages. It archives up to two years of items, lets you refresh every feed from the page, sorts items into five panels selected from a sidebar, and builds extractive trend summaries — all without an API key.

The application has two layers:

1. **Ingest pipeline** (Node.js / TypeScript scripts) — fetches articles and papers from configured sources, merges them into a JSON archive, and prunes old items.
2. **Frontend** (React + Vite + TypeScript + Tailwind CSS) — a single-page application that loads the archive, groups items into five topic panels, applies time windows and search, and renders extractive trend summaries.

There is no backend server and no database. The archive is a static JSON file (`data/archive.json` → `public/archive.json` → deployed in `dist/`).

## Technology stack

| Layer | Tool | Purpose |
|-------|------|---------|
| Language | TypeScript | Type-checked source code (strict mode) |
| Build tool | Vite | Dev server and production build |
| UI framework | React 19 | Component-based interface |
| Styling | Tailwind CSS v4 | Utility-first CSS |
| XML parsing | fast-xml-parser | RSS/Atom feed parsing |
| HTTP | native `fetch` | Source fetching (browser and Node via undici) |
| Deploy | GitHub Actions + peaceiris/actions-gh-pages | Scheduled build and deploy to GitHub Pages |

Relevant config files:
- `package.json` — scripts: `dev`, `build`, `ingest`, `preview`; dependencies listed above.
- `vite.config.ts` — Vite config with React and Tailwind plugins; `base` set from `VITE_BASE_PATH` env (GitHub Pages project subpath).
- `tsconfig.json` — strict TypeScript, includes `src` and `scripts`.
- `.github/workflows/pages.yml` — CI workflow (see Deployment below).

## Data model

Defined in `src/lib/types.ts`:

```ts
export type Panel =
  | "research"
  | "silicon-valley"
  | "stock-market"
  | "politics"
  | "cyber-safety";

export type Item = {
  id: string;          // stable dedupe id (FNV-1a hash of dedupe key)
  title: string;
  url: string;         // canonical URL
  source: string;      // human-readable source name
  sourceId: string;    // source config id
  publishedAt: string; // ISO-8601 timestamp
  snippet: string;     // clipped summary (<= 320 chars)
  authors?: string[];
  pdfUrl?: string;
  arxivUrl?: string;
  arxivId?: string;
  panel: Panel;        // assigned topic panel
  kind: "paper" | "article";
};

export type Source = {
  id: string;
  name: string;
  kind: "rss" | "arxiv" | "hn" | "hn-comments" | "hf";
  defaultPanel: Panel;
  url?: string;
  linkHost?: string;          // restrict to a host (e.g. anthropic.com)
  requireAiTerms?: boolean;   // drop items without AI terms
  requireMarketTerms?: boolean; // drop items without market terms
};

export const ARCHIVE_MAX = 8000;   // archive item cap
export const TWO_YEARS_MS = 730 * 24 * 60 * 60 * 1000; // retention window
export const PAPER_CAP = 2000;
export const HN_CAP = 1000;
export const HF_CAP = 500;
```

The five panels (`PANELS` in `types.ts`) each have a label, subtitle, and accent color:
- `research` — Papers, studies and academic insights
- `silicon-valley` — Companies, founders, startups and what leaders are saying
- `stock-market` — AI stocks, IPOs, earnings and share-price moves
- `politics` — AI policy, regulation, government, elections and political figures
- `cyber-safety` — AI-driven attacks, breaches, rogue agents and safety concerns

Time windows (`WINDOWS`): `24h`, `7d`, `30d`, `90d`, `1y`, `2y`, plus `all`.

## Ingest pipeline (`scripts/ingest.ts`)

The ingest script (`npm run ingest`) is the data engine. It runs on GitHub Actions every 6 hours and can also be run locally. Its flow:

1. **Load existing archive** from `data/archive.json` (if present). Builds a map keyed by item `id`.
2. **Fetch new items from every source** (see "Pull mechanism" below):
   - All `rss` sources in `SOURCES`
   - All arXiv categories (`cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`)
   - Hacker News (up to 1000 items, paginated, stops before the 2-year cutoff)
   - Hugging Face papers (up to 500)
3. **Merge** new items into the existing map: an incoming item replaces a stored one only if its `publishedAt` is newer.
4. **Strip comments** — drops HN-style comment items (`"Author on Story Title"` pattern) and items from the removed `hn-comments` / `hn-market-comments` sources.
5. **Apply 2-year retention** — drops any item older than `TWO_YEARS_MS`.
6. **Sort** descending by `publishedAt`.
7. **Cap** at `ARCHIVE_MAX` (8000) items.
8. **Write** `data/archive.json` with `{ generatedAt, items }`.

The archive does **not** store per-source status; statuses are computed live at fetch time.

## Frontend (`src/App.tsx`)

A single React component (`App`) owns the UI state:

- `items` — merged archive (localStorage + fetched `archive.json`)
- `refreshing`, `lastRefresh` — refresh status
- `windowId` — active time window
- `search` — full-text search string
- `selectedPanel` — active panel
- `expanded` — per-panel show-all toggle

### Data flow on load (`useEffect`)

1. Loads archive from `localStorage` key `ai-research-archive`.
2. Fetches `archive.json` from the site root (`BASE_URL` + `archive.json`, cache disabled).
3. Merges local + remote items via `dedupeAndMerge` (incoming items win on id), saves back to `localStorage`, and updates `lastRefresh` if the remote archive is newer.

### Refresh (`handleRefresh`)

Calls `fetchAllSources(SOURCES)` from `src/lib/fetch.ts` (client-side, same logic as the ingest script's fetch layer). Merges results into local state, saves to `localStorage`, and timestamps the refresh.

### Derived views

- `windowItems` — items filtered by the selected time window (or all items).
- `filtered` — `windowItems` further filtered by search (matches title, snippet, or source, case-insensitive).
- `grouped` — `filtered` items bucketed by `item.panel` into the five panels.
- `trends` — top 10 extractive trend keywords from `buildTrends(windowItems, windowMs)` (see `src/lib/trends.ts`).

### Rendering

- Header: site title, last-refresh stamp, "Refresh feeds" button.
- Time-window pill buttons (`WINDOWS`).
- Search input.
- Panel selector buttons showing each panel's item count.
- Main panel: the active panel's items (paginated to `PANEL_PAGE_SIZE = 10`, with a Show more/less toggle), each rendered by `NewsCard`.
- Aside: "Top 10 trending" list rendered by `TrendRow`.
- Footer: attribution.

`NewsCard` renders the title link, a "paper" badge for papers, source + relative time (`formatWhen`), snippet, authors (papers), and action links (Open source →, arXiv abstract, PDF).

`TrendRow` renders rank, term, a "why" explanation, hit count, and panels.

`ErrorBoundary` in `src/main.tsx` wraps `App` to catch render errors.

## Deployment (`.github/workflows/pages.yml`)

The GitHub Actions workflow `Build and deploy AI news desk`:

- Triggers: schedule (`0 */6 * * *`, every 6 hours) and `workflow_dispatch` (manual).
- Runs on `ubuntu-latest`, Node 20.
- Steps:
  1. Checkout repository.
  2. Set up Node.js (with npm cache).
  3. `npm ci`.
  4. `npm run ingest` — rebuilds `data/archive.json` from live sources.
  5. `node scripts/copy-archive.mjs` — copies `data/archive.json` → `public/archive.json` (writes an empty archive if the source is missing).
  6. `npm run build` — `tsc --noEmit` type-check, then Vite build with `VITE_BASE_PATH=/${repo-name}/`. Output to `dist/`.
  7. `peaceiris/actions-gh-pages@v4` — deploys `dist/` to GitHub Pages.

Required token permissions: `contents: write`, `pages: write`, `id-token: write`.

## localStorage persistence

The browser caches the merged archive under `ai-research-archive` and the last-refresh timestamp under `ai-research-last-refresh`. This lets the desk show content immediately on reload before `archive.json` fetches, and persists manual refreshes across sessions. Quota errors are silently ignored.

## Key directories

```
docs/                # this documentation
data/archive.json    # generated archive (not committed, built by ingest)
public/archive.json  # runtime copy for the browser (copied by copy-archive.mjs)
src/
  lib/
    sources.ts       # source catalog + HN query + arXiv categories
    fetch.ts         # source fetching (RSS, HN, arXiv, HF)
    parse.ts         # feed parsing + item construction + classification
    classify.ts      # panel classification rules
    text.ts          # text utils, canonical URLs, dedupe keys, timestamps
    trends.ts        # extractive trend keyword extraction
  App.tsx            # single-page React application
  main.tsx           # React entry point + ErrorBoundary
scripts/
  ingest.ts          # archive build pipeline
  copy-archive.mjs   # copies archive to public/
.github/workflows/
  pages.yml          # scheduled build+deploy CI
```

## What the app deliberately does NOT do

- No API keys are used for any source (RSS, arXiv, HN Algolia, Hugging Face are all free/public).
- No backend, no database, no user accounts.
- No LLM summarization — trends are extractive keyword stats only.
- No per-item full-text fetching; only RSS-supplied title/snippet are stored.

---

## Related document

See `PULL_AND_CLASSIFY.md` in this same folder for the exact mechanics of how articles/sources are pulled and how items are classified into panels.
