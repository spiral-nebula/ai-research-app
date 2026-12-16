import type { Item, Panel } from "./types";
import { PANELS } from "./types";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "how",
  "in", "is", "it", "its", "of", "on", "or", "that", "the", "this", "to",
  "was", "were", "will", "with", "via", "vs", "into", "after", "before",
  "over", "under", "about", "than", "then", "but", "if", "so", "what",
  "when", "where", "which", "who", "why", "all", "any", "some", "such",
  "more", "most", "less", "very", "just", "also", "even", "still", "here",
  "there", "out", "off", "again", "once", "not", "no", "up", "down",
  "says", "said", "say", "can", "could", "may", "might", "would", "should",
  "have", "has", "had", "do", "does", "did", "get", "gets", "got", "getting",
  "make", "makes", "made", "making", "use", "uses", "using", "used",
  "show", "shows", "shown", "reveals", "revealed", "reveal",
  "report", "reports", "reported", "according", "amid", "behind", "inside",
  "against", "while", "during", "between", "your", "our", "their", "them",
  "they", "we", "you", "he", "she", "his", "her", "new", "latest", "now",
  "next", "week", "month", "year", "years", "day", "days", "today",
  "yesterday", "tomorrow", "big", "top", "best", "better", "good", "high",
  "low", "old", "real", "key", "main", "major", "first", "second", "third",
  "one", "two", "three", "four", "five", "million", "billion", "trillion",
  "percent", "per", "ceo", "cto", "introducing", "introduces", "introduced",
  "launching", "launched", "announcing", "announced", "announces",
  "building", "built", "moving", "taking", "looking", "coming", "going",
  "growing", "rising", "turning", "become", "becomes", "becoming",
  "want", "wants", "think", "thinks", "know", "knows", "explains",
  "explained", "calls", "called", "finds", "found", "puts", "put",
  "sees", "seen", "gives", "given", "takes", "took", "brings", "brought",
  "lets", "let", "keep", "keeps", "kept", "starts", "started",
  "offers", "offered", "adds", "added", "helps", "helped",
  "joins", "joined", "leads", "led", "wins", "won",
  "without", "within", "across", "through", "every", "another", "much",
  "many", "own", "same", "other", "others", "only", "too", "back",
  "way", "ways", "part", "parts", "end", "thing", "things", "lot",
  "look", "step", "steps", "role", "case", "cases", "story", "stories",
  "post", "posts", "issue", "issues", "problem", "problems", "question",
  "questions", "answer", "answers", "move", "moves", "push", "pull",
  "era", "moment", "change", "changes", "shift", "shifts", "impact",
  "future", "really", "actually", "already", "just", "yet", "ever",
  "near", "far", "long", "short", "early", "late",
  "decision", "decisions", "generation", "generations", "transform",
  "transformation", "opportunity", "opportunities", "challenge",
  "challenges", "approach", "approaches", "development", "developments",
  "experience", "experiences", "performance", "results", "result",
  "number", "numbers", "level", "levels", "value", "values",
]);

const GENERIC_TERMS = new Set([
  "ai", "artificial", "intelligence", "machine", "learning", "deep", "neural",
  "network", "networks", "model", "models", "llm", "llms", "gpt", "chatbot",
  "chatbots", "bot", "bots", "assistant", "assistants", "genai",
  "generative", "foundation", "transformer", "language", "large",
  "tech", "technology", "technologies", "company", "companies", "startup",
  "startups", "business", "industry", "market", "markets", "stock", "stocks",
  "platform", "platforms", "tool", "tools", "system", "systems", "software",
  "hardware", "product", "products", "service", "services", "app", "apps",
  "feature", "features", "update", "updates", "launch", "launches", "release",
  "releases",
  "data", "training", "train", "trained", "inference", "compute", "cloud",
  "agent", "agents", "agentic", "automation", "automated", "work", "works",
  "working", "help", "helps", "need", "needs", "world", "global", "state",
  "plan", "plans", "future", "power", "digital", "online", "internet",
  "users", "user", "people", "human", "humans", "research", "researchers",
  "paper", "papers", "study", "studies", "team", "teams", "labs", "lab",
  "open", "source", "code", "build", "developer", "developers",
  "engineering", "engineer", "engineers", "science", "scientist", "scientists",
  "video", "image", "images", "text", "voice", "audio", "content",
  "innovation", "innovations", "ecosystem", "landscape", "trend", "trends",
  "insight", "insights", "analysis", "guide", "review",
]);

const ENTITY_TERMS = new Set([
  "openai", "anthropic", "nvidia", "deepseek", "xai", "mistral", "meta",
  "google", "microsoft", "apple", "amazon", "tesla", "spacex", "palantir",
  "amd", "intel", "tsmc", "qualcomm", "oracle", "salesforce", "bytedance",
  "alibaba", "tencent", "baidu", "samsung", "softbank", "arm",
  "claude", "chatgpt", "gemini", "grok", "copilot", "sora", "llama", "qwen",
  "midjourney", "perplexity", "cursor", "stargate", "figma",
  "altman", "musk", "huang", "zuckerberg", "nadella", "amodei",
  "trump", "biden", "congress", "senate", "eu", "china", "us",
]);

// Concrete/event/tech anchors that make a keyword worth showing.
const ANCHOR_TERMS = new Set([
  // companies/products/entities
  ...ENTITY_TERMS,
  // market
  "ipo", "earnings", "valuation", "funding", "acquisition", "merger",
  "antitrust", "lawsuit", "tariff", "tariffs", "crash", "selloff", "rally",
  "surge", "slump", "shares", "nasdaq", "dow",
  // security/safety
  "breach", "breaches", "hack", "hacked", "hacking", "ransomware", "malware",
  "spyware", "phishing", "jailbreak", "deepfake", "deepfakes", "cyberattack",
  "cybersecurity", "vulnerability", "exploit", "leak", "leaked",
  // policy
  "regulation", "regulations", "policy", "ban", "banned", "law", "act",
  "election", "elections", "hearing", "subpoena", "sanction", "sanctions",
  // frontier tech
  "robotics", "robot", "robots", "humanoid", "drone", "drones",
  "swarm", "swarms", "reasoning", "quantum", "fusion", "nuclear",
  "semiconductor", "semiconductors", "chip", "chips", "gpu", "gpus",
  "datacenter", "datacenters", "supercomputer",
  "biotech", "medical", "healthcare", "climate", "energy",
  // product/model signals
  "benchmark", "benchmarks", "agentic", "multimodal", "wearable", "wearables",
]);

const ANCHOR_PATTERNS: Array<{ re: RegExp; boost: number; why: string }> = [
  { re: /\b(ipo|initial public offering)\b/i, boost: 5, why: "market move" },
  { re: /\b(earnings|revenue|valuation|funding round|series [a-d])\b/i, boost: 3.5, why: "market move" },
  { re: /\b(acquisition|acquire[sd]?|merger|buyout)\b/i, boost: 3.5, why: "market move" },
  { re: /\b(stock|shares|crash|selloff|rally|surge|slump|drop)\b/i, boost: 3, why: "market move" },
  { re: /\b(breach|hack(?:ed|ing)?|ransomware|malware|spyware|phishing|jailbreak|exploit|cyberattack|leak)\b/i, boost: 4, why: "security signal" },
  { re: /\b(prompt injection|data leak|rogue agent)\b/i, boost: 4, why: "security signal" },
  { re: /\b(regulation|policy|law|act|ban(?:ned)?|export controls?|antitrust|sanctions?|hearing)\b/i, boost: 3.2, why: "policy signal" },
  { re: /\b(multi[- ]agent|agent swarm|swarm(?:s)?)\b/i, boost: 4.5, why: "frontier tech" },
  { re: /\b(world model|reasoning model|foundation model)\b/i, boost: 3.5, why: "frontier tech" },
  { re: /\b(robotics|humanoid|autonomous|self-driving)\b/i, boost: 3.2, why: "frontier tech" },
  { re: /\b(quantum|fusion|nuclear|supercomputer)\b/i, boost: 3, why: "frontier tech" },
  { re: /\b(data ?center|datacenter|gpu|chip(?:s)?|semiconductor)\b/i, boost: 2.8, why: "infra signal" },
  { re: /\b(benchmark|breakthrough|record)\b/i, boost: 2.2, why: "high signal" },
];

export type TrendKeyword = {
  term: string;
  count: number;
  score: number;
  why: string;
  panels: Panel[];
};

type TermScore = {
  count: number;
  signal: number;
  anchor: boolean;
  phraseWords: number;
  panels: Set<Panel>;
};

function cleanToken(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9.-]/g, "").replace(/^[.-]+|[.-]+$/g, "");
}

function tokenize(title: string): string[] {
  return title
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/\s+/)
    .map(cleanToken)
    .filter(Boolean)
    .filter((w) => w.length > 1)
    .filter((w) => !STOP_WORDS.has(w));
}

function isVersionToken(token: string): boolean {
  return /^v?\d+(?:\.\d+){0,2}[a-z]?$/.test(token) || /^o\d+[a-z]?$/.test(token) || /^\d+[a-z]$/.test(token);
}

function hasAnchor(term: string): boolean {
  const parts = term.split(/\s+/).filter(Boolean);
  if (parts.some((p) => ANCHOR_TERMS.has(p))) return true;
  if (parts.some((p) => ENTITY_TERMS.has(p))) return true;
  if (parts.some((p) => isVersionToken(p))) return parts.some((p) => ENTITY_TERMS.has(p) || ANCHOR_TERMS.has(p) || (!GENERIC_TERMS.has(p) && !STOP_WORDS.has(p)));
  return ANCHOR_PATTERNS.some((p) => p.re.test(term));
}

function isUsefulPhrase(phrase: string): boolean {
  const parts = phrase.split(" ").filter(Boolean);
  if (parts.length === 0) return false;
  if (parts.length === 1) {
    const w = parts[0];
    if (GENERIC_TERMS.has(w) || STOP_WORDS.has(w)) return false;
    return ENTITY_TERMS.has(w) || (ANCHOR_TERMS.has(w) && w.length >= 4);
  }
  if (parts.every((p) => GENERIC_TERMS.has(p) || STOP_WORDS.has(p))) return false;
  const meaningful = parts.filter((p) => !GENERIC_TERMS.has(p) && !STOP_WORDS.has(p));
  if (meaningful.length === 0) return false;
  if (!hasAnchor(phrase)) return false;
  // avoid phrases that are mostly generic with one weak anchor
  const genericCount = parts.filter((p) => GENERIC_TERMS.has(p)).length;
  if (genericCount >= 2 && meaningful.length < 2) return false;
  return true;
}

function ngrams(tokens: string[], n: number): string[] {
  const out: string[] = [];
  for (let i = 0; i <= tokens.length - n; i += 1) {
    const slice = tokens.slice(i, i + n);
    // don't start/end with a purely generic connector-like token
    if (slice.length > 1 && (GENERIC_TERMS.has(slice[0]) && !ENTITY_TERMS.has(slice[0]) && !ANCHOR_TERMS.has(slice[0]))) {
      // allow if second token is an entity (e.g. "ai nvidia" dropped but "nvidia ai" not produced)
    }
    out.push(slice.join(" "));
  }
  return out;
}

function signalScore(text: string): number {
  let score = 0;
  for (const p of ANCHOR_PATTERNS) {
    if (p.re.test(text)) score += p.boost;
  }
  return score;
}

function panelLabel(id: Panel): string {
  return PANELS.find((p) => p.id === id)?.label ?? id;
}

function whyFor(term: string, info: TermScore): string {
  const panelNames = Array.from(info.panels).map(panelLabel);
  const panelText =
    panelNames.length === 0
      ? ""
      : panelNames.length === 1
        ? panelNames[0]
        : panelNames.length === 2
          ? `${panelNames[0]} + ${panelNames[1]}`
          : `${panelNames[0]} + ${panelNames.length - 1} more`;

  const bits: string[] = [];
  bits.push(`${info.count} mention${info.count === 1 ? "" : "s"}`);
  if (panelText) bits.push(panelText);

  const lower = term.toLowerCase();
  const matched = ANCHOR_PATTERNS.find((p) => p.re.test(lower));
  if (matched) bits.push(matched.why);
  else if (info.panels.size > 1) bits.push("cross-panel");
  return bits.join(" · ");
}

function normalizeTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b(swarms)\b/g, "swarm")
    .replace(/\b(datacenters)\b/g, "datacenter")
    .replace(/\b(gpus)\b/g, "gpu")
    .replace(/\b(chips)\b/g, "chip")
    .trim();
}

function extractEntityPhrases(title: string): string[] {
  const found: string[] = [];
  const patterns: RegExp[] = [
    /\b(claude|gpt|gemini|llama|grok|deepseek|qwen|mistral|sora|gemma|copilot|chatgpt)\s*[- ]?\d+(?:\.\d+)?[a-z]?\b/gi,
    /\b(openai|anthropic|nvidia|google|microsoft|meta|apple|amazon|tesla|intel|amd|xai|deepseek|mistral|palantir|tsmc)\s+(?:stock|shares|ipo|earnings|crash|drop|surge|rally|deal|lawsuit|chip|chips|gpu|gpus|valuation|funding|partnership)\b/gi,
    /\b(multi[- ]agent(?:\s+system)?|agent swarm(?:s)?|world model(?:s)?|reasoning model(?:s)?|export controls?|data centers?|prompt injection|rogue agent(?:s)?|ai safety|ai regulation|self-driving car(?:s)?|humanoid robot(?:s)?)\b/gi,
    /\b(nvidia|anthropic|openai|xai|deepseek|mistral|tesla|apple|google|microsoft|meta)\s+(?:launch|launches|deal|ban|probe|lawsuit|hearing|outage|breach)\b/gi,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(title)) !== null) {
      found.push(m[0].trim());
    }
  }
  return found;
}

export function buildTrends(items: Item[], windowMs?: number): TrendKeyword[] {
  const now = Date.now();
  const defaultWindow = 3 * 30 * 24 * 60 * 60 * 1000;
  const window = windowMs ?? defaultWindow;
  const cutoff = now - window;

  const recent = items.filter((item) => {
    const t = Date.parse(item.publishedAt);
    return !Number.isNaN(t) && t >= cutoff;
  });

  if (recent.length === 0) return [];

  const scores = new Map<string, TermScore>();

  const add = (rawTerm: string, signal: number, panel: Panel) => {
    const term = normalizeTerm(rawTerm);
    if (!term) return;
    if (!isUsefulPhrase(term)) return;

    const parts = term.split(" ");
    const anchor = hasAnchor(term);
    const existing = scores.get(term);
    if (existing) {
      existing.count += 1;
      existing.signal = Math.max(existing.signal, signal);
      existing.anchor = existing.anchor || anchor;
      existing.panels.add(panel);
      existing.phraseWords = Math.max(existing.phraseWords, parts.length);
    } else {
      scores.set(term, {
        count: 1,
        signal,
        anchor,
        phraseWords: parts.length,
        panels: new Set([panel]),
      });
    }
  };

  for (const item of recent) {
    const title = item.title ?? "";
    const text = `${title} ${item.snippet ?? ""}`;
    const signal = signalScore(text);
    const tokens = tokenize(title);
    const seen = new Set<string>();

    // High-value entity/model phrases extracted directly.
    for (const p of extractEntityPhrases(title)) seen.add(normalizeTerm(p));

    for (const tg of ngrams(tokens, 3)) {
      if (isUsefulPhrase(tg)) seen.add(tg);
    }
    for (const bg of ngrams(tokens, 2)) {
      if (isUsefulPhrase(bg)) seen.add(bg);
    }
    for (const tok of tokens) {
      if (isUsefulPhrase(tok) && (ENTITY_TERMS.has(tok) || (ANCHOR_TERMS.has(tok) && !GENERIC_TERMS.has(tok)))) {
        seen.add(tok);
      }
    }

    for (const term of seen) add(term, signal, item.panel);
  }

  const ranked = Array.from(scores.entries())
    .filter(([, v]) => v.count >= 2 && v.anchor)
    .map(([term, v]) => {
      const phraseBonus = v.phraseWords >= 3 ? 1.7 : v.phraseWords === 2 ? 1.35 : 0.8;
      const panelBonus = 1 + Math.min(v.panels.size - 1, 3) * 0.1;
      const score = v.count * (1 + v.signal * 0.3) * phraseBonus * panelBonus;
      return { term, info: v, score };
    })
    .sort((a, b) => b.score - a.score || b.info.count - a.info.count || b.info.signal - a.info.signal);

  const picked: Array<{ term: string; info: TermScore; score: number }> = [];
  for (const entry of ranked) {
    const termWords = entry.term.split(" ");
    const overlaps = picked.some((p) => {
      const pWords = p.term.split(" ");
      if (entry.term === p.term) return true;
      if (entry.term.includes(p.term) || p.term.includes(entry.term)) return true;
      const shared = termWords.filter((w) => pWords.includes(w)).length;
      return shared >= Math.min(termWords.length, pWords.length) && Math.min(termWords.length, pWords.length) > 1;
    });
    if (overlaps) {
      // Prefer the longer/more specific phrase when overlapping.
      const existingIdx = picked.findIndex((p) => {
        const pWords = p.term.split(" ");
        if (entry.term.includes(p.term) || p.term.includes(entry.term)) return true;
        const shared = termWords.filter((w) => pWords.includes(w)).length;
        return shared >= Math.min(termWords.length, pWords.length) && Math.min(termWords.length, pWords.length) > 1;
      });
      if (existingIdx >= 0) {
        const ex = picked[existingIdx];
        if (entry.info.phraseWords > ex.info.phraseWords && entry.info.count >= Math.max(2, ex.info.count - 1)) {
          picked[existingIdx] = entry;
        }
      }
      continue;
    }
    picked.push(entry);
    if (picked.length >= 10) break;
  }

  return picked
    .sort((a, b) => b.score - a.score || b.info.count - a.info.count)
    .slice(0, 10)
    .map(({ term, info, score }) => ({
      term,
      count: info.count,
      score,
      why: whyFor(term, info),
      panels: Array.from(info.panels),
    }));
}
