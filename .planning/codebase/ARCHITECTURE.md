# Architecture

**Analysis Date:** 2026-03-12

## Pattern Overview

**Overall:** Next.js App Router with Server Components + API Routes orchestrating a multi-stage analysis engine pipeline

**Key Characteristics:**
- Server Components for data fetching (Supabase queries in page.tsx), Client Components for interactivity (suffixed `-client.tsx`)
- API Routes as the bridge between frontend and the analysis engine (fire-and-forget pattern)
- Analysis engine is a pure library (`src/lib/analysis/`) orchestrated by API routes, not coupled to React
- Supabase serves triple duty: PostgreSQL database, authentication (PKCE flow), and Realtime subscriptions
- Server Actions (`'use server'`) for CRUD mutations (municipalities, settings, messages)

## Layers

**Presentation Layer (Client Components):**
- Purpose: Interactive UI, state management, realtime updates
- Location: `assesi-pntp/src/app/dashboard/**/*-client.tsx`, `assesi-pntp/src/components/`
- Contains: React client components with `'use client'` directive
- Depends on: Supabase browser client (`src/lib/supabase/client.ts`), hooks (`src/hooks/`)
- Used by: Server Component pages that compose them

**Server Components Layer (Pages + Layouts):**
- Purpose: SSR data fetching, auth gating, page composition
- Location: `assesi-pntp/src/app/**/page.tsx`, `assesi-pntp/src/app/**/layout.tsx`
- Contains: Async server components that query Supabase and pass data as props to client components
- Depends on: Supabase server client (`src/lib/supabase/server.ts`)
- Used by: Next.js routing

**Server Actions Layer:**
- Purpose: Form-based mutations (CRUD), auth actions
- Location: `assesi-pntp/src/app/actions.ts`, `assesi-pntp/src/app/dashboard/municipalities/[id]/board/board-actions.ts`, `assesi-pntp/src/app/dashboard/municipalities/[id]/urls/actions.ts`, `assesi-pntp/src/app/dashboard/municipalities/[id]/messages/actions.ts`, `assesi-pntp/src/app/dashboard/settings/actions.ts`
- Contains: `'use server'` functions for create/update/delete operations
- Depends on: Supabase server client, `revalidatePath`, `redirect`
- Used by: Client components via form submissions and direct calls

**API Routes Layer:**
- Purpose: Analysis lifecycle management, export generation
- Location: `assesi-pntp/src/app/api/analysis/`
- Contains: REST endpoints for starting, running, polling, cancelling, and exporting analyses
- Depends on: Analysis engine (`src/lib/analysis/engine.ts`), Supabase admin client (`src/lib/supabase/admin.ts`)
- Used by: Dashboard client components via `fetch()`

**Analysis Engine Layer:**
- Purpose: Core business logic -- web scraping, AI verification, scoring
- Location: `assesi-pntp/src/lib/analysis/`
- Contains: Pipeline orchestrator, fetchers, AI verifier, crawler, scorer, types
- Depends on: Supabase client (passed in), external APIs (Claude AI, Apify, Firecrawl)
- Used by: API route `/api/analysis/run/[id]/route.ts`

**Infrastructure Layer:**
- Purpose: Supabase clients, middleware, utilities
- Location: `assesi-pntp/src/lib/supabase/`, `assesi-pntp/src/lib/`, `assesi-pntp/src/middleware.ts`
- Contains: Three Supabase client factories (browser, server, admin), auth middleware, shared utilities
- Depends on: `@supabase/ssr`, `@supabase/supabase-js`, environment variables
- Used by: All other layers

## Data Flow

**Analysis Execution (Primary Flow):**

1. User clicks "Start Analysis" in dashboard client component
2. Client `POST /api/analysis/start` -- creates `analyses` record in DB, returns `analysisId` + `accessToken`
3. Client fires `POST /api/analysis/run/[id]` (fire-and-forget, no await) with accessToken + config
4. API route creates admin Supabase client (service role key bypasses RLS), calls `runAnalysis()`
5. Engine loads criteria from `pntp_criteria` table, loads URL dictionary from `url_dictionaries` table
6. Engine auto-crawls portal, discovers URLs via AI (Claude Haiku) + keyword matching + CRITERION_PATHS fallback
7. Engine batch-fetches pages via Firecrawl > Apify > HTTP fallback cascade
8. Engine scores each criterion: AI verification ("Prompt Matador") with regex fallback, per-sub-item scoring
9. Engine writes results to `analysis_criteria_results` + `analysis_verification_scores` tables
10. Engine compiles final score, determines seal level, creates Kanban fix cards for failed criteria
11. Engine updates `analyses` record with final results and notifies user via `notifications` table
12. Client polls `GET /api/analysis/status/[id]` for progress; Realtime subscription also updates UI

**Dashboard Data Display:**

1. Server Component `page.tsx` creates Supabase server client via cookies
2. Queries relevant tables (municipalities, analyses, criteria results)
3. Passes serialized data as props to `-client.tsx` component
4. Client component handles interactivity, uses `useRealtimeSubscription()` for live updates

**State Management:**
- No client-side state library (no Redux, Zustand, etc.)
- Server state: Supabase queries in Server Components (SSR)
- Client state: React `useState`/`useEffect` in client components
- Realtime state: Supabase Realtime via `useRealtimeSubscription()` hook in `src/hooks/use-realtime.ts`
- Analysis progress: polled via API + Realtime subscription on `analyses` table

## Key Abstractions

**Supabase Client Factories:**
- Purpose: Three distinct client creation patterns for different execution contexts
- `src/lib/supabase/server.ts` -- Server Components (cookie-based auth)
- `src/lib/supabase/client.ts` -- Client Components (browser-based auth)
- `src/lib/supabase/admin.ts` -- Analysis engine (service role key, bypasses RLS)
- Pattern: Factory functions, each returning a configured `SupabaseClient`

**Analysis Engine Pipeline:**
- Purpose: Orchestrates the entire transparency audit for a municipality
- Entry: `runAnalysis()` in `src/lib/analysis/engine.ts`
- Pattern: Sequential pipeline with parallel batch fetching, dependency injection (Supabase client passed as parameter)
- Key types defined in `src/lib/analysis/types.ts`: `AnalysisConfig`, `PNTPCriterion`, `CriterionAnalysisResult`, `VerificationResult`

**Fetcher Cascade:**
- Purpose: Reliable page content retrieval with multiple fallback strategies
- Files: `src/lib/analysis/firecrawl-fetcher.ts`, `src/lib/analysis/apify-fetcher.ts`, `src/lib/analysis/browser-fetcher.ts`, `src/lib/analysis/scraper.ts`
- Pattern: Strategy pattern -- Firecrawl (cloud) > Apify (cloud) > HTTP + Playwright (local) fallback

**Scorer Pipeline:**
- Purpose: Multi-level weighted scoring (sub-item > criterion > dimension > overall > seal)
- File: `src/lib/analysis/scorer.ts`
- Pattern: Pure functions composing: `calculateCriterionScore()` > `calculateDimensionScores()` > `calculateOverallScore()` > `determineSeal()`

**Seal Configuration:**
- Purpose: Single source of truth for seal colors, labels, emoji, CSS classes
- File: `src/lib/seals.ts`
- Pattern: Lookup maps keyed by seal level string

## Entry Points

**Web Application:**
- Location: `assesi-pntp/src/app/layout.tsx`
- Triggers: Browser request
- Responsibilities: Root layout, font loading (Inter + Oswald), Toaster setup, HTML lang="pt-BR"

**Auth Middleware:**
- Location: `assesi-pntp/src/middleware.ts` -> `src/lib/supabase/middleware.ts`
- Triggers: Every non-static request
- Responsibilities: Session refresh, redirect unauthenticated users to `/login` (except `/`, `/login`, `/register`, `/auth`)

**Dashboard Layout:**
- Location: `assesi-pntp/src/app/dashboard/layout.tsx`
- Triggers: Any `/dashboard/*` route
- Responsibilities: Auth gate (redirect if no user), sidebar navigation, user profile display, ErrorBoundary wrapper

**Analysis Start API:**
- Location: `assesi-pntp/src/app/api/analysis/start/route.ts`
- Triggers: POST from dashboard UI
- Responsibilities: Input validation (Zod), race condition prevention, failed analysis cleanup, creates analysis record

**Analysis Run API:**
- Location: `assesi-pntp/src/app/api/analysis/run/[id]/route.ts`
- Triggers: Fire-and-forget POST from client after `/start` returns
- Responsibilities: Executes `runAnalysis()` synchronously (up to `maxDuration=300` seconds)

**Auth Callback:**
- Location: `assesi-pntp/src/app/auth/callback/route.ts`
- Triggers: Supabase PKCE auth redirect
- Responsibilities: Exchange auth code for session

## Error Handling

**Strategy:** Per-layer error handling with console logging, no centralized error service

**Patterns:**
- API routes: try/catch with JSON error responses and HTTP status codes
- Analysis engine: per-criterion try/catch (errors logged, criterion marked `status: 'erro'`), outer try/catch marks analysis as `'failed'` in DB
- Server Actions: return `{ error: string }` objects on failure
- DB operations: retry once after 500ms on insert failure (engine only)
- Client components: `ErrorBoundary` component wraps dashboard content
- Stale analysis detection: analyses running >6 minutes auto-expired on next start attempt

## Cross-Cutting Concerns

**Logging:** `console.log`/`console.error` with structured prefixes: `[Engine v3.0.0]`, `[AI-Verifier]`, `[Crawler]`, `[Apify]`, `[API]`. Logger utility exists at `src/lib/logger.ts`.

**Validation:** Zod schemas in API routes (e.g., `StartAnalysisSchema` in `/api/analysis/start/route.ts`). Server Actions use basic type assertions from `FormData`.

**Authentication:** Supabase Auth with PKCE flow. Middleware refreshes sessions on every request. Dashboard layout gates access. API routes check `supabase.auth.getUser()`. Engine uses service role key to bypass RLS.

**Notifications:** In-app notification system via `notifications` table. Engine creates notifications on analysis completion/failure. `NotificationBell` component with Realtime subscription. See `src/lib/notifications.ts` and `src/components/notifications/notification-bell.tsx`.

**Realtime:** Supabase Realtime via `useRealtimeSubscription()` hook. Used for analysis progress updates and notification badges.

**Caching:** Page content cached in `cached_pages` table (24h TTL). Engine checks cache before fetching for JS-heavy URLs.

---

*Architecture analysis: 2026-03-12*
