"use client";

import { useEffect } from "react";
import {
  QueryClient,
  QueryClientProvider,
  isServer,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { markAppHydrated } from "@/hooks/use-url-state";
import {
  isAuthError,
  isGenericFailureMessage,
  isRateLimitError,
  isRetryableError,
} from "@/lib/http-error";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /**
       * Who tells the user when this mutation fails.
       * - "toast" (default): the global handler below shows a toast.
       * - "inline": the calling component renders the error itself (forms).
       * - "none": failure is not worth interrupting for (background bookkeeping).
       */
      errorFeedback?: "toast" | "inline" | "none";
    };
  }
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Per-hook values still win. Without a baseline every mount and every tab focus
        // refetched (staleTime 0), and signed-out visitors retried each 401 three more times.
        staleTime: 60 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          isRetryableError(error) && failureCount < 2,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

// Server: a fresh client per request, so one visitor's cache never leaks into another's
// render. Browser: one client for the tab's lifetime (survives Suspense re-renders).
function getQueryClient() {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

/**
 * One place that reports failed mutations. Call sites used to `console.error` and carry on,
 * so a rejected comment, a failed delete or a failed follow simply looked like nothing happened.
 */
function MutationErrorToasts({ queryClient }: { queryClient: QueryClient }) {
  const t = useTranslations("common");

  useEffect(() => {
    return queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "error") return;

      const feedback = event.mutation.options.meta?.errorFeedback ?? "toast";
      if (feedback !== "toast") return;

      const error = event.action.error;
      // Signed out: the caller sends the user to the login page instead
      if (isAuthError(error)) return;

      const message = isRateLimitError(error)
        ? t("errors.rateLimited")
        : isGenericFailureMessage(error)
          ? t("somethingWentWrong")
          : error.message;

      // Same failure repeated (double click, retry) replaces the toast instead of stacking
      toast.error(message, { toastId: `mutation-error:${message}` });
    });
  }, [queryClient, t]);

  return null;
}

export function MyQueryClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = getQueryClient();

  // Mounted once at the root: its effect running means hydration is done (see use-url-state)
  useEffect(() => {
    markAppHydrated();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <MutationErrorToasts queryClient={queryClient} />
      {children}
    </QueryClientProvider>
  );
}
