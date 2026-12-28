import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  GeneralNewsContent,
  MatchPreviewContent,
  ExpertPerspectiveContent,
  NewsSource,
  ParsedNewsContent,
} from "@/type/fastapi/news";
import { parseNewsContent } from "@/lib/news-content";
import KeyTakeaways from "./key-takeaways";
import ArticleFaq from "./article-faq";
import ExpertPickCard from "./expert-pick-card";

// ── Shared sub-components ─────────────────────────────────────────────────────

function SourcesList({ sources }: { sources: NewsSource[] }) {
  const t = useTranslations("articles");
  if (!sources || sources.length === 0) return null;
  return (
    <div className="pt-2 pb-4 border-t border-border">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
        {t("sources")}
      </p>
      <ul className="space-y-1">
        {sources.map((s, i) => (
          <li key={i}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs md:text-sm text-primary-font hover:underline"
            >
              <ExternalLink className="h-3 w-3 md:h-4 md:w-4 flex-shrink-0" />
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── General News renderer ─────────────────────────────────────────────────────

function GeneralNewsRenderer({ content }: { content: GeneralNewsContent }) {
  return (
    <div className="space-y-8">
      {content.events.map((event, i) => (
        <section key={i} className="space-y-3">
          <h2 className="text-lg md:text-xl font-bold text-foreground border-l-4 border-primary pl-3">
            {event.headline}
          </h2>
          <div className="space-y-3">
            {event.paragraphs.map((para, j) => (
              <p key={j} className="text-base leading-7 text-foreground md:text-[17px] md:leading-8">
                {para}
              </p>
            ))}
          </div>
          <SourcesList sources={event.sources} />
        </section>
      ))}
    </div>
  );
}

// ── Match Preview renderer ────────────────────────────────────────────────────

function MatchPreviewRenderer({ content }: { content: MatchPreviewContent }) {
  const t = useTranslations("articles");
  return (
    <div className="space-y-6">
      {/* Analysis paragraphs */}
      <div className="space-y-3">
        {content.paragraphs.map((para, i) => (
          <p key={i} className="text-base leading-7 text-foreground md:text-[17px] md:leading-8">
            {para}
          </p>
        ))}
      </div>

      {/* Betting Tips */}
      {content.betting_tips && content.betting_tips.length > 0 && (
        <section
          aria-labelledby="betting-tips-heading"
          className="bg-muted/40 rounded-xl border border-border p-4 space-y-2"
        >
          <h2
            id="betting-tips-heading"
            className="text-sm font-semibold text-primary-font uppercase tracking-wide"
          >
            {t("bettingTips")}
          </h2>
          <ul className="space-y-1.5">
            {content.betting_tips.map((tip, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-foreground"
              >
                <span className="mt-1 h-2 w-2 rounded-full bg-primary-font flex-shrink-0" />
                {tip}
              </li>
            ))}
          </ul>
        </section>
      )}

      <SourcesList sources={content.sources} />
    </div>
  );
}

// ── Expert Perspective renderer ───────────────────────────────────────────────

function ExpertPerspectiveRenderer({
  content,
  expertName,
}: {
  content: ExpertPerspectiveContent;
  expertName?: string | null;
}) {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {content.paragraphs.map((para, i) => (
          <p key={i} className="text-base leading-7 text-foreground md:text-[17px] md:leading-8">
            {para}
          </p>
        ))}
      </div>

      <ExpertPickCard pick={content.expert_pick} expertName={expertName} />

      <SourcesList sources={content.sources} />
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

interface NewsContentRendererProps {
  content: string;
  /** Already-parsed content, when the page parsed it for metadata / structured data */
  parsed?: ParsedNewsContent | null;
  expertName?: string | null;
}

export default function NewsContentRenderer({
  content,
  parsed: preParsed,
  expertName,
}: NewsContentRendererProps) {
  const t = useTranslations("articles");
  const parsed = preParsed === undefined ? parseNewsContent(content) : preParsed;

  if (!parsed) {
    // Legacy plain-text content — render as paragraphs (not raw JSON)
    if (content.trimStart().startsWith("{")) {
      return (
        <p className="leading-7 text-base text-muted-foreground">
          {t("contentError")}
        </p>
      );
    }

    return (
      <div className="space-y-3">
        {content.split("\n\n").map((block, i) => (
          <p key={i} className="text-base leading-7 text-foreground md:text-[17px] md:leading-8">
            {block.replace(/^#+\s*/, "").trim()}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <KeyTakeaways items={parsed.key_takeaways} />
      {parsed.type === "general_news" ? (
        <GeneralNewsRenderer content={parsed} />
      ) : parsed.type === "expert_perspective" ? (
        <ExpertPerspectiveRenderer content={parsed} expertName={expertName} />
      ) : (
        <MatchPreviewRenderer content={parsed} />
      )}
      <ArticleFaq items={parsed.faq} />
    </div>
  );
}
