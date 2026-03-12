# src/lib/

## Contents

- `utils.ts` -- shadcn `cn()` utility for className merging

### supabase/

Supabase client setup with three client types:
- **Client** -- browser-side, uses anon key
- **Server** -- server components/actions, uses anon key with cookie-based auth
- **Admin** (`admin.ts`) -- uses Service Role key to bypass RLS (for engine background writes)

### analysis/

The PNTP analysis engine v3.0 (Firecrawl + AI-first approach):
- `types.ts` -- TypeScript interfaces for scoring data structures
- `scraper.ts` -- Page fetching (HTTP fallback), AI-first verification with regex fallback
- `ai-analyzer.ts` -- Reusable `callClaude()` API caller + PDF content analyzer
- `ai-verifier.ts` -- AI-powered sub-item verification (replaces regex checkers)
- `firecrawl-fetcher.ts` -- Firecrawl cloud scraping (batch + single page)
- `crawler.ts` -- Portal crawling, AI-powered URL discovery, per-criterion fallback paths
- `scorer.ts` -- PNTP 2025 weighted scoring algorithm
- `engine.ts` -- Main orchestrator: AI URL discovery -> Fetch (Firecrawl + HTTP) -> AI Verify -> Score -> DB
