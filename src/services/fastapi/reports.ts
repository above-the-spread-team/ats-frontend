import { backendFetch } from "@/lib/backend-fetch";
import { useMutation } from "@tanstack/react-query";
import { getAuthHeader } from "./token-storage";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

/** Mirrors `ReportReason` in ats-backend/app/schemas/report.py — keep the two lists equal. */
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "misinformation",
  "inappropriate",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportTarget = "post" | "comment";

export interface ReportRequest {
  target_type: ReportTarget;
  target_id: number;
  reason: ReportReason;
  details?: string;
}

export interface ReportResponse {
  /** `already_reported`: this account flagged the same content before; nothing new was sent */
  status: "received" | "already_reported";
}

/** Flag a post or a comment for the moderators. Requires a signed-in, verified account. */
export async function reportContent(
  data: ReportRequest,
): Promise<ReportResponse> {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  const authHeader = getAuthHeader();
  if (authHeader) headers["Authorization"] = authHeader;

  const response = await backendFetch(`${BACKEND_URL}/api/v1/reports`, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = typeof body?.detail === "string" ? body.detail : "";
    if (response.status === 401) throw new Error("401: Not authenticated");
    if (response.status === 429) throw new Error("429: Too many requests");
    throw new Error(detail || `Failed to send report (${response.status})`);
  }
  return response.json();
}

export function useReportContent() {
  return useMutation<ReportResponse, Error, ReportRequest>({
    mutationFn: reportContent,
    // The dialog shows the error next to the form
    meta: { errorFeedback: "inline" },
  });
}
