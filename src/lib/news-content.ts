import type {
  GeneralNewsContent,
  MatchPreviewContent,
  ExpertPerspectiveContent,
  ExpertPick,
  FaqItem,
  NewsSource,
  SeoFields,
  ParsedNewsContent,
} from "@/type/fastapi/news";

function coerceStringArray(value: unknown): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).map((item) =>
      String(item),
    );
  }
  return [String(value)];
}

function coerceSources(value: unknown): NewsSource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        item != null && typeof item === "object",
    )
    .map((item) => ({
      title: String(item.title ?? ""),
      url: String(item.url ?? ""),
    }))
    .filter((source) => source.title || source.url);
}

// Guard against generation bugs that leaked the `expert_pick` object into
// `paragraphs` as raw JSON text (seen in production expert articles, Jun–Aug 2026).
const LEAK_PATTERNS = [
  /^\s*[[{]/,
  /expert_pick/,
  /"(team|confidence|reasons|key_stats)"\s*:/,
  /^\s*(team|confidence|reasons|key_stats)\s*[:{]?\s*$/,
];

function isLeakedJson(paragraph: string): boolean {
  return LEAK_PATTERNS.some((re) => re.test(paragraph));
}

// Junk that the generator left at the END of `paragraphs` from 2026-06 to 2026-11: the model
// did not close the list and kept writing the next key ("sources", "sources=[{"), filler
// ("sources_used_placeholder", "sources yanked?"), bare URLs, source headlines, and — in
// 43% of match previews — the betting tips again. In production 233 of 433 previews and
// 128 of 456 daily reports carried some of it, in every language (the junk was translated
// too). ats-news no longer produces it; this keeps the stored articles readable.
const STRUCTURE_PATTERNS = [
  /^\s*[\]}]/, // stray closing bracket: "],"
  /[[{]\s*"?\s*$/, // ends by opening a structure: "sources [{"
  /[:=：]\s*[[{]/, // key:[  key={
  /placeholder/i,
];
const BARE_URL = /^(?:url\s+\S*\s*)?https?:\/\/\S+$/i;
// "<Market> @ <price> — <reason>": a betting tip, never the start of a paragraph. The market
// may contain a decimal ("Over 2.5 Goals @ 1.90 — …") but no sentence has ended before the "@".
const TIP_SHAPE = /^(?:[^\n.!?。！？]|\.(?=\d)){2,80}?\s?@\s?\d+(?:\.\d+)?\s?[—–-]{1,2}\s?/;

// Real paragraphs are 470+ characters in English and 115+ in Chinese / Japanese; the junk
// is short (a key name, a headline, a one-line tip). CJK characters count double so one
// floor works for every language. The shortest real paragraph ever stored weighs 108.
const MIN_PARAGRAPH_WEIGHT = 100;
const WIDE_CHARACTER = /[\u3000-\u9fff\uff00-\uffef]/g;

function textWeight(text: string): number {
  return text.length + (text.match(WIDE_CHARACTER)?.length ?? 0);
}

function isJunkText(text: string): boolean {
  return (
    isLeakedJson(text) ||
    STRUCTURE_PATTERNS.some((re) => re.test(text)) ||
    BARE_URL.test(text)
  );
}

// Deliberately NOT filtered: full sentences that begin "Sources used …". Old daily reports
// (2026-06 to 2026-08) have about 70 of them and many carry real analysis after that opening.
function isJunkParagraph(paragraph: string): boolean {
  return isJunkText(paragraph) || textWeight(paragraph) < MIN_PARAGRAPH_WEIGHT;
}

function coerceParagraphs(value: unknown): string[] {
  const paragraphs = coerceStringArray(value)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
  const kept = paragraphs.filter((paragraph) => !isJunkParagraph(paragraph));
  // Never blank an article: if nothing passes, fall back to the old, looser filter.
  return kept.length > 0
    ? kept
    : paragraphs.filter((paragraph) => !isLeakedJson(paragraph));
}

// One-line items (betting tips, reasons, key stats): drop empty strings, leftover structure
// and stray key names ("sources", "來源", "出典", "key_stats" and its translations). No
// length floor beyond that: real key stats are as short as "PAOK form: 0%" / "和局機率：45%".
const STRAY_KEY_NAMES = new Set(["key_stats", "關鍵數據", "关键数据", "主要スタッツ"]);

function coerceListItems(value: unknown): string[] {
  return coerceStringArray(value)
    .map((item) => item.trim())
    .filter(
      (item) =>
        textWeight(item) >= 8 &&
        !STRAY_KEY_NAMES.has(item.toLowerCase()) &&
        !isJunkText(item),
    );
}

// A preview paragraph that is really the betting tips: an exact copy of one, several of
// them joined by line breaks, or a line in the tip format.
function isTipCopy(paragraph: string, tips: Set<string>): boolean {
  if (TIP_SHAPE.test(paragraph)) return true;
  const lines = paragraph
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0 && lines.every((line) => tips.has(line));
}

// SEO block (meta_description / key_takeaways / faq) — optional on every content type.
function coerceSeoFields(parsed: Record<string, unknown>): SeoFields {
  const meta =
    typeof parsed.meta_description === "string"
      ? parsed.meta_description.trim()
      : "";

  const takeaways = Array.isArray(parsed.key_takeaways)
    ? parsed.key_takeaways
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && !isLeakedJson(item))
    : [];

  const faq: FaqItem[] = Array.isArray(parsed.faq)
    ? parsed.faq
        .filter(
          (item): item is Record<string, unknown> =>
            item != null && typeof item === "object",
        )
        .map((item) => ({
          question: typeof item.question === "string" ? item.question.trim() : "",
          answer: typeof item.answer === "string" ? item.answer.trim() : "",
        }))
        .filter((item) => item.question && item.answer)
    : [];

  return {
    meta_description: meta || null,
    key_takeaways: takeaways,
    faq,
  };
}

function coerceExpertPick(value: unknown): ExpertPick | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const pick = value as Record<string, unknown>;
  const team = typeof pick.team === "string" ? pick.team.trim() : "";
  const confidence = String(pick.confidence ?? "").toLowerCase();
  if (!team || team.toLowerCase() === "unknown") return null;
  if (confidence !== "high" && confidence !== "medium" && confidence !== "low") {
    return null;
  }
  const clean = (list: unknown) =>
    Array.isArray(list)
      ? coerceListItems(
          list.filter((item): item is string => typeof item === "string"),
        )
      : [];
  const keyStats = clean(pick.key_stats);
  return {
    team,
    confidence,
    // The same overrun sometimes repeated the key stats inside `reasons`.
    reasons: clean(pick.reasons).filter((reason) => !keyStats.includes(reason)),
    key_stats: keyStats,
  };
}

function normalizeGeneralNews(
  parsed: Record<string, unknown>,
): GeneralNewsContent | null {
  if (!Array.isArray(parsed.events)) return null;

  const events = parsed.events
    .filter(
      (item): item is Record<string, unknown> =>
        item != null && typeof item === "object",
    )
    .map((event) => ({
      headline: String(event.headline ?? ""),
      paragraphs: coerceParagraphs(event.paragraphs),
      sources: coerceSources(event.sources),
    }))
    .filter((event) => event.headline || event.paragraphs.length > 0);

  if (events.length === 0) return null;

  return {
    type: "general_news",
    league: String(parsed.league ?? ""),
    date: String(parsed.date ?? ""),
    events,
    ...coerceSeoFields(parsed),
  };
}

function normalizeMatchPreview(
  parsed: Record<string, unknown>,
): MatchPreviewContent | null {
  if (!Array.isArray(parsed.paragraphs)) return null;

  const bettingTips = coerceListItems(parsed.betting_tips);
  const tips = new Set(bettingTips);
  const all = coerceParagraphs(parsed.paragraphs);
  const withoutTips = all.filter((paragraph) => !isTipCopy(paragraph, tips));
  const paragraphs = withoutTips.length > 0 ? withoutTips : all;
  if (paragraphs.length === 0) return null;

  return {
    type: "match_preview",
    paragraphs,
    betting_tips: bettingTips,
    sources: coerceSources(parsed.sources),
    ...coerceSeoFields(parsed),
  };
}

function normalizeExpertPerspective(
  parsed: Record<string, unknown>,
): ExpertPerspectiveContent | null {
  if (!Array.isArray(parsed.paragraphs)) return null;

  const paragraphs = coerceParagraphs(parsed.paragraphs);
  if (paragraphs.length === 0) return null;

  return {
    type: "expert_perspective",
    paragraphs,
    expert_pick: coerceExpertPick(parsed.expert_pick),
    sources: coerceSources(parsed.sources),
    ...coerceSeoFields(parsed),
  };
}

function isMatchPreviewType(type: unknown): boolean {
  return type === "match_preview" || type === "preview";
}

function isGeneralNewsType(type: unknown): boolean {
  return type === "general_news";
}

function isExpertPerspectiveType(type: unknown): boolean {
  return type === "expert_perspective";
}

/**
 * Safely parse news.content from JSON.
 * Normalizes legacy/alternate type values (e.g. "preview" → match_preview).
 * Returns null for old markdown content or invalid JSON.
 */
export function parseNewsContent(content: string): ParsedNewsContent | null {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const type = parsed.type;

    if (isGeneralNewsType(type) || (Array.isArray(parsed.events) && !parsed.paragraphs)) {
      return normalizeGeneralNews(parsed);
    }

    if (isExpertPerspectiveType(type)) {
      return normalizeExpertPerspective(parsed);
    }

    if (
      isMatchPreviewType(type) ||
      (Array.isArray(parsed.paragraphs) && !parsed.events)
    ) {
      return normalizeMatchPreview(parsed);
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Extract a plain-text preview snippet from news content (used in list views).
 * Falls back gracefully for old markdown content.
 */
export function getNewsPreview(content: string, maxLength = 150): string {
  const parsed = parseNewsContent(content);

  if (!parsed) {
    // Old markdown — strip common syntax and truncate
    const plain = content
      .replace(/#{1,6}\s/g, "")
      .replace(/[*_`>[\]()]/g, "")
      .trim();
    return plain.length > maxLength
      ? plain.substring(0, maxLength) + "..."
      : plain;
  }

  let text = "";
  if (parsed.type === "general_news") {
    const first = parsed.events[0];
    text = first?.paragraphs?.[0] ?? first?.headline ?? "";
  } else if (parsed.type === "expert_perspective" || parsed.type === "match_preview") {
    text = parsed.paragraphs[0] ?? "";
  } else {
    text = "";
  }

  return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
}

/** First body paragraph (or lead headline) — the fallback source for a meta description. */
export function getLeadText(parsed: ParsedNewsContent | null): string {
  if (!parsed) return "";
  if (parsed.type === "general_news") {
    const first = parsed.events[0];
    return first?.paragraphs?.[0] ?? first?.headline ?? "";
  }
  return parsed.paragraphs[0] ?? "";
}
