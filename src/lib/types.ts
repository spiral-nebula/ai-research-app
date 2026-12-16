export type Panel =
  | "research"
  | "silicon-valley"
  | "stock-market"
  | "politics"
  | "cyber-safety";

export type Item = {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt: string;
  snippet: string;
  authors?: string[];
  pdfUrl?: string;
  arxivUrl?: string;
  arxivId?: string;
  panel: Panel;
  kind: "paper" | "article";
};

export type SourceStatus = {
  id: string;
  name: string;
  ok: boolean;
  count: number;
  error?: string;
};

export type ArchiveFile = {
  generatedAt: string | null;
  items: Item[];
  sources?: SourceStatus[];
};

export type FeedResult = {
  items: Item[];
  statuses: SourceStatus[];
};

export const ARCHIVE_MAX = 8000;
export const TWO_YEARS_MS = 730 * 24 * 60 * 60 * 1000;
export const PAPER_CAP = 2000;
export const HN_CAP = 1000;
export const HF_CAP = 500;

export const WINDOWS = [
  { id: "24h", label: "24 hours", ms: 24 * 60 * 60 * 1000 },
  { id: "7d", label: "7 days", ms: 7 * 24 * 60 * 60 * 1000 },
  { id: "30d", label: "30 days", ms: 30 * 24 * 60 * 60 * 1000 },
  { id: "90d", label: "90 days", ms: 90 * 24 * 60 * 60 * 1000 },
  { id: "1y", label: "1 year", ms: 365 * 24 * 60 * 60 * 1000 },
  { id: "2y", label: "2 years", ms: TWO_YEARS_MS },
] as const;

export type WindowId = "all" | (typeof WINDOWS)[number]["id"];

export const PANELS = [
  {
    id: "research",
    label: "Research",
    subtitle: "Papers, studies and academic insights",
    accent: "#67e8f9",
  },
  {
    id: "silicon-valley",
    label: "Silicon Valley",
    subtitle: "Companies, founders, startups and what leaders are saying",
    accent: "#c4b5fd",
  },
  {
    id: "stock-market",
    label: "Stock Market",
    subtitle: "AI stocks, IPOs, earnings and share-price moves",
    accent: "#60a5fa",
  },
  {
    id: "politics",
    label: "Politics",
    subtitle: "AI policy, regulation, government, elections and political figures",
    accent: "#e879f9",
  },
  {
    id: "cyber-safety",
    label: "Cybersecurity / AI Safety",
    subtitle: "AI-driven attacks, breaches, rogue agents and safety concerns",
    accent: "#818cf8",
  },
] as const satisfies ReadonlyArray<{
  id: Panel;
  label: string;
  subtitle: string;
  accent: string;
}>;

export type PanelFilter = Panel | "all";
