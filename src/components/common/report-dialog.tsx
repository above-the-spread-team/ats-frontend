"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { userErrorMessage } from "@/lib/http-error";
import {
  REPORT_REASONS,
  useReportContent,
  type ReportReason,
  type ReportTarget,
} from "@/services/fastapi/reports";

const DETAILS_MAX_LENGTH = 500;

interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTarget;
  targetId: number;
}

/**
 * "Report this post / comment": pick a reason, optionally add a note, send. The report goes
 * to the moderators only; the author is never told who sent it — the dialog says so, because
 * that is what people hesitate over.
 */
export default function ReportDialog({
  open,
  onOpenChange,
  targetType,
  targetId,
}: ReportDialogProps) {
  const t = useTranslations("report");
  const tn = useTranslations("notification");
  const tc = useTranslations("common");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const reportMutation = useReportContent();
  const { reset } = reportMutation;

  // A fresh form every time the dialog opens
  useEffect(() => {
    if (open) {
      setReason(null);
      setDetails("");
      reset();
    }
  }, [open, reset]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason || reportMutation.isPending) return;
    reportMutation.mutate(
      {
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim() || undefined,
      },
      {
        onSuccess: (result) => {
          toast.success(
            result.status === "already_reported" ? t("alreadyReported") : t("thanks"),
          );
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>
              {targetType === "post" ? t("titlePost") : t("titleComment")}
            </DialogTitle>
            <DialogDescription>{t("intro")}</DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-1.5">
            <legend className="sr-only">{t("reasonLabel")}</legend>
            {REPORT_REASONS.map((value) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                  reason === value
                    ? "border-primary-font bg-primary-font/10 text-foreground"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  className="h-4 w-4 accent-[hsl(var(--primary-solid))]"
                />
                {tn(`reportReasons.${value}`)}
              </label>
            ))}
          </fieldset>

          <div className="grid gap-1.5">
            <label htmlFor="report-details" className="text-sm font-medium">
              {t("detailsLabel")}
            </label>
            <textarea
              id="report-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={DETAILS_MAX_LENGTH}
              rows={3}
              className="flex w-full resize-none rounded-xl border border-input bg-card px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
            />
          </div>

          {reportMutation.isError && (
            <p role="alert" className="text-sm text-destructive-foreground">
              {userErrorMessage(reportMutation.error, tc, t("failed"))}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={reportMutation.isPending}
            >
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={!reason || reportMutation.isPending}>
              {reportMutation.isPending ? t("sending") : t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
