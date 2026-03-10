# src/lib/

## Contents

- `utils.ts` -- shadcn `cn()` utility for className merging

### supabase/

Supabase client setup with three client types:
- **Client** -- browser-side, uses anon key
- **Server** -- server components/actions, uses anon key with cookie-based auth
- **Admin** (`admin.ts`) -- uses Service Role key to bypass RLS (for engine background writes)

### analysis/

The PNTP analysis engine v2.0 (AI-first approach):
- `types.ts` -- TypeScript interfaces for scoring data structures
- `scraper.ts` -- Page fetching (HTTP + Playwright fallback), AI-first verification with regex fallback
- `ai-analyzer.ts` -- Reusable `callClaude()` API caller + PDF content analyzer
- `ai-verifier.ts` -- AI-powered sub-item verification (replaces regex checkers)
- `browser-fetcher.ts` -- Playwright + @sparticuz/chromium for JS-rendered pages
- `crawler.ts` -- Portal crawling, AI-powered URL discovery, per-criterion fallback paths
- `scorer.ts` -- PNTP 2025 weighted scoring algorithm
- `engine.ts` -- Main orchestrator v2.0: AI URL discovery -> Fetch (HTTP+Browser) -> AI Verify -> Score -> DB
