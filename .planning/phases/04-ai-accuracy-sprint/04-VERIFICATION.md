---
phase: 04-ai-accuracy-sprint
verified: 2026-03-12T12:30:00Z
status: gaps_found
score: 4/5 must-haves verified
gaps:
  - truth: "npm run eval shows 85%+ dimension accuracy across all 3 ground truth municipalities"
    status: failed
    reason: "No eval was run after Phase 4 changes. Last eval results (pre-Phase-4) show 38%-63% dimension accuracy, far below the 85% target. The structural changes (full orientacao, no regex, parecer) were implemented but never validated against ground truth."
    artifacts: []
    missing:
      - "Run npm run eval in assesi-pntp/ to measure actual accuracy after Phase 4 changes"
      - "Compare new dimension accuracy percentages against 85% target per municipality"
      - "Update evals/baseline.json with post-Phase-4 results"
---

# Phase 4: AI Accuracy Sprint Verification Report

**Phase Goal:** AI verification matches human expert analysis at 85%+ accuracy across all ground truth municipalities
**Verified:** 2026-03-12T12:30:00Z
**Status:** gaps_found
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

The ROADMAP defines 5 success criteria for Phase 4:

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | AI verifier uses full orientacao_verificacao text (3000+ chars) from cartilha for each criterion | VERIFIED | `ai-verifier.ts:351` sends full orientacao without truncation. No `.substring(0, 1500)` found anywhere. Prompt labels it as "ORIENTACAO OFICIAL (Cartilha PNTP 2025)" at line 358. |
| 2 | All 176 criteria are verified by AI without token cap or regex fallback (regex removed as co-equal path) | VERIFIED | `MAX_AI_TOKENS_PER_ANALYSIS` not found in any source file. `engine.ts:763` sets `useAI = config.includeAiAnalysis` (no cap). `scoreVerificationItemsRegex` is defined (line 497) but never called from `scoreVerificationItems`. AI failure produces `revisao_pendente` (line 632-641). |
| 3 | Auto-pass for gravacao_de_relatorio and downloadable_format is unconditional (no availability check needed) | VERIFIED | `downloadable_format` IS `gravacao_de_relatorio` per PNTP terminology (comment at scraper.ts:530, ai-verifier.ts:7). Both are in `ASSESI_AUTO_PASS_ITEMS` set (line 531). Auto-pass is gated by `isAvailable` (line 651) which is correct per PNTP unavailable cascade rule and user constraint ("Unconditional when disponibilidade is conforme, unavailable cascade still applies" per RESEARCH.md:25). |
| 4 | Each criterion result includes a personalized parecer describing the specific finding, not a generic template | VERIFIED | Prompt at ai-verifier.ts:374 requests parecer with specific structure. `extractParecerFromRaw` in ai-schemas.ts:42-52 strips parecer before Zod validation. Parecer flows: verifyWithAI (return at line 456) -> scoreVerificationItems (capture at line 625, return at line 669) -> analyzeCriterion (capture at line 768, return at line 807) -> DB insert (line 484). Default pareceres for edge cases: auto-pass ("Em conformidade." at line 734), unmapped (line 747), page unavailable (line 573), revisao_pendente (line 640). |
| 5 | npm run eval shows 85%+ dimension accuracy across all 3 ground truth municipalities | FAILED | No eval was executed after Phase 4 changes. The last known baseline (pre-Phase-4, MEMORY.md) shows Alto Alegre 5/13 dims (38%), Bacuri 5/8 dims (63%), Godofredo 6/11 dims (55%). The structural code changes are in place but accuracy improvement is unvalidated. |

**Score:** 4/5 truths verified

### Required Artifacts

**Plan 01 Artifacts:**

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `assesi-pntp/src/lib/analysis/types.ts` | revisao_pendente status + parecer field | VERIFIED | Line 45: `'revisao_pendente'` in status union. Line 52: `parecer?: string` field. |
| `assesi-pntp/src/lib/analysis/ai-schemas.ts` | extractParecerFromRaw helper | VERIFIED | Lines 42-52: function exported, extracts parecer key from raw object, deletes in-place, returns string or undefined. Substantive implementation with type guards. |
| `assesi-pntp/src/lib/analysis/scraper.ts` | AI-first scoring without regex fallback, revisao_pendente | VERIFIED | Lines 632-641: AI failure produces revisao_pendente results with `[REVISAO]` evidence tag and default parecer. `scoreVerificationItemsRegex` defined but not called from main pipeline. |
| `assesi-pntp/src/lib/analysis/engine.ts` | No token cap, parecer stored to DB | VERIFIED | No `MAX_AI_TOKENS_PER_ANALYSIS` constant. Line 763: `useAI = config.includeAiAnalysis`. Line 484: `parecer: result.parecer || null` in DB insert. Line 557-559: cost warning at 500k+ tokens. |
| `assesi-pntp/supabase_migrations/006_parecer_column.sql` | ALTER TABLE adding parecer column | VERIFIED | File exists with correct SQL: `ADD COLUMN IF NOT EXISTS parecer TEXT` with descriptive COMMENT. Named 006 (not 004 as plan specified) since 004/005 already existed -- correct deviation. |
| `assesi-pntp/src/lib/analysis/scorer.ts` | determineCriterionStatus handles revisao_pendente | VERIFIED | Lines 18-30: return type includes `'revisao_pendente'`. Line 27-28: checks for `[REVISAO]` in evidence, returns `'revisao_pendente'` (after conforme check, before nao_conforme). |

**Plan 02 Artifacts:**

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `assesi-pntp/src/lib/analysis/ai-verifier.ts` | Full orientacao + parecer in prompt and response | VERIFIED | Line 15: `AI_VERIFY_MAX_TOKENS = 1500`. Line 351-352: full orientacao, no truncation. Line 358: "ORIENTACAO OFICIAL". Line 359: "CONTEXTO ADICIONAL DA DIMENSAO". Line 374: parecer in JSON schema. Lines 386-407: extractParecerFromRaw + Zod validation flow. Line 316: return type `{ results, parecer }`. Line 456: returns `{ results, parecer }`. |
| `assesi-pntp/src/lib/analysis/scraper.ts` | VerificationOutput includes parecer, scoreVerificationItems returns parecer | VERIFIED | Lines 521-526: VerificationOutput interface has `parecer?: string`. Line 548: `let parecer` declared. Line 625: captured from AI response. Line 640: default for revisao_pendente. Line 573: default for page unavailable. Line 669: included in return. |
| `assesi-pntp/src/lib/analysis/engine.ts` | Parecer extracted from verification and passed to DB | VERIFIED | Line 768: `let parecer = verification.parecer`. Line 807: `parecer` in return object. Line 734: `parecer: 'Em conformidade.'` for auto-pass. Line 747: descriptive parecer for unmapped. Line 484: `parecer: result.parecer || null` in DB insert. |

### Key Link Verification

**Plan 01 Links:**

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| scraper.ts | types.ts | revisao_pendente status in evidence | WIRED | Line 638: `evidence: '[REVISAO] IA nao conseguiu verificar'`. scorer.ts:27 checks for `[REVISAO]` tag. types.ts:45 has `'revisao_pendente'` in union. |
| engine.ts | scraper.ts | useAI no longer gated by token cap | WIRED | engine.ts:763 `const useAI = config.includeAiAnalysis` -- no token cap variable. Passed directly to scoreVerificationItems at line 765. |
| ai-schemas.ts | ai-verifier.ts | AiVerificationSchema imported for validation | WIRED | ai-verifier.ts:13 imports `extractParecerFromRaw` from `./ai-schemas`. Line 400: `extractParecerFromRaw(rawParsed)` called. Line 403: `parseAiJson` with `AiVerificationSchema`. |

**Plan 02 Links:**

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| ai-verifier.ts | ai-schemas.ts | extractParecerFromRaw called before Zod | WIRED | ai-verifier.ts:400: `const parecer = extractParecerFromRaw(rawParsed)` called before Zod validation at line 403. |
| ai-verifier.ts | engine.ts | parecer via returned data | WIRED | ai-verifier.ts:456 returns `{ results, parecer }`. scraper.ts:625 captures `parecer = aiResponse.parecer`. engine.ts:768 captures `let parecer = verification.parecer`. |
| engine.ts | DB table | parecer in insert payload | WIRED | engine.ts:484: `parecer: result.parecer || null` in `insertPayload` object, which is passed to `supabase.from('analysis_criteria_results').insert()` at line 488. |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| AIVF-01 | 04-02 | Expandir orientacao_verificacao de 1500 para 3000+ chars | SATISFIED | ai-verifier.ts:351-352 sends full orientacao without truncation. Grep confirms no `substring(0, 1500)` exists. |
| AIVF-02 | 04-01 | Remover cap de 100k tokens, IA roda em todos criterios sem regex fallback | SATISFIED | `MAX_AI_TOKENS_PER_ANALYSIS` not found in any source file. `useAI = config.includeAiAnalysis` with no token gate. Regex fallback replaced with revisao_pendente. |
| AIVF-03 | 04-01 | Auto-pass incondicional para gravacao_de_relatorio e downloadable_format | SATISFIED | `downloadable_format` IS `gravacao_de_relatorio` (confirmed in RESEARCH.md:306, scraper.ts:530 comment). Already in `ASSESI_AUTO_PASS_ITEMS` set. Gated by unavailable cascade per PNTP rules (correct behavior). |
| AIVF-04 | 04-02 | Pareceres personalizados por criterio | SATISFIED | Prompt at ai-verifier.ts:374 requests structured parecer. Full data flow verified from AI response through scraper to engine to DB insert. Default pareceres for all edge cases (auto-pass, unmapped, unavailable, revisao_pendente). |

No orphaned requirements found. All 4 IDs (AIVF-01 through AIVF-04) appear in plan frontmatter and are mapped to Phase 4 in REQUIREMENTS.md traceability table.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | - | - | - | No TODOs, FIXMEs, placeholders, or stub implementations found in any modified file. |

The `scoreVerificationItemsRegex` function (scraper.ts:497) is kept exported for backward compatibility but is intentionally not called from the main pipeline. This is documented with a comment at line 487. Not an anti-pattern.

### Human Verification Required

### 1. Eval Accuracy Validation

**Test:** Run `npm run eval` in `assesi-pntp/` directory. Compare dimension accuracy results against the 85% target defined in ROADMAP.md.
**Expected:** Each of the 3 ground truth municipalities should have at least 85% of dimensions "in range" (per ground_truth.json definitions).
**Why human:** Requires running the full analysis pipeline against live municipal portals (network I/O, AI API calls, ~8-10 minutes). Cannot be verified by code inspection alone.

### 2. Parecer Quality Spot Check

**Test:** After running eval, inspect 5-10 analysis_criteria_results rows in Supabase where `status = 'nao_conforme'`. Read the `parecer` text.
**Expected:** Each parecer should contain 3-5 sentences describing (1) what was found, (2) what is missing per PNTP, (3) specific recommendation. Should NOT be generic template text.
**Why human:** Parecer quality is a subjective assessment of AI output. Code only verifies the field exists and is populated, not that the content is actionable.

### 3. Revisao Pendente UI Handling

**Test:** If any criteria produce `revisao_pendente` status after eval, verify they appear correctly in the dashboard (Kanban board, analysis detail page).
**Expected:** Criteria with `revisao_pendente` should be visually distinguishable from `nao_conforme` and `conforme`. Kanban cards should be created for these criteria (engine.ts:611 includes `revisao_pendente` in failed filter).
**Why human:** Requires visual inspection of running application UI.

### Gaps Summary

There is one gap blocking full goal achievement: **the accuracy target has not been validated**. All four requirements (AIVF-01 through AIVF-04) are structurally implemented and fully wired. The code compiles, the type system is consistent, key links are connected end-to-end, and no anti-patterns or stub implementations were found.

However, the phase's primary goal -- "AI verification matches human expert analysis at 85%+ accuracy" -- is defined as a measurable outcome (ROADMAP Success Criterion 5), and no eval run was performed after the changes. The last known accuracy baseline (pre-Phase-4) shows dimension accuracy at 38%-63%, significantly below the 85% target. While the structural changes (full orientacao text, removal of regex fallback, expanded token budget) are expected to improve accuracy, this remains an untested hypothesis.

**Root cause:** The phase executed two plans focused on code changes but did not include a post-implementation eval run as a plan or task. The ROADMAP success criterion explicitly requires `npm run eval` results.

**Recommendation:** Run `npm run eval` to validate accuracy. If results fall below 85%, additional prompt tuning may be needed as a follow-up plan.

---

_Verified: 2026-03-12T12:30:00Z_
_Verifier: Claude (gsd-verifier)_
