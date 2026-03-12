---
phase: 2
slug: fetcher-simplification
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-12
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.0.18 |
| **Config file** | `package.json` scripts (`test`, `test:watch`) |
| **Quick run command** | `cd assesi-pntp && npx vitest run` |
| **Full suite command** | `cd assesi-pntp && npm run build` |
| **Estimated runtime** | ~30 seconds (vitest), ~60s (build) |

---

## Sampling Rate

- **After every task commit:** Run `cd assesi-pntp && npx vitest run`
- **After every plan wave:** Run `cd assesi-pntp && npm run build`
- **Before `/gsd:verify-work`:** Full suite must be green + `npm run eval`
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | SCRP-02a | smoke | `test ! -f src/lib/analysis/apify-fetcher.ts` | N/A | ⬜ pending |
| 02-01-02 | 01 | 1 | SCRP-02b | smoke | `test ! -f src/lib/analysis/browser-fetcher.ts` | N/A | ⬜ pending |
| 02-01-03 | 01 | 1 | SCRP-02c | smoke | `grep -r "apify-client\|playwright-core\|@sparticuz/chromium" src/ --include="*.ts" --include="*.tsx"; test $? -ne 0` | N/A | ⬜ pending |
| 02-01-04 | 01 | 1 | SCRP-02d | smoke | `! grep -q "apify-client\|playwright-core\|@sparticuz/chromium" package.json` | N/A | ⬜ pending |
| 02-01-05 | 01 | 1 | SCRP-02e | build | `cd assesi-pntp && npm run build` | N/A | ⬜ pending |
| 02-01-06 | 01 | 1 | SCRP-02f | unit | `cd assesi-pntp && npx vitest run` | Existing | ⬜ pending |
| 02-01-07 | 01 | 1 | SCRP-02g | integration | `cd assesi-pntp && npm run eval` | Existing | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Delete `src/lib/analysis/__tests__/browser-fetcher.test.ts` — tests deleted code

*Existing infrastructure covers all other phase requirements.*

---

## Manual-Only Verifications

*All phase behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
