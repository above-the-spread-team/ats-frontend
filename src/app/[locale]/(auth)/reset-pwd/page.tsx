"use client";

import * as React from "react";
import { Suspense, useState, useEffect } from "react";
import { Eye, EyeClosed, Lock, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { userErrorMessage } from "@/lib/http-error";
import {
  resetPasswordSchema,
  type ResetPasswordFormData,
} from "@/lib/validations/auth";
import { ZodError } from "zod";
import { useResetPassword } from "@/services/fastapi/user-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Loading from "@/components/common/loading";

function ResetPwdForm() {
  const t = useTranslations("auth");
  const tv = useTranslations("auth.validation");
  const tc = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetPasswordMutation = useResetPassword();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isCheckingToken, setIsCheckingToken] = useState(true);
  const [token, setToken] = useState<string>("");
  const [formData, setFormData] = useState<ResetPasswordFormData>({
    token: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof ResetPasswordFormData, string>>
  >({
    token: "",
    password: "",
    confirmPassword: "",
  });

  // Get token from URL query params
  useEffect(() => {
    const tokenParam = searchParams.get("token");
    if (tokenParam) {
      setToken(tokenParam);
      setFormData((prev) => ({ ...prev, token: tokenParam }));
    } else {
      setErrors((prev) => ({
        ...prev,
        token: t("tokenMissing"),
      }));
    }
    // Mark token check as complete
    setIsCheckingToken(false);
  }, [searchParams]);

  const validateForm = () => {
    try {
      resetPasswordSchema.parse(formData);
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof ZodError) {
        const newErrors: Partial<Record<keyof ResetPasswordFormData, string>> =
          {};
        error.issues.forEach((issue) => {
          const field = issue.path[0] as keyof ResetPasswordFormData;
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

    if (!token) {
      setErrors((prev) => ({
        ...prev,
        token: t("tokenMissing"),
      }));
      return;
    }

    resetPasswordMutation.mutate(
      {
        token: formData.token,
        new_password: formData.password,
      },
      {
        onSuccess: () => {
          setIsSuccess(true);
          // Redirect to login after 3 seconds
          setTimeout(() => {
            router.push("/login?passwordReset=true");
          }, 3000);
        },
        onError: (error) => {
          console.error("Reset password error:", error);

          // Handle specific error messages
          const errorMessage = userErrorMessage(error, tc, t("resetFailed"));

          // Parse error message format: "field: message" or just "message"
          const errorMatch = errorMessage.match(
            /^(token|password|new_password):\s*(.+)$/i
          );

          if (errorMatch) {
            const [, field, message] = errorMatch;
            // Map new_password to password field
            const targetField =
              field.toLowerCase() === "new_password"
                ? "password"
                : field.toLowerCase();

            setErrors({
              token: targetField === "token" ? message : "",
              password: targetField === "password" ? message : "",
              confirmPassword: "",
            });
          } else {
            // General error - show on password field
            setErrors({
              token: "",
              password: errorMessage,
              confirmPassword: "",
            });
          }
        },
      }
    );
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error when user starts typing
    if (errors[name as keyof ResetPasswordFormData]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  // Show loading state while checking token
  if (isCheckingToken) {
    return (
      <>
        <div className="w-full max-w-md px-4 z-10">
          <Card className="shadow-lg bg-card/80">
            <CardContent className="">
              <div className="flex flex-col items-center justify-center pt-4 gap-2">
                <Loading />
                <h3 className="text-base md:text-lg font-semibold text-center"></h3>
                <div className="text-muted-foreground text-xs md:text-sm text-center px-2">
                  {t("checkingToken")}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  if (isSuccess) {
    return (
      <>
        <div className="w-full max-w-md px-4 z-10">
          <Card className="shadow-lg bg-card/80">
            <CardHeader className="text-center">
              <CheckCircle2 className="h-8 w-8 mx-auto text-bar-green" />
              <CardTitle className="font-bold ">
                {t("resetSuccess")}
              </CardTitle>
              <CardDescription className="text-xs md:text-sm mx-2  px-2">
                {t("resetSuccessMsg")}
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex flex-col mt-2 gap-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => router.push("/login")}
              >
                {t("goToLogin")}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </>
    );
  }

  if (!token) {
    return (
      <>
        <div className="w-full max-w-md px-4 z-10">
          <Card className="shadow-lg bg-card/80">
            <CardHeader className="text-center ">
              <CardTitle className="font-bold">{t("invalidResetLink")}</CardTitle>
              <CardDescription className="text-xs md:text-sm  px-2">
                {t("invalidResetMsg")}
              </CardDescription>
            </CardHeader>
            <CardFooter className="flex flex-col mt-2 gap-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => router.push("/forgot-pwd")}
              >
                {t("requestNewLink")}
              </Button>
              <div className="text-center text-sm text-muted-foreground">
                <Link
                  href="/login"
                  className="text-primary-font hover:underline font-medium inline-flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  {t("goToLogin")}
                </Link>
              </div>
            </CardFooter>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="w-full max-w-md px-4 z-10">
        <Card className="shadow-lg bg-card/80">
          <CardHeader className="text-center">
            <CardTitle className="font-bold">{t("resetPassword")}</CardTitle>
            <CardDescription className="text-xs md:text-sm mx-2  px-2">
              {t("enterNewPassword")}
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-2 mt-1">
              {/* Password Input */}
              <div className="space-y-1">
                <Label htmlFor="password">{t("newPasswordLabel")}</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("newPasswordPlaceholder")}
                    value={formData.password}
                    onChange={handleChange}
                    className={`pl-9 pr-9 ${
                      errors.password ? "border-destructive" : ""
                    }`}
                    disabled={resetPasswordMutation.isPending}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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

              {/* Confirm Password Input */}
              <div className="space-y-1">
                <Label htmlFor="confirmPassword">{t("confirmPasswordLabel")}</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder={t("confirmNewPasswordPlaceholder")}
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className={`pl-9 pr-9 ${
                      errors.confirmPassword ? "border-destructive" : ""
                    }`}
                    disabled={resetPasswordMutation.isPending}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={
                      showConfirmPassword
                        ? t("hideConfirmPassword")
                        : t("showConfirmPassword")
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeClosed className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-sm text-destructive-foreground">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-3">
              <Button
                type="submit"
                className="w-full"
                disabled={resetPasswordMutation.isPending}
              >
                {resetPasswordMutation.isPending ? (
                  <>
                    <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    {t("resetting")}
                  </>
                ) : (
                  <>
                    <Lock className="mr-2 h-4 w-4" />
                    {t("resetPassword")}
                  </>
                )}
              </Button>
              <div className="text-center text-sm text-muted-foreground">
                <Link
                  href="/login"
                  className="text-primary-font hover:underline font-medium inline-flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  {t("goToLogin")}
                </Link>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </>
  );
}

export default function ResetPwdPage() {
  const tc = useTranslations("common");
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md px-4 z-10">
          <Card className="shadow-lg bg-card/80">
            <CardContent>
              <div className="flex flex-col items-center justify-center pt-4 gap-2">
                <Loading />
                <div className="text-muted-foreground text-xs md:text-sm text-center px-2">
                  {tc("loading")}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      }
    >
      <ResetPwdForm />
    </Suspense>
  );
}
