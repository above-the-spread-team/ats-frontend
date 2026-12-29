"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  formatClockTime,
  formatLongDate,
  formatLongDateTime,
  formatShortDate,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** Re-render when the label would change: every minute while fresh, then hourly. */
function useNow(value: string): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const age = Date.now() - new Date(value).getTime();
    if (!(age < 48 * HOUR)) return;
    const timer = window.setInterval(
      () => setNow(Date.now()),
      age < HOUR ? MINUTE : 10 * MINUTE,
    );
    return () => window.clearInterval(timer);
  }, [value]);

  return now;
}

/**
 * "5m ago · 3h ago · Yesterday · Nov 27, 2026" for articles and other content.
 *
 * The relative wording is only produced in the browser. Lists and article pages are
 * prerendered and cached, so "now" on the server is whenever the HTML happened to be built —
 * a card could keep saying "Just now" for hours (and disagree with the hydrated markup).
 * The server and the first paint show the absolute date instead.
 */
export function RelativeTime({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("common");
  const now = useNow(value);

  const timestamp = new Date(value).getTime();
  let label: string;
  if (now === null || Number.isNaN(timestamp)) {
    // Fixed zone so the prerendered text is the same on every server and in the first paint
    label = formatShortDate(value, locale, "UTC");
  } else {
    const age = Math.max(0, now - timestamp);
    if (age < MINUTE) label = t("justNow");
    else if (age < HOUR)
      label = t("minutesAgo", { minutes: Math.floor(age / MINUTE) });
    else if (age < 24 * HOUR)
      label = t("hoursAgo", { hours: Math.floor(age / HOUR) });
    else if (age < 48 * HOUR) label = t("yesterday");
    else label = formatShortDate(value, locale);
  }

  return (
    <time
      dateTime={value}
      title={now === null ? undefined : formatLongDateTime(value, locale)}
      className={className}
    >
      {label}
    </time>
  );
}

/**
 * Full date and time in the reader's own time zone.
 *
 * Formatting on the server uses the server's zone (UTC), which showed readers in Tokyo an
 * article "published at 23:42" that came out at 08:42 their time. The prerendered text says
 * UTC explicitly; after hydration it becomes local time.
 */
export function LocalDateTime({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const locale = useLocale();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return (
    <time dateTime={value} className={className}>
      {hydrated
        ? formatLongDateTime(value, locale)
        : `${formatLongDateTime(value, locale, "UTC")} UTC`}
    </time>
  );
}

/**
 * Kick-off time ("20:15") in the reader's own time zone, for matches within the next day. There
 * is no room to add "UTC", so the prerendered text keeps the space but is not shown.
 */
export function LocalKickOffTime({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const locale = useLocale();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return (
    <time
      dateTime={value}
      title={hydrated ? formatLongDateTime(value, locale) : undefined}
      className={cn(className, !hydrated && "invisible")}
    >
      {formatClockTime(value, locale, hydrated ? undefined : "UTC")}
    </time>
  );
}

/**
 * A long date ("December 29, 2026") inside server-written copy, in the reader's own time zone
 * after hydration. An evening kick-off in England is already the next day in Asia, and the
 * match page showed both dates one line apart.
 */
export function LocalDate({ value }: { value: string }) {
  const locale = useLocale();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return (
    <time dateTime={value}>
      {formatLongDate(value, locale, hydrated ? undefined : "UTC")}
    </time>
  );
}
