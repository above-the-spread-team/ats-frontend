"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { BiLike, BiDislike, BiSolidLike, BiSolidDislike } from "react-icons/bi";
import {
  useDislikeNews,
  useLikeNews,
  useNewsById,
} from "@/services/fastapi/news";
import { useCurrentUser } from "@/services/fastapi/oauth";
import { isAuthError } from "@/lib/http-error";
import { loginHref } from "@/lib/login-redirect";
import { formatCount } from "@/lib/format";

interface NewsReactionsProps {
  newsId: number;
  initialLikes: number;
  initialDislikes: number;
  /**
   * @deprecated Ignored. The server-rendered article comes from a shared anonymous cache, so
   * this is always null there; the visitor's own reaction is fetched in the browser instead.
   */
  initialUserReaction?: boolean | null;
}

interface ReactionState {
  /** true = liked, false = disliked, null = no reaction */
  reaction: boolean | null;
  likes: number;
  dislikes: number;
}

/** What the server will answer after toggling `target` (same rules as the backend). */
function toggled(state: ReactionState, target: boolean): ReactionState {
  if (state.reaction === target) {
    // Same button again: the reaction is removed
    return {
      reaction: null,
      likes: state.likes - (target ? 1 : 0),
      dislikes: state.dislikes - (target ? 0 : 1),
    };
  }
  return {
    reaction: target,
    likes: state.likes + (target ? 1 : 0) - (state.reaction === true ? 1 : 0),
    dislikes:
      state.dislikes + (target ? 0 : 1) - (state.reaction === false ? 1 : 0),
  };
}

/**
 * Like / dislike for an article.
 *
 * The article itself is server-rendered from a shared, anonymous cache, so the page can never
 * know whether *this* visitor reacted. For signed-in visitors the component therefore fetches
 * the article once more with their credentials and takes the reaction (and fresher counts)
 * from there. Before, an article you had already liked rendered as "not liked", and pressing
 * Like silently removed your like while the counter went up.
 */
export default function NewsReactions({
  newsId,
  initialLikes,
  initialDislikes,
}: NewsReactionsProps) {
  const t = useTranslations("articles");
  const router = useRouter();
  const locale = useLocale();
  const { data: user } = useCurrentUser();
  const { data: personal } = useNewsById(
    newsId,
    locale === "en" ? undefined : locale,
    { enabled: !!user },
  );
  const likeNewsMutation = useLikeNews();
  const dislikeNewsMutation = useDislikeNews();
  const isPending = likeNewsMutation.isPending || dislikeNewsMutation.isPending;

  // optimistic: shown while a request is in flight; confirmed: the server's answer to it
  const [optimistic, setOptimistic] = useState<ReactionState | null>(null);
  const [confirmed, setConfirmed] = useState<ReactionState | null>(null);

  // A fresh personal fetch (sign-in, account switch, refetch) supersedes a remembered answer
  useEffect(() => {
    setConfirmed(null);
  }, [personal?.user_reaction, personal?.likes, personal?.dislikes, user?.id]);

  const settled: ReactionState =
    confirmed ??
    (user && personal
      ? {
          reaction: personal.user_reaction,
          likes: personal.likes,
          dislikes: personal.dislikes,
        }
      : { reaction: null, likes: initialLikes, dislikes: initialDislikes });
  const shown = optimistic ?? settled;

  const react = async (target: boolean) => {
    if (isPending) return;
    if (!user) {
      router.push(loginHref());
      return;
    }

    setOptimistic(toggled(settled, target));
    try {
      const updated = await (target
        ? likeNewsMutation
        : dislikeNewsMutation
      ).mutateAsync(newsId);
      setConfirmed({
        reaction: updated.user_reaction,
        likes: updated.likes,
        dislikes: updated.dislikes,
      });
    } catch (error) {
      if (isAuthError(error)) router.push(loginHref());
    } finally {
      setOptimistic(null);
    }
  };

  const liked = shown.reaction === true;
  const disliked = shown.reaction === false;

  return (
    <div className="flex items-center gap-1 ml-auto">
      <button
        type="button"
        onClick={() => react(true)}
        aria-pressed={liked}
        aria-label={t("like")}
        className={`flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-md px-1.5 text-sm transition-colors hover:text-heart-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          liked ? "text-heart" : "text-muted-foreground"
        }`}
      >
        {liked ? (
          <BiSolidLike className="h-5 w-5" aria-hidden />
        ) : (
          <BiLike className="h-5 w-5" aria-hidden />
        )}
        <span className="tabular-nums">{formatCount(shown.likes, locale)}</span>
      </button>
      <button
        type="button"
        onClick={() => react(false)}
        aria-pressed={disliked}
        aria-label={t("dislike")}
        className={`flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-md px-1.5 text-sm transition-colors hover:text-heart-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          disliked ? "text-heart" : "text-muted-foreground"
        }`}
      >
        {disliked ? (
          <BiSolidDislike className="h-5 w-5" aria-hidden />
        ) : (
          <BiDislike className="h-5 w-5" aria-hidden />
        )}
        <span className="tabular-nums">
          {formatCount(shown.dislikes, locale)}
        </span>
      </button>
    </div>
  );
}
