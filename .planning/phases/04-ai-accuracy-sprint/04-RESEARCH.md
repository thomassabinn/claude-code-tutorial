# Phase 4: AI Accuracy Sprint - Research

**Researched:** 2026-03-12
**Domain:** AI verification pipeline, prompt engineering, Claude Haiku integration, eval-driven accuracy tuning
**Confidence:** HIGH

## Summary

Phase 4 transforms the AI verification layer from a regex-backed system to an AI-only pipeline with full cartilha-sourced verification instructions and personalized pareceres. The codebase is well-structured for this change: `ai-verifier.ts` (prompt + AI call), `scraper.ts` (orchestration + auto-pass + regex fallback), and `engine.ts` (token cap + orchestrator) are the three files that need modification, with a DB migration for the new `parecer` column and a type expansion for `revisao_pendente` status.

The cartilha data is already integrated -- all 176 criteria have `orientacao_verificacao` text (min 49 chars, max 2012 chars, avg 454 chars, median 301 chars). None exceed 3000 chars. Removing the 1500-char truncation in `ai-verifier.ts:352` sends full text at a modest token cost increase (~113 extra tokens per criterion on average). The 100k token cap in `engine.ts:22` is the primary gating factor that causes criteria to fall back to regex. With Haiku 4.5's 200k input context, the cap is unnecessarily restrictive.

Current eval baseline (v3.0): Alto Alegre 57%/5-of-13 dims, Bacuri 57.3%/5-of-8 dims, Godofredo 41.7%/6-of-11 dims. Target is 85%+ dimension accuracy across all three. The five diagnosed root causes are: SCPIWEB fetch (fixed in Phase 3), auto-pass inflation, regex permissivo, regex restritivo, social media fetch. Three of five are regex-related, so removing regex as co-equal path should significantly improve accuracy.

**Primary recommendation:** Remove the regex fallback path entirely, expand orientacao to full text, add parecer to the AI response schema, and implement `revisao_pendente` as the failure mode when AI cannot verify. Use iterative eval runs to tune per-dimension accuracy.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- AI failure handling: Retry once, then mark as `revisao_pendente` (score=0, warning badge in UI)
- Parecer format: 3-5 sentence paragraph, generated in same AI call, stored in new `parecer` TEXT column on `analysis_criteria_results`, only non-conforme and revisao_pendente criteria get personalized text
- AI max_tokens increased from 800 to 1500 to accommodate parecer
- Auto-pass: Add `gravacao_de_relatorio` to ASSESI_AUTO_PASS_ITEMS set
- Auto-pass: Unconditional when disponibilidade is conforme, unavailable cascade still applies
- Token cap: Remove or significantly raise MAX_AI_TOKENS_PER_ANALYSIS (currently 100k)
- Full orientacao_verificacao: Remove 1500 char truncation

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

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AIVF-01 | Expandir orientacao_verificacao de 1500 para 3000+ chars no prompt da IA | Cartilha analysis shows max is 2012 chars -- removing truncation sends full text. Only 6 criteria exceed 1500 chars. Integration point: `ai-verifier.ts:352`. |
| AIVF-02 | Remover cap de 100k tokens -- IA roda em todos os criterios sem fallback pra regex | Token cap at `engine.ts:22`, gate at `engine.ts:757`. Estimated total per analysis: ~750k-1M input tokens (well within Haiku's 200k context per call). Regex fallback at `scraper.ts:626-628`. |
| AIVF-03 | Auto-pass incondicional para gravacao_de_relatorio e downloadable_format (sem verificacao) | Auto-pass set at `scraper.ts:528`. Add `gravacao_de_relatorio` to the Set. Cascade behavior unchanged. |
| AIVF-04 | Pareceres personalizados por criterio (IA gera texto especifico ao problema, nao template generico) | New `parecer` field in AI JSON response schema, new DB column, Zod schema update in `ai-schemas.ts`. max_tokens 800->1500. |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Claude Haiku 4.5 | claude-haiku-4-5-20251001 | AI verification + parecer | Already in use, temperature=0, 200k context, 64k output max |
| Zod | (installed) | AI response validation | Already used in ai-schemas.ts for structured parsing |
| Supabase | (installed) | DB storage for parecer column | Already used for all data storage |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| tsx | (installed) | Eval runner | `npm run eval` triggers analysis + ground truth comparison |
| vitest | (installed) | Unit tests | `npm run test` for scorer/schema unit tests |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Haiku 4.5 for verification | Sonnet 4 | 10x more expensive, marginally better for structured JSON; Haiku is sufficient at temperature=0 |
| Zod for response validation | Manual JSON parse | Zod already in place, provides type safety + clear error messages |

## Architecture Patterns

### Recommended Project Structure
```
src/lib/analysis/
  ai-verifier.ts      # Core change: full orientacao, parecer field, no truncation
  ai-schemas.ts        # Zod schema update: add parecer to verification response
  scraper.ts           # Remove regex fallback, add gravacao auto-pass, revisao_pendente
  engine.ts            # Remove token cap, handle revisao_pendente status
  types.ts             # Add revisao_pendente to status union, add parecer field
  scorer.ts            # No changes needed (revisao_pendente = score 0)
```

### Pattern 1: AI-Only Verification Flow (replacing regex fallback)
**What:** Remove the regex co-equal verification path. AI is the sole verifier for all sub-items except auto-pass items.
**When to use:** Every criterion that is not auto-passed or unavailable.
**Current flow:**
```
AI verify -> success? use results : regex fallback
```
**New flow:**
```
AI verify -> success? use results : retry once -> success? use results : revisao_pendente (score=0)
```
**Key change in scraper.ts `scoreVerificationItems()`:**
```typescript
// OLD (lines 625-628):
if (!verificationResults) {
  verificationResults = scoreVerificationItemsRegex(fetchResult, criterionDescription, aiItems, criterionCode)
}

// NEW:
if (!verificationResults) {
  // AI failed even after retry -- mark as revisao_pendente
  verificationResults = Object.entries(aiItems).map(([name, weight]) => ({
    itemName: name as VerificationResult['itemName'],
    itemWeight: weight,
    score: 0,
    weightedScore: 0,
    evidence: '[REVISAO] IA nao conseguiu verificar -- revisao manual necessaria',
  }))
}
```

### Pattern 2: Expanded AI Response Schema (with parecer)
**What:** Add `parecer` field to the AI JSON response for non-conforme criteria.
**Schema change in ai-schemas.ts:**
```typescript
const SubItemResultSchema = z.object({
  pass: z.boolean(),
  evidence: z.string().default(''),
  lastDate: z.string().optional(),
  yearsFound: z.number().optional(),
  formatsFound: z.array(z.string()).optional(),
})

// NEW: Add parecer to the top-level verification response
export const AiVerificationSchema = z.object({}).catchall(SubItemResultSchema).and(
  z.object({
    parecer: z.string().optional(),
  })
)
```
**Alternative (simpler):** Keep parecer outside the sub-item structure, as a top-level sibling field in the JSON response:
```json
{
  "availability": {"pass": true, "evidence": "..."},
  "recency": {"pass": false, "evidence": "..."},
  "parecer": "O portal apresenta os dados de receita mas estao desatualizados desde janeiro de 2025..."
}
```

### Pattern 3: Conditional Parecer Generation
**What:** Only generate detailed parecer for non-conforme results. Conforme criteria get "Em conformidade."
**Prompt instruction:**
```
Se TODOS os sub-itens forem pass=true, retorne "parecer": "Em conformidade."
Se QUALQUER sub-item for pass=false, retorne um parecer de 3-5 frases descrevendo:
1. O que foi encontrado na pagina
2. O que esta faltando segundo o criterio PNTP
3. Recomendacao especifica para regularizar
```

### Anti-Patterns to Avoid
- **Over-prompting orientacao:** Do NOT add orientacao AND DIMENSION_INSTRUCTIONS AND buildSubItemInstructions all together. Orientacao from the cartilha already contains per-criterion verification guidance. DIMENSION_INSTRUCTIONS were workarounds for missing cartilha data -- they are now redundant for criteria that have good orientacao text. Keep DIMENSION_INSTRUCTIONS only as a fallback for criteria where orientacao is very short (<100 chars).
- **Retry with different prompts:** Keep the same prompt on retry. Changing the prompt introduces non-determinism. The retry is for transient API failures (429, timeout, network), not for "AI gave wrong answer."
- **Parsing parecer as structured data:** Parecer is free text. Do not try to parse it further or validate its content beyond "non-empty string."

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JSON validation | Manual try/catch parsing | Zod `parseAiJson()` (already exists) | Edge cases: missing fields, wrong types, partial JSON |
| Retry logic | Custom retry in verifyWithAI | `callClaude()` already has 2-retry with exponential backoff | Circuit breaker, 429/5xx handling already built |
| Token counting | Manual char-to-token estimation | `result.tokensInput` from API response | Anthropic API returns exact token counts |
| DB migration | Manual ALTER TABLE | Supabase SQL migration file | Reproducible, version-controlled |

**Key insight:** The codebase already has robust retry logic (`callClaude()` in `ai-analyzer.ts`), circuit breaker, and Zod validation. Phase 4 modifies the verification *prompt and flow*, not the underlying API infrastructure.

## Common Pitfalls

### Pitfall 1: Token Cap Removal Causes Runaway Costs
**What goes wrong:** Removing MAX_AI_TOKENS_PER_ANALYSIS without any safeguard allows unbounded API spend on a single analysis.
**Why it happens:** A municipal portal with many criteria (130+ for legislative) could use 1M+ input tokens.
**How to avoid:** Remove the 100k cap but add a higher safety limit (e.g., 500k tokens) or a cost-based limit ($0.50 per analysis). Log warnings at thresholds.
**Warning signs:** `[Engine]` logs showing >$0.50 per analysis.
**Recommendation:** Remove the cap entirely. Haiku 4.5 is $0.25/1M input + $1.25/1M output. An analysis with 130 criteria at ~7.5k input tokens each = ~975k input tokens = $0.24 input. With 1500 max output tokens each = ~130k output = $0.16 output. Total ~$0.40 per analysis. This is acceptable. Add a console warning at $0.50 but do not hard-stop.

### Pitfall 2: Zod Schema Mismatch With Parecer Field
**What goes wrong:** The AI returns `parecer` at the top level but Zod's `z.record()` schema expects only sub-item entries.
**Why it happens:** Current `AiVerificationSchema = z.record(z.string(), SubItemResultSchema)` would try to parse `parecer` string as a `SubItemResultSchema` object and fail.
**How to avoid:** Change the schema to handle the mixed response. Use `z.object()` with explicit sub-item keys plus optional `parecer`, or parse parecer separately before Zod validation.
**Warning signs:** `[AI-Verifier] Validation failed` for every criterion after the schema change.
**Recommendation:** Extract `parecer` from the raw JSON before passing to Zod validation, or use a discriminated approach. Simplest: use `z.record()` for sub-items and manually extract `parecer` from the raw parsed object.

### Pitfall 3: Regex Removal Breaks Non-AI Fallback Scenarios
**What goes wrong:** When AI is disabled (`config.includeAiAnalysis = false`) or circuit breaker is open, ALL criteria get score 0.
**Why it happens:** Regex was the fallback for non-AI scenarios. Without it, there is no scoring path.
**How to avoid:** Keep the `useAI` flag in `scoreVerificationItems()`. When AI is explicitly disabled, use `revisao_pendente` status rather than silently scoring 0. When circuit breaker opens mid-analysis, remaining criteria get `revisao_pendente`.
**Warning signs:** Analysis with `includeAiAnalysis=false` shows 0% score across the board.

### Pitfall 4: Orientacao Text Contains Prompt Injection Vectors
**What goes wrong:** Cartilha text with quotes, newlines, or special chars breaks JSON prompt structure.
**Why it happens:** `orientacao_verificacao` text is user-authored content from the PDF, not sanitized for prompts.
**How to avoid:** Already handled by `sanitizeForPrompt()` in ai-verifier.ts. Just ensure the full orientacao text passes through `sanitizeForPrompt()` (it already does at line 352, just needs the truncation removed).
**Warning signs:** `[AI-Verifier] JSON parse failed` errors for specific criteria.

### Pitfall 5: DIMENSION_INSTRUCTIONS vs Orientacao Conflict
**What goes wrong:** DIMENSION_INSTRUCTIONS say one thing, orientacao says another, AI gets confused or contradictory signals.
**Why it happens:** DIMENSION_INSTRUCTIONS were hand-written workarounds when orientacao was missing or truncated.
**How to avoid:** Prioritize orientacao as the authoritative source. Keep DIMENSION_INSTRUCTIONS only for dimensions where orientacao texts are consistently short (<100 chars). The prompt should present orientacao first, then dimension instruction as supplementary context.
**Warning signs:** Accuracy drops in specific dimensions after adding full orientacao.
**Recommendation:** Keep DIMENSION_INSTRUCTIONS as a secondary signal. The orientacao is per-criterion (more specific), while DIMENSION_INSTRUCTIONS are per-dimension (more general). They complement rather than conflict in most cases. Mark the orientacao block as "ORIENTACAO OFICIAL" and the dimension instruction as "CONTEXTO ADICIONAL" in the prompt.

### Pitfall 6: Eval Metric Definition Ambiguity
**What goes wrong:** "85%+ dimension accuracy" could mean different things -- 85% of dimensions in range, or each dimension score within 85% of PMQ.
**Why it happens:** The CONTEXT.md says "85%+ dimension accuracy across all 3 ground truth municipalities" but doesn't define the metric precisely.
**How to avoid:** Use the existing eval framework's definition: a dimension is "in range" if its score falls within the `[min, max]` range defined in `ground_truth.json`. Target: all municipalities have all dimensions in range.
**Recommendation:** Define success as: for each municipality, `dimensionsInRange / totalDimensions >= 0.85`. That is, at least 85% of dimensions for each municipality must fall within the expected range. Currently: Alto Alegre 5/13 (38%), Bacuri 5/8 (63%), Godofredo 6/11 (55%).

## Code Examples

### Example 1: Expanded AI Verification Prompt (ai-verifier.ts)
```typescript
// Remove the 1500-char truncation (line 351-352)
// OLD:
const orientacao = orientacaoVerificacao
  ? sanitizeForPrompt(orientacaoVerificacao.substring(0, 1500))
  : ''

// NEW:
const orientacao = orientacaoVerificacao
  ? sanitizeForPrompt(orientacaoVerificacao)
  : ''
```

### Example 2: Updated AI Response JSON Schema
```typescript
// In the user prompt, request parecer:
`Responda APENAS em JSON valido:\n` +
`{\n` +
`  ${subItemKeys.map(k => `"${k}":{"pass":true/false,"evidence":"explicacao breve"}`).join(',\n  ')},\n` +
`  "parecer": "Se algum sub-item for false: 3-5 frases descrevendo achado, lacuna e recomendacao. Se todos forem true: 'Em conformidade.'" \n` +
`}`
```

### Example 3: Auto-Pass Expansion (scraper.ts)
```typescript
// OLD:
const ASSESI_AUTO_PASS_ITEMS = new Set(['downloadable_format', 'search_filter'])

// NEW:
const ASSESI_AUTO_PASS_ITEMS = new Set(['downloadable_format', 'search_filter', 'gravacao_de_relatorio'])
```
Note: The sub-item name in the codebase is `downloadable_format` (maps to `gravacao_de_relatorio` in PNTP terminology). The existing `downloadable_format` in auto-pass IS the `gravacao_de_relatorio`. Verify this mapping carefully -- the CONTEXT.md says to add `gravacao_de_relatorio` but the code uses `downloadable_format` for this concept. If they are the same concept, no code change needed for this sub-item. If `gravacao_de_relatorio` is a separate concept, a new sub-item name is needed.

### Example 4: Token Cap Removal (engine.ts)
```typescript
// OLD:
const MAX_AI_TOKENS_PER_ANALYSIS = 100_000
// ... later at line 757:
const useAI = config.includeAiAnalysis && tokensUsedSoFar < MAX_AI_TOKENS_PER_ANALYSIS

// NEW: Remove the cap entirely
const useAI = config.includeAiAnalysis
// Add cost warning instead:
if (totalTokensInput > 500_000) {
  console.warn(`[Engine] High token usage: ${totalTokensInput} input tokens ($${(totalTokensInput * 0.00000025).toFixed(4)})`)
}
```

### Example 5: DB Migration for Parecer Column
```sql
-- Migration: add parecer column to analysis_criteria_results
ALTER TABLE analysis_criteria_results
ADD COLUMN IF NOT EXISTS parecer TEXT;

-- Also add revisao_pendente as a valid status
-- (status is stored as TEXT, no enum constraint to modify)
COMMENT ON COLUMN analysis_criteria_results.parecer IS
  'AI-generated assessment text per criterion. Non-conforme criteria get 3-5 sentence description. Conforme criteria get "Em conformidade."';
```

### Example 6: Type System Update (types.ts)
```typescript
// Update CriterionAnalysisResult status union
export interface CriterionAnalysisResult {
  criterionCode: string
  status: 'conforme' | 'nao_conforme' | 'nao_encontrado' | 'nao_aplicavel' | 'erro' | 'revisao_pendente'
  // ... rest unchanged
  parecer?: string  // NEW: AI-generated assessment text
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Regex as co-equal verification | AI-first, regex fallback | v3.0 (2026-03-10) | Still causes false positives/negatives |
| 1500 char orientacao truncation | Full text (max 2012 chars) | Phase 4 | Removes info loss, improves accuracy |
| 100k token cap per analysis | No cap (cost warning only) | Phase 4 | All 176 criteria verified by AI |
| Generic evidence_notes | Per-criterion parecer | Phase 4 | Actionable feedback for municipalities |
| Conditional auto-pass (2 items) | Conditional auto-pass (3 items) | Phase 4 | Adds gravacao_de_relatorio |
| 800 max_tokens per AI call | 1500 max_tokens | Phase 4 | Room for parecer text |

**Key finding on DIMENSION_INSTRUCTIONS:** These were valuable workarounds when orientacao was truncated or missing. Now that full orientacao is available for all 176 criteria, DIMENSION_INSTRUCTIONS serve as supplementary context (dimension-level vs criterion-level). Keep both -- orientacao as primary, DIMENSION_INSTRUCTIONS as secondary context. This is safer than removing DIMENSION_INSTRUCTIONS entirely, since they encode hard-won accuracy tuning (e.g., strict rules for dims 5 and 9).

## Critical Implementation Details

### downloadable_format vs gravacao_de_relatorio Mapping
The PNTP cartilha calls this sub-item `gravacao_de_relatorios` (downloadable file formats). The codebase uses `downloadable_format` as the internal name. They are the SAME concept. The CONTEXT.md decision says "Add `gravacao_de_relatorio` to the auto-pass set" -- this means `downloadable_format` is ALREADY in the auto-pass set at `scraper.ts:528`. The user may have intended to confirm this or may be confused about naming. Verify with the user or simply confirm it is already auto-passed.

If the user intended a DIFFERENT item (e.g., `gravacao_de_relatorio` as a separate sub-item for "saving/exporting reports"), then a new sub-item would need to be defined. But based on PNTP cartilha section on sub-items, `gravacao_de_relatorios` = ability to download in editable formats = `downloadable_format` in code.

### search_filter Naming
Similarly, `filtro_de_pesquisa` in PNTP = `search_filter` in code. Already auto-passed.

### Estimated Cost Impact
| Metric | Current | After Phase 4 |
|--------|---------|---------------|
| Input tokens per criterion | ~6,000 | ~7,500 (+25%) |
| Output tokens per criterion | ~400 | ~800 (+100%) |
| Cost per analysis (100 criteria) | ~$0.20 | ~$0.29 (+44%) |
| Cost per analysis (130 criteria) | ~$0.26 | ~$0.37 (+44%) |
| Haiku 4.5 input limit | 200k per call | Unchanged (each call is ~8k, well within) |
| Haiku 4.5 output limit | 64k per call | Unchanged (requesting 1500, well within) |

### revisao_pendente Score Handling
`revisao_pendente` criteria score as 0 until reviewed. This is conservative -- it prevents inflated scores from AI failures. The scorer.ts does not need changes since it already handles score=0 for any non-conforme status. The `determineCriterionStatus()` function will need a new path for `revisao_pendente` (distinct from `nao_conforme` for UI display purposes).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (installed, configured) |
| Config file | `assesi-pntp/vitest.config.ts` |
| Quick run command | `npm run test` in assesi-pntp/ |
| Full suite command | `npm run test && npm run eval:skip` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AIVF-01 | Full orientacao passed to AI prompt | unit | `npm run test -- --run` | No -- Wave 0 |
| AIVF-02 | No token cap, all criteria get AI verification | eval | `npm run eval` | Yes (`evals/run_evals.ts`) |
| AIVF-03 | Auto-pass set includes gravacao_de_relatorio | unit | `npm run test -- --run` | No -- Wave 0 |
| AIVF-04 | Parecer field in AI response + DB storage | unit + eval | `npm run test -- --run` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npm run test` (vitest, <30s)
- **Per wave merge:** `npm run eval:skip` (reuses latest analysis, <60s)
- **Phase gate:** `npm run eval` (full analysis + comparison, ~8-10 min for 3 municipalities)

### Wave 0 Gaps
- [ ] No unit test files exist in `src/` -- all tests are via eval runner
- [ ] Consider adding `src/lib/analysis/__tests__/ai-verifier.test.ts` -- mock callClaude, verify prompt structure
- [ ] Consider adding `src/lib/analysis/__tests__/scraper.test.ts` -- verify auto-pass behavior, revisao_pendente path

*(Note: The eval system IS the primary test infrastructure for accuracy. Unit tests are supplementary for structural correctness.)*

## Open Questions

1. **downloadable_format vs gravacao_de_relatorio naming**
   - What we know: PNTP's `gravacao_de_relatorios` = codebase's `downloadable_format`. Already auto-passed.
   - What's unclear: Did the user intend to add a SEPARATE item, or confirm the existing auto-pass?
   - Recommendation: Confirm with user that `downloadable_format` IS `gravacao_de_relatorio`. If so, this sub-requirement is already satisfied. The user likely meant to make it unconditional (which it already is when disponibilidade=true).

2. **Ground truth ranges after Phase 4 changes**
   - What we know: Current ranges in `ground_truth.json` v1.3 were set based on v2.0/v3.0 engine behavior.
   - What's unclear: Will removing regex and expanding orientacao change scores enough to invalidate current ranges?
   - Recommendation: Run eval after changes, then update `ground_truth.json` ranges if engine behavior has shifted significantly. Do NOT change ranges preemptively.

3. **Circuit breaker threshold with no regex fallback**
   - What we know: Current circuit breaker opens after 5 consecutive AI failures, resets after 60s.
   - What's unclear: With no regex fallback, an open circuit breaker means ALL remaining criteria score 0 (revisao_pendente).
   - Recommendation: Keep current thresholds (5 failures / 60s reset). If circuit breaker opens, log prominently and continue with revisao_pendente. The alternative (lowering threshold) would cause more false early-stops.

## Sources

### Primary (HIGH confidence)
- Codebase analysis: `ai-verifier.ts`, `scraper.ts`, `engine.ts`, `types.ts`, `ai-schemas.ts`, `scorer.ts`
- Cartilha JSON: `cartilha_pntp_2025_completa.json` -- all 176 criteria analyzed for orientacao lengths
- Eval system: `evals/run_evals.ts`, `evals/lib/comparator.ts`, `evals/ground_truth.json`
- CONTEXT.md: User decisions from Phase 4 discussion

### Secondary (MEDIUM confidence)
- [Claude Haiku 4.5 specs](https://openrouter.ai/anthropic/claude-haiku-4.5) -- 200k context, 64k output, $0.25/$1.25 per 1M tokens
- [Anthropic API documentation](https://docs.anthropic.com/) -- message format, max_tokens parameter

### Tertiary (LOW confidence)
- Cost estimates are based on observed token counts from current analysis runs + projected increases. Actual costs may vary by ~20%.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all libraries already in use, no new dependencies
- Architecture: HIGH - codebase is well-understood, changes are surgical and localized
- Pitfalls: HIGH - identified from direct code analysis and eval history
- Cost estimates: MEDIUM - based on projection from current usage patterns

**Research date:** 2026-03-12
**Valid until:** 2026-04-12 (stable domain -- Haiku model and cartilha are fixed)
