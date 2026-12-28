"use client";

import { useCallback, useMemo, useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { formatClockTime } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAvailableFixtures,
  useVote,
  useVoteTodayPopup,
  useDismissVoteTodayPopup,
  RateLimitError,
} from "@/services/fastapi/vote";
import { useCurrentUser } from "@/services/fastapi/oauth";
import type { FixtureSummary, VoteChoice } from "@/type/fastapi/vote";
import { CheckCircle2, Vote as VoteIcon, X } from "lucide-react";

// ── vote meta ──────────────────────────────────────────────────────────────

// `fg` is the text/icon colour on top of `bg`. White works on the blue and the red; on the
// yellow it is 1.6:1 (unreadable), so "Draw" uses the navy ink (9.2:1).
const VOTE_META: {
  key: VoteChoice;
  label: string;
  bg: string;
  fg: string;
  activeBorder: string;
}[] = [
  {
    key: "home",
    label: "1",
    bg: "bg-vote-blue",
    fg: "text-white",
    activeBorder: "ring-vote-blue",
  },
  {
    key: "draw",
    label: "X",
    bg: "bg-vote-yellow",
    fg: "text-vote-ink",
    activeBorder: "ring-vote-yellow",
  },
  {
    key: "away",
    label: "2",
    bg: "bg-vote-red",
    fg: "text-white",
    activeBorder: "ring-vote-red",
  },
];

// ── team logo ──────────────────────────────────────────────────────────────

function TeamLogo({
  src,
  name,
  size = 28,
}: {
  src: string | null;
  name: string;
  size?: number;
}) {
  if (src) {
    return (
      <Image
        src={src}
        alt={name}
        width={size}
        height={size}
        quality={50}
        className="object-contain flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground flex-shrink-0"
      style={{ width: size, height: size }}
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

// ── fixture vote row ───────────────────────────────────────────────────────

function formatCooldown(seconds: number): string {
  if (seconds <= 0) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

function FixtureVoteRow({
  fixture,
  canVote,
  voted,
  onVoted,
}: {
  fixture: FixtureSummary;
  canVote: boolean;
  voted: VoteChoice | null;
  onVoted: (choice: VoteChoice | null) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("votePopup");
  const tc = useTranslations("common");
  const { vote } = useVote();
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0); // seconds remaining
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startCooldown = (seconds: number) => {
    setCooldown(seconds);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Same clock format as the fixture lists (24h, the reader's own time zone)
  const matchTime = formatClockTime(fixture.match_date, locale);

  const handleVote = async (choice: VoteChoice) => {
    if (cooldown > 0) return;
    setError(null);
    onVoted(choice); // optimistic — show locked state immediately
    try {
      await vote(fixture.fixture_id, choice);
    } catch (e) {
      onVoted(null); // revert on failure
      if (e instanceof RateLimitError) {
        setError(t("rateLimit"));
        startCooldown(e.retryAfter);
        return;
      }
      const msg = e instanceof Error ? e.message : t("failedToSubmit");
      if (msg.toLowerCase().includes("already voted")) return;
      setError(msg);
    }
  };

  const votedMeta = voted ? VOTE_META.find((v) => v.key === voted) : null;

  return (
    <div className="px-4 py-3 space-y-3 hover:bg-muted/20 transition-colors">
      {/* Teams + time */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Home */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <TeamLogo
            src={fixture.home_team_logo}
            name={fixture.home_team}
            size={26}
          />
          <span className="text-sm font-semibold truncate">
            {fixture.home_team}
          </span>
        </div>
        {/* Centre */}
        <div className="flex-shrink-0 text-center">
          <span className="text-xs text-muted-foreground tabular-nums font-medium">
            {matchTime}
          </span>
        </div>
        {/* Away */}
        <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
          <span className="text-sm font-semibold truncate text-right">
            {fixture.away_team}
          </span>
          <TeamLogo
            src={fixture.away_team_logo}
            name={fixture.away_team}
            size={26}
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/30 px-2 py-1.5">
        {voted && votedMeta ? (
          <div className="flex w-full justify-center items-center min-h-8 sm:min-h-9">
            <div className="flex items-center gap-2 min-w-0 max-w-full">
              <span
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full ${votedMeta.bg} flex items-center justify-center flex-shrink-0`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${votedMeta.fg}`} />
              </span>
              <div className="min-w-0 flex flex-col justify-center leading-tight">
                <p className="text-[10px] text-muted-foreground">
                  {t("yourPrediction")}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-foreground truncate max-w-[40vw] sm:max-w-[14rem]">
                  {voted === "home"
                    ? fixture.home_team
                    : voted === "away"
                      ? fixture.away_team
                      : t("draw")}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid w-full min-h-8 sm:min-h-9 grid-cols-3 gap-1.5 items-stretch">
            {VOTE_META.map((v) => (
              <button
                key={v.key}
                disabled={!canVote || cooldown > 0}
                onClick={() => handleVote(v.key)}
                className={[
                  "flex h-full min-h-0 items-center justify-center rounded-md py-1 text-[11px] sm:text-xs font-bold transition-all truncate px-0.5",
                  v.bg,
                  v.fg,
                  !canVote || cooldown > 0
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:brightness-110 active:scale-95",
                ].join(" ")}
              >
                {v.key === "home" ? tc("home") : v.key === "away" ? tc("away") : tc("draw")}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 px-3 py-1.5">
          <p className="text-xs text-destructive text-center">
            {error}
            {cooldown > 0 && (
              <span className="font-semibold tabular-nums ml-1">
                {formatCooldown(cooldown)}
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

// ── league group ───────────────────────────────────────────────────────────

function LeagueGroup({
  leagueName,
  leagueLogo,
  fixtures,
  canVote,
  votedMap,
  onVoted,
}: {
  leagueName: string;
  leagueLogo: string | null;
  fixtures: FixtureSummary[];
  canVote: boolean;
  votedMap: Record<number, VoteChoice>;
  onVoted: (fixtureId: number, choice: VoteChoice | null) => void;
}) {
  const t = useTranslations("votePopup");
  return (
    <div>
      {/* League header */}
      <div className="flex items-center gap-2 px-4 py-2 bg-muted/80 border-y border-border sticky top-0 z-10">
        {leagueLogo && (
          <Image
            src={leagueLogo}
            alt={leagueName}
            width={18}
            height={18}
            quality={50}
            className="w-4 h-4 sm:w-5 sm:h-5 object-contain flex-shrink-0"
          />
        )}
        <span className="text-xs sm:text-sm font-semibold text-foreground flex-1 truncate">
          {leagueName}
        </span>
        <span className="text-xs text-muted-foreground flex-shrink-0">
          {t("matches", { count: fixtures.length })}
        </span>
      </div>

      <div className="divide-y divide-border">
        {fixtures.map((f) => (
          <FixtureVoteRow
            key={f.fixture_id}
            fixture={f}
            canVote={canVote}
            voted={votedMap[f.fixture_id] ?? null}
            onVoted={(choice) => onVoted(f.fixture_id, choice)}
          />
        ))}
      </div>
    </div>
  );
}

// ── popup content ──────────────────────────────────────────────────────────

const DAY_TABS: { labelKey: "today" | "tomorrow"; day: "today" | "tomorrow" }[] = [
  { labelKey: "tomorrow", day: "tomorrow" },
  { labelKey: "today", day: "today" },
];

function VotePopupContent() {
  const t = useTranslations("votePopup");
  const tc = useTranslations("common");
  const ts = useTranslations("stats");
  const [selectedDay, setSelectedDay] = useState<"today" | "tomorrow">("today");
  const { data, isLoading, error } = useAvailableFixtures(selectedDay);

  // In-session votes (immediate UI feedback before next refetch)
  const [localVotedMap, setLocalVotedMap] = useState<
    Record<number, VoteChoice>
  >({});

  // Server-side votes from user_vote field (populated via X-Voter-Id)
  const serverVotedMap = useMemo<Record<number, VoteChoice>>(() => {
    if (!data) return {};
    return Object.fromEntries(
      data
        .filter((f) => f.user_vote !== null)
        .map((f) => [f.fixture_id, f.user_vote as VoteChoice]),
    );
  }, [data]);

  // Merged: local in-session overrides server (for instant feedback)
  const votedMap = useMemo(
    () => ({ ...serverVotedMap, ...localVotedMap }),
    [serverVotedMap, localVotedMap],
  );

  const handleVoted = (fixtureId: number, choice: VoteChoice | null) => {
    setLocalVotedMap((prev) => {
      if (choice === null) {
        const next = { ...prev };
        delete next[fixtureId];
        return next;
      }
      return { ...prev, [fixtureId]: choice };
    });
  };

  const leagueGroups = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      {
        leagueName: string;
        leagueLogo: string | null;
        fixtures: FixtureSummary[];
      }
    >();
    for (const f of data) {
      const key = f.league_name ?? ts("leagues.other");
      if (!map.has(key)) {
        map.set(key, {
          leagueName: key,
          leagueLogo: f.league_logo,
          fixtures: [],
        });
      }
      map.get(key)!.fixtures.push(f);
    }
    return Array.from(map.values());
  }, [data, ts]);

  // votedMap covers both days; count only the matches of the day on screen
  const totalVoted = (data ?? []).filter(
    (f) => votedMap[f.fixture_id],
  ).length;
  const totalAvailable = data?.length ?? 0;

  if (isLoading) {
    return (
      <div className="space-y-1 py-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="px-4 py-3 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 flex-1">
                <Skeleton className="w-6 h-6 rounded-full flex-shrink-0" />
                <Skeleton className="h-4 flex-1 max-w-[100px]" />
              </div>
              <Skeleton className="h-3 w-10 flex-shrink-0" />
              <div className="flex items-center gap-2 flex-1 justify-end">
                <Skeleton className="h-4 flex-1 max-w-[100px]" />
                <Skeleton className="w-6 h-6 rounded-full flex-shrink-0" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((j) => (
                <Skeleton key={j} className="h-9 rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
        <p className="text-sm">{t("failedToLoadFixtures")}</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className=" flex-col items-center justify-center pt-3 pb-12 gap-2 text-muted-foreground text-center px-6">
        {/* Day tabs still visible even in empty state */}
        <div className="w-full flex justify-start mb-10">
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {DAY_TABS.map((tab) => (
              <button
                key={tab.day}
                onClick={() => setSelectedDay(tab.day)}
                className={[
                  "text-xs px-4 py-1 rounded-md font-medium transition-colors",
                  selectedDay === tab.day
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                {tc(tab.labelKey)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center gap-2">
          <span className="text-4xl">⚽</span>
          <p className="text-md font-medium text-foreground">
            {selectedDay === "tomorrow"
              ? t("noFixturesTomorrow")
              : t("noFixturesToday")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("utcNotice")}
          </p>
          <p className="text-xs">
            {selectedDay === "tomorrow"
              ? t("tomorrowPreload")
              : t("allFinished")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Day tabs + progress bar */}
      <div className="px-4 py-2.5 border-b border-border bg-muted/30 space-y-2.5">
        {/* Tabs */}
        <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
          {DAY_TABS.map((tab) => (
            <button
              key={tab.day}
              onClick={() => setSelectedDay(tab.day)}
              className={[
                "text-xs px-4 py-1 rounded-md font-medium transition-colors",
                selectedDay === tab.day
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {tc(tab.labelKey)}
            </button>
          ))}
        </div>

        {/* Progress bar */}
        {totalAvailable > 0 && (
          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
              <span>{t("yourPredictions")}</span>
              <span className="font-medium text-foreground">
                {totalVoted} / {totalAvailable}
              </span>
            </div>
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-font rounded-full transition-all duration-500"
                style={{ width: `${(totalVoted / totalAvailable) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Fixture list */}
      <div className="divide-y divide-border">
        {leagueGroups.map((group) => (
          <LeagueGroup
            key={group.leagueName}
            leagueName={group.leagueName}
            leagueLogo={group.leagueLogo}
            fixtures={group.fixtures}
            canVote={true}
            votedMap={votedMap}
            onVoted={handleVoted}
          />
        ))}
      </div>
    </>
  );
}

// ── shared dialog shell ────────────────────────────────────────────────────

/**
 * Internal shell: renders the Dialog frame + VotePopupContent.
 * Pass `trigger` to render a DialogTrigger (manual mode).
 * Omit `trigger` for controlled/auto mode.
 */
function VotePopupShell({
  open,
  onOpenChange,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: React.ReactNode;
}) {
  const t = useTranslations("votePopup");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="p-0 gap-0 w-full max-w-[95%] md:max-w-lg sm:max-w-xl flex flex-col max-h-[70vh] sm:max-h-[80vh]">
          <DialogHeader className="px-4 sm:px-6 py-4 border-b border-border flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <VoteIcon className="w-5 h-5 text-primary-font flex-shrink-0" />
            {t("voteAndClimb")}
          </DialogTitle>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {t("correctPickMoves")}
          </p>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 min-h-0">
          <VotePopupContent />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── auto mode (layout.tsx) ─────────────────────────────────────────────────

// ── anonymous dismiss helpers ──────────────────────────────────────────────

const ANON_DISMISSED_KEY = "vote_popup_dismissed_day";

/**
 * Returns a string key for the current "popup day" — the UTC date that began
 * at 00:30 UTC. Before 00:30 UTC the popup day is still the previous calendar day.
 */
function getPopupDay(): string {
  const now = new Date();
  const cutoffMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    0,
    30,
  );
  const base =
    now.getTime() < cutoffMs
      ? new Date(cutoffMs - 86_400_000)
      : new Date(cutoffMs);
  return base.toISOString().slice(0, 10);
}

function isPopupDismissedLocally(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(ANON_DISMISSED_KEY) === getPopupDay();
}

function dismissPopupLocally(): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(ANON_DISMISSED_KEY, getPopupDay());
  }
}

/** ms until the next 00:30 UTC reset — used to schedule a query invalidation. */
function msUntilNextCutoff(): number {
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 30),
  );
  if (now >= next) next.setUTCDate(next.getUTCDate() + 1);
  return next.getTime() - now.getTime();
}

/** How long after the page settles the card slides in — it must not compete with first paint. */
const CARD_DELAY_MS = 1200;

/**
 * Mounts in the layout and, once a day, invites the visitor to predict today's matches.
 *
 * The invitation is a small card above the tab bar, not a dialog. It used to open the full
 * voting dialog over whichever page loaded first, so someone arriving from a search result
 * met a prediction game instead of the article they asked for. Now the page stays readable
 * and the dialog opens only when the visitor asks for it.
 *
 * "Once a day" is recorded when the visitor answers the card (opens the dialog or closes the
 * card), so a card that was merely ignored is still there on the next page, and an answered
 * one stays away until the daily reset at 00:30 UTC:
 *   - signed in: the backend remembers (GET/POST /api/v1/popup/vote-today), which holds
 *     across tabs and devices;
 *   - anonymous: localStorage, keyed by popup-day.
 *
 * Nothing is shown when there is no match left to predict today.
 */
export function VoteTodayAutoPopup() {
  const t = useTranslations("votePopup");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  // The session, not the mere presence of a stored token, decides which path applies: an
  // expired token used to send every signed-out page view to the account-only popup endpoint
  // (401 + retries) while also skipping the anonymous path.
  const { data: user, isPending: isUserPending } = useCurrentUser();
  const isLoggedIn = !!user;
  const { data: popupData } = useVoteTodayPopup({ enabled: isLoggedIn });
  const { data: availableFixtures } = useAvailableFixtures("today");
  const { mutate: dismiss } = useDismissVoteTodayPopup();
  const [dialogOpen, setDialogOpen] = useState(false);
  // Answered in this page view (the stored answer covers later ones)
  const [answered, setAnswered] = useState(false);
  const [delayPassed, setDelayPassed] = useState(false);

  // Matches still open that this visitor has not predicted yet
  const openCount = useMemo(
    () => (availableFixtures ?? []).filter((f) => f.user_vote === null).length,
    [availableFixtures],
  );

  const wanted =
    !isUserPending &&
    !answered &&
    openCount > 0 &&
    (isLoggedIn ? popupData?.show === true : !isPopupDismissedLocally());

  useEffect(() => {
    if (!wanted) return;
    const timer = setTimeout(() => setDelayPassed(true), CARD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [wanted]);

  const recordAnswer = useCallback(() => {
    setAnswered(true);
    if (isLoggedIn) {
      dismiss();
    } else {
      dismissPopupLocally();
    }
  }, [isLoggedIn, dismiss]);

  useEffect(() => {
    const timer = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["popup", "vote-today"] });
      queryClient.invalidateQueries({ queryKey: ["votes", "available"] });
    }, msUntilNextCutoff());
    return () => clearTimeout(timer);
  }, [queryClient]);

  return (
    <>
      {wanted && delayPassed && (
        <aside
          aria-label={t("voteAndClimb")}
          // Above the mobile tab bar with a gap; bottom-right corner from md up.
          // z-40: over the page, under the tab bar, dialogs and toasts.
          className="fixed inset-x-3 bottom-[calc(var(--tab-bar-height)+0.75rem)] z-40 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none md:inset-x-auto md:bottom-6 md:right-6 md:mx-0 md:w-[22rem]"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card py-3 pl-4 pr-2 shadow-lg sm:pl-3">
            <span className="hidden h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-font/10 sm:flex">
              <VoteIcon className="h-5 w-5 text-primary-font" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {t("cardTitle", { count: openCount })}
              </p>
              <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                {t("cardSubtitle")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                recordAnswer();
                setDialogOpen(true);
              }}
              className="h-9 flex-shrink-0 rounded-full bg-primary-solid px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-solid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              {t("cardCta")}
            </button>
            <button
              type="button"
              onClick={recordAnswer}
              aria-label={tc("close")}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </aside>
      )}
      <VotePopupShell open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}

// ── manual mode (vote-result.tsx) ──────────────────────────────────────────

/**
 * Wrap any element to open the voting popup on click.
 * No auto-show or dismiss API calls — purely user-triggered.
 */
export function VoteDialog({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <VotePopupShell open={open} onOpenChange={setOpen} trigger={children} />
  );
}
