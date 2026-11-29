/**
 * TEMPORARY — finding out why on-demand ISR answers 500 on Vercel for dynamic routes (see
 * AGENTS.md, i18n section). There is no access to the function logs, so errors raised while
 * rendering the unlinked /zz-isr-* probe routes are posted to /api/zz-debug, which keeps them
 * where they can be read back. Nothing else is reported. Remove with the probe routes.
 */
import type { Instrumentation } from "next";
import { ZZ_DEBUG_KEY, ZZ_DEBUG_RUN } from "@/lib/zz-debug";

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  const match = /zz-isr-[a-z]/.exec(request.path);
  if (!match) return;
  const error = err as Error & { digest?: string; code?: string };
  try {
    await fetch(
      `https://www.abovethespread.com/api/zz-debug?k=${ZZ_DEBUG_KEY}&slot=${match[0]}-${ZZ_DEBUG_RUN}`,
      {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: String(error?.message ?? err).slice(0, 4000),
          name: error?.name,
          digest: error?.digest,
          stack: String(error?.stack ?? "").slice(0, 6000),
          path: request.path,
          method: request.method,
          headerNames: Object.keys(request.headers ?? {}).sort(),
          matchedPath: (request.headers as Record<string, string | string[] | undefined>)?.["x-matched-path"],
          routeMatches: (request.headers as Record<string, string | string[] | undefined>)?.["x-now-route-matches"],
          context,
        }),
      },
    );
  } catch {
    // The probe must never make things worse
  }
};
