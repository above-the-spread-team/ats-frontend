"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { useNewsComments } from "@/services/fastapi/news";
import CreateNewsComment from "@/app/[locale]/(features)/articles/_components/create-news-comment";
import NewsCommentItem, {
  mapNewsCommentResponse,
} from "@/app/[locale]/(features)/articles/_components/news-comment-item";
import {
  CommentListSkeleton,
  MorePages,
} from "@/components/common/more-pages";

const PAGE_SIZE = 20;

interface NewsCommentsSectionProps {
  newsId: number;
}

/** One page of top-level comments; every page is its own query (see MorePages). */
function NewsCommentsPage({
  newsId,
  page,
  onChanged,
}: {
  newsId: number;
  page: number;
  onChanged: () => void;
}) {
  const { data, isLoading } = useNewsComments(newsId, page, PAGE_SIZE, false);

  if (isLoading) return <CommentListSkeleton />;

  return (
    <>
      {data?.items.map((comment) => (
        <NewsCommentItem
          key={comment.id}
          comment={mapNewsCommentResponse(comment)}
          newsId={newsId}
          onReply={onChanged}
        />
      ))}
    </>
  );
}

export default function NewsCommentsSection({ newsId }: NewsCommentsSectionProps) {
  const t = useTranslations("articles");
  const queryClient = useQueryClient();
  const { data: firstPage, isLoading } = useNewsComments(
    newsId,
    1,
    PAGE_SIZE,
    false,
  );

  // Every loaded page, not just the first: a new or deleted comment shifts all of them
  const refreshComments = () =>
    queryClient.invalidateQueries({ queryKey: ["newsComments", newsId] });

  const total = firstPage?.total ?? 0;

  return (
    <Card id="comments-section" className="mt-4 scroll-mt-4">
      <CardContent className="p-4 md:p-6">
        <div className="mb-3">
          <h2 className="text-xl font-bold mb-3">
            {total > 0
              ? t("comments.commentsCount", { count: total })
              : t("comments.title")}
          </h2>
          <CreateNewsComment newsId={newsId} onSuccess={refreshComments} />
        </div>

        <div className="space-y-5 md:space-y-5 pt-3 md:pt-4">
          {isLoading ? (
            <CommentListSkeleton />
          ) : firstPage && firstPage.items.length > 0 ? (
            <>
              {firstPage.items.map((comment) => (
                <NewsCommentItem
                  key={comment.id}
                  comment={mapNewsCommentResponse(comment)}
                  newsId={newsId}
                  onReply={refreshComments}
                />
              ))}
              <MorePages
                totalPages={firstPage.total_pages}
                label={t("comments.loadMore")}
                renderPage={(page) => (
                  <NewsCommentsPage
                    newsId={newsId}
                    page={page}
                    onChanged={refreshComments}
                  />
                )}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              {t("comments.noCommentsYet")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
