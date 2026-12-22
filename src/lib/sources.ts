import type { Panel } from "./types";

export type SourceKind = "rss" | "arxiv" | "hn" | "hn-comments" | "hf";

export type Source = {
  id: string;
  name: string;
  kind: SourceKind;
  defaultPanel: Panel;
  url?: string;
  /** Keep only items whose link is on this host (anthropic.com). */
  linkHost?: string;
  /** Drop posts that are not about AI. Used for broad company/market blogs. */
  requireAiTerms?: boolean;
  /** Drop posts that are not about markets/investing. Used for finance newsletters. */
  requireMarketTerms?: boolean;
};

export const SOURCES: Source[] = [
  {
    id: "openai",
    name: "OpenAI",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://openai.com/news/rss.xml",
  },
  {
    id: "deepmind",
    name: "Google DeepMind",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://deepmind.google/blog/rss.xml",
  },
  {
    id: "google-ai",
    name: "Google AI",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://blog.google/technology/ai/rss/",
  },
  {
    id: "google-research",
    name: "Google Research",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://research.google/blog/rss/",
  },
  {
    id: "mistral",
    name: "Mistral",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://mistral.ai/news/rss",
  },
  {
    id: "huggingface-blog",
    name: "Hugging Face",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://huggingface.co/blog/feed.xml",
  },
  {
    id: "microsoft-research",
    name: "Microsoft Research",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://www.microsoft.com/en-us/research/feed/",
    requireAiTerms: true,
  },
  {
    id: "nvidia",
    name: "NVIDIA",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://blogs.nvidia.com/feed/",
    requireAiTerms: true,
  },
  {
    id: "anthropic-news",
    name: "Anthropic",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml",
    linkHost: "anthropic.com",
  },
  {
    id: "anthropic-research",
    name: "Anthropic Research",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_research.xml",
    linkHost: "anthropic.com",
  },
  {
    id: "techcrunch",
    name: "TechCrunch",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
  },
  {
    id: "verge",
    name: "The Verge",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
  },
  {
    id: "ars",
    name: "Ars Technica",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://arstechnica.com/ai/feed/",
  },
  {
    id: "mit-tech-review",
    name: "MIT Technology Review",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://www.technologyreview.com/topic/artificial-intelligence/feed",
  },
  {
    id: "wired",
    name: "Wired",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://www.wired.com/feed/tag/ai/latest/rss",
  },
  {
    id: "mit-news",
    name: "MIT News",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://news.mit.edu/topic/mitartificial-intelligence2-rss.xml",
  },
  {
    id: "hacker-news",
    name: "Hacker News",
    kind: "hn",
    defaultPanel: "silicon-valley",
  },
  {
    id: "arxiv",
    name: "arXiv",
    kind: "arxiv",
    defaultPanel: "research",
  },
  {
    id: "hf-papers",
    name: "Hugging Face Papers",
    kind: "hf",
    defaultPanel: "research",
  },
  {
    id: "cnbc-markets",
    name: "CNBC Markets",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20409666",
    requireAiTerms: true,
  },
  {
    id: "yahoo-finance",
    name: "Yahoo Finance",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=NVDA,AMD,MSFT,GOOGL,TSM,ORCL,META,AMZN,IBM,AVGO,SMCI,CRWV,ANT&region=US&lang=en-US",
    requireAiTerms: true,
  },
  {
    id: "marketwatch",
    name: "MarketWatch",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    requireAiTerms: true,
  },
  {
    id: "cnbc-tech",
    name: "CNBC Tech",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://www.cnbc.com/id/19854910/device/rss/rss.html",
    requireAiTerms: true,
  },
  {
    id: "cnbc-markets-insider",
    name: "CNBC Markets Insider",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://www.cnbc.com/id/15839069/device/rss/rss.html",
    requireAiTerms: true,
  },
  {
    id: "seeking-alpha",
    name: "Seeking Alpha",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://seekingalpha.com/market_currents.xml",
    requireAiTerms: true,
    requireMarketTerms: true,
  },
  {
    id: "nasdaq-markets",
    name: "Nasdaq Markets",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://www.nasdaq.com/feed/rssoutbound?category=Markets",
    requireAiTerms: true,
  },
  {
    id: "investing-com",
    name: "Investing.com",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://www.investing.com/rss/news_25.rss",
    requireAiTerms: true,
  },
  {
    id: "cassandra-unchained",
    name: "Cassandra Unchained (Substack)",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://michaeljburry.substack.com/feed",
    requireMarketTerms: true,
  },
  {
    id: "big-technology",
    name: "Big Technology (Substack)",
    kind: "rss",
    defaultPanel: "stock-market",
    url: "https://bigtechnology.substack.com/feed",
    requireMarketTerms: true,
  },
  {
    id: "eu-digital-strategy",
    name: "European Commission — Digital Strategy",
    kind: "rss",
    defaultPanel: "politics",
    url: "https://digital-strategy.ec.europa.eu/en/rss.xml",
    requireAiTerms: true,
  },
  {
    id: "bbc-technology",
    name: "BBC Technology",
    kind: "rss",
    defaultPanel: "silicon-valley",
    url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    requireAiTerms: true,
  },
  {
    id: "bbc-politics",
    name: "BBC Politics",
    kind: "rss",
    defaultPanel: "politics",
    url: "https://feeds.bbci.co.uk/news/politics/rss.xml",
    requireAiTerms: true,
  },
  {
    id: "guardian-politics",
    name: "The Guardian — Politics",
    kind: "rss",
    defaultPanel: "politics",
    url: "https://www.theguardian.com/politics/rss",
    requireAiTerms: true,
  },
  {
    id: "nist-news",
    name: "NIST News",
    kind: "rss",
    defaultPanel: "politics",
    url: "https://www.nist.gov/news-events/news/rss.xml",
    requireAiTerms: true,
  },
  {
    id: "ars-security",
    name: "Ars Technica — Security",
    kind: "rss",
    defaultPanel: "cyber-safety",
    url: "https://arstechnica.com/security/feed/",
    requireAiTerms: true,
  },
];

export const HN_QUERY =
  'LLM OR OpenAI OR Anthropic OR xAI OR Grok OR ChatGPT OR "artificial intelligence"';

export const ARXIV_CATEGORIES = ["cs.AI", "cs.LG", "cs.CL", "cs.CV"] as const;
