"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { userErrorMessage } from "@/lib/http-error";
import { useCurrentUser } from "@/services/fastapi/oauth";
import { exchangeOAuthCode } from "@/services/fastapi/oauth";
import { resetSessionQueries } from "@/lib/session-queries";
import { consumeRememberedNextPath } from "@/lib/login-redirect";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import Loading from "@/components/common/loading";
import { Suspense } from "react";

function AuthCallbackContent() {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = useState<string>("");
  // Track whether the exchange has been attempted so we don't fire it twice
  const exchangeAttempted = useRef(false);
  // Decided once: the effect below strips ?code= from the URL
  const [hasCode] = useState(() => searchParams.get("code") !== null);

  // Strategy:
  // 1. Backend redirects here as /auth/callback?code=<short-lived-code>
  // 2. We POST the code to /api/auth/exchange-token to receive the JWT in the
  //    response body — this works on Safari where HttpOnly cookies are blocked.
  // 3. Chrome/Firefox also receive the cookie set by the exchange endpoint, so
  //    both paths end up authenticated.
  // 4. If no ?code= is present (unexpected), fall through to useCurrentUser
  //    which will read the cookie (non-Safari only).
  useEffect(() => {
    if (exchangeAttempted.current) return;
    exchangeAttempted.current = true;

    const code = searchParams.get("code");

    if (!code) {
      // No exchange code — cookie-only path (non-Safari browsers in edge cases)
      // useCurrentUser below will handle this.
      return;
    }

    // Clean code from URL immediately so refresh/back doesn't replay it
    window.history.replaceState({}, "", window.location.pathname);

    exchangeOAuthCode(code)
      .then((data) => {
        // Seed the React Query cache so useCurrentUser returns immediately
        queryClient.setQueryData(["currentUser"], data.user);
        // New identity: forget everything fetched while signed out or as another account
        resetSessionQueries(queryClient, { keepCurrentUser: true });
        setStatus("success");
        setTimeout(() => router.push(consumeRememberedNextPath()), 1500);
      })
      .catch((err) => {
        setStatus("error");
        setErrorMessage(userErrorMessage(err, tc, t("authFailedMsg")));
      });
  }, [searchParams, router, queryClient]);

  // Cookie fallback: if no ?code= was present the exchange effect is a no-op,
  // and this query reads the HttpOnly cookie (Chrome/Firefox only).
  const { data: user, isLoading, error } = useCurrentUser({
    // Not while a code is being exchanged: its 401 could arrive first and show "failed"
    enabled: status === "loading" && !hasCode,
  });

  useEffect(() => {
    if (status !== "loading" || hasCode) return;
    if (isLoading) return;

    if (error) {
      setStatus("error");
      setErrorMessage(userErrorMessage(error, tc, t("authFailedMsg")));
      return;
    }

    if (user) {
      resetSessionQueries(queryClient, { keepCurrentUser: true });
      setStatus("success");
      setTimeout(() => router.push(consumeRememberedNextPath()), 1500);
    }
  }, [user, isLoading, error, status, router, queryClient]);

  return (
    <>
      <div className="w-full max-w-md px-4">
        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-xl font-bold">
              {status === "loading" && t("completingAuth")}
              {status === "success" && t("authSuccess")}
              {status === "error" && t("authFailed")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-4">
            {status === "loading" && (
              <>
                <div className="mb-4">
                  <Loading />
                </div>
                <p className="text-muted-foreground">
                  {t("pleaseWait")}
                </p>
              </>
            )}
            {status === "success" && (
              <>
                <CheckCircle2 className="h-8 w-8 md:h-10 md:w-10 text-bar-green mb-4" />
                <p className="text-muted-foreground">
                  {t("redirecting")}
                </p>
              </>
            )}
            {status === "error" && (
              <>
                <XCircle className="h-8 w-8 md:h-10 md:w-10 text-bar-red mb-4" />
                <p className="text-destructive text-center mb-4">
                  {errorMessage}
                </p>
                <button
                  onClick={() => router.push("/login")}
                  className="text-primary-font hover:underline"
                >
                  {t("returnToLogin")}
                </button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md px-4">
          <Card className="shadow-lg">
            <CardContent className="flex flex-col items-center justify-center py-4">
              <Loading />
            </CardContent>
          </Card>
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
