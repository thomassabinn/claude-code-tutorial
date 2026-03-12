---
phase: 04-ai-accuracy-sprint
plan: 01
subsystem: analysis-engine
tags: [ai-verification, zod, scoring, revisao-pendente, parecer, token-cap]

# Dependency graph
requires:
  - phase: 03-firecrawl-js-actions
    provides: Firecrawl integration for page fetching
provides:
  - revisao_pendente status in type system and scorer
  - parecer field in CriterionAnalysisResult and DB
  - extractParecerFromRaw Zod helper for mixed AI responses
  - Token cap removed -- all criteria get AI verification
  - Regex fallback removed from main pipeline
affects: [04-02-ai-verifier-expansion]

# Tech tracking
tech-stack:
  added: []
  patterns: [revisao_pendente-as-ai-failure-fallback, parecer-extraction-before-zod]

key-files:
  created:
    - assesi-pntp/supabase_migrations/006_parecer_column.sql
  modified:
    - assesi-pntp/src/lib/analysis/types.ts
    - assesi-pntp/src/lib/analysis/ai-schemas.ts
    - assesi-pntp/src/lib/analysis/engine.ts
    - assesi-pntp/src/lib/analysis/scraper.ts
    - assesi-pntp/src/lib/analysis/scorer.ts

key-decisions:
  - "Migration file numbered 006 (not 004) since 004/005 already existed"
  - "scoreVerificationItemsRegex kept exported for backward compat but removed from pipeline call"
  - "tokensUsedSoFar parameter removed from analyzeCriterion (dead code after cap removal)"

patterns-established:
  - "revisao_pendente: AI failure produces score=0 with [REVISAO] evidence tag, distinct from nao_conforme"
  - "parecer extraction: extractParecerFromRaw strips parecer before Zod validation of sub-items"

requirements-completed: [AIVF-02, AIVF-03]

# Metrics
duration: 5min
completed: 2026-03-12
---

# Phase 04 Plan 01: AI Pipeline Foundation Summary

**Removed token cap and regex fallback from scoring pipeline, added revisao_pendente status and parecer field for AI-only verification with manual review fallback**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-12T10:47:55Z
- **Completed:** 2026-03-12T10:52:49Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Type system extended with `revisao_pendente` status and `parecer` field for AI assessment text
- Token cap (MAX_AI_TOKENS_PER_ANALYSIS) eliminated -- every criterion now gets AI verification regardless of cumulative token usage
- Regex fallback removed from main pipeline -- AI failure now produces `revisao_pendente` (score=0) instead of unreliable regex scores
- Zod schema helper `extractParecerFromRaw` prevents validation errors when AI returns mixed sub-items + parecer string
- DB migration ready for `parecer` TEXT column on `analysis_criteria_results`
- Scorer properly distinguishes `revisao_pendente` from `nao_conforme` via `[REVISAO]` evidence tag

## Task Commits

Each task was committed atomically:

1. **Task 1: Update type contracts, Zod schema, and DB migration** - `75ab108` (feat)
2. **Task 2: Remove token cap, regex fallback, and update auto-pass + scorer** - `2428b31` (feat)

## Files Created/Modified
- `assesi-pntp/src/lib/analysis/types.ts` - Added `revisao_pendente` to status union, `parecer?: string` field
- `assesi-pntp/src/lib/analysis/ai-schemas.ts` - Added `extractParecerFromRaw` helper function
- `assesi-pntp/supabase_migrations/006_parecer_column.sql` - ALTER TABLE for parecer column
- `assesi-pntp/src/lib/analysis/engine.ts` - Removed token cap, added parecer to DB insert, cost warning, revisao_pendente in Kanban filter
- `assesi-pntp/src/lib/analysis/scraper.ts` - Replaced regex fallback with revisao_pendente, added PNTP terminology comment
- `assesi-pntp/src/lib/analysis/scorer.ts` - determineCriterionStatus returns revisao_pendente when evidence has [REVISAO] tag

## Decisions Made
- **Migration file 006 (not 004):** Plan specified 004_parecer_column.sql but 004 and 005 already existed. Used next available number.
- **Kept scoreVerificationItemsRegex exported:** Function body preserved for backward compatibility with eval system, but removed the call from `scoreVerificationItems`.
- **Removed tokensUsedSoFar parameter:** After removing the token cap, this parameter became dead code. Cleaned up both the function signature and call site for clarity.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Migration file numbering conflict**
- **Found during:** Task 1 (DB migration creation)
- **Issue:** Plan specified `004_parecer_column.sql` but `004_structured_data_column.sql` and `005_firecrawl_credits.sql` already exist
- **Fix:** Created migration as `006_parecer_column.sql` instead
- **Files modified:** assesi-pntp/supabase_migrations/006_parecer_column.sql
- **Verification:** File exists with correct SQL content
- **Committed in:** 75ab108 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Minor naming adjustment. No scope creep.

## Issues Encountered
None

## User Setup Required
- **DB migration:** Run `006_parecer_column.sql` against Supabase to add the `parecer` column before using the updated engine.

## Next Phase Readiness
- Foundation complete for Plan 02: AI verifier expansion can now use parecer field and rely on AI-only verification
- No regex fallback to contaminate results -- AI failure clearly marked as revisao_pendente
- Token budget unlimited -- all criteria will be verified by AI

## Self-Check: PASSED

All 7 files verified present. Both task commits (75ab108, 2428b31) found in git log.

---
*Phase: 04-ai-accuracy-sprint*
*Completed: 2026-03-12*
