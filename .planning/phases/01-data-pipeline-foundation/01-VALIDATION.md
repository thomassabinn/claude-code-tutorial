---
phase: 1
slug: data-pipeline-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-12
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Custom eval harness (`npm run eval`) + TypeScript compiler |
| **Config file** | `assesi-pntp/package.json` (eval script) |
| **Quick run command** | `npx tsc --noEmit` |
| **Full suite command** | `npm run eval` (in assesi-pntp/) |
| **Estimated runtime** | ~120 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx tsc --noEmit`
- **After every plan wave:** Run `npm run eval`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 1 | SCRP-01 | unit | `npx tsc --noEmit` | Yes | ⬜ pending |
| 1-01-02 | 01 | 1 | SCRP-01 | integration | `npm run eval` | Yes | ⬜ pending |
| 1-01-03 | 01 | 1 | SCRP-01 | integration | `npm run eval` + check logs | Yes | ⬜ pending |
| 1-01-04 | 01 | 1 | SCRP-01 | integration | `npm run eval` compare baseline | Yes | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] SQL migration: `ALTER TABLE cached_pages ADD COLUMN structured_data JSONB DEFAULT NULL;`

*Existing eval infrastructure covers all phase requirements. No new test files needed.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| structuredData survives JSON.stringify | SCRP-01 | Quick spot-check during dev | `console.log(JSON.stringify(pageResult))` — verify structuredData key present |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
