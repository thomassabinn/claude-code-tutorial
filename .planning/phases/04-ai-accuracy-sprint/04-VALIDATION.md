---
phase: 4
slug: ai-accuracy-sprint
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-12
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (installed, configured) |
| **Config file** | `assesi-pntp/vitest.config.ts` |
| **Quick run command** | `npm run test` in assesi-pntp/ |
| **Full suite command** | `npm run test && npm run eval` |
| **Estimated runtime** | ~10 minutes (full eval with 3 municipalities) |

---

## Sampling Rate

- **After every task commit:** Run `npm run test` (<30s)
- **After every plan wave:** Run `npm run eval` (full analysis + comparison)
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds (unit tests)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 01 | 1 | AIVF-01 | unit | `npm run test -- --run` | ❌ W0 | ⬜ pending |
| 04-01-02 | 01 | 1 | AIVF-02 | eval | `npm run eval` | ✅ | ⬜ pending |
| 04-01-03 | 01 | 1 | AIVF-03 | unit | `npm run test -- --run` | ❌ W0 | ⬜ pending |
| 04-01-04 | 01 | 1 | AIVF-04 | unit + eval | `npm run test -- --run` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/analysis/__tests__/ai-verifier.test.ts` — mock callClaude, verify prompt includes full orientacao_verificacao
- [ ] `src/lib/analysis/__tests__/scraper.test.ts` — verify auto-pass behavior, revisao_pendente path
- [ ] Verify vitest config handles TypeScript paths correctly

*Note: The eval system IS the primary test infrastructure for accuracy. Unit tests are supplementary for structural correctness.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Parecer quality/readability | AIVF-04 | Subjective text quality | Read 5+ pareceres, verify they describe specific findings not generic templates |
| Dashboard warning badge | AIVF-02 | Visual verification | Trigger revisao_pendente, verify yellow badge appears in UI |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
