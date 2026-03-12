---
phase: 3
slug: firecrawl-js-rendering
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-12
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (configured in vitest.config.ts) |
| **Config file** | assesi-pntp/vitest.config.ts |
| **Quick run command** | `cd assesi-pntp && npx vitest run --reporter=verbose` |
| **Full suite command** | `cd assesi-pntp && npx vitest run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd assesi-pntp && npx vitest run --reporter=verbose`
- **After every plan wave:** Run `cd assesi-pntp && npx vitest run && npm run eval`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | SCRP-05 | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "classify" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | SCRP-03 | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "js-heavy" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 03-01-03 | 01 | 1 | SCRP-04 | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "location" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 2 | SCRP-03 | e2e (manual) | `cd assesi-pntp && npm run eval` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/analysis/firecrawl-fetcher.test.ts` — stubs for SCRP-03, SCRP-04, SCRP-05 (URL classification, action parameters, location config)
- Existing infrastructure covers framework setup (vitest already installed and configured)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| SCPIWEB URLs return rendered content with data rows | SCRP-03 | Requires live network + real portal | Run `npm run eval`, check SCPIWEB dimension scores improved |
| BR geolocation actually routes through Brazilian IP | SCRP-04 | Requires live Firecrawl API + IP check | Run analysis on geo-restricted portal, verify content returned |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
