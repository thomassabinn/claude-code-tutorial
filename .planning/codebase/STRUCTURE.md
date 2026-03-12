# Codebase Structure

**Analysis Date:** 2026-03-12

## Directory Layout

```
Claude Code Tutorial/              # Monorepo root
+-- assesi-pntp/                   # Main Next.js application
|   +-- src/
|   |   +-- app/                   # Next.js App Router
|   |   |   +-- api/analysis/      # REST API routes for analysis lifecycle
|   |   |   +-- auth/callback/     # Supabase PKCE auth callback
|   |   |   +-- dashboard/         # Protected dashboard pages
|   |   |   +-- login/             # Login page
|   |   |   +-- register/          # Registration page
|   |   |   +-- actions.ts         # Top-level server actions
|   |   |   +-- globals.css        # Global styles + Tailwind
|   |   |   +-- layout.tsx         # Root layout (fonts, Toaster)
|   |   |   +-- page.tsx           # Landing page (/)
|   |   +-- components/            # Shared React components
|   |   |   +-- charts/            # Dashboard chart components
|   |   |   +-- notifications/     # Notification bell component
|   |   |   +-- ui/                # shadcn/ui primitives + custom UI
|   |   +-- hooks/                 # Custom React hooks
|   |   +-- lib/                   # Core libraries and utilities
|   |       +-- analysis/          # Analysis engine
|   |       +-- reports/           # PDF report generation
|   |       +-- supabase/          # Supabase client factories
|   +-- evals/                     # Evaluation framework
|   +-- public/                    # Static assets
|   +-- supabase_migrations/       # SQL migration files
|   +-- next.config.ts             # Next.js configuration
|   +-- vitest.config.ts           # Vitest test configuration
|   +-- package.json               # Dependencies and scripts
+-- agent_docs/                    # Project documentation
+-- PDFS/                          # Reference PDFs
+-- cartilha_pntp_2025_completa.json  # Authoritative PNTP criteria source
+-- CLAUDE.md                      # Project instructions for AI assistants
```

## Directory Purposes

**`assesi-pntp/src/app/`:**
- Purpose: Next.js App Router file-based routing
- Contains: Pages (`page.tsx`), layouts (`layout.tsx`), API routes (`route.ts`), server actions (`actions.ts`), client components (`*-client.tsx`)
- Key files: `layout.tsx` (root), `actions.ts` (top-level mutations), `middleware.ts` (auth)

**`assesi-pntp/src/app/dashboard/`:**
- Purpose: All authenticated dashboard pages
- Contains: Dashboard home, municipalities CRUD, analysis results, kanban boards, reports, settings
- Key pattern: Each page has a `page.tsx` (server component) and a `-client.tsx` (client component)

**`assesi-pntp/src/app/api/analysis/`:**
- Purpose: Analysis lifecycle API endpoints
- Contains: `start/`, `run/[id]/`, `status/[id]/`, `cancel/[id]/`, `crawl-urls/`, `export/pdf/[id]/`, `export/excel/[id]/`
- Key files: `start/route.ts` (creates analysis record), `run/[id]/route.ts` (executes engine)

**`assesi-pntp/src/components/`:**
- Purpose: Shared React components used across multiple pages
- Contains: UI primitives (shadcn/ui), charts, notification bell, error boundary
- Key files: `ui/button.tsx`, `ui/card.tsx`, `ui/kanban.tsx`, `charts/dashboard-charts.tsx`, `error-boundary.tsx`

**`assesi-pntp/src/lib/analysis/`:**
- Purpose: Core analysis engine -- the heart of the application
- Contains: Pipeline orchestrator, page fetchers, AI verifier, crawler, scorer, type definitions
- Key files: `engine.ts` (main orchestrator), `scraper.ts` (verification + regex), `ai-verifier.ts` (AI Prompt Matador), `scorer.ts` (scoring algorithm), `types.ts` (all engine types), `crawler.ts` (URL discovery), `apify-fetcher.ts`, `firecrawl-fetcher.ts`, `browser-fetcher.ts`

**`assesi-pntp/src/lib/supabase/`:**
- Purpose: Supabase client factory functions for different contexts
- Contains: `server.ts` (SSR, cookie-based), `client.ts` (browser), `admin.ts` (service role for engine), `middleware.ts` (auth session refresh)

**`assesi-pntp/src/lib/`:**
- Purpose: Shared utilities and libraries
- Key files: `seals.ts` (seal colors/labels/emoji), `notifications.ts` (notification creation), `utils.ts` (cn helper), `sort-utils.ts` (sorting utilities), `logger.ts` (logging), `reports/pdf-report.tsx` (PDF generation with @react-pdf)

**`assesi-pntp/evals/`:**
- Purpose: Accuracy evaluation framework comparing engine results against human expert data
- Key files: `run_evals.ts` (entry point, `npm run eval`), `ground_truth.json` (human expert baseline), `baseline.json` (engine results snapshot)

**`agent_docs/`:**
- Purpose: Detailed project documentation for AI assistants and developers
- Key files: `analysis_engine.md`, `scoring_rules.md`, `database_schema.md`, `project_structure.md`, `rbac_and_auth.md`, `design_system.md`, `pntp_criteria.md`

**`supabase_migrations/`:**
- Purpose: Incremental SQL migration files
- Contains: `001_notifications_messages.sql`, `002_update_verification_items.sql`, `003_cartilha_completa.sql`

## Key File Locations

**Entry Points:**
- `assesi-pntp/src/app/layout.tsx`: Root layout (fonts, metadata, Toaster)
- `assesi-pntp/src/middleware.ts`: Auth middleware (session refresh, route protection)
- `assesi-pntp/src/app/dashboard/layout.tsx`: Dashboard layout (sidebar, auth gate)
- `assesi-pntp/src/app/api/analysis/run/[id]/route.ts`: Engine execution entry point

**Configuration:**
- `assesi-pntp/next.config.ts`: Next.js config (Turbopack, server external packages, server actions)
- `assesi-pntp/tsconfig.json`: TypeScript config (path alias `@/` -> `src/`)
- `assesi-pntp/vitest.config.ts`: Test runner configuration
- `assesi-pntp/components.json`: shadcn/ui component configuration
- `assesi-pntp/eslint.config.mjs`: ESLint configuration
- `assesi-pntp/postcss.config.mjs`: PostCSS configuration

**Core Logic:**
- `assesi-pntp/src/lib/analysis/engine.ts`: Main analysis orchestrator (`runAnalysis()`)
- `assesi-pntp/src/lib/analysis/scraper.ts`: Page fetching + verification item scoring
- `assesi-pntp/src/lib/analysis/ai-verifier.ts`: AI-based criterion verification (Prompt Matador)
- `assesi-pntp/src/lib/analysis/scorer.ts`: Scoring algorithm (criterion > dimension > overall > seal)
- `assesi-pntp/src/lib/analysis/crawler.ts`: Portal crawling + AI URL discovery
- `assesi-pntp/src/lib/analysis/types.ts`: All engine type definitions

**Testing:**
- `assesi-pntp/src/lib/analysis/__tests__/scorer.test.ts`: Scorer unit tests
- `assesi-pntp/src/lib/analysis/__tests__/scraper.test.ts`: Scraper unit tests
- `assesi-pntp/src/lib/analysis/__tests__/crawler.test.ts`: Crawler unit tests
- `assesi-pntp/src/lib/analysis/__tests__/browser-fetcher.test.ts`: Browser fetcher tests
- `assesi-pntp/evals/run_evals.ts`: End-to-end accuracy evaluation

**Server Actions (Mutations):**
- `assesi-pntp/src/app/actions.ts`: Municipality CRUD, analysis deletion, sign out
- `assesi-pntp/src/app/dashboard/municipalities/[id]/board/board-actions.ts`: Kanban card mutations
- `assesi-pntp/src/app/dashboard/municipalities/[id]/urls/actions.ts`: URL dictionary mutations
- `assesi-pntp/src/app/dashboard/municipalities/[id]/messages/actions.ts`: Message mutations
- `assesi-pntp/src/app/dashboard/settings/actions.ts`: Settings mutations

## Naming Conventions

**Files:**
- Pages: `page.tsx` (Next.js convention)
- Layouts: `layout.tsx` (Next.js convention)
- Client components: `kebab-case-client.tsx` (e.g., `analyses-client.tsx`, `kanban-board-client.tsx`)
- Server actions: `actions.ts` (co-located with their page group)
- API routes: `route.ts` (Next.js convention)
- UI components: `kebab-case.tsx` (e.g., `shine-hover.tsx`, `error-boundary.tsx`)
- Library modules: `kebab-case.ts` (e.g., `ai-verifier.ts`, `browser-fetcher.ts`)
- Test files: `__tests__/module-name.test.ts` (co-located in `__tests__/` directory)

**Directories:**
- Route segments: `kebab-case` (e.g., `municipalities`, `api-keys`)
- Dynamic segments: `[paramName]` (e.g., `[id]`, `[analysisId]`)
- Feature groups: plural nouns (e.g., `municipalities`, `analyses`, `reports`, `settings`)

## Where to Add New Code

**New Dashboard Page:**
- Create directory: `assesi-pntp/src/app/dashboard/{feature-name}/`
- Server page: `page.tsx` (fetch data with Supabase server client, pass to client component)
- Client component: `{feature-name}-client.tsx` (interactive UI with `use client`)
- Server actions: `actions.ts` (if mutations needed)
- Protected by dashboard layout auth gate automatically

**New API Route:**
- Create directory: `assesi-pntp/src/app/api/{resource}/{action}/`
- Route file: `route.ts` with exported `GET`/`POST`/`PUT`/`DELETE` functions
- Use `createClient()` from `@/lib/supabase/server` for auth-scoped access
- Use `createAnalysisClient()` from `@/lib/supabase/admin` for service-role access
- Add Zod schema for input validation

**New Analysis Engine Module:**
- Add to: `assesi-pntp/src/lib/analysis/`
- Follow naming: `kebab-case.ts`
- Export from module, import in `engine.ts`
- Add types to `assesi-pntp/src/lib/analysis/types.ts`
- Add tests to `assesi-pntp/src/lib/analysis/__tests__/`

**New Shared Component:**
- shadcn/ui primitive: `assesi-pntp/src/components/ui/{component-name}.tsx`
- Feature component: `assesi-pntp/src/components/{feature}/{component-name}.tsx`
- Use dark theme classes, Tailwind CSS 4

**New Utility / Library:**
- Add to: `assesi-pntp/src/lib/{module-name}.ts`
- Import via `@/lib/{module-name}`

**New Server Action:**
- Co-locate with the page group: `assesi-pntp/src/app/dashboard/{feature}/actions.ts`
- Prefix with `use server`
- Use `createClient()` from `@/lib/supabase/server`
- Call `revalidatePath()` after mutations

**New Custom Hook:**
- Add to: `assesi-pntp/src/hooks/use-{hook-name}.ts`
- Follow React hook naming convention

## Special Directories

**`assesi-pntp/evals/`:**
- Purpose: Accuracy evaluation framework for engine results vs human expert data
- Generated: Reports in `evals/reports/` are generated by `npm run eval`
- Committed: `ground_truth.json` and `baseline.json` are committed

**`assesi-pntp/supabase_migrations/`:**
- Purpose: Incremental SQL migrations (run manually against Supabase)
- Generated: No
- Committed: Yes

**`assesi-pntp/public/`:**
- Purpose: Static assets (logo, images)
- Generated: No
- Committed: Yes

**`PDFS/`:**
- Purpose: Reference PDFs and extracted data (PNTP cartilha, transparency reports)
- Generated: Partially (JSON extractions from PDFs)
- Committed: Selectively

**`agent_docs/`:**
- Purpose: Detailed documentation consumed by AI assistants and developers
- Generated: No (manually maintained)
- Committed: Yes

**`.planning/`:**
- Purpose: GSD planning and codebase analysis documents
- Generated: Yes (by GSD commands)
- Committed: Yes

---

*Structure analysis: 2026-03-12*
