import { SOURCES } from "./sources";
import type { Item, Panel } from "./types";

// Market signals that are strong enough to move a general-tech headline into
// the Stock Market panel. Deliberately excludes incidental words like
// "investment" or "investor" that appear in many company blog posts.
const STOCK_TITLE_RE =
  /\b(stocks?|shares|equities|equity|ipo|ipos|initial public offering|nasdaq|s&p ?500|dow jones|wall street|earnings|price targets?|market caps?|market capitali[sz]ation|tickers?|nyse|russell 1000|lock-?ups?|share unlock|share price|stock price|sell-?off|rally|bear market|bull market|valuation|valued at|credit rating|credit outlook|bond|debt|analysts?)\b/i;

const RESEARCH_RE =
  /\b(research(?:ers|paper|papers)?|stud(?:y|ies)|papers?|preprints?|arxiv|universit(?:y|ies)|academ(?:ia|ic)|scientists?|researchers?|professors?|laborator(?:y|ies)|benchmarks?|datasets?|technical reports?|workshops?|neurips|iclr|icml|acl|cvpr|journal|published|scientific|method|methods|algorithm|algorithms|training|evaluation)\b/i;

const AI_RE =
  /\b(ai|artificial intelligence|machine learning|deep learning|llm|llms|gpt|neural|transformer|generative|foundation model|multimodal|openai|anthropic|xai|grok|deepmind|gemini|claude|copilot|chatbot|diffusion|language model|nvidia|gpu|gpus|tpu|ai chips?|chipmaker|semiconductor|data cent(?:er|re)|hugging face|llama|mistral|deepseek|cohere|databricks|sam altman|elon musk|dario amodei|jensen huang|ai act|digital services act|digital markets act|gdpr|deepfakes?|nudification|algorithmic|cybersecurity|cyber ?attacks?|zero-?days?|ransomware|prompt injection|jailbreaks?|rogue agents?|ai safety|misalignment)\b/i;

const MARKET_RE =
  /\b(stocks?|equities|equity|shares?|ipo|ipos|nasdaq|s&p ?500|dow jones|wall street|markets?|earnings|guidance|analysts?|price targets?|valuation|valued at|investors?|investment|funding|trade|trading|rally|sell-?off|bubble|bear|bull|portfolio|dividend|revenue|profit|ticker|nyse|options?|short|buy|sold|price|prices|index|futures?)\b/i;

// Political/government signals in a headline. A market-focused headline still
// wins below, so "Nvidia shares fall on China rules" stays in Stock Market.
const POLITICS_TITLE_RE =
  /\b(trump|biden|president trump|president biden|president-elect|white house|congress(?:ional)?|senate|lawmakers?|legislator|legislation|executive order|government polic(?:y|ies)|public policy|regulations?|regulator(?:s|ry)?|antitrust|ftc|doj|sec|commerce secretary|lutnick|european|european union|european commission|europarl|parliament|brussels|eu ai act|eu ai office|ai act|digital services act|digital markets act|gdpr|elections?|midterms?|campaign|primary|gop|democrats?|republicans?|government|minister|no 10|state department|pentagon|national security|sanctions?|tariffs?|export controls?|chip controls?|hearings?|testif(?:y|ies|ied)|subcommittee|g20|nato|xi|ukraine|russia|putin|gaza|israel)\b|\bhuang\b[^.]{0,80}\b(scandal|affairs?|allegations?|investigat(?:ion|ed|ing)|congress|xi|trump|smuggl\w*|scrutiny|subpoena|hearing)\b/i;

// Company/ML uses of "policy" are not politics.
const COMPANY_POLICY_RE =
  /\b(usage policy|content guidelines|privacy policy|cookie policy|terms of (?:use|service)|community guidelines|developer policy|responsible ai policy|policy gradient|policy optimization|public policy at|policy @)\b/i;

// Stronger policy phrases from a snippet can classify a vaguely titled story.
const POLITICS_SNIPPET_RE =
  /\b(ai act|digital services act|digital markets act|eu ai office|executive order|congressional hearing|senate hearing|house hearing|export controls?|chip controls?|government polic(?:y|ies)|regulatory framework|midterm elections?|presidential election|lawmakers?|laws|government action|antitrust|sanctions?|tariffs?|national security|white house|congress|parliament|federal agency)\b/i;

// AI-enabled attacks, breaches, rogue agents and AI-safety incidents.
const CYBER_TITLE_RE =
  /\b(cyberattacks?|cyber attacks?|cybersecurity|hacks?|hackers?|hacking|breached|data breaches?|security breaches?|ai breaches?|data breach|ransomware|phishing|malware|zero-?days?|vulnerabilit(?:y|ies)|exploits?|prompt injection|jailbreaks?|rogue agents?|rogue ai|credential theft|exfiltrat\w*|safety incident|ai safety|misalignment|catastrophic risk|existential risk|loss of control|red[- ]team(?:ing)?|ai risk|ai (?:data )?breach|ai[- ]enabled (?:attack|hack|exploit|fraud|scam)|ai[- ]assisted (?:attack|hack|exploit|framework))\b/i;

const CYBER_SNIPPET_RE =
  /\b(ai[- ]assisted (?:framework|attack|hack|exploit)|ai agents? (?:found|exploited|hacked|took)|unauthorized actions?|conceal(?:ed|ing)? actions|prompt injection|jailbreak|rogue agent|data (?:leak|breach)|leaked (?:sensitive|secret|user) data|zero-?day|0-day|ransomware|malware|phishing|exfiltrat\w*|ai safety|misalignment|catastrophic risk|existential risk|loss of control|safety concerns?|deceptive (?:operation|recruitment|use)|influence operation|coordinated inauthentic)\b/i;

/** Sources whose output is dedicated AI-security/safety coverage. */
const CYBER_SOURCE_IDS = new Set(["ars-security"]);

/** Sources whose output is dedicated AI-policy/political coverage. */
const POLITICS_SOURCE_IDS = new Set([
  "eu-digital-strategy",
  "bbc-politics",
  "guardian-politics",
  "nist-news",
]);

/** Sources whose output is market/finance coverage, not general tech news. */
const MARKET_SOURCE_IDS = new Set([
  "yahoo-finance",
  "marketwatch",
  "cnbc-markets",
  "cnbc-markets-insider",
  "seeking-alpha",
  "nasdaq-markets",
  "investing-com",
  "cassandra-unchained",
  "big-technology",
]);

/** Sources whose output is primarily papers or academic research. */
const RESEARCH_SOURCE_IDS = new Set([
  "arxiv",
  "hf-papers",
  "google-research",
  "microsoft-research",
  "anthropic-research",
  "mit-news",
  "mit-tech-review",
]);

export function mentionsAi(text: string): boolean {
  return AI_RE.test(text);
}

export function mentionsMarket(text: string): boolean {
  return MARKET_RE.test(text);
}

export function isMarketSource(sourceId: string): boolean {
  return MARKET_SOURCE_IDS.has(sourceId);
}

export function isPoliticsSource(sourceId: string): boolean {
  return POLITICS_SOURCE_IDS.has(sourceId);
}

export function isCyberSource(sourceId: string): boolean {
  return CYBER_SOURCE_IDS.has(sourceId);
}

export function classifyPanel(input: {
  title: string;
  snippet: string;
  sourceId: string;
  kind: "paper" | "article";
  defaultPanel?: Panel;
}): Panel {
  const text = `${input.title} ${input.snippet ?? ""}`;
  const marketHeadline = STOCK_TITLE_RE.test(input.title);

  // Papers and research-desk feeds belong in Research even when they touch policy.
  if (
    input.kind === "paper" ||
    RESEARCH_SOURCE_IDS.has(input.sourceId) ||
    input.defaultPanel === "research"
  ) {
    return "research";
  }

  // Cyber/AI-safety incidents beat politics and default panels, unless the
  // headline is clearly a market story (shares, IPO, earnings, etc.).
  if (
    !marketHeadline &&
    (CYBER_SOURCE_IDS.has(input.sourceId) ||
      input.defaultPanel === "cyber-safety" ||
      CYBER_TITLE_RE.test(input.title) ||
      CYBER_SNIPPET_RE.test(text))
  ) {
    return "cyber-safety";
  }

  // Politics beats the default market/company panel unless the headline is
  // clearly about the market (shares, IPO, earnings, credit rating, etc.).
  if (
    !marketHeadline &&
    !COMPANY_POLICY_RE.test(input.title) &&
    (POLITICS_SOURCE_IDS.has(input.sourceId) ||
      input.defaultPanel === "politics" ||
      POLITICS_TITLE_RE.test(input.title) ||
      POLITICS_SNIPPET_RE.test(text))
  ) {
    return "politics";
  }

  // Dedicated market feeds and finance newsletters belong to the market desk.
  if (MARKET_SOURCE_IDS.has(input.sourceId) || input.defaultPanel === "stock-market") {
    return "stock-market";
  }

  if (marketHeadline) {
    return "stock-market";
  }

  if (RESEARCH_RE.test(text)) {
    return "research";
  }

  // Everyone else is a company, startup, founder or personality story from Silicon Valley.
  return input.defaultPanel ?? "silicon-valley";
}

/**
 * Rebuilds the panel for an archived item. Older archives used a `lane` field
 * with different values; reclassifying keeps them consistent with new items.
 */
export function normalizeItem(item: Item): Item {
  const panel = classifyPanel({
    title: item.title,
    snippet: item.snippet,
    sourceId: item.sourceId,
    kind: item.kind,
    defaultPanel: SOURCES.find((source) => source.id === item.sourceId)?.defaultPanel,
  });
  return panel === item.panel ? item : { ...item, panel };
}
