# Phase 4: AI Accuracy Sprint - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Fix all 5 root causes at the AI verification layer to achieve 85%+ dimension accuracy across all ground truth municipalities. Expand orientacao_verificacao to full cartilha text, remove regex as co-equal verification path, make auto-pass unconditional for specific sub-items, and generate personalized pareceres per criterion. The scraping layer (Phases 1-3) is stable — this phase focuses entirely on the verification and scoring pipeline.

</domain>

<decisions>
## Implementation Decisions

### AI Failure Handling
- Retry once on failure (timeout, malformed response, rate limit), then mark criterion as `revisao_pendente`
- `revisao_pendente` criteria appear in reports/dashboard with a **warning badge** (yellow indicator)
- Score counts as 0 until reviewed by Assesi team — included in overall score calculation (conservative)
- Retry strategy (same prompt vs simplified): Claude's discretion based on common failure modes
- Circuit breaker behavior with regex removed: Claude's discretion — must avoid mass-zero scenarios

### Parecer Format
- **3-5 sentence paragraph** per criterion describing the specific finding, what was missing, and recommendation
- Generated in the **same AI call** as sub-item verification (add `parecer` field to JSON response)
- Stored in a **new `parecer` TEXT column** on `analysis_criteria_results` table (separate from evidence_notes)
- Only **non-conforme and revisao_pendente** criteria get a personalized parecer — conforme criteria get a simple "Em conformidade" or similar
- AI max_tokens per criterion increased from 800 to **1500** to accommodate parecer output

### Auto-Pass Logic
- Add `gravacao_de_relatorio` to the auto-pass set (joining existing `downloadable_format` + `search_filter`)
- Auto-pass means **skip AI verification for these sub-items** — assumed true when disponibilidade is conforme
- **Unavailable cascade still applies**: if disponibilidade=false, ALL sub-items including auto-pass = 0
- No change to cascade behavior — auto-pass is about skipping verification, not overriding the cascade

### Token Budget
- Remove or significantly raise `MAX_AI_TOKENS_PER_ANALYSIS` cap (currently 100k) — Claude's discretion based on actual usage
- Full `orientacao_verificacao` text from cartilha (up to 3000+ chars) — remove the 1500 char truncation
- Whether to keep DIMENSION_INSTRUCTIONS alongside orientacao or replace: Claude's discretion
- Smart trim vs full text for orientacao: Claude's discretion based on cartilha content analysis

### Claude's Discretion
- Retry prompt strategy (identical vs simplified on retry)
- Circuit breaker adaptation for no-regex world
- AI error logging approach (separate table vs console-only)
- Token cap removal strategy (remove entirely vs raise significantly)
- DIMENSION_INSTRUCTIONS fate (keep as complementary vs replace with orientacao)
- Orientacao trim strategy (always full vs smart trim)
- Regex code removal scope (delete entirely vs keep for reference)
- Eval success metric definition (how to measure "85%+ dimension accuracy")
- Content length limit adjustment (AI_VERIFY_MAX_CONTENT_CHARS with longer prompts)

</decisions>

<specifics>
## Specific Ideas

- The cartilha JSON (`cartilha_pntp_2025_completa.json`) has `orientacao_verificacao` per criterion — this is the authoritative source for verification instructions
- Current `DIMENSION_INSTRUCTIONS` in ai-verifier.ts were hand-written as workarounds — the cartilha's per-criterion text is more specific
- Eval baseline (v3.0): Alto Alegre 57%/5-of-13 dims, Bacuri 57.3%/5-of-8 dims, Godofredo 41.7%/6-of-11 dims — target is 85%+
- 5 diagnosed root causes: SCPIWEB fetch (fixed in Phase 3), auto-pass inflation, regex permissivo, regex restritivo, social media fetch

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ai-verifier.ts`: `verifyWithAI()` — main AI verification function, needs expanded orientacao + parecer field
- `ai-verifier.ts`: `buildStructuredContext()` — already extracts tables/dates/downloads for AI context
- `ai-verifier.ts`: `DIMENSION_INSTRUCTIONS` — 26 dimension-level instruction strings (may be replaced/complemented)
- `scraper.ts`: `scoreVerificationItems()` — orchestrates AI call + regex fallback, needs regex path removed
- `scraper.ts`: `ASSESI_AUTO_PASS_ITEMS` — Set of auto-pass sub-item names, needs `gravacao_de_relatorio` added
- `ai-analyzer.ts`: `callClaude()` — shared API caller with circuit breaker, retry logic, temperature=0

### Established Patterns
- AI verification returns `VerificationResult[]` with `itemName`, `score`, `evidence` fields
- Token usage tracked via `_tokensInput`/`_tokensOutput` attached to first result (hacky but functional)
- `analysis_criteria_results` table stores per-criterion results with `evidence_notes`, `status`, `score`
- Regex checkers in scraper.ts: `checkAvailability()`, `checkRecency()`, `checkHistoricalSeries()` — ~200 lines

### Integration Points
- `ai-verifier.ts:352`: orientacao truncation (1500 chars) — remove/expand
- `engine.ts:22`: `MAX_AI_TOKENS_PER_ANALYSIS = 100_000` — remove/raise
- `engine.ts:757`: `tokensUsedSoFar < MAX_AI_TOKENS_PER_ANALYSIS` gate — remove/modify
- `scraper.ts:626-628`: regex fallback path — remove, replace with revisao_pendente
- `scraper.ts:528`: `ASSESI_AUTO_PASS_ITEMS` set — add gravacao_de_relatorio
- `analysis_criteria_results` table — add `parecer` TEXT column

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 04-ai-accuracy-sprint*
*Context gathered: 2026-03-12*
