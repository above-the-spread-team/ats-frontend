"use client";

import * as React from "react";
import { Suspense, useState, useEffect } from "react";
import { Eye, EyeClosed, Mail, Lock, LogIn, CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { userErrorMessage } from "@/lib/http-error";
import { loginSchema, type LoginFormData } from "@/lib/validations/auth";
import { ZodError } from "zod";
import { initiateGoogleLogin } from "@/services/fastapi/oauth";
import { useLogin } from "@/services/fastapi/user-email";
import {
  authHrefWithNext,
  loginHref,
  nextPathFromLocation,
  rememberNextPath,
} from "@/lib/login-redirect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// // Facebook Icon Component
// const FacebookIcon = ({ className }: { className?: string }) => (
//   <svg
//     className={className}
//     viewBox="0 0 24 24"
//     fill="currentColor"
//     xmlns="http://www.w3.org/2000/svg"
//   >
//     <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
//   </svg>
// );

// Google Icon Component
const GoogleIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

function LoginForm() {
  const t = useTranslations("auth");
  const tv = useTranslations("auth.validation");
  const tc = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginMutation = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const [socialLoading, setSocialLoading] = useState<
    "facebook" | "google" | null
  >(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [formData, setFormData] = useState<LoginFormData>({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof LoginFormData, string>>
  >({
    email: "",
    password: "",
  });

  // Check for registration success message
  useEffect(() => {
    if (searchParams.get("registered") === "true") {
      setShowSuccessMessage(true);
      // Clear the query parameter from URL (keeping where to return to after sign-in)
      const next = nextPathFromLocation();
      router.replace(loginHref(next === "/" ? null : next), { scroll: false });
      // Hide message after 5 seconds
      const timer = setTimeout(() => {
        setShowSuccessMessage(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [searchParams, router]);

  const validateForm = () => {
    try {
      loginSchema.parse(formData);
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof ZodError) {
        const newErrors: Partial<Record<keyof LoginFormData, string>> = {};
        error.issues.forEach((issue) => {
          const field = issue.path[0] as keyof LoginFormData;
          // First problem per field wins: an empty field should read "required", not
          // the last rule it also happens to break ("must contain a special character").
          if (field && !newErrors[field]) {
            newErrors[field] = tv(issue.message);
          }
        });
        setErrors(newErrors);
      }
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    loginMutation.mutate(
      {
        email: formData.email,
        password: formData.password,
      },
      {
        onSuccess: (data) => {
          // Check if email is not verified - redirect immediately without showing message
          if (data.warning || !data.user.email_verified) {
            // Use router.replace for Next.js client-side navigation
            router.replace(
              `/email-verify?login=true&email=${encodeURIComponent(
                data.user.email
              )}`
            );
            return;
          }
          // Back to what the visitor was doing (?next=…), or home
          router.replace(nextPathFromLocation());
        },
        onError: (error) => {
          console.error("Login error:", error);
          const errorMessage = userErrorMessage(
            error,
            tc,
            tc("somethingWentWrong"),
          );

          // Check if error is about unverified email - redirect to verify page.
          // Decided from the server's own sentence: the text we show may be translated.
          const serverMessage = (
            error instanceof Error ? error.message : ""
          ).toLowerCase();
          if (
            serverMessage.includes("email not verified") ||
            serverMessage.includes("verify your account")
          ) {
            // Use router.replace for Next.js client-side navigation
            router.replace(
              `/email-verify?login=true&email=${encodeURIComponent(
                formData.email
              )}`
            );
            return;
          }

          // Show error on password field for other errors
          setErrors({
            email: "",
            password: errorMessage,
          });
        },
      }
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error when user starts typing
    if (errors[name as keyof typeof errors]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSocialLogin = async (provider: "facebook" | "google") => {
    setSocialLoading(provider);

    try {
      if (provider === "google") {
        // The round trip via Google loses the query string — keep the return target
        rememberNextPath();
        // Redirect to backend which handles Google OAuth flow
        initiateGoogleLogin();
        // Note: We don't set loading back to null because we're redirecting
        return;
      }

      // Facebook login (not implemented yet)
      // TODO: Implement Facebook OAuth when backend is ready
      console.log("Facebook login not yet implemented");
      setSocialLoading(null);
    } catch (error) {
      console.error(`${provider} login error:`, error);
      setSocialLoading(null);
    }
  };

  return (
    <>
      <div className="w-full max-w-md px-4 z-10">
        <Card className="shadow-lg bg-card/80">
          <CardHeader className=" text-center">
            <CardTitle className="font-bold">{t("login")}</CardTitle>
          </CardHeader>
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-2">
              {/* Success Message */}
              {showSuccessMessage && (
                <div className="rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-3 flex items-start gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-green-800 dark:text-green-200">
                      {t("registrationSuccessTitle")}
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                      {t("verificationNotice")}
                    </p>
                  </div>
                </div>
              )}
              {/* Email Input */}
              <div className="space-y-1">
                <Label htmlFor="email">{t("emailLabel")}</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder={t("emailPlaceholder")}
                    value={formData.email}
                    onChange={handleChange}
                    className={`pl-9 ${
                      errors.email ? "border-destructive" : ""
                    }`}
                    disabled={loginMutation.isPending || socialLoading !== null}
                    autoComplete="email"
                  />
                </div>
                {errors.email && (
                  <p className="text-sm text-destructive-foreground">
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Password Input */}
              <div className="space-y-1 ">
                <Label htmlFor="password">{t("passwordLabel")}</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("passwordPlaceholder")}
                    value={formData.password}
                    onChange={handleChange}
                    className={`pl-9 pr-9 ${
                      errors.password ? "border-destructive" : ""
                    }`}
                    disabled={loginMutation.isPending || socialLoading !== null}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    disabled={loginMutation.isPending || socialLoading !== null}
                    aria-label={
                      showPassword ? t("hidePassword") : t("showPassword")
                    }
                  >
                    {showPassword ? (
                      <EyeClosed className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-destructive-foreground">
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Forgot Password Link */}
              <div className="flex  items-center justify-end">
                <Link
                  href="/forgot-pwd"
                  className="text-sm text-primary-font hover:underline"
                >
                   {t("forgotPassword")}
                </Link>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-3">
              <Button
                type="submit"
                className="w-full "
                disabled={loginMutation.isPending || socialLoading !== null}
              >
                {loginMutation.isPending ? (
                  <>
                    <span className=" h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    {t("signingIn")}
                  </>
                ) : (
                  <>
                    <LogIn className=" h-4 w-4" />
                    {t("signIn")}
                  </>
                )}
              </Button>

              {/* Divider */}
              <div className="flex w-full items-center gap-3 text-xs uppercase text-muted-foreground">
                <span aria-hidden className="h-px flex-1 bg-border" />
                {t("orContinueWith")}
                <span aria-hidden className="h-px flex-1 bg-border" />
              </div>

              {/* Social Login Buttons */}
              <div className="grid grid-cols-1 gap-3 w-full">
                {/* <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => handleSocialLogin("facebook")}
                  disabled={loginMutation.isPending || socialLoading !== null}
                >
                  {socialLoading === "facebook" ? (
                    <span className=" h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <FacebookIcon className=" h-4 w-4 text-[#1877F2]" />
                  )}
                  Facebook
                </Button> */}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full "
                  onClick={() => handleSocialLogin("google")}
                  disabled={loginMutation.isPending || socialLoading !== null}
                >
                  {socialLoading === "google" ? (
                    <span className=" h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <GoogleIcon className=" h-4 w-4" />
                  )}
                  {t("google")}
                </Button>
              </div>
              <div className="text-center  text-sm text-muted-foreground">
                {t("noAccount")}{" "}
                <Link
                  href="/register"
                  onClick={(event) => {
                    // Keep ?next= so the visitor still ends up where they started
                    event.preventDefault();
                    router.push(authHrefWithNext("/register"));
                  }}
                  className="text-primary-font  hover:underline font-medium"
                >
                  {t("signUpLink")}
                </Link>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </>
  );
}

export default function LoginPage() {
  const t = useTranslations("auth");
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md px-4 z-10">
          <Card className="shadow-lg bg-card/80">
            <CardHeader className="text-center">
              <CardTitle className="font-bold">{t("login")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center py-8">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            </CardContent>
          </Card>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
