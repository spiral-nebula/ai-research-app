# AI News

A sleek, static AI news desk that deploys to GitHub Pages. It archives up to two years of items, lets you refresh every feed from the page, sorts items into five panels selected from a sidebar, and builds extractive trend summaries â€” all without an API key.

## What the app shows

- **Trends** â€” 4â€“6 themes from the selected time window, each an extractive summary built from headlines and snippets already loaded, plus linked supporting articles.
- **One bottom pane with sidebar navigation** â€” pick a sub-pane to open:
  - **Research** â€” recent papers and research insights from arXiv, Hugging Face Papers, Google Research, Microsoft Research, Anthropic Research, MIT and academic coverage.
  - **Silicon Valley** â€” AI companies and start-ups (OpenAI, Anthropic, xAI, NVIDIA, Mistral, etc.), product/lab updates, funding, and what founders and personalities such as Sam Altman, Elon Musk, Dario Amodei and Jensen Huang said.
  - **Stock Market** â€” AI stocks, IPOs (e.g. Anthropic), share-price moves (e.g. NVIDIA drops), earnings, analyst calls and market commentary from Yahoo Finance, CNBC Markets/Markets Insider, MarketWatch, Seeking Alpha, Nasdaq, Investing.com, finance Substacks (Cassandra Unchained, Big Technology) and Hacker News market comments. Market-focused headlines stay here even when they mention politics.
  - **Politics** â€” AI-related government and policy news from the US and Europe: Trump and other political figures, the Jensen Huang scandal, Sam Altmanâ€™s congressional hearings, the EU AI Act, NIST frameworks, export controls, elections and midterms. Sources include the European Commission, NIST, BBC Politics, The Guardian and political stories from general tech feeds.
  - **Cybersecurity / AI Safety** â€” AI-driven attacks, hacker/AI-agent breaches, zero-days, prompt injection, jailbreaks, rogue agents, data leaks from AI systems, model misuse and AI-safety concerns. Sources include Ars Technica Security plus AI-security stories from the general feeds.
- **Filters** â€” time windows (24h, 7d, 30d, 90d, 1 year, 2 years) plus search across all five panels. The open pane shows 8 items initially with a â€œShow moreâ€ button.
- **Refresh** â€” re-fetches every configured feed and API, merges new items into the archive without dropping older ones, rebuilds trends, and reports per-source success/failure.
- **Committed archive** â€” on first load the app merges the committed `public/archive.json` (built by scheduled ingest) into local storage, so the desk is populated even before a manual refresh.
- **Cards** â€” title, source, time, snippet, and a direct link. Papers also show authors and link to the arXiv abstract and PDF.

## Project structure

```
ai-research-app/
â”œâ”€â”€ .github/workflows/pages.yml   # CI: ingest + build + deploy to Pages
â”œâ”€â”€ data/archive.json             # Committed archive (up to 2 years of items)
â”œâ”€â”€ favicon.svg
â”œâ”€â”€ index.html
â”œâ”€â”€ package.json
â”œâ”€â”€ README.md
â”œâ”€â”€ scripts/
â”‚   â”œâ”€â”€ copy-archive.mjs          # Copies data/archive.json -> public/archive.json
â”‚   â””â”€â”€ ingest.ts                 # Scheduled ingest: fetches sources, merges, trims to 2 years
â”œâ”€â”€ tsconfig.json
â”œâ”€â”€ vite.config.ts                # base = VITE_BASE_PATH || "/" (GitHub Pages aware)
â””â”€â”€ src/
    â”œâ”€â”€ main.tsx                  # React entry point
    â”œâ”€â”€ App.tsx                   # UI: trends, sidebar-selected pane, filters, refresh
    â””â”€â”€ lib/
        â”œâ”€â”€ sources.ts            # Source catalog (RSS, HN stories/comments, arXiv, HF papers, markets, politics, security)
        â”œâ”€â”€ types.ts              # Item, Panel, Window, ArchiveFile types
        â”œâ”€â”€ classify.ts           # Panel rules + AI keyword detection
        â”œâ”€â”€ parse.ts              # RSS/Atom/HN/HF parsers
        â”œâ”€â”€ text.ts               # Text helpers (canonicalUrl, dedupeKey, formatWhen, â€¦)
        â”œâ”€â”€ fetch.ts              # Browser fetcher with CORS fallback
        â””â”€â”€ trends.ts             # Window-based extractive trend summaries
```

## Tech stack

- Vite + React 19 + TypeScript (single-page, no server)
- Tailwind CSS v4
- `fast-xml-parser` for RSS/Atom parsing
- `tsx` for the ingest script
- GitHub Actions for scheduled archive ingestion and Pages deployment

## Local development

### 1. Install dependencies

```bash
npm install
```

### 2. Run the dev server

```bash
npm run dev
```

This runs `predev` (copies `data/archive.json` to `public/archive.json`) then starts Vite. Open the local URL Vite prints (usually `http://localhost:5173/`).

The page loads the empty starter archive. Click **Refresh all feeds** to pull live items from every configured source. Results are saved to `localStorage` so they persist across reloads.

### 3. Run the ingest script locally (optional)

The ingest script is normally run by GitHub Actions, but you can run it locally to rebuild `data/archive.json`:

```bash
npm run ingest
```

This fetches all RSS sources, arXiv categories, Hacker News, and Hugging Face papers, merges them into `data/archive.json`, drops items older than 2 years, and caps the archive at ~8,000 items.

### 4. Build for production

```bash
npm run build
```

This runs `prebuild` (copy archive), type-checks with `tsc --noEmit`, then builds with Vite. Output goes to `dist/`.

For GitHub Pages project sites, set the base path:

```bash
VITE_BASE_PATH=/<repo-name>/ npm run build
```

### 5. Preview the production build

```bash
npm run preview
```

Serves `dist/` locally so you can verify the built site before deploying.

## Testing checklist

After starting the dev server (or previewing the build), verify:

| Item | How to check |
|------|--------------|
| Archive loads | Page opens and shows items from the committed archive, then any local refreshes |
| Refresh works | Click **Refresh all feeds**; items appear, per-source status shows ok/failed |
| Items aren't wiped | Refresh again; older items remain alongside new ones |
| Sidebar panes | Research, Silicon Valley, Stock Market, Politics and Cybersecurity / AI Safety open one at a time in a single bottom pane with counts |
| Panel sorting | Papers/academic items land in Research; company/founder news in Silicon Valley; stocks/IPOs/earnings in Stock Market |
| Panel paging | The open pane shows 8 items initially; â€œShow moreâ€ reveals the rest |
| Time windows | Click a time chip (e.g. "1 year", "2 years"); every pane narrows and shows oldest date note |
| Search | Type in the search box; all five panes filter by title, snippet, or source |
| Cards link out | Every card has an "Open â†’" link to the original source (nothing links nowhere) |
| Papers | Paper cards show a "paper" badge, link to arXiv abstract, and PDF when available |
| Trends | After refresh, theme cards appear with a blurb and supporting links |
| Failed source reported | If a source is down, the status line shows "X failed" without emptying the desk |
| Build succeeds | `npm run build` exits cleanly with no TypeScript errors |

## Deploy to GitHub Pages

### One-time setup

1. Push this repository to GitHub (it is not a git repo yet in this workspace).
2. In the repository on GitHub, go to **Settings â†’ Pages**.
3. Under **Build and deployment â†’ Source**, select **GitHub Actions**.
4. The workflow `.github/workflows/pages.yml` will appear in the Actions tab.

### How deployment works

The workflow (`.github/workflows/pages.yml`) runs:

- On a schedule (every 6 hours) and on `workflow_dispatch` (manual trigger)
- Installs dependencies, runs `npm run ingest` to rebuild `data/archive.json`, copies it to `public/`, builds the Vite site with `VITE_BASE_PATH=/<repo-name>/`, and deploys `dist/` to GitHub Pages via `peaceiris/actions-gh-pages`

Required permissions are granted in the workflow file (`contents: write`, `pages: write`, `id-token: write`).

### Manual deploy

From the repository's **Actions** tab on GitHub, select the **"Build and deploy AI news desk"** workflow and click **Run workflow**.

## Architecture notes

- **No server, no API key.** All feed logic runs in the browser on Refresh. Trends are assembled from source text, not generated by an external model.
- **CORS and speed.** RSS feeds are fetched in parallel through `api.rss2json.com` (up to 50 items per feed), so Refresh normally finishes in about a second instead of waiting on slow CORS proxies. Direct XML and `api.allorigins.win` remain short-timeout fallbacks. Hacker News and Hugging Face APIs are called directly, and arXiv categories are fetched in parallel through the same RSS-to-JSON path.
- **Two layers of data freshness:**
  1. **Browser refresh** pulls the latest from each source and merges into `localStorage`.
  2. **GitHub Actions ingest** runs every 6 hours, fetches all sources including deep arXiv/HN backfills, merges into the committed `data/archive.json`, drops items older than 2 years, and commits when the file changes.
- **Dedupe** is by canonical URL, then by normalized title.
- **Panel classification** uses the source's default panel plus rules: papers/research feeds â†’ Research; AI-enabled attacks, breaches, rogue agents and safety incidents â†’ Cybersecurity / AI Safety unless the headline is market-focused; political/government headlines (Trump, Congress, EU AI Act, elections, regulators, export controls, scandals, etc.) â†’ Politics unless the headline is market-focused; dedicated politics/government feeds â†’ Politics; dedicated finance/newsletter feeds and market-focused headlines (stock, shares, IPO, earnings, valuation, credit rating, etc.) â†’ Stock Market; research-language articles â†’ Research; remaining company, startup and personality stories â†’ Silicon Valley. Incidental mentions such as "investment" in a product blog post do not move an item to Stock Market. Archived items are reclassified on load so old lanes are migrated automatically.
