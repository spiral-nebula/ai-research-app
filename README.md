# AI News & Research App

A static AI news and research desk that deploys to GitHub Pages. It archives up to two years of items, lets you refresh every feed from the page, sorts items into five panels selected from a sidebar, and builds extractive trend summaries — all without an API key.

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

## Deploy to GitHub Pages

### One-time setup

1. Push this repository to GitHub (it is not a git repo yet in this workspace).
2. In the repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow `.github/workflows/pages.yml` will appear in the Actions tab.

### How deployment works

The workflow (`.github/workflows/pages.yml`) runs:

- On a schedule (every 6 hours) and on `workflow_dispatch` (manual trigger)
- Installs dependencies, runs `npm run ingest` to rebuild `data/archive.json`, copies it to `public/`, builds the Vite site with `VITE_BASE_PATH=/<repo-name>/`, and deploys `dist/` to GitHub Pages via `peaceiris/actions-gh-pages`

Required permissions are granted in the workflow file (`contents: write`, `pages: write`, `id-token: write`).

### Manual deploy

From the repository's **Actions** tab on GitHub, select the **"Build and deploy AI news desk"** workflow and click **Run workflow**.
