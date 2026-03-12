# External Integrations

**Analysis Date:** 2026-03-12

## APIs & External Services

**AI / LLM:**
- Anthropic Claude API - AI-powered transparency criteria verification + URL discovery
  - SDK/Client: Direct `fetch` to `https://api.anthropic.com/v1/messages` (no SDK)
  - Auth: `ANTHROPIC_API_KEY` env var
  - Model: `claude-haiku-4-5-20251001` (configurable via `ANTHROPIC_MODEL_HAIKU`)
  - Temperature: 0 (hardcoded in `callClaude()`)
  - Circuit breaker: 5 failures opens, 60s reset (`assesi-pntp/src/lib/analysis/ai-analyzer.ts`)
  - Retry: 2 retries with exponential backoff on 429/5xx
  - Used by:
    - AI Verifier ("Prompt Matador"): `assesi-pntp/src/lib/analysis/ai-verifier.ts`
    - AI Analyzer (PDF compliance): `assesi-pntp/src/lib/analysis/ai-analyzer.ts`
    - AI URL Discovery: `assesi-pntp/src/lib/analysis/crawler.ts` (`suggestMappingsWithAI`)
  - Token budget: 100,000 input tokens per analysis run

**Web Scraping (Firecrawl - preferred):**
- Firecrawl - Cloud web scraping with markdown output
  - SDK/Client: `@mendable/firecrawl-js` (`FirecrawlApp`)
  - Auth: `FIRECRAWL_API_KEY` env var
  - Implementation: `assesi-pntp/src/lib/analysis/firecrawl-fetcher.ts`
  - Features: batch scrape (up to 80 URLs), markdown + HTML + screenshot output, 3s JS wait
  - Pricing: ~$16/month (1 credit/page)
  - Returns: markdown, HTML, tables, download links, dates, screenshot URLs

**Web Scraping (Apify - secondary):**
- Apify - Cloud web scraping with browser rendering
  - SDK/Client: `apify-client` (`ApifyClient`)
  - Auth: `APIFY_TOKEN` env var
  - Actor: `apify/web-scraper`
  - Implementation: `assesi-pntp/src/lib/analysis/apify-fetcher.ts`
  - Features: batch fetch (up to 80 URLs), Chrome browser, proxy support, custom pageFunction
  - Config: max 5 concurrency, 120s timeout per page, 2 retries
  - Returns: rendered HTML, clean text, tables, download links, dates

**Web Scraping (Local fallback):**
- Playwright + @sparticuz/chromium - Local browser automation
  - Implementation: `assesi-pntp/src/lib/analysis/browser-fetcher.ts`
  - Triggers: JS-heavy URLs (SCPIWEB, IP:port, e-Cidade, Betha, etc.)
  - Special handling: SCPIWEB best-of-N fetch with content stabilization loop
  - Fallback chain: @sparticuz/chromium binary -> local Chrome on Windows
  - Deprecated in favor of cloud scrapers, kept as fallback

**Email (Phase 2 - not yet implemented):**
- Resend - Email delivery
  - Auth: `RESEND_API_KEY` env var
  - From: `RESEND_FROM_EMAIL` (configured as `notificacoes@assesi.com.br`)
  - Status: Env vars defined in `.env.example` but no implementation code found

## Data Storage

**Database:**
- Supabase PostgreSQL
  - Project ID: `wrdouwtegtkegwawqnsf`
  - Region: sa-east-1 (Sao Paulo)
  - Connection: `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - Admin: `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS)
  - Schema: 21 tables (documented in `agent_docs/database_schema.md`)
  - Key tables: `municipalities`, `analyses`, `analysis_criteria_results`, `analysis_verification_scores`, `pntp_criteria`, `url_dictionaries`, `cached_pages`, `criteria_fix_cards`, `notifications`, `municipality_members`
  - RLS: Row-Level Security enabled
  - Realtime: Enabled for live updates

**Supabase Client Setup:**
- Server client: `assesi-pntp/src/lib/supabase/server.ts` - Cookie-based auth via `@supabase/ssr`
- Browser client: `assesi-pntp/src/lib/supabase/client.ts` - Browser-side client via `@supabase/ssr`
- Admin client: `assesi-pntp/src/lib/supabase/admin.ts` - Service role for analysis engine (bypasses RLS)
- Middleware: `assesi-pntp/src/lib/supabase/middleware.ts` - Session refresh + route protection

**Page Cache:**
- Supabase `cached_pages` table - HTML snapshots with 24h TTL
  - Used by engine to avoid re-fetching JS-heavy pages
  - Key: `municipality_id` + `url`
  - Content hash for deduplication

**File Storage:**
- No external file storage - PDFs and Excel files generated on-the-fly via API routes
  - PDF export: `assesi-pntp/src/app/api/analysis/export/pdf/[id]/route.ts`
  - Excel export: `assesi-pntp/src/app/api/analysis/export/excel/[id]/route.ts`

**Caching:**
- In-memory `Map<string, PageFetchResult>` during analysis runs (not persistent across requests)
- DB-backed page cache in `cached_pages` table (24h TTL)

## Authentication & Identity

**Auth Provider:**
- Supabase Auth (PKCE flow)
  - Implementation: Cookie-based server-side auth
  - Callback: `assesi-pntp/src/app/auth/callback/route.ts` - Exchanges code for session
  - Login: `assesi-pntp/src/app/login/page.tsx`
  - Route protection: Middleware redirects unauthenticated users to `/login`
  - Protected paths: Everything except `/`, `/login`, `/register`, `/auth/*`

## Monitoring & Observability

**Error Tracking:**
- Sentry (optional, not integrated yet)
  - Env vars defined: `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`
  - No Sentry SDK in `package.json`

**Logs:**
- `console.log` / `console.warn` / `console.error` with structured prefixes
  - Engine: `[Engine v3.0.0]`
  - AI Verifier: `[AI-Verifier]`
  - Crawler: `[Crawler]`
  - Apify: `[Apify]`
  - Firecrawl: `[Firecrawl]`
  - Browser: `[Browser]`
  - Notifications: `[Notifications]`

## Realtime

**Supabase Realtime:**
- Implementation: `assesi-pntp/src/hooks/use-realtime.ts`
- Uses `postgres_changes` channel for live table updates
- Generic hook: `useRealtimeSubscription<T>(table, filter, { onInsert, onUpdate, onDelete })`
- Used for: Analysis progress updates, notification bell, Kanban board changes

## In-App Notifications

**System:**
- Custom notification system via `notifications` table in Supabase
- Implementation: `assesi-pntp/src/lib/notifications.ts`
- Types: `analysis_completed`, `analysis_failed`, `card_status_changed`, `new_message`
- Bell component: `assesi-pntp/src/components/notifications/notification-bell.tsx`
- Delivery: Realtime subscription (no push/email yet)

## CI/CD & Deployment

**Hosting:**
- Vercel (planned, not yet deployed)
- No `vercel.json` config file found
- `next.config.ts` has `allowedDevOrigins` for local dev

**CI Pipeline:**
- None detected (no `.github/workflows/` in project root)

## Fetcher Priority Chain

The analysis engine uses a cascade of fetchers. Priority order:

1. **Firecrawl** (if `FIRECRAWL_API_KEY` set) - Cloud, markdown-native, batch
2. **Apify** (if `APIFY_TOKEN` set, Firecrawl not available) - Cloud, browser-rendered, batch
3. **HTTP fetch** (always available) - Simple `fetch()` with User-Agent
4. **Playwright** (local fallback) - For JS-heavy URLs when cloud scrapers miss pages

Decision logic in `assesi-pntp/src/lib/analysis/engine.ts` lines 276-278:
```typescript
const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages
const useApify = !useFirecrawl && isApifyAvailable() && !config.forceRefreshPages
```

## API Routes

**Analysis Pipeline:**
- `POST /api/analysis/start` - Start new analysis
- `GET /api/analysis/run/[id]` - Execute analysis (long-running)
- `GET /api/analysis/status/[id]` - Poll analysis progress
- `POST /api/analysis/cancel/[id]` - Cancel running analysis
- `GET /api/analysis/crawl-urls` - Discover URLs for a portal

**Export:**
- `GET /api/analysis/export/pdf/[id]` - Generate PDF report
- `GET /api/analysis/export/excel/[id]` - Generate Excel report

## Webhooks & Callbacks

**Incoming:**
- `GET /auth/callback` - Supabase Auth PKCE callback (`assesi-pntp/src/app/auth/callback/route.ts`)

**Outgoing:**
- None

## Environment Configuration

**Required env vars (minimum to run):**
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `ANTHROPIC_API_KEY`

**Required for full functionality:**
- `SUPABASE_SERVICE_ROLE_KEY` (analysis engine admin access)
- `FIRECRAWL_API_KEY` or `APIFY_TOKEN` (cloud scraping)

**Optional:**
- `ANTHROPIC_MODEL_HAIKU` (defaults to `claude-haiku-4-5-20251001`)
- `ANTHROPIC_MODEL_SONNET`
- `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (Phase 2)
- `SENTRY_DSN` + `NEXT_PUBLIC_SENTRY_DSN`
- `CHROME_PATH` (local Playwright override)
- `WORKER_CONCURRENCY`, `WORKER_POLL_INTERVAL_MS`, `PLAYWRIGHT_HEADLESS`

**Secrets location:**
- `assesi-pntp/.env.local` (local development, gitignored)
- Vercel environment variables (production, planned)

---

*Integration audit: 2026-03-12*
