"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { FixtureDualTeamIcon } from "@/components/common/fixture-dual-team-icon";
import UserIcon from "@/components/common/user-icon";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  MessageCircle,
  User,
  Forward,
  Users,
} from "lucide-react";
import Image from "next/image";
import { BiLike, BiDislike, BiSolidLike, BiSolidDislike } from "react-icons/bi";
import {
  useLikePost,
  useDislikePost,
  useDeletePost,
} from "@/services/fastapi/posts";
import { useComments } from "@/services/fastapi/comments";
import { useCurrentUser } from "@/services/fastapi/oauth";
import ConfirmDialog from "@/components/common/popup";
import ContentActionsMenu from "@/components/common/content-actions-menu";
import CreateComment from "./create-comment";
import EditPost from "./edit-post";
import CommentItem, { mapCommentResponse, formatTimeAgo } from "./comment-item";
import type { Post, PostResponse } from "@/type/fastapi/posts";
import { loginHref } from "@/lib/login-redirect";
import LoadError from "@/components/common/load-error";
import { useQueryClient } from "@tanstack/react-query";
import {
  CommentListSkeleton,
  MorePages,
} from "@/components/common/more-pages";

const COMMENTS_PAGE_SIZE = 20;
// Long posts are cut after this many lines. Tailwind needs the literal class name.
const POST_CLAMP_LINES = 14;
const POST_CLAMP_CLASS = "line-clamp-[14]";

/** Comments 21+ of a post: one further page, loaded on demand (see MorePages). */
function PostCommentsPage({
  postId,
  page,
  onChanged,
}: {
  postId: number;
  page: number;
  onChanged: () => void;
}) {
  const { data, isLoading } = useComments(
    postId,
    page,
    COMMENTS_PAGE_SIZE,
    false,
  );

  if (isLoading) return <CommentListSkeleton />;

  return (
    <>
      {data?.items.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={mapCommentResponse(comment)}
          postId={postId}
          onReply={onChanged}
        />
      ))}
    </>
  );
}

interface PostCardProps {
  post: Post;
  initialExpanded?: boolean; // Auto-expand comments (useful for single post view)
  scrollableComments?: boolean; // Whether comments should be scrollable (default: true)
  /** Called after the post was deleted (its own page has to leave) */
  onDeleted?: () => void;
  hideGroupInfo?: boolean; // If true, hide group icon/name and only show user info (for group pages)
}

export default function PostCard({
  post,
  initialExpanded = false,
  scrollableComments = true,
  onDeleted,
  hideGroupInfo = false,
}: PostCardProps) {
  const t = useTranslations("discuss");
  // Comment-thread copy is shared with article comments (one wording for one UI)
  const ta = useTranslations("articles");
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: currentUser } = useCurrentUser();
  const [isExpanded, setIsExpanded] = useState(initialExpanded);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768); // md breakpoint
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const [showViewMore, setShowViewMore] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const contentRef = useRef<HTMLParagraphElement>(null);
  const postId = parseInt(post.id);

  // Fetch comments when expanded
  const {
    data: commentsData,
    isLoading: commentsLoading,
    isError: commentsFailed,
  } = useComments(
    isExpanded ? postId : null,
    1,
    COMMENTS_PAGE_SIZE,
    false, // Only fetch top-level comments, replies loaded separately
  );

  // Every loaded page, not just the first: a new or deleted comment shifts all of them
  const refreshComments = () =>
    queryClient.invalidateQueries({ queryKey: ["comments", postId] });

  const [optimistic, setOptimistic] = useState<{
    liked: boolean;
    disliked: boolean;
    likeCount: number;
    dislikeCount: number;
  } | null>(null);

  useEffect(() => {
    setOptimistic(null);
  }, [post.userLiked, post.userDisliked, post.likeCount, post.dislikeCount]);

  const userLiked = optimistic?.liked ?? post.userLiked ?? false;
  const userDisliked = optimistic?.disliked ?? post.userDisliked ?? false;
  const likeCount = optimistic?.likeCount ?? post.likeCount ?? 0;
  const dislikeCount = optimistic?.dislikeCount ?? post.dislikeCount ?? 0;

  // "View more" only when the text is actually cut. The threshold must be the clamp that is
  // applied below (POST_CLAMP_CLASS): it used to measure 10 lines while clamping at 14, so
  // posts of 11–14 lines got a "View more" button that changed nothing.
  useEffect(() => {
    if (contentRef.current && !isContentExpanded) {
      // Temporarily remove the clamp to measure the full height
      const element = contentRef.current;
      const hadLineClamp = element.classList.contains(POST_CLAMP_CLASS);
      if (hadLineClamp) {
        element.classList.remove(POST_CLAMP_CLASS);
      }

      const lineHeight = parseFloat(
        window.getComputedStyle(element).lineHeight,
      );
      const maxHeight = lineHeight * POST_CLAMP_LINES;
      const actualHeight = element.scrollHeight;

      if (hadLineClamp) {
        element.classList.add(POST_CLAMP_CLASS);
      }

      // +1: sub-pixel rounding must not turn "exactly fits" into "cut"
      setShowViewMore(actualHeight > maxHeight + 1);
    } else if (isContentExpanded) {
      // If expanded, we know it exceeded the clamp
      setShowViewMore(true);
    }
  }, [post.content, isContentExpanded]);

  const likePostMutation = useLikePost();
  const dislikePostMutation = useDislikePost();
  const deletePostMutation = useDeletePost();

  // Check if current user is the author
  const isAuthor = currentUser && parseInt(post.author.id) === currentUser.id;

  const handleLike = async () => {
    if (!currentUser) {
      router.push(loginHref());
      return;
    }

    const postId = parseInt(post.id);
    if (isNaN(postId)) return;

    setOptimistic(
      userLiked
        ? {
            liked: false,
            disliked: false,
            likeCount: likeCount - 1,
            dislikeCount,
          }
        : userDisliked
          ? {
              liked: true,
              disliked: false,
              likeCount: likeCount + 1,
              dislikeCount: dislikeCount - 1,
            }
          : {
              liked: true,
              disliked: false,
              likeCount: likeCount + 1,
              dislikeCount,
            },
    );

    try {
      await likePostMutation.mutateAsync(postId);
    } catch (error) {
      setOptimistic(null);
      console.error("Error liking post:", error);
      if (error instanceof Error && error.message.includes("401")) {
        router.push(loginHref());
      }
    }
  };

  const handleDislike = async () => {
    if (!currentUser) {
      router.push(loginHref());
      return;
    }

    const postId = parseInt(post.id);
    if (isNaN(postId)) return;

    setOptimistic(
      userDisliked
        ? {
            liked: false,
            disliked: false,
            likeCount,
            dislikeCount: dislikeCount - 1,
          }
        : userLiked
          ? {
              liked: false,
              disliked: true,
              likeCount: likeCount - 1,
              dislikeCount: dislikeCount + 1,
            }
          : {
              liked: false,
              disliked: true,
              likeCount,
              dislikeCount: dislikeCount + 1,
            },
    );

    try {
      await dislikePostMutation.mutateAsync(postId);
    } catch (error) {
      setOptimistic(null);
      console.error("Error disliking post:", error);
      if (error instanceof Error && error.message.includes("401")) {
        router.push(loginHref());
      }
    }
  };

  const handleDeleteClick = () => {
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    try {
      await deletePostMutation.mutateAsync(postId);
      setIsDeleteDialogOpen(false);
      onDeleted?.();
    } catch (error) {
      console.error("Failed to delete post:", error);
      // Error is handled by the mutation
    }
  };

  const handleEdit = () => {
    setIsEditDialogOpen(true);
  };

  return (
    <Card
      id={`post-${post.id}`}
      className="hover:shadow-md transition-shadow  space-y-2 py-2 pl-3 pr-1"
    >
      <CardHeader className="p-0">
        <div className="flex items-start justify-between gap-1">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* If hideGroupInfo is true (group page), always show user icon and name */}
            {/* Otherwise, show group icon with user badge if post belongs to a group */}
            {hideGroupInfo || !post.groupId ? (
              <>
                <UserIcon
                  avatarUrl={post.author.avatar}
                  name={post.author.name}
                  size="medium"
                  variant="primary"
                />
                <div className="flex-1 min-w-0 max-w-[245px] md:max-w-none">
                  <Link
                    href={`/profile/${post.author.id}`}
                    className="text-sm md:text-base  truncate font-semibold line-clamp-2 hover:text-primary-font hover:underline focus:outline-none focus:underline"
                  >
                    {post.author.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {formatTimeAgo(post.createdAt, t)}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex-shrink-0 relative  mr-1">
                  {post.groupType === "fixture" ? (
                    <FixtureDualTeamIcon
                      fallbackName={post.groupName}
                      homeTeamLogo={post.homeTeamLogo}
                      awayTeamLogo={post.awayTeamLogo}
                      size="responsive"
                    />
                  ) : post.groupIconUrl ? (
                    <div className="relative w-8 h-8 md:w-10 md:h-10 rounded-full overflow-hidden ring-2 ring-border/50 ring-offset-2 ring-offset-background">
                      <Image
                        src={post.groupIconUrl}
                        alt={post.groupName || t("group")}
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center ring-2 ring-border/50 ring-offset-2 ring-offset-background">
                      <Users className="w-5 h-5 text-primary-font" />
                    </div>
                  )}
                  {/* User icon at bottom-right corner */}
                  <div className="absolute -bottom-1 -right-3  w-[26px] h-[26px] rounded-full ring-1 ring-background overflow-hidden">
                    <UserIcon
                      avatarUrl={post.author.avatar}
                      name={post.author.name}
                      size="small"
                      variant="primary"
                      className="!w-[26px] !h-[26px] !text-[10px]"
                    />
                  </div>
                </div>
                <div className="flex-1 min-w-0 max-w-[240px] md:max-w-[600px]">
                  <Link
                    href={`/discuss/group-posts/${post.groupId}`}
                    className="text-sm truncate  md:text-base font-semibold line-clamp-2 hover:text-primary-font hover:underline focus:outline-none focus:underline block"
                  >
                    {post.groupName || t("group")}
                  </Link>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Link
                      href={`/profile/${post.author.id}`}
                      className="truncate max-w-[150px] md:max-w-none text-foreground text-sm  hover:text-primary-font hover:underline focus:outline-none line-clamp-1 focus:underline"
                    >
                      {post.author.name}
                    </Link>
                    <span>·</span>
                    <span>{formatTimeAgo(post.createdAt, t)}</span>
                  </p>
                </div>
              </>
            )}
          </div>
          <ContentActionsMenu
            targetType="post"
            targetId={postId}
            isAuthor={!!isAuthor}
            onEdit={handleEdit}
            onDelete={handleDeleteClick}
            deleteDisabled={deletePostMutation.isPending}
            sharePath={`/discuss/${post.id}`}
            shareTitle={post.groupName || undefined}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-2 p-0">
        {isAuthor && post.moderationStatus === "pending_moderation" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            {t("underReview")}
          </span>
        )}
        <div className="mb-1.5 flex flex-col items-start">
          <p
            ref={contentRef}
            className={`text-sm md:text-base text-foreground whitespace-pre-wrap break-words ${
              !isContentExpanded && showViewMore ? POST_CLAMP_CLASS : ""
            }`}
          >
            {post.content}
          </p>
          {showViewMore && (
            <button
              onClick={() => setIsContentExpanded(!isContentExpanded)}
              className="text-xs text-muted-foreground font-semibold hover:text-primary-font transition-colors mt-0.5"
            >
              {isContentExpanded ? t("viewLess") : t("viewMore")}
            </button>
          )}
        </div>

        <div className="flex items-center justify-between px-1 gap-4 md:gap-6 pt-2 border-t border-border">
          <div className="flex items-center gap-4 md:gap-6">
            <button
              type="button"
              onClick={handleLike}
              aria-pressed={userLiked}
              aria-label={`${t("like")} (${likeCount})`}
              className={`-my-1 flex min-h-9 items-center gap-2 text-sm transition-colors ${
                userLiked
                  ? "text-heart"
                  : "text-muted-foreground hover:text-heart-hover"
              }`}
            >
              {userLiked ? (
                <BiSolidLike className="w-5 h-5 scale-90 md:scale-100" />
              ) : (
                <BiLike className="w-5 h-5 scale-90 md:scale-100" />
              )}
              <span className="font-semibold">{likeCount}</span>
            </button>
            <button
              type="button"
              onClick={handleDislike}
              aria-pressed={userDisliked}
              aria-label={`${t("dislike")} (${dislikeCount})`}
              className={`-my-1 flex min-h-9 items-center gap-2 text-sm transition-colors ${
                userDisliked
                  ? "text-heart"
                  : "text-muted-foreground hover:text-heart-hover"
              }`}
            >
              {userDisliked ? (
                <BiSolidDislike className="w-5 h-5 scale-90 md:scale-100" />
              ) : (
                <BiDislike className="w-5 h-5 scale-90 md:scale-100" />
              )}
              <span className="font-semibold">{dislikeCount}</span>
            </button>
            <button
              onClick={() => {
                if (isMobile) {
                  // Store post data in sessionStorage for the post-id page
                  sessionStorage.setItem(
                    `post-${post.id}`,
                    JSON.stringify(post),
                  );
                  router.push(`/discuss/${post.id}`);
                } else {
                  setIsExpanded(!isExpanded);
                }
              }}
              aria-expanded={isMobile ? undefined : isExpanded}
              aria-label={`${t("comment")} (${post.commentCount})`}
              className={`-my-1 flex min-h-9 items-center gap-2 text-sm transition-colors ${
                isExpanded
                  ? "text-primary-font "
                  : "text-muted-foreground hover:text-primary-font"
              }`}
            >
              <MessageCircle className={`w-5 scale-90 md:scale-100 h-5 `} />
              <span className="font-semibold">{post.commentCount}</span>
            </button>
          </div>
          <button
            onClick={() => {
              // Store post data in sessionStorage for the post-id page
              sessionStorage.setItem(`post-${post.id}`, JSON.stringify(post));
              router.push(`/discuss/${post.id}`);
            }}
            aria-label={t("openPost")}
            className="-my-1 mr-1 flex min-h-9 min-w-9 items-center justify-end gap-2 text-sm text-muted-foreground hover:text-primary-font transition-colors"
          >
            <Forward className="w-5 h-5 scale-90 md:scale-95" />
          </button>
        </div>

        {isExpanded && (
          <div className="pt-2 border-t border-border ">
            {/* Create Comment Form */}
            <div className="mb-1 md:mb-2">
              {!showCommentForm ? (
                <button
                  type="button"
                  onClick={() => {
                    if (currentUser) {
                      setShowCommentForm(true);
                    } else {
                      router.push(loginHref());
                    }
                  }}
                  className="flex w-full items-center gap-3 text-left"
                >
                  {currentUser ? (
                    <UserIcon
                      avatarUrl={currentUser.avatar_url}
                      name={currentUser.username}
                      size="small"
                      variant="primary"
                      className="w-5 h-5 md:w-6 md:h-6"
                    />
                  ) : (
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-mygray flex items-center justify-center text-muted-foreground flex-shrink-0 overflow-hidden">
                      <User className="w-4 h-4 md:w-5 md:h-5 text-background font-black" />
                    </div>
                  )}
                  <span className="flex h-9 w-full items-center border-b border-primary-font/50 bg-muted/50 pl-2 text-xs text-muted-foreground">
                    {t("addComment")}
                  </span>
                </button>
              ) : (
                <CreateComment
                  postId={postId}
                  onSuccess={() => {
                    setShowCommentForm(false);
                    refreshComments();
                  }}
                  onCancel={() => setShowCommentForm(false)}
                  autoFocus={true}
                />
              )}
            </div>

            {/* Comments List */}
            <div
              className={`pb-2 pr-1 ${
                scrollableComments
                  ? "max-h-[400px] md:max-h-[500px] overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-muted-foreground/20 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-muted-foreground/30"
                  : ""
              }`}
            >
              {commentsLoading ? (
                <CommentListSkeleton />
              ) : commentsFailed && !commentsData ? (
                <LoadError onRetry={refreshComments} className="py-4" />
              ) : commentsData && commentsData.items.length > 0 ? (
                <div className="space-y-5 md:space-y-5 pt-3 md:pt-4">
                  {commentsData.items.map((comment) => (
                    <CommentItem
                      key={comment.id}
                      comment={mapCommentResponse(comment)}
                      postId={postId}
                      onReply={refreshComments}
                    />
                  ))}
                  <MorePages
                    totalPages={commentsData.total_pages}
                    label={ta("comments.loadMore")}
                    renderPage={(page) => (
                      <PostCommentsPage
                        postId={postId}
                        page={page}
                        onChanged={refreshComments}
                      />
                    )}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {t("noComments")}
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>

      {/* Edit Post Dialog */}
      <EditPost
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        postId={postId}
        initialContent={post.content}
        onSuccess={() => {
          // Post will be refetched automatically due to query invalidation
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
        title={t("deletePost")}
        description={t("deletePostConfirm")}
        confirmText={t("delete")}
        isPending={deletePostMutation.isPending}
        variant="destructive"
      />
    </Card>
  );
}

// Helper function to map PostResponse to frontend Post type
export function mapPostResponse(post: PostResponse): Post {
  return {
    id: post.id.toString(),
    content: post.content,
    author: {
      id: post.author.id.toString(),
      name: post.author.username,
      avatar: post.author.avatar_url,
    },
    createdAt: post.created_at,
    likeCount: post.likes,
    dislikeCount: post.dislikes,
    commentCount: post.comment_count,
    viewCount: 0, // Backend doesn't have view count yet
    comments: [], // Comments will be fetched separately when expanded
    userLiked: post.user_reaction === true,
    userDisliked: post.user_reaction === false,
    groupId: post.group_id ?? null,
    groupName: post.group_name ?? null,
    groupIconUrl: post.group_icon_url ?? null,
    groupType: post.group_type ?? null,
    fixtureApiId: post.fixture_api_id ?? null,
    homeTeamLogo: post.home_team_logo ?? null,
    awayTeamLogo: post.away_team_logo ?? null,
    moderationStatus: post.moderation_status,
  };
}
