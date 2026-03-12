# Technology Stack

**Analysis Date:** 2026-03-12

## Languages

**Primary:**
- TypeScript ^5 - All application code (frontend + backend + analysis engine)

**Secondary:**
- SQL - Supabase migrations (`assesi-pntp/supabase_migrations/`)
- Python - One-off extraction script (`extract_cartilha.py`)
- JavaScript - Seed script (`assesi-pntp/generate_seed.js`)

## Runtime

**Environment:**
- Node.js (no `.nvmrc` or `.node-version` — version inferred from Next.js 16 compatibility, likely Node 20+)

**Package Manager:**
- npm
- Lockfile: `assesi-pntp/package-lock.json` (present)

## Frameworks

**Core:**
- Next.js 16.1.6 (App Router, Turbopack) - Full-stack web framework
  - Config: `assesi-pntp/next.config.ts`
  - Turbopack enabled for dev
  - Server Actions with 4MB body size limit
  - `serverExternalPackages`: `playwright-core`, `@sparticuz/chromium`
- React 19.2.3 - UI library
- React DOM 19.2.3

**Testing:**
- Vitest ^4.0.18 - Test runner
  - Config: `assesi-pntp/vitest.config.ts`
  - Environment: `node`
  - Include pattern: `src/**/*.test.ts`
- `@vitejs/plugin-react` ^5.1.4 - React plugin for Vitest

**Build/Dev:**
- Tailwind CSS ^4 - Utility-first CSS
  - PostCSS plugin: `@tailwindcss/postcss` ^4
  - Config: `assesi-pntp/postcss.config.mjs`
- ESLint ^9 - Linting
  - Config: `assesi-pntp/eslint.config.mjs`
  - Uses `eslint-config-next` (core-web-vitals + typescript)
- TypeScript ^5 - Type checking
  - Config: `assesi-pntp/tsconfig.json`
  - Strict mode enabled
  - Path alias: `@/*` maps to `./src/*`
  - Target: ES2017
- tsx ^4.21.0 - TypeScript execution for eval scripts

## Key Dependencies

**Critical:**
- `@supabase/supabase-js` ^2.98.0 - Database client (PostgreSQL via Supabase)
- `@supabase/ssr` ^0.9.0 - Server-side rendering helpers for Supabase auth
- `apify-client` ^2.22.2 - Cloud web scraping (Apify actor `apify/web-scraper`)
- `@mendable/firecrawl-js` ^4.15.4 - Cloud web scraping (Firecrawl, preferred over Apify)
- `playwright-core` ^1.58.2 - Local browser automation fallback
- `@sparticuz/chromium` ^143.0.4 - Headless Chromium for serverless/local fallback
- `zod` ^4.3.6 - Runtime schema validation (AI response parsing)

**UI:**
- `shadcn` ^4.0.2 - Component library (copy-paste pattern)
- `radix-ui` ^1.4.3 - Headless UI primitives
- `@radix-ui/react-checkbox` ^1.3.3
- `@radix-ui/react-label` ^2.1.8
- `@radix-ui/react-slot` ^1.2.4
- `@base-ui/react` ^1.2.0
- `lucide-react` ^0.577.0 - Icon library
- `recharts` ^3.8.0 - Chart library
- `sonner` ^2.0.7 - Toast notifications
- `class-variance-authority` ^0.7.1 - Variant management for components
- `clsx` ^2.1.1 - Conditional classnames
- `tailwind-merge` ^3.5.0 - Tailwind class merging
- `tw-animate-css` ^1.4.0 - CSS animations

**Infrastructure:**
- `@react-pdf/renderer` ^4.3.2 - Server-side PDF generation
- `exceljs` ^4.4.0 - Excel file generation
- `@dnd-kit/core` ^6.3.1 - Drag and drop (Kanban boards)
- `@dnd-kit/sortable` ^10.0.0
- `@dnd-kit/utilities` ^3.2.2

## Configuration

**Environment:**
- `.env.local` - Local environment variables (present, not committed)
- `.env.example` - Template with all required variables (`assesi-pntp/.env.example`)
- Required env vars:
  - `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
  - `SUPABASE_SERVICE_ROLE_KEY` - Admin access for analysis engine (bypasses RLS)
  - `ANTHROPIC_API_KEY` - Claude AI API key
  - `ANTHROPIC_MODEL_HAIKU` - Model ID (default: `claude-haiku-4-5-20251001`)
  - `FIRECRAWL_API_KEY` - Firecrawl cloud scraping (preferred)
  - `APIFY_TOKEN` - Apify cloud scraping (secondary)
- Optional env vars:
  - `ANTHROPIC_MODEL_SONNET` - Sonnet model ID
  - `RESEND_API_KEY` - Email service (Phase 2, not yet implemented)
  - `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` - Error tracking (optional)
  - `WORKER_CONCURRENCY` - Default 3
  - `WORKER_POLL_INTERVAL_MS` - Default 30000
  - `PLAYWRIGHT_HEADLESS` - Default true
  - `CHROME_PATH` - Custom Chrome binary path for local Playwright

**Build:**
- `assesi-pntp/next.config.ts` - Next.js configuration
- `assesi-pntp/tsconfig.json` - TypeScript configuration
- `assesi-pntp/postcss.config.mjs` - PostCSS (Tailwind)
- `assesi-pntp/eslint.config.mjs` - ESLint
- `assesi-pntp/vitest.config.ts` - Test configuration

## NPM Scripts

```bash
npm run dev          # Start dev server (Turbopack)
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint
npm run test         # Vitest (single run)
npm run test:watch   # Vitest (watch mode)
npm run eval         # Run full analysis eval against ground truth
npm run eval:skip    # Eval without re-running analysis
npm run eval:baseline # Generate new baseline
```

## Platform Requirements

**Development:**
- Node.js 20+ (Next.js 16 requirement)
- npm
- Dev server runs on `http://127.0.0.1:3000` (NOT `localhost` -- Radmin VPN intercepts localhost)
- Google Chrome installed locally for Playwright fallback on Windows

**Production:**
- Target: Vercel (planned, not yet deployed)
- `maxDuration=300` requires Vercel Pro plan (free tier = 60s)
- Apify/Firecrawl replaces Playwright in production (no serverless Chromium needed)
- Supabase hosted (sa-east-1 region)

---

*Stack analysis: 2026-03-12*
