import { toIntlLocale } from "@/lib/intl-locale";

/**
 * Locale-aware formatting shared by every feature.
 *
 * Each screen used to format dates on its own: some with the app locale, some with the
 * browser's (`toLocaleString(undefined, …)`), some through hand-written
 * `locale === "ja" ? "ja-JP" : …` ternaries. A Japanese reader with an English browser saw
 * Japanese copy next to "Nov 29" and "02:00 PM". Everything goes through the *app* locale here.
 */

type DateInput = string | number | Date;

function toDate(value: DateInput): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function format(
  value: DateInput,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(value);
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat(toIntlLocale(locale), options).format(date);
  } catch {
    // Unknown time zone id from an old browser: fall back to the device zone
    const withoutZone = { ...options };
    delete withoutZone.timeZone;
    return new Intl.DateTimeFormat(toIntlLocale(locale), withoutZone).format(date);
  }
}

/**
 * Kick-off / clock time, always 24h ("14:00"): the convention of football listings, and it
 * keeps every fixture surface identical instead of following each browser's 12/24h default.
 */
export function formatClockTime(
  value: DateInput,
  locale: string,
  timeZone?: string | null,
): string {
  return format(value, locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  });
}

/** "Nov 29, 2026" / "2026年11月29日" */
export function formatShortDate(
  value: DateInput,
  locale: string,
  timeZone?: string | null,
): string {
  return format(value, locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(timeZone ? { timeZone } : {}),
  });
}

/** "Nov 29" / "11月29日" — for lists where the year is obvious */
export function formatMonthDay(
  value: DateInput,
  locale: string,
  timeZone?: string | null,
): string {
  return format(value, locale, {
    month: "short",
    day: "numeric",
    ...(timeZone ? { timeZone } : {}),
  });
}

/** "Sun, Nov 29" / "11月29日 週日" — heading of a day in a match list */
export function formatWeekdayDate(value: DateInput, locale: string): string {
  return format(value, locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "November 29, 2026" / "2026年11月29日" */
export function formatLongDate(
  value: DateInput,
  locale: string,
  timeZone?: string | null,
): string {
  return format(value, locale, {
    dateStyle: "long",
    ...(timeZone ? { timeZone } : {}),
  });
}

/** "November 29, 2026 at 14:00" in the reader's own time zone unless one is given */
export function formatLongDateTime(
  value: DateInput,
  locale: string,
  timeZone?: string | null,
): string {
  return format(value, locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  });
}

/** "November 2026" / "2026年11月" */
export function formatMonthYear(value: DateInput, locale: string): string {
  return format(value, locale, { year: "numeric", month: "long" });
}

const compactFormatters = new Map<string, Intl.NumberFormat>();

/**
 * Reaction / vote / member counts: exact below 1,000, compact above ("1.2K", "1.2万").
 * Long digit strings next to small icons are hard to scan and break tight rows.
 */
export function formatCount(value: number | null | undefined, locale: string): string {
  const count = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const intlLocale = toIntlLocale(locale);
  let formatter = compactFormatters.get(intlLocale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, {
      notation: "compact",
      maximumFractionDigits: 1,
    });
    compactFormatters.set(intlLocale, formatter);
  }
  return formatter.format(count);
}

/** `YYYY-MM-DD` for the device's local calendar day (URL params, cache keys). */
export function toLocalDateParam(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse a `YYYY-MM-DD` param as a *local* calendar day.
 *
 * `new Date("2026-11-29")` is midnight UTC, which is still Nov 28 everywhere west of
 * Greenwich — reading it back with local getters showed (and re-wrote the URL to) the day
 * before. Returns null for anything that is not a real date.
 */
export function parseLocalDateParam(value: string | null | undefined): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}
