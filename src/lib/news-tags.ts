import type { NewsResponse } from "@/type/fastapi/news";

// Pipeline categories that ats-news stores as topic tags. The page already says what kind of
// article it is; as chips they read as raw identifiers ("match_preview") in every language.
const PIPELINE_TAGS = new Set([
  "general news",
  "match_preview",
  "expert_perspective",
]);

/** The tags worth showing to a reader: leagues, teams, players and real topics. */
export function readerTags(
  tags: NewsResponse["tags"],
): NonNullable<NewsResponse["tags"]> {
  return (tags ?? []).filter(
    (tag) => !PIPELINE_TAGS.has(tag.name.toLowerCase()),
  );
}
