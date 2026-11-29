import { backendFetch } from "@/lib/backend-fetch";
import { LocalizedError } from "@/lib/http-error";
import { useEffect, useRef } from "react";
import {
  keepPreviousData,
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  PostCreate,
  PostUpdate,
  PostResponse,
  PostListResponse,
  PostModerationStatusResponse,
  PostError,
  PostDateFilter,
  PostSortOption,
} from "@/type/fastapi/posts";
import { getAuthHeader } from "./token-storage";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

/**
 * Create a new post
 * Requires authentication
 */
export async function createPost(data: PostCreate): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/v1/posts`, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    // Handle validation errors (422)
    if (response.status === 422) {
      const validationErrors = errorData.detail || [];
      if (Array.isArray(validationErrors) && validationErrors.length > 0) {
        const firstError = validationErrors[0];
        const field = firstError.loc?.[firstError.loc.length - 1] || "field";
        const message = firstError.msg || "Validation error";
        throw new Error(`${field}: ${message}`);
      }
      throw new Error(
        typeof errorData.detail === "string"
          ? errorData.detail
          : "Invalid post data"
      );
    }

    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to create post" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 403) {
      // Check for specific error messages
      if (error.detail && error.detail.includes("active follower")) {
        throw new LocalizedError(
          "You must be an active follower to post in this group",
          "mustFollowToPost",
        );
      }
      if (error.detail && error.detail.includes("banned")) {
        throw new LocalizedError(
          "You are banned from this group and cannot post",
          "bannedCannotPost",
        );
      }
      throw new Error(error.detail || "User account is inactive");
    }
    if (response.status === 429) {
      // Two different limits answer 429: the daily cap explains itself in `detail`; the
      // burst limiter only sends `detail` on newer backends. Never present a burst limit
      // as "daily limit reached".
      if (typeof errorData.detail === "string") throw new Error(errorData.detail);
      throw new Error("429: Too many requests. Please slow down and try again shortly.");
    }

    throw new Error(error.detail || "Failed to create post. Please try again.");
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * Get a paginated list of posts
 * Optionally filter by author_id, group_id, tag_ids, date_range, and sort_by
 */
export async function listPosts(
  page: number = 1,
  pageSize: number = 20,
  authorId?: number,
  groupId?: number | null,
  tagIds?: number[],
  dateRange?: PostDateFilter,
  sortBy?: PostSortOption
): Promise<PostListResponse> {
  const params = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  });
  if (authorId !== undefined) {
    params.append("author_id", authorId.toString());
  }
  if (groupId !== undefined && groupId !== null) {
    params.append("group_id", groupId.toString());
  }
  if (tagIds && tagIds.length > 0) {
    tagIds.forEach((tagId) => {
      params.append("tag_ids", tagId.toString());
    });
  }
  if (dateRange) {
    params.append("date_range", dateRange);
  }
  if (sortBy) {
    params.append("sort_by", sortBy);
  }

  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await fetch(
    `${BACKEND_URL}/api/v1/posts?${params.toString()}`,
    {
      method: "GET",
      headers,
      credentials: "include",
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to fetch posts" };

    if (response.status === 403) {
      // Check for "Content is private" message
      if (error.detail && error.detail.includes("private")) {
        throw new Error("Content is private");
      }
      throw new Error(error.detail || "You don't have permission to view this content");
    }

    throw new Error(error.detail || "Failed to fetch posts. Please try again.");
  }

  const result: PostListResponse = await response.json();
  return result;
}

/**
 * Get a single post by ID
 */
export async function getPost(postId: number): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/v1/posts/${postId}`, {
    method: "GET",
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to fetch post" };

    if (response.status === 403) {
      // Check for "Content is private" message
      if (error.detail && error.detail.includes("private")) {
        throw new Error("Content is private");
      }
      throw new Error(error.detail || "You don't have permission to view this post");
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(error.detail || "Failed to fetch post. Please try again.");
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * Update a post
 * Requires authentication - only the post author can update
 */
export async function updatePost(
  postId: number,
  data: PostUpdate
): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/v1/posts/${postId}`, {
    method: "PATCH",
    headers,
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    // Handle validation errors (422)
    if (response.status === 422) {
      const validationErrors = errorData.detail || [];
      if (Array.isArray(validationErrors) && validationErrors.length > 0) {
        const firstError = validationErrors[0];
        const field = firstError.loc?.[firstError.loc.length - 1] || "field";
        const message = firstError.msg || "Validation error";
        throw new Error(`${field}: ${message}`);
      }
      throw new Error(
        typeof errorData.detail === "string"
          ? errorData.detail
          : "Invalid post data"
      );
    }

    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to update post" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 403) {
      throw new Error(
        error.detail || "You don't have permission to update this post"
      );
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(error.detail || "Failed to update post. Please try again.");
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * Delete a post
 * Requires authentication - only the post author can delete
 */
export async function deletePost(postId: number): Promise<void> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/v1/posts/${postId}`, {
    method: "DELETE",
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to delete post" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 403) {
      throw new Error(
        error.detail || "You don't have permission to delete this post"
      );
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(error.detail || "Failed to delete post. Please try again.");
  }
}

/**
 * Get all posts by a specific user
 */
export async function getUserPosts(
  userId: number,
  page: number = 1,
  pageSize: number = 20
): Promise<PostListResponse> {
  const params = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  });

  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await fetch(
    `${BACKEND_URL}/api/v1/posts/users/${userId}/posts?${params.toString()}`,
    {
      method: "GET",
      headers,
      credentials: "include",
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to fetch user posts" };

    if (response.status === 404) {
      throw new Error(error.detail || "User not found");
    }

    throw new Error(
      error.detail || "Failed to fetch user posts. Please try again."
    );
  }

  const result: PostListResponse = await response.json();
  return result;
}

/**
 * React Query hook to get a paginated list of posts
 */
export function usePosts(
  page: number = 1,
  pageSize: number = 20,
  authorId?: number,
  groupId?: number | null,
  tagIds?: number[],
  dateRange?: PostDateFilter,
  sortBy?: PostSortOption,
  /** Pass false while the result would not be shown (e.g. the feed while a group is open) */
  enabled: boolean = true
) {
  // Sort tag IDs for consistent query key
  const sortedTagIds =
    tagIds && tagIds.length > 0 ? [...tagIds].sort((a, b) => a - b) : undefined;

  return useQuery<PostListResponse>({
    queryKey: ["posts", page, pageSize, authorId, groupId, sortedTagIds, dateRange, sortBy],
    queryFn: () => listPosts(page, pageSize, authorId, groupId, tagIds, dateRange, sortBy),
    staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    refetchOnWindowFocus: false,
    enabled,
    // Changing page, sort or filter keeps the current list on screen until the next arrives
    placeholderData: keepPreviousData,
  });
}

/**
 * React Query hook for infinite scrolling posts list
 * Fetches 12 items per page, loads more on scroll
 */
export function useInfinitePosts(
  authorId?: number,
  groupId?: number | null,
  tagIds?: number[],
  dateRange?: PostDateFilter,
  sortBy?: PostSortOption
) {
  // Sort tag IDs for consistent query key
  const sortedTagIds =
    tagIds && tagIds.length > 0 ? [...tagIds].sort((a, b) => a - b) : undefined;

  return useInfiniteQuery<PostListResponse>({
    queryKey: ["posts", "infinite", authorId, groupId, sortedTagIds, dateRange, sortBy],
    queryFn: ({ pageParam = 1 }) => {
      const page = typeof pageParam === "number" ? pageParam : 1;
      return listPosts(page, 12, authorId, groupId, tagIds, dateRange, sortBy);
    },
    getNextPageParam: (lastPage) => {
      // If current page is less than total pages, return next page number
      if (lastPage.page < lastPage.total_pages) {
        return lastPage.page + 1;
      }
      // Otherwise, no more pages
      return undefined;
    },
    initialPageParam: 1,
    staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    refetchOnWindowFocus: false,
  });
}

/**
 * React Query hook to get a single post by ID
 */
export function usePost(postId: number | null) {
  return useQuery<PostResponse>({
    queryKey: ["post", postId],
    queryFn: () => getPost(postId!),
    enabled: !!postId,
    staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    refetchOnWindowFocus: false,
  });
}

/**
 * React Query hook to get all posts by a specific user
 */
export function useUserPosts(
  userId: number | null,
  page: number = 1,
  pageSize: number = 20
) {
  return useQuery<PostListResponse>({
    queryKey: ["userPosts", userId, page, pageSize],
    queryFn: () => getUserPosts(userId!, page, pageSize),
    enabled: !!userId,
    staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    refetchOnWindowFocus: false,
  });
}

/**
 * React Query mutation hook for creating a post
 * Invalidates posts list queries on success
 */
export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation<PostResponse, Error, PostCreate>({
    mutationFn: createPost,
    // The create dialog shows the failure next to its submit button
    meta: { errorFeedback: "inline" },
    onSuccess: (data) => {
      // Invalidate all posts queries to refetch the list
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      // Also invalidate user posts queries
      queryClient.invalidateQueries({ queryKey: ["userPosts"] });
      // If post was created in a group, invalidate group posts
      if (data.group_id) {
        queryClient.invalidateQueries({ queryKey: ["groupPosts", data.group_id] });
      }
      // Also invalidate all group posts queries
      queryClient.invalidateQueries({ queryKey: ["groupPosts"] });
    },
  });
}

/**
 * React Query mutation hook for updating a post
 * Invalidates the specific post and posts list queries on success
 */
export function useUpdatePost() {
  const queryClient = useQueryClient();

  return useMutation<PostResponse, Error, { postId: number; data: PostUpdate }>(
    {
      mutationFn: ({ postId, data }) => updatePost(postId, data),
      // The edit dialog shows the failure next to its submit button
      meta: { errorFeedback: "inline" },
      onSuccess: (data, variables) => {
        // Invalidate the specific post
        queryClient.invalidateQueries({ queryKey: ["post", variables.postId] });
        // Invalidate all posts queries
        queryClient.invalidateQueries({ queryKey: ["posts"] });
        // Invalidate user posts queries
        queryClient.invalidateQueries({ queryKey: ["userPosts"] });
        // If post is in a group, invalidate group posts
        if (data.group_id) {
          queryClient.invalidateQueries({ queryKey: ["groupPosts", data.group_id] });
        }
        // Also invalidate all group posts queries
        queryClient.invalidateQueries({ queryKey: ["groupPosts"] });
      },
    }
  );
}

/**
 * React Query mutation hook for deleting a post
 * Invalidates posts list queries on success
 */
export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, number>({
    mutationFn: deletePost,
    onSuccess: async (_, postId) => {
      // Get the post from cache to check if it has a group_id
      const postCache = queryClient.getQueryData<PostResponse>(["post", postId]);
      
      // Remove the specific post from cache
      queryClient.removeQueries({ queryKey: ["post", postId] });
      // Invalidate all posts queries
      queryClient.invalidateQueries({ queryKey: ["posts"] });
      // Invalidate user posts queries
      queryClient.invalidateQueries({ queryKey: ["userPosts"] });
      
      // If post was in a group, invalidate that group's posts
      if (postCache?.group_id) {
        queryClient.invalidateQueries({ queryKey: ["groupPosts", postCache.group_id] });
      }
      // Also invalidate all group posts queries
      queryClient.invalidateQueries({ queryKey: ["groupPosts"] });
    },
  });
}

/**
 * Like a post
 * If already liked, removes the like
 * If disliked, changes to like
 * Requires authentication
 * Returns the updated post with reaction stats
 */
export async function likePost(postId: number): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/v1/posts/${postId}/like`, {
    method: "POST",
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to like post" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(error.detail || "Failed to like post. Please try again.");
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * Dislike a post
 * If already disliked, removes the dislike
 * If liked, changes to dislike
 * Requires authentication
 * Returns the updated post with reaction stats
 */
export async function dislikePost(postId: number): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await fetch(
    `${BACKEND_URL}/api/v1/posts/${postId}/dislike`,
    {
      method: "POST",
      headers,
      credentials: "include",
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to dislike post" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(
      error.detail || "Failed to dislike post. Please try again."
    );
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * Remove reaction from a post
 * Requires authentication
 * Returns the updated post with reaction stats
 */
export async function removeReaction(postId: number): Promise<PostResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await fetch(
    `${BACKEND_URL}/api/v1/posts/${postId}/reaction`,
    {
      method: "DELETE",
      headers,
      credentials: "include",
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error: PostError =
      errorData.detail && typeof errorData.detail === "string"
        ? { detail: errorData.detail }
        : { detail: "Failed to remove reaction" };

    if (response.status === 401) {
      throw new Error("401: Not authenticated");
    }
    if (response.status === 404) {
      throw new Error(error.detail || "Post not found");
    }

    throw new Error(
      error.detail || "Failed to remove reaction. Please try again."
    );
  }

  const post: PostResponse = await response.json();
  return post;
}

/**
 * React Query mutation hook for liking a post
 * Updates posts list queries on success with optimistic cache updates
 */
export function useLikePost() {
  const queryClient = useQueryClient();

  return useMutation<PostResponse, Error, number>({
    mutationFn: likePost,
    onSuccess: (updatedPost, postId) => {
      // Get the post from cache to check if it has a group_id
      const postCache = queryClient.getQueryData<PostResponse>(["post", postId]);
      const groupId = updatedPost.group_id || postCache?.group_id;

      // Update the specific post in cache with full response
      queryClient.setQueriesData<PostResponse>(
        { queryKey: ["post", postId] },
        updatedPost
      );

      // Update post in infinite posts cache
      queryClient.setQueriesData<{
        pages: PostListResponse[];
        pageParams: number[];
      }>({ queryKey: ["posts", "infinite"] }, (oldData) => {
        if (!oldData || !oldData.pages) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          })),
        };
      });

      // Update post in regular posts list cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["posts"], exact: false },
        (oldData) => {
          if (!oldData || !oldData.items) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in user posts cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["userPosts"] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in group posts cache if post belongs to a group
      if (groupId) {
        queryClient.setQueriesData<PostListResponse>(
          { queryKey: ["groupPosts", groupId] },
          (oldData) => {
            if (!oldData || !oldData.items) return oldData;
            return {
              ...oldData,
              items: oldData.items.map((item) =>
                item.id === postId ? updatedPost : item
              ),
            };
          }
        );
      }
    },
  });
}

/**
 * React Query mutation hook for disliking a post
 * Updates posts list queries on success with optimistic cache updates
 */
export function useDislikePost() {
  const queryClient = useQueryClient();

  return useMutation<PostResponse, Error, number>({
    mutationFn: dislikePost,
    onSuccess: (updatedPost, postId) => {
      // Get the post from cache to check if it has a group_id
      const postCache = queryClient.getQueryData<PostResponse>(["post", postId]);
      const groupId = updatedPost.group_id || postCache?.group_id;

      // Update the specific post in cache with full response
      queryClient.setQueriesData<PostResponse>(
        { queryKey: ["post", postId] },
        updatedPost
      );

      // Update post in infinite posts cache
      queryClient.setQueriesData<{
        pages: PostListResponse[];
        pageParams: number[];
      }>({ queryKey: ["posts", "infinite"] }, (oldData) => {
        if (!oldData || !oldData.pages) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          })),
        };
      });

      // Update post in regular posts list cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["posts"], exact: false },
        (oldData) => {
          if (!oldData || !oldData.items) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in user posts cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["userPosts"] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in group posts cache if post belongs to a group
      if (groupId) {
        queryClient.setQueriesData<PostListResponse>(
          { queryKey: ["groupPosts", groupId] },
          (oldData) => {
            if (!oldData || !oldData.items) return oldData;
            return {
              ...oldData,
              items: oldData.items.map((item) =>
                item.id === postId ? updatedPost : item
              ),
            };
          }
        );
      }
    },
  });
}

/**
 * Get the current moderation status of a post.
 * GET /api/v1/posts/{postId}/moderation-status
 * Author or admin only.
 */
export async function getModerationStatus(
  postId: number
): Promise<PostModerationStatusResponse> {
  const authHeader = getAuthHeader();
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (authHeader) headers["Authorization"] = authHeader;

  const response = await fetch(
    `${BACKEND_URL}/api/v1/posts/${postId}/moderation-status`,
    { method: "GET", headers, credentials: "include" }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error("401: Not authenticated");
    if (response.status === 403) throw new Error("Not authorized");
    if (response.status === 404) throw new Error("Post not found");
    throw new Error(
      typeof errorData.detail === "string"
        ? errorData.detail
        : "Failed to fetch moderation status"
    );
  }

  return response.json();
}

/**
 * Polls GET /api/v1/posts/{postId}/moderation-status every 2 s.
 * Stops when status resolves to published/rejected, caller sets enabled=false, or 60 s elapse.
 */
export function useModerationPoller(
  postId: number | null,
  enabled: boolean,
  onResolved: (status: "published" | "rejected") => void,
  onTimeout: () => void
) {
  const onResolvedRef = useRef(onResolved);
  const onTimeoutRef = useRef(onTimeout);
  onResolvedRef.current = onResolved;
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!postId || !enabled) return;

    let cancelled = false;
    const startTime = Date.now();
    const TIMEOUT_MS = 60_000;
    const INTERVAL_MS = 2_000;
    let timerId: ReturnType<typeof setTimeout>;

    const tick = async () => {
      if (cancelled) return;

      if (Date.now() - startTime >= TIMEOUT_MS) {
        onTimeoutRef.current();
        return;
      }

      try {
        const result = await getModerationStatus(postId);
        if (cancelled) return;

        if (
          result.moderation_status === "published" ||
          result.moderation_status === "rejected"
        ) {
          onResolvedRef.current(
            result.moderation_status as "published" | "rejected"
          );
          return;
        }
      } catch {
        // network error — retry next interval
      }

      if (!cancelled) {
        timerId = setTimeout(tick, INTERVAL_MS);
      }
    };

    tick();

    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [postId, enabled]);
}

/**
 * React Query mutation hook for removing reaction from a post
 * Updates posts list queries on success
 */
export function useRemoveReaction() {
  const queryClient = useQueryClient();

  return useMutation<PostResponse, Error, number>({
    mutationFn: removeReaction,
    onSuccess: (updatedPost, postId) => {
      // Get the post from cache to check if it has a group_id
      const postCache = queryClient.getQueryData<PostResponse>(["post", postId]);
      const groupId = updatedPost.group_id || postCache?.group_id;

      // Update the specific post in cache with full response
      queryClient.setQueriesData<PostResponse>(
        { queryKey: ["post", postId] },
        updatedPost
      );

      // Update post in infinite posts cache
      queryClient.setQueriesData<{
        pages: PostListResponse[];
        pageParams: number[];
      }>({ queryKey: ["posts", "infinite"] }, (oldData) => {
        if (!oldData || !oldData.pages) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          })),
        };
      });

      // Update post in regular posts list cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["posts"], exact: false },
        (oldData) => {
          if (!oldData || !oldData.items) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in user posts cache
      queryClient.setQueriesData<PostListResponse>(
        { queryKey: ["userPosts"] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            items: oldData.items.map((item) =>
              item.id === postId ? updatedPost : item
            ),
          };
        }
      );

      // Update post in group posts cache if post belongs to a group
      if (groupId) {
        queryClient.setQueriesData<PostListResponse>(
          { queryKey: ["groupPosts", groupId] },
          (oldData) => {
            if (!oldData || !oldData.items) return oldData;
            return {
              ...oldData,
              items: oldData.items.map((item) =>
                item.id === postId ? updatedPost : item
              ),
            };
          }
        );
      }
    },
  });
}
