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
| Database | **Supabase PostgreSQL** | 21 tables, RLS, Realtime |
| Charts | **Recharts** | Active on Dashboard |
| UI Icons | **Lucide React** | Standard icon set |
| PDF | **@react-pdf/renderer** | Installed, pending implementation |
| Excel | **ExcelJS** | Installed, pending implementation |
| AI | **Anthropic Claude** (Haiku) | Native integration for PDF/complex criteria |
| Deploy | **Vercel** (free tier) | Planned |

---

## 📁 Project Structure

```text
assesi-pntp/
├── .env.local                          # Supabase URL/keys + Anthropic API key
├── src/
│   ├── middleware.ts                   # Auth session refresh + route protection
│   ├── lib/
│   │   ├── utils.ts                    # shadcn utility
│   │   ├── supabase/                   # Client, Server, and Admin (bypass RLS) clients
│   │   └── analysis/                   # ⚙️ ANALYSIS ENGINE
│   │       ├── types.ts                # TypeScript interfaces for scoring
│   │       ├── scraper.ts              # Fetch + DOM/Regex parsing
│   │       ├── ai-analyzer.ts          # Anthropic API integration
│   │       ├── scorer.ts               # PNTP 2025 scoring algorithm
│   │       └── engine.ts               # Main orchestrator (URL mapping → Scrape → Score → DB)
│   ├── components/
│   │   ├── ui/                         # shadcn components
│   │   └── charts/                     # Recharts components (dashboard stats)
│   └── app/
│       ├── (auth routes)               # Login, Register, Auth callback
│       ├── api/analysis/               # Analysis Engine API Endpoints
│       │   ├── start/                  # Initializes analysis record & returns ID
│       │   ├── run/[id]/               # Executes heavy engine logic (fire-and-forget sync limit)
│       │   └── status/[id]/            # Client polling endpoint
│       └── dashboard/
│           ├── page.tsx + client       # Main Dashboard with charts
│           └── municipalities/
│               ├── [id]/page.tsx       # Detail: stats, portal, action cards
│               ├── [id]/analysis-progress.tsx # Real-time analysis status panel
│               ├── [id]/urls/          # URL Dictionary (map portal links to criteria)
│               └── [id]/board/         # Kanban Board (track criteria fixes)
└── pntp_2025_criteria_seed.json        # Source criteria data
```

---

## 🗄️ Database Schema (21 tables)

### Identity & Access
- **profiles** — `id (FK→auth.users)`, `full_name`, `role` (super_admin|analyst|municipal_manager), `avatar_url`
- **municipality_members** — links users to municipalities with roles

### Core Data & Engine
- **municipalities** — `name`, `entity_type` (executive|legislative), `state_code`, `ibge_code`, `portal_url`, `population`, `overall_score`, `seal`
- **pntp_criteria** — 103 rows, `code`, `description`, `classification`, `dimension`, `criterion_weight`, `dimension_weight`, `applies_to`, `requires_pdf`, `verification_items` (JSONB), `cartilha_page`, `cartilha_section`, `video_tutorial_url`, `fix_instruction`, `is_screenshottable`, `screenshot_selector`, `screenshot_target`
- **url_dictionaries** — maps URLs to criteria per municipality

### Analysis Engine Results
- **analyses** — `municipality_id`, `status`, `progress` (JSONB), `overall_score`, `seal`, `engine_version`
- **analysis_criteria_results** — per-criterion results (`score`, `status`, `evidence`) with `availability/recency/historical_series/downloadable_format/search_filter` scores
- **analysis_verification_scores** — granular verification item scores
- **analysis_screenshots** — screenshot evidence per criterion per analysis (`screenshot_url`, `annotation_type`, `annotation_data`, `page_url`)

### Kanban Board
- **criteria_fix_cards** — Cards representing failed criteria (`pending`→`in_progress`→`fixed`→`verified`)
- **card_comments** — Threaded card interactions
- **card_activity** — Audit log of board movements

### Others
- **messages**, **notifications**, **reports**, **cost_logs**, **cached_pages**, **cached_pdfs**

### Key Database Features
- **RLS** enabled on all tables (except caches)
- **Realtime** enabled on `analyses`, `messages`, `notifications`, `criteria_fix_cards`, `card_comments`
- **Trigger:** `on_auth_user_created` → auto-creates profile with `SECURITY DEFINER` + `SET search_path = public`
- **Scoring algorithm:** Weighted by dimension_weight × criterion_weight × verification_items
- **20 screenshottable criteria** flagged with CSS selectors for rule-based annotation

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
| Inexistente / Sem Selo | ❌ | Red |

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

## 🏛️ Key Architectural Decisions

1. **Dark mode only** — No light theme toggle. Brand identity is dark.
2. **Analysis Engine (In-Process Next.js API):** For MVP Phase 1, the engine runs synchronously within a Next.js API route (`/api/analysis/run/[id]`). The client initiates via `/start`, gets an ID, then hits `/run` without awaiting, while polling `/status`. This avoids the upfront complexity of a standalone Railway worker.
3. **Scraping Strategy:** Using lightweight `fetch` + HTML Regex/Parsing instead of Playwright. Most municipal portals are SSR, making this faster and cheaper. Playwright is reserved for Phase 2 strict cases.
4. **AI Strategy:** Claude Haiku API is integrated natively. Used *only* when a criterion requires PDF reading (`requires_pdf`) or when HTML parsing yields ambiguous results, keeping costs low.
5. **RLS Bypass for Background Tasks:** The `createAnalysisClient` uses the Supabase Service Role key (or falls back to the user JWT) to ensure background engine writes succeed regardless of RLS policies.
6. **Dashboard UI:** Data visualization powered entirely by Recharts inside a dark-mode, neon-accented UI.
7. **No Supabase realtime yet in UI** — Tables configured, but `useRealtime` hooks not implemented yet.

---

## ✅ What's Been Implemented

### Foundation & CRUD
- Next.js 15, Tailwind 4, Shadcn, Supabase Auth + RLS.
- Municipalities CRUD, URL Dictionary mapping UI.
- Recharts Dashboard with functional visual widgets.

### Kanban Board UI
- Drag-and-drop Trello-style board for fixing criteria.
- Card modal with criteria details, comments, and status updates.

### Analysis Engine Core
- Modular pipeline: Scraper (HTML) → Scorer (PNTP Rules) → AI Analyzer (Claude).
- API routes for triggering, running, and polling execution.
- Real-time UI progress bar on Municipality Detail page.
- Output piped directly to Database (`analyses`, `results`, `fixing cards`).

---

## 🔄 Next Session — Start Here

### Task 1: Analysis Results View
Build the detailed results page for a completed analysis (`/dashboard/municipalities/[id]/analysis/[analysisId]`):
- **Overview:** Show final score, seal earned, duration, and AI cost.
- **Dimension Breakdown:** Radar chart or progress bars showing score per PNTP dimension.
- **Criteria List:** A structured table/list showing pass/fail status for all 103 criteria.
- **Evidence Drawer:** Click a criterion to see why it passed/failed (scraped data, AI reasoning).

### Task 2: Reporting & Export (PDF/Excel)
Implement external reporting for completed analyses:
- Integrate **@react-pdf/renderer** to generate a formal summary report of the analysis.
- Integrate **ExcelJS** to export a raw spreadsheet of the 103 criteria scores for municipal technicians to action.
- Add "Exportar PDF" and "Exportar Excel" buttons to the Analysis Results View.

### Task 3: Engine Refinement & Testing
- Conduct end-to-end tests on real municipal portals (e.g., Câmara de Balsas).
- Refine the text extraction Regex in `scraper.ts`.
- Address any Vercel execution timeout issues if the in-process API route exceeds limits (maxDuration).

---

## 📸 Visual Screenshot Analysis (Planned)

### Overview
- 20 criteria flagged as `is_screenshottable` with CSS selectors
- **Fail-only**: screenshots captured ONLY for criteria that don't pass
- **Toggle**: OFF by default, warning about extra 3-8 min
- **Hybrid annotation**: Rule-based (70%) + Claude Vision (30%)
- **Storage**: Local filesystem / IndexedDB (Phase 1), Supabase Storage (Phase 3)

### Screenshottable Categories
- Homepage presence (1.1-1.4, 2.8, 2.9) → `screenshot_target: 'homepage'`
- Accessibility (13.1-13.5) → `screenshot_target: 'portal'`
- SIC/Ouvidoria/LGPD (12.1-12.4, 14.1-14.3, 15.1-15.2) → `screenshot_target: 'specific_page'`

---

## Maintenance Log
| Date | Change |
|------|--------|
| 2026-03-09 | Initial constitution created |
| 2026-03-09 | Brand Design System added |
| 2026-03-09 | URL Dictionary UI implemented |
| 2026-03-09 | 6 new DB tables/columns added (screenshots, Kanban, remediation) |
| 2026-03-09 | Dashboard redesigned with Recharts (6 chart components) |
| 2026-03-09 | Kanban Board UI implemented (drag-and-drop, card modal) |
| 2026-03-09 | Analysis Engine core built (Scraper, Scorer, AI, Engine orchestrator) |
| 2026-03-09 | Analysis UI trigger integrated with real-time progress polling |