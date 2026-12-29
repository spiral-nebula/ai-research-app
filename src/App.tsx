import { useState, useEffect, useCallback, useMemo } from "react";
import { SOURCES } from "./lib/sources";
import { fetchAllSources } from "./lib/fetch";
import { buildTrends } from "./lib/trends";
import type { TrendKeyword } from "./lib/trends";
import { normalizeItem } from "./lib/classify";
import type { ArchiveFile, Item, Panel, WindowId } from "./lib/types";
import { PANELS, WINDOWS } from "./lib/types";
import { formatWhen, formatStamp } from "./lib/text";

const ARCHIVE_KEY = "ai-research-archive";
const LAST_REFRESH_KEY = "ai-research-last-refresh";
const PANEL_PAGE_SIZE = 10;

function windowFor(id: WindowId) {
  return id === "all" ? undefined : WINDOWS.find((w) => w.id === id);
}

const COMMENT_TITLE_RE = /^.{1,40} on .+/;
const COMMENT_SOURCE_IDS = new Set(["hn-comments", "hn-market-comments"]);

function normalizeItems(items: Item[]): Item[] {
  return items
    .map(normalizeItem)
    .filter((item) => {
      if (COMMENT_SOURCE_IDS.has(item.sourceId)) return false;
      if (COMMENT_TITLE_RE.test(item.title.trim())) return false;
      return true;
    });
}

function loadArchive(): Item[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? normalizeItems(parsed as Item[]) : [];
  } catch {
    return [];
  }
}

function saveArchive(items: Item[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

function dedupeAndMerge(existing: Item[], incoming: Item[]): Item[] {
  const byId = new Map<string, Item>();
  for (const item of existing) byId.set(item.id, item);
  for (const item of normalizeItems(incoming)) byId.set(item.id, item);
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
}

function RobotMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <defs>
        <linearGradient id="robot-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#60a5fa" />
        </linearGradient>
      </defs>
      <rect x="7" y="0" width="2" height="1" fill="#c4b5fd" />
      <rect x="7" y="1" width="2" height="2" fill="#8b8cf8" />
      <rect x="2" y="3" width="12" height="10" rx="1" fill="#1e1b3a" />
      <rect x="3" y="4" width="10" height="8" fill="#2a2550" />
      <rect x="1" y="6" width="1" height="3" fill="#7c8cff" />
      <rect x="14" y="6" width="1" height="3" fill="#7c8cff" />
      <rect x="4" y="6" width="2" height="2" fill="#60e6ff" />
      <rect x="10" y="6" width="2" height="2" fill="#60e6ff" />
      <rect x="5" y="6" width="1" height="1" fill="#c8fbff" />
      <rect x="11" y="6" width="1" height="1" fill="#c8fbff" />
      <rect x="5" y="10" width="1" height="1" fill="#a78bfa" />
      <rect x="6" y="11" width="4" height="1" fill="#a78bfa" />
      <rect x="10" y="10" width="1" height="1" fill="#a78bfa" />
      <rect x="3" y="12" width="10" height="1" fill="url(#robot-g)" opacity="0.8" />
    </svg>
  );
}

function NewsCard({ item }: { item: Item }) {
  return (
    <article className="group rounded-xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-md transition duration-200 hover:border-violet-300/35 hover:bg-white/[0.085] hover:shadow-[0_0_0_1px_rgba(167,139,250,0.18),0_12px_40px_rgba(20,16,50,0.45)]">
      <div className="mb-2 flex items-start gap-2">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[15px] font-semibold leading-snug text-[#eef0ff] transition group-hover:text-white hover:text-[#d8ccff]"
        >
          {item.title}
        </a>
        {item.kind === "paper" && (
          <span className="mt-0.5 shrink-0 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200">
            paper
          </span>
        )}
      </div>
      <div className="mb-2.5 flex items-center gap-2 text-[11px] text-[#a2a6c9]">
        <span className="truncate font-medium text-[#c7cae6]">{item.source}</span>
        <span className="text-violet-300/50">•</span>
        <span>{formatWhen(item.publishedAt)}</span>
      </div>
      {item.snippet && (
        <p className="mb-2.5 line-clamp-3 text-[13px] leading-relaxed text-[#cfd2ea]">{item.snippet}</p>
      )}
      {item.kind === "paper" && item.authors && item.authors.length > 0 && (
        <p className="mb-2.5 text-[11px] text-[#9ea3c7]">
          {item.authors.slice(0, 4).join(", ")}
          {item.authors.length > 4 ? " et al." : ""}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-medium text-[#c4b5fd] underline decoration-violet-300/30 underline-offset-4 transition hover:text-[#ddd6fe] hover:decoration-violet-300/70"
        >
          Open source →
        </a>
        {item.arxivUrl && (
          <a
            href={item.arxivUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium text-[#93c5fd] underline decoration-blue-300/30 underline-offset-4 transition hover:text-[#bfdbfe] hover:decoration-blue-300/70"
          >
            arXiv abstract
          </a>
        )}
        {item.pdfUrl && (
          <a
            href={item.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium text-[#93c5fd] underline decoration-blue-300/30 underline-offset-4 transition hover:text-[#bfdbfe] hover:decoration-blue-300/70"
          >
            PDF
          </a>
        )}
      </div>
    </article>
  );
}

function TrendRow({ trend, rank }: { trend: TrendKeyword; rank: number }) {
  return (
    <div className="group flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5 transition hover:border-violet-300/20 hover:bg-white/[0.06]">
      <div className="flex w-7 shrink-0 items-center justify-center pt-0.5">
        <span className="font-display text-sm font-semibold tabular-nums text-[#8f96bf]">
          {String(rank).padStart(2, "0")}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-[#eef0ff]" title={trend.term}>
          {trend.term}
        </p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[#9ea3c7]">{trend.why}</p>
      </div>
      <div className="shrink-0 pt-0.5 text-right">
        <span className="inline-flex min-w-7 items-center justify-center rounded-full border border-violet-300/20 bg-violet-400/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-violet-200">
          {Math.min(trend.count, 99)}
        </span>
        <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-[#7f85a8]">hits</p>
      </div>
    </div>
  );
}

export default function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);
  const [windowId, setWindowId] = useState<WindowId>("24h");
  const [search, setSearch] = useState("");
  const [selectedPanel, setSelectedPanel] = useState<Panel>("research");
  const [expanded, setExpanded] = useState<Record<Panel, boolean>>({
    research: false,
    "silicon-valley": false,
    "stock-market": false,
    politics: false,
    "cyber-safety": false,
  });

  useEffect(() => {
    let cancelled = false;
    const saved = loadArchive();
    const savedRefresh = localStorage.getItem(LAST_REFRESH_KEY);
    if (saved.length > 0) setItems(saved);
    if (savedRefresh) setLastRefresh(savedRefresh);

    (async () => {
      try {
        const base = import.meta.env.BASE_URL || "/";
        const res = await fetch(`${base}archive.json`, { cache: "no-store" });
        if (!res.ok) {
          console.warn(`archive.json fetch failed: ${res.status}`);
          return;
        }
        const data = (await res.json()) as ArchiveFile;
        if (cancelled || !Array.isArray(data.items)) return;
        const archived = data.items;
        const merged = dedupeAndMerge(saved, archived);
        setItems(merged);
        saveArchive(merged);
        if (data.generatedAt) {
          const savedTime = savedRefresh ? Date.parse(savedRefresh) : 0;
          const archiveTime = Date.parse(data.generatedAt);
          if (!Number.isNaN(archiveTime) && archiveTime > savedTime) {
            setLastRefresh(data.generatedAt);
            localStorage.setItem(LAST_REFRESH_KEY, data.generatedAt);
          }
        }
      } catch (err) {
        console.warn("archive.json load error:", err);
        // No committed archive yet — the Refresh button will populate the desk.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const windowItems = useMemo(() => {
    const win = windowFor(windowId);
    if (!win) return items;
    const cutoff = Date.now() - win.ms;
    return items.filter((item) => {
      const t = Date.parse(item.publishedAt);
      return !Number.isNaN(t) && t >= cutoff;
    });
  }, [items, windowId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return windowItems;
    return windowItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q)
    );
  }, [windowItems, search]);

  const grouped = useMemo(() => {
    const groups: Record<Panel, Item[]> = {
      research: [],
      "silicon-valley": [],
      "stock-market": [],
      politics: [],
      "cyber-safety": [],
    };
    for (const item of filtered) {
      groups[item.panel]?.push(item);
    }
    return groups;
  }, [filtered]);

  const panelMeta = PANELS.find((panel) => panel.id === selectedPanel) ?? PANELS[0];
  const panelItems = grouped[selectedPanel] ?? [];
  const showAll = expanded[selectedPanel];
  const visibleItems = showAll ? panelItems : panelItems.slice(0, PANEL_PAGE_SIZE);

  const trends = useMemo(() => {
    return buildTrends(windowItems, windowFor(windowId)?.ms).slice(0, 10);
  }, [windowItems, windowId]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await fetchAllSources(SOURCES);
      setItems((prev) => {
        const merged = dedupeAndMerge(prev, result.items);
        saveArchive(merged);
        return merged;
      });
      const now = new Date().toISOString();
      setLastRefresh(now);
      localStorage.setItem(LAST_REFRESH_KEY, now);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const itemCountNote = useMemo(() => {
    if (filtered.length === 0) return "No items in view.";
    const win = windowFor(windowId);
    const oldest = filtered.reduce(
      (earliest, item) => {
        const t = Date.parse(item.publishedAt);
        return !Number.isNaN(t) && t < earliest ? t : earliest;
      },
      Infinity
    );
    let note = `${filtered.length} item${filtered.length !== 1 ? "s" : ""} across 5 panels`;
    if (windowId !== "all" && win && oldest !== Infinity) {
      note += ` — oldest: ${new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(oldest))}`;
    }
    return note;
  }, [filtered, windowId]);

  return (
    <div className="min-h-screen text-[#eef0ff]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0b1a]/55 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="absolute inset-0 rounded-xl bg-violet-500/30 blur-lg" aria-hidden="true" />
                <div className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] shadow-[0_0_24px_rgba(124,140,255,0.25)]">
                  <RobotMark className="h-7 w-7" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-[1.6rem] font-semibold leading-none tracking-tight glow-text">
                    AI News
                  </span>
                  <span className="hidden rounded-full border border-violet-300/20 bg-violet-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200/90 sm:inline-flex">
                    Live feed
                  </span>
                </div>
                <p className="mt-1 text-xs tracking-wide text-[#a2a6c9]">
                  Research · Silicon Valley · Markets · Politics · Safety
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="flex items-center justify-end gap-2 text-sm text-[#c7cae6]">
                  <span className="status-dot inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]" />
                  {lastRefresh ? (
                    <span className="font-medium">Updated {formatStamp(lastRefresh)}</span>
                  ) : (
                    <span>Not yet refreshed</span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[#8b90b3]">Signals from across the AI landscape</p>
              </div>
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                  refreshing
                    ? "cursor-not-allowed border-white/10 bg-white/[0.05] text-[#8b90b3]"
                    : "border-violet-300/30 bg-gradient-to-r from-violet-500/80 to-blue-500/80 text-white shadow-[0_8px_24px_rgba(99,102,241,0.28)] hover:from-violet-400/90 hover:to-blue-400/90 hover:shadow-[0_10px_30px_rgba(99,102,241,0.4)]"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16.023 9.348h4.992V4.356M2.985 14.652v4.992h4.992m-4.74-4.992a8.25 8.25 0 0014.106 2.846M20.763 9.348A8.25 8.25 0 006.657 6.502"
                  />
                </svg>
                {refreshing ? "Refreshing…" : "Refresh feeds"}
              </button>
            </div>
          </div>
        </div>
        <div className="accent-line" />
      </header>

      <div className="border-b border-white/8 bg-white/[0.03] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 py-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9498bd]">
            Time window
          </span>
          <div className="flex flex-wrap gap-1.5">
            {WINDOWS.map((w) => (
              <button
                key={w.id}
                onClick={() => setWindowId(w.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  windowId === w.id
                    ? "border-violet-300/40 bg-violet-400/20 text-[#efeaff] shadow-[0_0_0_1px_rgba(167,139,250,0.15),0_6px_18px_rgba(124,92,255,0.2)]"
                    : "border-white/10 bg-white/[0.04] text-[#b8bcd9] hover:border-violet-300/25 hover:bg-white/[0.08] hover:text-[#e6e8fb]"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <div className="relative ml-1 min-w-[220px] flex-1 md:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#8b90b3]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.6-5.4a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Search signals…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] py-2 pl-9 pr-3 text-xs text-[#eef0ff] outline-none backdrop-blur-sm transition placeholder:text-[#7e83a8] focus:border-violet-300/40 focus:bg-white/[0.08] focus:shadow-[0_0_0_3px_rgba(167,139,250,0.12)]"
            />
          </div>
          <p className="ml-auto text-xs text-[#9498bd]">{itemCountNote}</p>
        </div>
      </div>

      <div className="border-b border-violet-400/15 bg-gradient-to-r from-violet-500/[0.10] via-blue-500/[0.07] to-cyan-500/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-6 py-2.5 text-center text-[13px]">
          <span className="inline-flex items-center gap-2 text-[#d9d3ff]">
            <span className="rounded-full border border-violet-300/30 bg-violet-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-200">
              Skill
            </span>
            <span className="text-[#cfd2ea]">Want this AI news brief inside your chatbot?</span>
          </span>
          <a
            href="https://www.agensi.io/skills/ai-news-research-skill"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-[#c4b5fd] underline decoration-violet-300/35 underline-offset-4 transition hover:text-[#e4dcff] hover:decoration-violet-300/70"
          >
            Get the AI News Research skill for Claude &amp; more
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 6H18m0 0v4.5M18 6l-7.5 7.5M6 6.75A2.25 2.25 0 003.75 9v9A2.25 2.25 0 006 20.25h9A2.25 2.25 0 0017.25 18v-3.75"
              />
            </svg>
          </a>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-300/80">
                  News panels
                </p>
                <h2 className="font-display text-3xl font-semibold tracking-tight text-[#f3f4ff]">
                  Latest updates from AI industry
                </h2>
              </div>
              <div className="hidden h-px flex-1 bg-gradient-to-r from-violet-400/30 via-blue-400/20 to-transparent md:block" />
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {PANELS.map((panel) => {
                const active = panel.id === selectedPanel;
                return (
                  <button
                    key={panel.id}
                    onClick={() => setSelectedPanel(panel.id)}
                    aria-pressed={active}
                    className={`group inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? "border-violet-300/30 bg-white/[0.09] shadow-[0_0_0_1px_rgba(167,139,250,0.14),0_10px_28px_rgba(15,12,40,0.35)]"
                        : "border-white/8 bg-white/[0.03] hover:border-white/16 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: panel.accent,
                        boxShadow: active ? `0 0 12px ${panel.accent}` : "none",
                      }}
                    />
                    <span className={`text-sm font-medium ${active ? "text-[#f2f3ff]" : "text-[#c9cce3]"}`}>
                      {panel.label}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        active
                          ? "border-white/15 bg-white/10 text-[#eef0ff]"
                          : "border-white/8 bg-white/[0.04] text-[#9ea3c7]"
                      }`}
                    >
                      {grouped[panel.id]?.length ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <article className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md shadow-[0_18px_50px_rgba(5,5,20,0.35)]">
              <header className="border-b border-white/10 bg-white/[0.04] px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-8 w-1 rounded-full"
                      style={{ background: `linear-gradient(180deg, ${panelMeta.accent}, transparent)` }}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-display text-xl font-semibold tracking-tight" style={{ color: panelMeta.accent }}>
                        {panelMeta.label}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#9ea3c7]">{panelMeta.subtitle}</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-[#d7d9f0]">
                    {panelItems.length} items
                  </span>
                </div>
              </header>
              <div className="space-y-3 p-4">
                {visibleItems.map((item) => (
                  <NewsCard key={item.id} item={item} />
                ))}
                {panelItems.length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-10 text-center">
                    <p className="text-sm text-[#b8bcd9]">No signals in this panel yet.</p>
                    <p className="mt-1 text-xs text-[#8488aa]">Refresh feeds or widen the time window.</p>
                  </div>
                )}
                {panelItems.length > PANEL_PAGE_SIZE && (
                  <button
                    onClick={() =>
                      setExpanded((prev) => ({ ...prev, [selectedPanel]: !prev[selectedPanel] }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-medium text-[#c4b5fd] transition hover:border-violet-300/30 hover:bg-white/[0.08] hover:text-[#ddd6fe]"
                  >
                    {showAll ? "Show less" : `Show ${panelItems.length - PANEL_PAGE_SIZE} more`}
                  </button>
                )}
              </div>
            </article>
          </section>

          <aside className="min-w-0">
            <div className="xl:sticky xl:top-24">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md shadow-[0_18px_50px_rgba(5,5,20,0.35)]">
                <header className="border-b border-white/10 bg-white/[0.04] px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300/80">
                        Signal overview
                      </p>
                      <h2 className="font-display text-lg font-semibold tracking-tight text-[#f3f4ff]">
                        Top 10 trending
                      </h2>
                      <p className="mt-1 text-[11px] text-[#9498bd]">
                        Keywords from the last {windowFor(windowId)?.label ?? "selected period"}.
                      </p>
                    </div>
                    <span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-violet-200">
                      Live
                    </span>
                  </div>
                </header>

                <div className="max-h-[60vh] space-y-2 overflow-y-auto overscroll-contain p-3 pr-2 xl:max-h-[calc(100vh-13rem)]">
                  {trends.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-6 text-center">
                      <p className="text-sm text-[#b8bcd9]">No trend signals yet.</p>
                      <p className="mt-1 text-xs text-[#8488aa]">Refresh feeds or widen the time window.</p>
                    </div>
                  ) : (
                    trends.map((trend, index) => (
                      <TrendRow key={`${trend.term}-${index}`} trend={trend} rank={index + 1} />
                    ))
                  )}
                </div>

                <div className="border-t border-white/8 px-4 py-3">
                  <p className="text-[10px] leading-relaxed text-[#7f85a8]">
                    Ranked by mentions, cross-panel spread, and signal strength.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <footer className="border-t border-white/8 px-6 py-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 text-[11px] text-[#8488aa]">
          <div className="flex items-center gap-2">
            <RobotMark className="h-4 w-4 opacity-70" />
            <span className="font-display tracking-wide text-[#a8accb]">AI News</span>
          </div>
          <p>Curated AI signals, linked to original sources.</p>
        </div>
      </footer>
    </div>
  );
}
