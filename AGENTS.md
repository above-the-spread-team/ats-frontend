# AGENTS.md

## Quick Start

```bash
npm install          # install dependencies
npm run dev          # start Next.js dev server on :3000
npm run build        # production build
npm run lint         # ESLint
npx tsc --noEmit     # type-check (no separate script in package.json)
```

Backend must be running at `NEXT_PUBLIC_BACKEND_URL` (default `http://localhost:8000`).

## Architecture

**Next.js 15.5 App Router**, deployed to Vercel. Two route groups:

| Group | Layout | Pages |
|---|---|---|
| `(auth)` | No main nav | login, register, forgot-pwd, reset-pwd, email-verify, auth/callback |
| `(features)` | Header (with nav) + footer | home, articles, discuss, games, stats, profile, news, our-picks |
| `(test)` | — | Dev-only pages (not linked from prod nav) |

Also: `src/app/api/` — Route Handlers that proxy API-Football (no CORS, server-side API key never reaches the browser). They all go through `src/lib/api-football.ts` — see "API-Football proxy routes" below.

### Data Sources

1. **FastAPI backend** (`src/services/fastapi/*.ts`) — user data, posts, comments, reactions, news content. All wired through React Query hooks.
2. **API-Football** (`src/services/football-api/*.ts`) — fixtures, standings, stats, odds. Called through Next.js API routes, never from the browser directly.

### State Management

- **React Query** owns all server-derived state. No Redux, no global store.
- **URL params** own UI state (selected tab, page, tag filter) — makes URLs shareable and back/forward work. Tabs: derive the active tab from `useSearchParams()` in the render, never copy it into `useState` (the copy goes stale on Back). List page/filters on prerendered pages: `useUrlState("page", pageCodec)` from `src/hooks/use-url-state.ts` — NOT `useSearchParams`, which would drop the list from the cached HTML.
- Query key convention: `['resourceName', param1, param2, ...]` — all params that affect the response. Article detail is `["news", "detail", id, lang]` (list keys are `["news", page, …]`).
- **Defaults** live in `src/providers/query-client.tsx`: `staleTime` 60 s, `gcTime` 10 min, no refetch on window focus, and no retry for 4xx (`isRetryableError` in `src/lib/http-error.ts`). Override per hook only with a reason.
- **Identity changes** (sign-in, sign-out, account switch) call `resetSessionQueries()` (`src/lib/session-queries.ts`). It resets every query whose first key segment is not listed in `SHARED_QUERY_ROOTS` — a new *public* query root must be added there, a new *personal* one needs nothing.
- **Queries that need an account** (`useUnreadCount`, `useVoteTodayPopup`, `useUserGroups`, …) take an `enabled` flag — pass `!!currentUser`. An ungated one costs every signed-out page view a 401.

### Auth

JWT in HttpOnly cookies (primary) + `localStorage` fallback for Safari. Token stored via helpers in `src/services/fastapi/token-storage.ts`:
- `storeToken(token)` / `getStoredToken()` / `clearStoredToken()` / `getAuthHeader()`
- `backendFetch()` (`src/lib/backend-fetch.ts`) adds maintenance-bypass header when `__ats_dev_pub` cookie exists. Use it for every backend call (raw `fetch` breaks the bypass).
- "Signed in" means `useCurrentUser()` returned a user — never "a token exists". `getCurrentUser` clears the stored token on 401/403 and treats an unverified account as signed out.
- Sending a visitor to sign in: `router.push(loginHref())` (`src/lib/login-redirect.ts`) — it carries `?next=` so they return to what they were doing (also across the Google round trip). Only `safeNextPath()`-validated in-app paths are followed.

### Maintenance Mode

`src/middleware.ts` checks Vercel Edge Config (`isInMaintenance`). If active and no valid `__ats_dev` bypass cookie, all requests rewrite to `/maintenance`. Matcher excludes `_next/static`, `_next/image`, `favicon.ico`, `maintenance`, `api/maintenance-bypass`.

## SEO

Server-rendered, crawlable surface — keep it that way when touching these pages.

- **Shared helpers**: `src/lib/seo.ts` (`SITE_URL`, `localizedUrl`, `languageAlternates`, `buildPageMetadata` — canonical + hreflang + OG + Twitter + RSS in one call; Next *replaces* the layout's `openGraph` once a page sets its own, so always go through it), `src/lib/json-ld.tsx` (`<JsonLd>`, `graphLd`, `newsArticleLd`, `sportsEventLd`, `breadcrumbLd`, `faqLd`, `itemListLd`), `src/lib/og-image.tsx`.
- **URL schemes** (trailing numeric id is the lookup key, slug is cosmetic, bare id / stale slug → 308 to canonical): articles `/articles/{slug}-{id}` (`lib/article-url.ts`), match pages `/games/{home}-vs-{away}-{fixtureId}` (`lib/game-url.ts`; `/games/detail?id=` only redirects), hubs `/teams/{slug}-{tagId}` and `/leagues/{slug}-{tagId}` (`lib/hub-url.ts`). `permanentRedirect` must come from `@/i18n/navigation` and never sit inside try/catch.
- **Status codes**: missing/unpublished → `notFound()` (real 404); backend or API-Football outage → `throw` (5xx via `(features)/error.tsx`). Never render a "not found" UI with HTTP 200 — that de-indexes the URL.
- **Article page** (`articles/[slug]/page.tsx`): one JSON-LD `@graph` (NewsArticle + BreadcrumbList, + SportsEvent when `home_team_name`/`away_team_name`/`match_date` exist, + FAQPage when `faq` exists). Meta description = `content.meta_description` (LLM-written) → clamped lead paragraph. `news-content.ts` normalizers rebuild the content object explicitly — a new content field is DROPPED unless added there and in `type/fastapi/news.d.ts`.
- **List pages** are server `page.tsx` (metadata + `HydrationBoundary` prefetch of page 1) wrapping a `_components/*-client.tsx`. The prefetch must use the exact `newsQueryKey(...)` (`lib/news-query.ts`) and args the client hook uses (`lang` is `undefined` for en). `/articles` is a duplicate view: canonical → `/news` or `/our-picks`.
- **Root SEO routes** (route handlers, rendered per request + CDN `Cache-Control`, short cache on backend failure): `/sitemap.xml` (index) → `/sitemaps/{static,hubs,games,articles-N}.xml` (500 articles per file — Vercel 4.5 MB response cap), `/news-sitemap.xml` (48 h, Google News), `/feed.xml` + `/{locale}/feed.xml`, `/llms.txt`, `/og/default`, `/og/article/[id]` (not under `/api/` — robots.txt blocks it). **Any new root-level route must be added to the middleware matcher exclusion**, or next-intl will locale-prefix / redirect it.
- **robots.ts**: named AI-crawler group repeats the disallow list on purpose (a named group replaces `*`).
- **Maintenance**: middleware answers 503 + `Retry-After` with the maintenance HTML (a 200 rewrite + the page's noindex would de-index articles); `/maintenance` redirects home once maintenance is off.

## Tech Stack

| Concern | Technology |
|---|---|
| Framework | Next.js 15.5 App Router |
| Styling | Tailwind CSS 3 + CSS variables (HSL), class-based dark mode |
| UI primitives | shadcn/ui (new-york style, Radix UI, lucide-react icons) |
| Data fetching | @tanstack/react-query 5 |
| Auth | HttpOnly cookies + localStorage fallback |
| Analytics | Plausible (next-plausible) |
| Images | Cloudinary (upload via backend), Next.js Image (render) |
| Notifications | react-toastify |
| Icons | lucide-react + react-icons (BiLike/BiDislike) |
| Theme | next-themes (system/light/dark) |

## Code Conventions

### File naming & organization

```
src/
├── app/                              # Pages and API routes only
│   └── (features)/[feature]/
│       ├── page.tsx                  # route handler
│       ├── layout.tsx                # (if needed)
│       ├── _components/              # private components for this route
│       ├── _contexts/                # private React contexts
│       └── components/               # shared components within this feature
├── components/
│   ├── ui/                           # shadcn/ui primitives
│   ├── common/                       # App-wide shared components
│   └── layout/                       # Header (with nav), footer, tab bar
├── services/                         # React Query hooks (one file per resource)
│   ├── fastapi/                      # → FastAPI backend
│   └── football-api/                 # → API-Football (proxy)
├── type/                             # TypeScript type definitions
│   ├── fastapi/                      # matching backend Pydantic schemas
│   └── footballapi/                  # matching API-Football responses
├── lib/                              # Utility functions
├── hooks/                            # Custom React hooks (non-data-fetching)
├── data/                             # Constants (league IDs, colors, nav structure, emoji, mocks)
├── config/                           # Season configuration
└── providers/                        # React Query + theme providers
```

### Component style

- Default export for pages and major components, named exports for utilities and hooks.
- `"use client"` at the top of every file that uses hooks or browser APIs. The SEO surface (home, news, our-picks, article, match page, hubs) is server-rendered; most other pages are client components.
- shadcn/ui components go in `src/components/ui/` — do not modify their internals.
- New feature-specific shared components start in the feature's `components/` subfolder; promote to `src/components/common/` when reused across features.

### API & data fetching

- Every API call is wrapped in a `useQuery` or `useMutation` hook inside `src/services/fastapi/`.
- Mutations use `onSuccess` to invalidate or update cache — avoid full refetch unless necessary. Invalidate keys that exist (grep the `queryKey`): `["groups"]` and `["posts", id]` were silent no-ops for a long time.
- **Failed mutations are reported by one global handler** (`MutationErrorToasts` in `src/providers/query-client.tsx`) as a toast. A hook whose caller renders the error itself sets `meta: { errorFeedback: "inline" }`; background bookkeeping sets `"none"`. Don't `console.error` and move on.
- Reactions (see `articles/[slug]/_components/news-reactions.tsx`): the mutation response is the truth for counts and `user_reaction`; when patching list caches copy only the reaction fields (the like endpoints answer in English without `content_preview`).
- Server-rendered pages are anonymous and shared, so they can never know the visitor's own reaction/membership — fetch that client-side for signed-in users.
- Paged threads (comments, replies): page 1 + `<MorePages>` (`src/components/common/more-pages.tsx`); every further page is its own query with the same cache shape.
- All requests send `credentials: "include"` + `Authorization: Bearer` header (Safari fallback).
- `fetchNewsById` and similar auth-dependent queries use `getAuthHeader()`.

### Types

- Types in `src/type/` mirror backend schemas. Match `src/type/fastapi/*.d.ts` against `ats-backend/app/schemas/` when adding fields.
- Use `resolveArticleType(news)` from `src/services/fastapi/news.ts` to determine article type — never check `article_type` directly (list endpoints may omit it).

### Styling

- Use Tailwind utility classes. CSS variables defined in `src/app/globals.css` under `:root` and `.dark`.
- `cn()` from `@/lib/utils` for conditional classes.
- League colors from `src/data/league-theme.ts`.
- Responsive: mobile-first. `useMobile()` hook returns `true` below 768px.
- **Two blues, on purpose**: `text-primary-font` is for text, links, selected tabs and thin indicators (dots, underlines, progress bars); `bg-primary-solid` is for any fill that carries white text (buttons, the selected day, active chips). They are the same navy in light mode and differ in dark mode — text must be light to be readable on the dark page (`#71a3f4`, 6.7:1), a fill must stay dark enough for white text (`#466bb4`, 5.2:1). Never put white text on `bg-primary-font`.
- **Vote buttons**: Home = `bg-vote-blue` + white, Away = `bg-vote-red` + white, Draw = `bg-vote-yellow` + `text-vote-ink` (white on that yellow is 1.6:1). Take the colours from the `fg` field of `VOTE_META` / `VOTE_BUTTONS`.
- **Corner radius**: a card (a surface with its own background that groups content — `<Card>`, news cards, fixture rows, stat cards, home sections) is `rounded-2xl` (16px); things inside a card (thumbnails, tiles, inner panels) are `rounded-lg` (8px); pills and avatars are `rounded-full`. No `rounded-3xl`, and no one-off `rounded-xl` cards.
- **A stripe on a rounded card's edge** is an absolutely positioned child inside an `overflow-hidden` card (see the fixture rows in `games-client.tsx`), not a `border-l`: a border is not clipped by the card's own corners.
- **Badges**: Expert = `bg-amber-400 text-amber-950`, Preview = `bg-primary text-white`. White on amber is 2.2:1. Every colour in `league-theme.ts` carries white text, so keep it at 4.5:1 or better, and add the translated tag names there too (the API translates league tags).
- **Home page = a magazine front page** (`(home)/page.tsx`): results strip → one lead story + five to seven beside it (`HomeLead`, chosen by `pickFrontPage()` in `src/lib/front-page.ts`: the Premier League report of the day leads; beside it one slot per league for the day's other reports, mixed with up to three previews of matches that have not kicked off, from different leagues where possible; a repeated photo is left out). Never fill this list by date alone: a Saturday has up to 23 previews. A preview row is "crest 20:15 crest" and lower than a report row, which keeps the list as tall as the lead → navy band with expert picks → table / next matches / discussions → leaderboard and votes. Sections sit on white paper and are separated by rules, not boxed in cards. A phone grid needs an explicit `grid-cols-1`: an implicit column grows with a long `truncate` line.
- **Page width**: header, home page and footer share `max-w-6xl px-4`, so their edges line up.
- **Dark theme** is the brand navy (hue 220–222), greys included. No `slate-*` / `gray-*` surfaces; use the tokens.
- **Crests**: `globals.css` gives every team and league logo a thin light edge in the dark theme (matched by URL). On a surface that is dark in both themes add `crest-on-dark`. Where a team name would be cut off use `shortTeamName()` (`src/lib/team-name.ts`).
- **Class names outside `app/` and `components/`**: Tailwind also scans `src/lib`, nothing else. A class name in `src/data` produces no CSS.
- **Tabs under a page heading** (`src/components/common/nav.tsx`, match page): 13px on phones / 14px from md, never larger than the body text; the selected tab is a colour plus a 2px underline as wide as its label (no filled block); an optional `count` follows the label in grey; 44px tall; equal widths across the content column at every screen size (the owner's choice: do not left-align them on desktop). The page selects a tab with `window.history.pushState` and reads it back from `useSearchParams()`: instant, no server round trip, no jump to the top, and Back works.
- **Match page hero**: the breadcrumb sits on the stadium photo with the back button and the score, so its colours are fixed white (`text-white/70`, current page `text-white`) in both themes.
- **Profile = a scorecard** (`profile/_components/profile-view.tsx`, one view for `/profile` and `/profile/[userId]`): the navy band shows accuracy, rank, streak and the last ten results, then the tabs (`?tab=`, predictions first; notifications only on your own). Account details (email, photo) are behind "Account", never on the page itself. Everything comes from the public endpoints by user id; the first history page (100) feeds the form strip and the per-league bars. The match-by-match list is shown to its owner only. The leaderboard is this month's and falls back to all-time while nobody qualifies (`useCurrentLeaderboard()`): always print which one it is.
- **Section headings on the home page**: `SectionHeading` (title + "See all" link) — one size, one colour.
- **Mobile tab bar**: its height is `--tab-bar-height` in `globals.css` (56px + the iPhone safe area). Anything that sits above the bar uses the variable.
- **Header icons** (`src/components/common/animated-icons.tsx`, motion in `globals.css`): 1.75 stroke at 20px, drawn to match the sun and moon of the theme toggle. Hover (mouse only) starts the movement, `data-state="open"` completes it, closing runs it back. The bell is an outline when there is nothing new and solid when something is unread or its menu is open; it rings once when pressed and when the unread count goes up, never on page load. The globe spins only while a new language loads. Nothing else loops.
- **Focus**: a global `:focus-visible` outline in `globals.css` covers every control. Clickable things are `<button>` or `<Link>`, never a `<div onClick>`.

## Pitfalls

- **Client vs server components**: you cannot import a server component into a client component without losing server rendering — pass it as `children`.
- **Back buttons**: `goBackOr(router, fallbackHref)` (`src/lib/navigation-back.ts`). A bare `router.back()` is a dead button for visitors who arrived from search or a shared link.
- **Optimistic updates**: `setOptimistic()` before mutate, clear it in `finally`, and take the final state from the mutation response.
- **Auth 401 handling**: `isAuthError(error)` from `src/lib/http-error.ts`, then `router.push(loginHref())`. Don't match `error.message.includes("401")` by hand.
- **Dates, times, numbers**: only through `src/lib/format.ts` (`formatClockTime`, `formatShortDate`, `formatLongDateTime`, `formatCount`, `parseLocalDateParam` / `toLocalDateParam`) — they use the *app* locale. No `toLocaleString(undefined | "en-US", …)`, no `locale === "ja" ? …` ternaries, and never `new Date("YYYY-MM-DD")` (UTC midnight = the previous day west of Greenwich).
- **Relative time and local time are browser-only**: `<RelativeTime>` / `<LocalDateTime>` (`src/components/common/relative-time.tsx`). Pages are prerendered and cached, so "5 minutes ago" computed on the server is frozen into the HTML and mismatches on hydration; server-formatted clock times are UTC.
- **Article titles in lists**: `newsListTitle(news)` (`src/lib/news-title.ts`) drops the "Premier League Daily Report - 2026-12-27:" prefix and the "Preview, Prediction & Odds - …" suffix, which otherwise use up the whole line on a phone. The article page, metadata and feeds keep the full `news.title`.
- **Article tags**: `readerTags(news.tags)` (`src/lib/news-tags.ts`) — the raw list includes pipeline tags such as `match_preview`.
- **API-Football values that are not what they look like**: `passes.accuracy` per player is a count, not a percentage; `predictions.goals` is a goals line ("-2.5"), not expected goals; on a `subst` event `player` goes off and `assist` comes on; odds bet ids are 4 = Asian Handicap, 5 = Over/Under, 8 = Both Teams Score, 12 = Double Chance. English-only values (positions, event names, odds selections) are translated through `src/lib/api-football-labels.ts`.
- **Season labels**: `formatSeason(leagueId, year)` (`src/data/league-ids.ts`). J1 is named by its end year since 2026/27.
- **Vote lists** open on the nearest day with matches: `useNearestFixtures()` (`src/services/fastapi/vote.ts`), days in calendar order from `VOTE_DAYS`.
- **"Back to discussion"** returns to the list the reader came from, page and filters included (`src/lib/discuss-return.ts`); every post list calls `rememberDiscussList()`.
- **The match page opens on Tips before kick-off and on Events after it** (`defaultTab()` in `game-detail-client.tsx`). Every tab, Tips included, is open to signed-out visitors.
- **Hydration**: no `typeof window` / `window.innerWidth` / `localStorage` in a `useState` initializer or in render — start from the server value and apply the browser value in `useEffect`.
- **Dark mode colours**: text uses `text-primary-font` (has a dark value). Bare `text-primary` is navy in both themes — fine for `bg-primary`, unreadable as text on the dark background.
- **Post and comment actions** live in one menu, `ContentActionsMenu` (`src/components/common/content-actions-menu.tsx`): Share · Edit (author) · Delete (author, or admin/manager via `canModerate()` in `src/lib/roles.ts`) · Report (everyone else; signed-out readers are sent to sign in). Use it for any new kind of user content instead of writing another dropdown.
- **Sharing** goes through `useShare()` / `<ShareButton>` (`src/components/common/share-button.tsx`, `src/lib/share.ts`): the system share sheet on touch devices, otherwise the link is copied and a toast says so. Links are built with `getPathname({ href, locale })` so they keep the reader's locale, and carry no query string.
- **Reports** (`ReportDialog`, `src/services/fastapi/reports.ts`): reasons mirror `ReportReason` in the backend; their labels are `notification.reportReasons.*` because moderators read the same labels in the `content_report` notification (`src/lib/notification.ts`). There is no moderation page — a moderator opens the notification, lands on the content and uses Delete in its menu.
- **The daily vote invitation is a card, not a dialog**: `VoteTodayAutoPopup` (`src/components/common/vote-today-popup.tsx`) shows a small dismissible card above the tab bar when there are matches left to predict, and opens the voting dialog only on request. Do not auto-open a dialog on page load — a visitor arriving from search must see the page they asked for. The "answered today" flag is stored when the visitor closes the card or opens the dialog (backend for accounts, `localStorage` otherwise).
- **Errors shown to users**: `<LoadError onRetry={refetch} />` (`src/components/common/load-error.tsx`) with its translated copy — not `error.message`, which is raw English from the API.
- **No test suite**: no unit tests. Verify with `npx tsc --noEmit`, `npm run lint`, `npm run build`, and click through the flow against a local backend.
- **Middleware order**: locale routing runs AFTER the maintenance check (bypass cookie must work on prefixed paths).
- **`(test)` route group**: developer playgrounds; its layout answers 404 outside `next dev`.
- **`News.content` is JSON, not Markdown**: Parse with `parseNewsContent()` from `src/lib/news-content.ts`. Fallback handles legacy data and JSON parse failures.
- **Stored articles contain generation junk — always go through `parseNewsContent()`**: from 2026-06 to 2026-11 the generator overran its paragraph lists, so many stored articles (233 of 433 match previews and 128 of 456 daily reports since 2026-08-18, in every language) end with strings that are not paragraphs: the betting tips repeated, `sources=[{`, `sources_used_placeholder`, bare URLs, source headlines. ats-news no longer writes these, but the database still holds them. `news-content.ts` hides them (`isJunkParagraph`: leftover structure, bare URL, or weight under 100 where a CJK character counts double; `isTipCopy` for previews; `coerceListItems` for tips / reasons / key stats). Never render `JSON.parse(news.content)` directly. The rules were tuned on 2026-11-29 against all 2,391 stored articles in all four languages (no article lost its text; every removed string was reviewed); if you change them, test the same way, because the margins are thin: the shortest real paragraph weighs 108, real key stats are as short as `PAOK form: 0%`, and old daily reports contain real paragraphs that begin "Sources used …".
- **Image optimization**: News images from the backend go through Cloudinary. Use `getOptimizedNewsImage(url, width)` from `src/lib/cloudinary.ts` and set `unoptimized` on `<Image>` (Cloudinary handles optimization). User avatars and third-party logos (api-sports, Google) use Next.js Image with no `unoptimized`.

## Adding Features

1. Create types in `src/type/fastapi/[resource].d.ts` (match backend schemas)
2. Add service file `src/services/fastapi/[resource].ts` with React Query hooks
3. Create page under `src/app/(features)/[feature]/`
4. Build components in feature's `components/` subfolder
5. If top-level nav item, update `src/data/nav.ts`

For new API-Football data:
1. Create `src/app/api/[endpoint]/route.ts` on top of `src/lib/api-football.ts` (copy `api/standings/route.ts`)
2. Add hook in `src/services/football-api/[resource].ts` (polling: `matchPollInterval` / `fixturePollInterval` in `polling.ts`)
3. Add types in `src/type/footballapi/[resource].d.ts`

### API-Football proxy routes

- **The quota is 7,500 requests a day and 300 a minute.** One request per tracked league (9) refreshed every five minutes is 2,600 a day, so choose `revalidate` by how fast the data really changes (kick-off lists: an hour).
- **Never `fetch(url, { next: { revalidate } })` against API-Football.** It reports quota / rate-limit errors as HTTP 200 with a non-empty `errors` field, and Next caches every 200 — one bad minute upstream became "no squad" for the whole TTL. `apiFootball(path, params, { revalidate })` throws on those (nothing is cached, the last good entry keeps being served) and backs off for 20 s after a failure.
- Success → `cachedJson(body, sMaxAge, swr)` (CDN cache); every failure / validation error → `uncachedJson(body, status)`.
- The routes are public: accept only the query params the app sends, validated with `intParam` / `dateParam` / `timeZoneParam` / `enumParam` / `requiredIntParam`. Every extra pass-through param is another upstream request and cache entry.
- Use `transform` to shrink the payload before it is cached (see `fixture-by-date`: a worldwide day → tracked leagues only).
- TTLs follow how fast the data moves: live fixture/events 60 s (CDN 30 s) · statistics 2 min · lineups 10 min · fixture-by-date 5 min · standings 30 min · predictions 1 h · odds 3 h · team statistics / leaders / h2h 6 h · squads / team & league info 1 day.

## Key Files

| File | Purpose |
|---|---|
| `src/app/layout.tsx` | Root layout — metadata, fonts (Sora), JSON-LD, providers, ToastContainer |
| `src/app/(features)/layout.tsx` | Features group layout — Header (with nav), Footer, mobile nav, popups, analytics |
| `src/middleware.ts` | Maintenance mode via Vercel Edge Config |
| `next.config.ts` | Remote image patterns, SVG CSP, quality settings |
| `tailwind.config.ts` | Custom colors (primary, vote, heart, etc.), animations, shadcn theme |
| `components.json` | shadcn/ui config (new-york, neutral base, cssVariables) |
| `src/lib/utils.ts` | `cn()` classname helper |
| `src/lib/news-content.ts` | `parseNewsContent()`, `getNewsPreview()` — JSON content parsing |
| `src/lib/cloudinary.ts` | `getOptimizedNewsImage()` — Cloudinary URL transforms |
| `src/lib/backend-fetch.ts` | `backendFetch()` — adds maintenance-bypass header |
| `src/lib/api-football.ts` | `apiFootball()` + route helpers — cached, error-safe access to API-Football |
| `src/lib/format.ts` | Locale-aware date / time / count formatting and `YYYY-MM-DD` parsing |
| `src/lib/http-error.ts` | `httpStatusOf`, `isAuthError`, `isRateLimitError`, `isRetryableError` |
| `src/lib/session-queries.ts` | `resetSessionQueries()` — forget everything personal on identity change |
| `src/lib/login-redirect.ts` | `loginHref()` / `safeNextPath()` — sign in and come back |
| `src/providers/query-client.tsx` | React Query defaults + the global mutation-error toast |
| `src/services/football-api/polling.ts` | One polling policy for match data (nothing polls a finished match) |
| `src/components/common/relative-time.tsx` | `<RelativeTime>` / `<LocalDateTime>` — browser-side times |
| `src/components/common/more-pages.tsx` | `<MorePages>` — "load more" for paged threads |
| `src/components/common/load-error.tsx` | `<LoadError>` — the shared error block with retry |
| `src/services/fastapi/news.ts` | All news/react/comment API hooks (largest service file, ~1450 lines) |
| `src/services/fastapi/token-storage.ts` | Auth token localStorage helpers |
| `src/services/fastapi/oauth.ts` | `useCurrentUser()`, `useLogout()` |
| `src/data/league-ids.ts` | Tracked league ID constants |
| `src/data/league-theme.ts` | League → gradient/color mappings |
| `src/data/nav.ts` | Navigation structure + `isNavItemActive()` (`match` = extra path prefixes of a section) |
| `src/app/(features)/articles/components/news-content-renderer.tsx` | Renders 3 article content shapes |
| `src/app/globals.css` | All CSS custom properties (light + dark) |

## i18n

- next-intl, `localePrefix: "as-needed"` (en unprefixed, `/zh-TW`, `/zh-CN`, `/ja`). Navigation APIs come from `@/i18n/navigation` (`Link`, `useRouter`, `usePathname`, `redirect`, `permanentRedirect`, `getPathname`) — `next/link` and `window.location.href = "/…"` drop the locale.
- `messages/{en,zh-TW,zh-CN,ja}.json` must have identical key sets (all four are hand-maintained). A missing key renders its path (`profile.pageOf`) on the live site — after adding strings, diff the key sets.
- No user-visible string literals in JSX, `aria-label`s, toasts or thrown-and-displayed errors.
- **Errors shown inline** go through `userErrorMessage(error, tCommon, fallback)` (`src/lib/http-error.ts`) — the same rule as the global mutation toast: rate limit → translated, our own wording (`throw new LocalizedError(english, key)`) → `common.errors.<key>`, a sentence the backend is known to send (`KNOWN_SERVER_MESSAGES`: wrong password, e-mail/username taken, …) → `common.errors.<key>`, a generic failure → `fallback`, anything else as the server sent it. Decide *what happened* from `error.message` (English, stable), never from the returned text — it may be translated.
- **zod messages are keys**, not sentences: `src/lib/validations/auth.ts` returns keys under `auth.validation`, and the form shows `tv(issue.message)` for the *first* issue of each field.
- The sign-up field is a **username** (backend: 3–30 chars of `[A-Za-z0-9_-]`), so its label, placeholder and messages say "username" — it was labelled "Name" with the placeholder "John Doe", which its own validation rejected.
- Server pages that should be cached must call `setRequestLocale(locale)` before any next-intl API; without it next-intl reads request headers and the route silently becomes dynamic.
- **Static caching (ISR) on Vercel** — `/articles/[slug]` is cached on demand (`revalidate` + `generateStaticParams() { return [] }`). It answered 500 for every article on the first two attempts although `next start`, minimal mode and runs against the production API all passed locally. What the cause turned out to be, and the rules that follow:
  - **No hyphen in the param name of a statically cached route.** For the cached render Vercel passes route params in `x-now-route-matches`, and a param whose folder name contains a hyphen (`[new-id]`) is missing from it (`nxtPlocale=en` only). The page then cannot resolve its locale, next-intl falls back to `headers()`, and Next raises `Page changed from static to dynamic at runtime …, reason: headers` → 500. Two otherwise identical probe pages proved it: `[slug]` 200, `[new-id]` 500. Per-request routes (`[post-id]`, `[league-id]`, …) are unaffected — rename them before ever adding `revalidate` to them.
  - **`not-found.tsx` must not call next-intl's server API** (`getLocale`, `getTranslations`), in the component or in `generateMetadata`: it receives no params, so the locale would come from request headers, which a cached route may not read — `notFound()` answered 500 instead of 404. Its content is a client component (`src/components/common/not-found-content.tsx`) that translates through the layout's `NextIntlClientProvider`.
  - A cached page is the same for every visitor: nothing in it may depend on cookies, headers or `searchParams`.
  - **How to change rendering or caching safely**: put the change on an unlinked probe route that re-exports the same page, deploy, and check it on production with `curl` (`x-vercel-cache: HIT` on the second request, a 404 for an unknown id, every locale) before touching the real route. There is no access to the function logs; to read a server error, add `src/instrumentation.ts` with `onRequestError` that POSTs the error for the probe path to a temporary route handler which keeps it in the data cache (`unstable_cache`, one shared callback for writing and reading), then remove both. From a JP address `curl` needs `-L -H "Accept-Language: en" -H "Cookie: NEXT_LOCALE=en"`, otherwise the first-visit locale redirect answers 307.
  - After every deploy, check an article URL in each locale — not just the home page.

## Docs

See `docs/00-project-overview.md` for product context and `docs/01-system-overview.md` for detailed architecture.
