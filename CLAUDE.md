# 📜 CLAUDE.md — Assesi PNTP Project Constitution

> **This file is the single source of truth for continuing development in new sessions.**

## 🎯 Project Overview

**Assesi Brasil** is a 100% web SaaS platform that automatically audits Brazilian municipal transparency portals against the **PNTP 2025 criteria matrix (Atricon)**, generates professional compliance reports, and enables communication between the Assesi team and municipal managers.

- **Language:** All UI and user-facing text in **pt-BR** (Brazilian Portuguese)
- **User email:** thomassabinn@gmail.com
- **Supabase project ID:** `wrdouwtegtkegwawqnsf` (sa-east-1)

---

## 🏗️ Technology Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | **Next.js 16.1.6** (App Router, Turbopack) | `src/` directory, TypeScript |
| UI | **shadcn/ui** + **Tailwind CSS 4** | Dark mode default, Assesi brand colors |
| Font | **Inter** (Google Fonts) | `--font-sans` variable |
| Auth | **Supabase Auth** | Email/password, PKCE flow, auto-profile trigger |
| Database | **Supabase PostgreSQL** | 15 tables, RLS, Realtime |
| Charts | **Recharts** | Installed, not yet used |
| PDF | **@react-pdf/renderer** | Installed, not yet used |
| Excel | **ExcelJS** | Installed, not yet used |
| AI | **Anthropic Claude** (Haiku/Sonnet) | API key configured in `.env.local` |
| Email | **Resend** | Planned, not yet configured |
| Deploy | **Vercel** (free tier) | Planned |
| Worker | **Railway** (free tier) | Planned, standalone Node.js worker |

---

## 📁 Project Structure

```
assesi-pntp/
├── .env.local                          # Supabase URL/keys + Anthropic API key
├── .env.example                        # Template for env vars
├── src/
│   ├── middleware.ts                    # Auth session refresh + route protection
│   ├── lib/
│   │   ├── utils.ts                    # shadcn cn() utility
│   │   └── supabase/
│   │       ├── client.ts               # Browser-side Supabase client
│   │       ├── server.ts               # Server-side Supabase client (cookies)
│   │       └── middleware.ts           # Session update + redirect logic
│   ├── components/ui/                  # shadcn components (button, card, input, label, separator)
│   └── app/
│       ├── layout.tsx                  # Root layout (Inter font, pt-BR, SEO meta)
│       ├── globals.css                 # Assesi dark mode theme + brand colors + utilities
│       ├── page.tsx                    # Root redirect → /dashboard or /login
│       ├── actions.ts                  # Server actions: CRUD municipalities + signOut
│       ├── login/page.tsx              # Login form (blue CTA)
│       ├── register/page.tsx           # Register form (green CTA, email confirmation)
│       ├── auth/callback/route.ts      # PKCE code exchange
│       └── dashboard/
│           ├── layout.tsx              # Shared nav (logo, links, user, logout)
│           ├── page.tsx                # Dashboard with live stats + empty state
│           └── municipalities/
│               ├── page.tsx            # List view (cards with score/seal)
│               ├── new/page.tsx        # Create form (6 fields + auto-assign)
│               └── [id]/
│                   ├── page.tsx        # Detail: stats, portal, analyses, actions
│                   ├── delete-button.tsx # Delete with 2-step confirmation
│                   └── edit/
│                       ├── page.tsx    # Server component (fetches data)
│                       └── edit-form.tsx # Client form (pre-populated)
├── seed_criteria.sql                   # 103 PNTP criteria INSERT statements
├── generate_seed.js                    # Script to generate seed SQL from JSON
└── pntp_2025_criteria_seed.json        # Source criteria data (in parent dir)
```

---

## 🗄️ Database Schema (15 tables)

### Identity & Access
- **profiles** — `id (FK→auth.users)`, `full_name`, `role` (super_admin|analyst|municipal_manager), `avatar_url`
- **municipality_members** — links users to municipalities with roles

### Core Data
- **municipalities** — `name`, `entity_type` (executive|legislative), `state_code`, `ibge_code`, `portal_url`, `population`, `current_score`, `current_seal`
- **pntp_criteria** — 103 rows, `code`, `description`, `classification` (essential|mandatory|recommended), `dimension`, `criterion_weight`, `dimension_weight`, `applies_to`, `requires_pdf`, `verification_items` (JSONB)
- **url_dictionaries** — maps URLs to criteria per municipality

### Analysis Engine
- **analyses** — `municipality_id`, `status`, `progress` (JSONB), `final_score`, `seal_earned`, `engine_version`
- **analysis_criteria_results** — per-criterion results with `availability/recency/historical_series/downloadable_format/search_filter` scores
- **analysis_verification_scores** — granular verification item scores

### Communication
- **messages** — chat between Assesi team and municipal managers
- **notifications** — system notifications per user

### Reporting & Operations
- **reports** — generated PDF/Excel reports, stored in Supabase Storage
- **cost_logs** — API cost tracking per analysis
- **audit_logs** — system audit trail

### Caching
- **cached_pages** — HTML cache for scraped pages (RLS disabled)
- **cached_pdfs** — PDF cache (RLS disabled)

### Key Database Features
- **RLS** enabled on all tables (except caches)
- **Realtime** enabled on `analyses`, `messages`, `notifications`
- **Trigger:** `on_auth_user_created` → auto-creates profile with `SECURITY DEFINER` + `SET search_path = public`
- **Scoring algorithm:** Weighted by dimension_weight × criterion_weight × verification_items

---

## 🎨 Brand Design System

### Color Tokens (in globals.css)
| Token | Hex | Usage |
|-------|-----|-------|
| `--color-assesi-yellow` | `#FFB800` | Highlights, warnings |
| `--color-assesi-green` | `#008751` | Success, compliance, register CTA |
| `--color-assesi-blue` | `#007BFF` | Primary buttons, links, login CTA |
| `--color-assesi-orange` | `#FF6B00` | Secondary accents |
| `--color-assesi-red` | `#DC3545` | Errors, non-compliance |
| Background | `#1A1A1A` | Main dark background |
| Card | `#222222` | Card surfaces |

### CSS Utilities
- `.text-gradient-assesi` — Yellow→Orange→Blue gradient text
- `.bg-gradient-assesi` — Blue→Green gradient (logo background)
- `.glow-green`, `.glow-blue`, `.glow-yellow` — Box shadow glow effects

### Seal Mapping
| Selo | Emoji | Color |
|------|-------|-------|
| Diamante | 💎 | Blue |
| Ouro | 🥇 | Yellow |
| Prata | 🥈 | Silver |
| Bronze | 🥉 | Bronze |

---

## 🔐 Authentication & RLS

### Auth Flow
1. User registers at `/register` → Supabase creates `auth.users` row
2. Trigger `on_auth_user_created` auto-creates `profiles` row
3. PKCE callback at `/auth/callback` exchanges code for session
4. Middleware at `src/middleware.ts` refreshes session on every request
5. Unauthenticated users redirected to `/login` (except `/`, `/login`, `/register`, `/auth`)

### RLS Policies (Current — Simplified)
- **profiles:** `auth.uid() = id` (users see own profile only)
- **municipalities/municipality_members/analyses/url_dictionaries/pntp_criteria:** `auth.uid() IS NOT NULL` (any authenticated user)
- **Note:** Super admin access will be handled via service role key on server-side, not via RLS policies (to avoid recursion issues)

### Known RLS Issues (Resolved)
1. ~~Infinite recursion on `profiles_select`~~ — Fixed: removed self-referencing subquery
2. ~~Permission denied for `auth.users`~~ — Fixed: removed `auth.users` reference from policies

---

## 📊 PNTP 2025 Criteria Summary
- **103 total criteria** across 20 dimensions
- **11 essential** (weight 2.0) — must-have items
- **69 mandatory** (weight 1.5) — required items
- **23 recommended** (weight 1.0) — bonus items
- **16 require PDF** analysis (OCR + AI)
- Scoring: 5 verification items per criterion (availability, recency, historical_series, downloadable_format, search_filter)

---

## ⚙️ Environment Variables (.env.local)

```bash
NEXT_PUBLIC_SUPABASE_URL=https://wrdouwtegtkegwawqnsf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<configured>
SUPABASE_SERVICE_ROLE_KEY=<not yet needed>
ANTHROPIC_API_KEY=<configured>
ANTHROPIC_MODEL_HAIKU=claude-haiku-4.5-20251016
ANTHROPIC_MODEL_SONNET=claude-sonnet-4-20250514
RESEND_API_KEY=<not yet configured>
```

---

## ✅ What's Been Implemented

### Week 1 — Foundation ✅
- [x] Next.js 15 project scaffolded with TypeScript + Tailwind 4
- [x] shadcn/ui initialized (button, card, input, label, separator)
- [x] Supabase connected + 15 tables created via migrations
- [x] 103 PNTP criteria seeded and verified
- [x] Supabase client/server/middleware utilities
- [x] Auth flow: login, register, callback, middleware, auto-profile trigger
- [x] RLS policies fixed (recursion + permission issues)
- [x] Anthropic API key configured

### Week 2 — Municipalities CRUD ✅
- [x] Dashboard layout with shared nav + logout
- [x] Dashboard page with live stats from DB
- [x] Municipalities list (card layout with entity icon, score, seal)
- [x] Create municipality form (6 fields + auto-assign creator)
- [x] Municipality detail page (stats, portal, analyses, actions)
- [x] Edit form (pre-populated)
- [x] Delete with 2-step confirmation

---

## ❌ What's Pending

### MVP Phase 1 (remaining)
- [ ] **URL Dictionary UI** — map URLs per criterion per municipality
- [ ] **Analysis Engine** — Playwright scraping + scoring + AI for PDFs
- [ ] **Report Generation** — PDF/Excel export via @react-pdf/renderer + ExcelJS
- [ ] **Report Viewing** — in-app report viewer

### Phase 2
- [ ] Chat/messaging between Assesi and municipalities
- [ ] Notifications system
- [ ] Scheduling (periodic re-analysis)
- [ ] Report comparison (before/after)

### Phase 3
- [ ] Cost dashboard (API spend tracking)
- [ ] White-labeling
- [ ] Public API

---

## 🏛️ Key Architectural Decisions

1. **Dark mode only** — No light theme toggle. Brand identity is dark.
2. **Analysis Engine: Hybrid approach** — URL Dictionary (primary) + Playwright scraping (fallback) + Claude AI (PDFs/complex analysis)
3. **Worker separation** — Analysis engine runs as standalone Node.js worker (Railway), NOT in Next.js server actions (to avoid Vercel timeouts)
4. **RLS approach** — Simple `auth.uid() IS NOT NULL` for MVP. Admin features via service role key. Avoids recursion.
5. **Firecrawl rejected** — Evaluated and deemed unsuitable for primary engine (see `firecrawl_evaluation.md`)
6. **No Supabase realtime yet in UI** — Tables configured, but `useRealtime` hooks not implemented yet

---

## 🔄 Next Session — Start Here

### Task 1: Fix Municipality Create (RLS BLOCKER)
The "Cadastrar Município" form may still show errors. Verify by:
1. Navigate to http://localhost:3000/dashboard/municipalities/new
2. Fill form and submit
3. If error persists, check `Supabase Postgres logs` for the exact policy/table causing the issue
4. The `municipality_members` table INSERT after creating a municipality likely needs the RLS policy `municipality_members_insert` verified

### Task 2: URL Dictionary UI
Build the interface at `/dashboard/municipalities/[id]/urls`:
- List all 103 PNTP criteria grouped by dimension
- For each criterion, show: code, description, mapped URL (if any)
- Allow adding/editing/removing URLs per criterion
- Show progress (X of 103 mapped)
- Use `url_dictionaries` table (municipality_id + criteria_id + url)

### Task 3: Analysis Engine (Worker)
Build the standalone analysis worker:
- Playwright browser pool for scraping portal pages
- Check each mapped URL for content availability
- Score based on verification_items weights
- Calculate final_score and seal_earned
- Store results in `analysis_criteria_results` and `analysis_verification_scores`
- Real-time progress via Supabase Realtime updates to `analyses.progress`

---

## Maintenance Log
| Date | Change |
|------|--------|
| 2026-03-09 | Initial constitution created |
| 2026-03-09 | Brand Design System added |
| 2026-03-09 | Full project state documented for session continuity |
