---
phase: 03-firecrawl-js-rendering
plan: 02
subsystem: scraping
tags: [firecrawl, engine-integration, split-fetch, credit-tracking, js-rendering]

# Dependency graph
requires:
  - phase: 03-firecrawl-js-rendering
    plan: 01
    provides: isJsHeavyUrl, fetchJsHeavyPage, validateJsHeavyContent functions in firecrawl-fetcher.ts
provides:
  - Split-fetch orchestration in engine.ts: classify URLs, batch standard, individual JS-heavy
  - Credit tracking (console logging + DB persistence) with batch/js_heavy/http_fallback breakdown
  - Migration 005_firecrawl_credits.sql for analyses table credit columns
affects: [eval-accuracy, firecrawl-cost-monitoring, analysis-api]

# Tech tracking
tech-stack:
  added: []
  patterns: [split-fetch-orchestration, credit-tracking-pattern, url-classification-routing]

key-files:
  created:
    - assesi-pntp/supabase_migrations/005_firecrawl_credits.sql
  modified:
    - assesi-pntp/src/lib/analysis/engine.ts

key-decisions:
  - "Credit tracking variables declared at top of try block for accessibility in completion update"
  - "1s rate limit between individual JS-heavy fetch calls to avoid Firecrawl rate limiting"
  - "Credit warning threshold set at 60 (matches Firecrawl Hobby plan monthly budget awareness)"
  - "HTTP fallback counts not included in Firecrawl credit total (only logged in breakdown)"

patterns-established:
  - "Split-fetch routing: classify URLs upfront, route to appropriate fetcher, never mix JS-heavy into batch"
  - "Credit tracking pattern: track per-path (batch/js_heavy/http_fallback), log summary, persist to DB"

requirements-completed: [SCRP-05]

# Metrics
duration: 3min
completed: 2026-03-12
---

# Phase 03 Plan 02: Engine Split-Fetch Integration Summary

**Split-fetch orchestration in engine: URL classification routes standard URLs through Firecrawl batch and JS-heavy URLs through individual scrapeUrl with actions, plus credit tracking with console logging and DB persistence**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-12T09:12:12Z
- **Completed:** 2026-03-12T09:14:48Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Engine split-fetch: classifies URLs via isJsHeavyUrl, routes standard to batch and JS-heavy to individual fetchJsHeavyPage with 1s rate limiting
- JS-heavy URLs completely excluded from batch path (not batch-then-retry, per user decision)
- Credit tracking with console log (batch/js_heavy/http_fallback breakdown) and warning when exceeding 60 credits
- Credit usage persisted to analyses table (firecrawl_credits_used integer + firecrawl_credits_breakdown JSONB)
- Migration 005_firecrawl_credits.sql ready for deployment

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement split-fetch in engine and credit tracking in DB** - `a3a2221` (feat)
2. **Task 2: Validate split-fetch integration with eval** - No commit (validation-only task, all checks passed)

**Plan metadata:** pending (docs: complete plan)

## Files Created/Modified
- `assesi-pntp/src/lib/analysis/engine.ts` - Split-fetch orchestration replacing single batch path, credit tracking variables, credit fields in analyses update payload
- `assesi-pntp/supabase_migrations/005_firecrawl_credits.sql` - ALTER TABLE analyses ADD firecrawl_credits_used + firecrawl_credits_breakdown columns

## Decisions Made
- Credit tracking variables (`firecrawlCreditsUsed`, `creditsBreakdown`) declared at top of try block alongside `totalTokensInput`/`totalTokensOutput` to ensure accessibility in the completion update payload
- 1-second sleep between individual JS-heavy fetch calls for rate limiting (vs 500ms for HTTP fallback)
- `firecrawlCreditsUsed` recalculated as `batch + js_heavy` before logging (excludes http_fallback since those are not Firecrawl credits)
- Credit warning threshold at 60 credits (conservative for Hobby plan monitoring)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing `scorer.test.ts` has 6 failing tests for `determineSeal()` (old thresholds vs PNTP 2025 thresholds). Already documented in 03-01-SUMMARY.md and deferred-items.md. Not related to this plan's changes -- all firecrawl-fetcher and other tests pass.

## User Setup Required
- **Migration 005:** Run `005_firecrawl_credits.sql` against Supabase to add credit tracking columns before next analysis run. Analysis will work without migration (columns default to 0/{}) but credit data won't persist.

## Next Phase Readiness
- Phase 03 complete: JS-heavy URL classification + individual fetch with actions + split-fetch engine integration + credit tracking
- Engine now routes SCPIWEB/Betha/e-cidade/Fiorilli/IPM/IP:port URLs through individual fetch with wait+scroll actions
- Ready for eval re-run to measure accuracy improvement on JS-heavy portal dimensions
- Credit tracking provides visibility into Firecrawl consumption per analysis

## Self-Check: PASSED

- [x] engine.ts exists and contains split-fetch logic
- [x] 005_firecrawl_credits.sql exists
- [x] 03-02-SUMMARY.md exists
- [x] Commit a3a2221 exists (Task 1)

---
*Phase: 03-firecrawl-js-rendering*
*Completed: 2026-03-12*
