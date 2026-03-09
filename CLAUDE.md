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
│                   ├── edit/
│                   │   ├── page.tsx    # Server component (fetches data)
│                   │   └── edit-form.tsx # Client form (pre-populated)
│                   ├── urls/           # ✅ NEW
│                   │   ├── page.tsx    # URL Dictionary server component
│                   │   ├── url-dictionary-client.tsx  # Interactive accordion + inline editing
│                   │   └── actions.ts  # Save/delete URL mapping server actions
│                   └── board/          # ✅ NEW
│                       ├── page.tsx    # Kanban board server component
│                       ├── kanban-board-client.tsx  # Drag-and-drop 4-column board
│                       └── board-actions.ts  # Status update + comment actions
├── seed_criteria.sql                   # 103 PNTP criteria INSERT statements
├── generate_seed.js                    # Script to generate seed SQL from JSON
└── pntp_2025_criteria_seed.json        # Source criteria data (in parent dir)
```

**Additional files (not in tree above):**
- `src/app/dashboard/dashboard-client.tsx` — Dashboard client component (Recharts)
- `src/components/charts/dashboard-charts.tsx` — 6 chart components (BarChart, PieChart, AreaChart, RadarChart, etc.)

---

## 🗄️ Database Schema (21 tables)

### Identity & Access
- **profiles** — `id (FK→auth.users)`, `full_name`, `role` (super_admin|analyst|municipal_manager), `avatar_url`
- **municipality_members** — links users to municipalities with roles

### Core Data
- **municipalities** — `name`, `entity_type` (executive|legislative), `state_code`, `ibge_code`, `portal_url`, `population`, `current_score`, `current_seal`
- **pntp_criteria** — 103 rows, `code`, `description`, `classification`, `dimension`, `criterion_weight`, `dimension_weight`, `applies_to`, `requires_pdf`, `verification_items` (JSONB), **+ NEW:** `cartilha_page`, `cartilha_section`, `video_tutorial_url`, `fix_instruction`, `is_screenshottable`, `screenshot_selector`, `screenshot_target`
- **url_dictionaries** — maps URLs to criteria per municipality

### Analysis Engine
- **analyses** — `municipality_id`, `status`, `progress` (JSONB), `final_score`, `seal_earned`, `engine_version`
- **analysis_criteria_results** — per-criterion results with `availability/recency/historical_series/downloadable_format/search_filter` scores
- **analysis_verification_scores** — granular verification item scores
- **analysis_screenshots** ✅ NEW — screenshot evidence per criterion per analysis (`screenshot_url`, `annotation_type`, `annotation_data`, `page_url`)

### Kanban Board (Trello-style) ✅ NEW
- **criteria_fix_cards** — per-criterion fix tracking cards (`status`: pending|in_progress|fixed|verified, `assigned_to`, `notes`)
- **card_comments** — threaded comments on cards with attachments (image/document/video/audio)
- **card_activity** — activity log for board actions

### Communication
- **messages** — chat between Assesi team and municipal managers **+ NEW:** `attachment_url`, `attachment_type`, `attachment_name`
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

### Week 3 — URL Dictionary + Feature Schema + Dashboard + Kanban ✅
- [x] URL Dictionary UI (accordion by dimension, inline editing, progress bar)
- [x] Server actions for save/delete URL mappings
- [x] Database: `analysis_screenshots` table (screenshot evidence)
- [x] Database: `criteria_fix_cards` table (Kanban board)
- [x] Database: `card_comments` table (threaded comments)
- [x] Database: `card_activity` table (activity log)
- [x] Database: `messages` enhanced with attachments
- [x] Remediation columns on `pntp_criteria`
- [x] 20 criteria flagged as screenshottable with CSS selectors
- [x] Dashboard redesigned with Recharts (stat cards, seal pie, criteria bar, analyses list)
- [x] Kanban Board UI (drag-and-drop, card modal, comments, status actions)
- [x] Municipality detail page: 3 action cards (URLs, Board, Análise)

---

## ❌ What's Pending

### MVP Phase 1 (remaining)
- [ ] **Analysis Engine** — Playwright scraping + scoring + AI for PDFs
- [ ] **Screenshot Capture** — annotated screenshots on failed criteria (toggle, off by default)
- [ ] **Report Generation** — PDF/Excel export via @react-pdf/renderer + ExcelJS
- [ ] **Report Viewing** — in-app report viewer

### Phase 2 — Dashboards + Collaboration
- [ ] **Full Dashboard Redesign** — Recharts-powered, role-based (Assesi staff vs municipal manager)
- [ ] **Kanban Board UI** — Trello-style criteria fix tracking (Pendente → Em Correção → Corrigido → Verificado)
- [ ] **Communication Hub** — messages + attachments + audio + criteria-linked
- [ ] **Analysis Request Flow** — manager requests → staff triggers → report sent
- [ ] **Before/After Progress** — Score timeline, dimension radar, seal progress charts
- [ ] Notifications system

### Phase 3 — AI + Videos + Advanced
- [ ] Claude Vision annotations for complex criteria
- [ ] YouTube tutorial integration (video_tutorial_url on pntp_criteria)
- [ ] Text-based fix instructions per criterion
- [ ] Cloud screenshot storage option
- [ ] Cost dashboard (API spend tracking)
- [ ] Scheduling (periodic re-analysis)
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

### Task 1: Analysis Engine (Worker)
Build the standalone analysis worker (Railway):
- Playwright browser pool for scraping portal pages
- Check each mapped URL for content availability
- Score based on verification_items weights
- Calculate final_score and seal_earned
- Store results in `analysis_criteria_results` and `analysis_verification_scores`
- Real-time progress via Supabase Realtime updates to `analyses.progress`
- Optional: screenshot capture on failed screenshottable criteria (toggle off by default)
- Rule-based annotation using `screenshot_selector` from `pntp_criteria`

### Task 2: Dashboard Redesign (Recharts)
Redesign `/dashboard/page.tsx` with Recharts-powered data viz:
- Role-based rendering (Assesi staff vs municipal manager)
- Inspired by `designInspo/Dashboard_inspo.webp` (dark, colorful pill charts, timelines)
- Cards: Score por Dimensão (BarChart), Timeline de Análises, Distribuição de Selos (PieChart), Critérios Mais Reprovados
- Municipal manager view: RadarChart, Score Timeline (LineChart), criteria fix status

### Task 3: Kanban Board UI
Build `/dashboard/municipalities/[id]/board`:
- 4 columns: Pendente → Em Correção → Corrigido → Verificado
- Cards auto-created from failed analysis criteria
- Drag-and-drop between columns
- Card detail: evidence screenshot, comments thread, attachments, tutorial links
- Activity log per card
- Supabase Realtime for live updates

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

## 🏗️ Kanban Collaboration Board (Planned)

### Columns
- ❌ **Pendente** — failed criteria from analysis
- 🔧 **Em Correção** — manager working on fix
- ✅ **Corrigido** — manager claims fixed
- ✔️ **Verificado** — Assesi staff confirms fix

### Card Features
- Criterion code + description + classification badge
- Screenshot evidence thumbnail
- Comments thread (text, attachments, audio)
- YouTube tutorial link (placeholder until videos are made)
- Activity log
- Drag-and-drop between columns

---

## Maintenance Log
| Date | Change |
|------|--------|
| 2026-03-09 | Initial constitution created |
| 2026-03-09 | Brand Design System added |
| 2026-03-09 | Full project state documented for session continuity |
| 2026-03-09 | URL Dictionary UI implemented |
| 2026-03-09 | 6 new DB tables/columns added (screenshots, Kanban, remediation) |
| 2026-03-09 | Visual Screenshot Analysis + Kanban Board features planned |
| 2026-03-09 | Dashboard redesigned with Recharts (6 chart components) |
| 2026-03-09 | Kanban Board UI implemented (drag-and-drop, card modal) |
in @