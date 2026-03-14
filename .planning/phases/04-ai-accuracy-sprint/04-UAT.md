---
status: testing
phase: 04-ai-accuracy-sprint
source: [04-01-SUMMARY.md, 04-02-SUMMARY.md]
started: 2026-03-12T13:00:00Z
updated: 2026-03-12T13:00:00Z
---

## Current Test

number: 1
name: Dev Server Builds Clean
expected: |
  Run `npm run dev` in assesi-pntp/. Server starts on 127.0.0.1:3000 without TypeScript errors or build failures. No warnings about missing imports or type mismatches in the modified files (types.ts, ai-schemas.ts, engine.ts, scraper.ts, scorer.ts, ai-verifier.ts).
awaiting: user response

## Tests

### 1. Dev Server Builds Clean
expected: Run `npm run dev` in assesi-pntp/. Server starts on 127.0.0.1:3000 without TypeScript errors or build failures.
result: [pending]

### 2. Analysis Runs AI-Only (No Regex Fallback)
expected: Start an analysis for any municipality. Server logs should show `[AI-Verifier]` entries for every criterion. No `[Regex]` or `scoreVerificationItemsRegex` log entries. If an AI call fails, logs show `revisao_pendente` instead of falling back to regex.
result: [pending]

### 3. Parecer Stored in DB
expected: After analysis completes, check `analysis_criteria_results` in Supabase. The `parecer` column should be populated for each row. Non-conforme results should have 3-5 sentence personalized text. Conforme results should show "Em conformidade." Auto-pass items (1.1-1.4) should show "Em conformidade."
result: [pending]

### 4. Revisao Pendente in Kanban Board
expected: If any criteria got `revisao_pendente` status (AI failure), they should appear as cards in the Kanban board at `/dashboard/municipalities/[id]/board`. They should be visually distinguishable from `nao_conforme` cards.
result: [pending]

### 5. Parecer Quality Spot Check
expected: Pick 3-5 `nao_conforme` results. Each parecer should describe (1) what was found on the page, (2) what PNTP requires, (3) a specific recommendation. Should NOT be generic boilerplate repeated across different criteria.
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0

## Gaps

[none yet]
