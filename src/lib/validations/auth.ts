import { z } from "zod";

// Messages are keys under `auth.validation` in messages/*.json — the forms translate
// `issue.message` with useTranslations("auth.validation") before showing it.

// Email validation schema
export const emailSchema = z
  .string()
  .min(1, "emailRequired")
  .email("emailInvalid");

// Password validation schema
// Must contain: uppercase, lowercase, number, special character, and be 8-128 characters
export const passwordSchema = z
  .string()
  .min(1, "passwordRequired")
  .min(8, "passwordMin")
  .max(128, "passwordMax")
  .regex(/[a-z]/, "passwordLowercase")
  .regex(/[A-Z]/, "passwordUppercase")
  .regex(/[0-9]/, "passwordNumber")
  .regex(
    /[!@#$%^&*(),.?":{}|<>\-_=+\[\]\\;'/`~]/,
    "passwordSpecial"
  );

// Login form schema. Only "not empty": strength rules belong to choosing a password, not to
// typing an existing one — accounts created before the rules (or by the seed scripts, e.g.
// "Admin123") were rejected by the form before any request was sent.
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "passwordRequired"),
});

// Register form schema
export const registerSchema = z
  .object({
    name: z
      .string()
      .min(1, "nameRequired")
      .min(3, "nameMin")
      .max(30, "nameMax")
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        "nameChars"
      ),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "confirmPasswordRequired"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsMismatch",
    path: ["confirmPassword"],
  });

// Forgot password schema
export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

// Resend verification schema
export const resendVerificationSchema = z.object({
  email: emailSchema,
});

// Reset password schema
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "resetTokenRequired"),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "confirmPasswordRequired"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsMismatch",
    path: ["confirmPassword"],
  });

// Type exports
export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResendVerificationFormData = z.infer<
  typeof resendVerificationSchema
>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
