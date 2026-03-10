# Project Structure & Implemented Features

## File Tree

```
assesi-pntp/
├── public/
│   ├── logo-w.png                   # Assesi white logo (navbar)
│   └── favicon.ico
├── .env.local                       # Supabase URL/keys + Anthropic API key
├── pntp_2025_criteria_seed.json     # 103 PNTP criteria source data
└── src/
    ├── middleware.ts                 # Auth session refresh + route protection
    ├── hooks/
    │   └── use-realtime.ts          # Generic Supabase Realtime subscription hook
    ├── lib/
    │   ├── utils.ts                 # shadcn cn() utility
    │   ├── notifications.ts         # createNotification(), notifyMunicipalityMembers()
    │   ├── supabase/
    │   │   ├── client.ts            # Browser-side (anon key)
    │   │   ├── server.ts            # Server components/actions (anon key + cookies)
    │   │   ├── middleware.ts        # Supabase middleware helper
    │   │   └── admin.ts             # Service role (bypasses RLS for engine)
    │   ├── analysis/
    │   │   ├── types.ts             # TS interfaces for analysis pipeline
    │   │   ├── scraper.ts           # fetchPage() with retry + adaptive timeout, 5 verification checkers
    │   │   ├── crawler.ts           # crawlPortal(), suggestMappings(), generateFallbackUrls()
    │   │   ├── ai-analyzer.ts       # analyzeWithAI() -- Claude Haiku for requires_pdf criteria
    │   │   ├── scorer.ts            # Score calculation: criterion -> dimension -> overall -> seal
    │   │   └── engine.ts            # runAnalysis() orchestrator v1.1
    │   └── reports/
    │       └── pdf-report.tsx       # @react-pdf/renderer formal compliance report
    ├── components/
    │   ├── ui/                      # shadcn: button, card, input, label, separator
    │   ├── notifications/
    │   │   └── notification-bell.tsx # Realtime notification dropdown with unread badge
    │   └── charts/
    │       └── dashboard-charts.tsx  # Recharts: stat widgets, score gauge, dimension bars, radar
    └── app/
        ├── layout.tsx               # Root layout (Oswald font)
        ├── page.tsx                 # Landing page (public)
        ├── globals.css              # Tailwind CSS 4 + Assesi brand tokens + glow utilities
        ├── actions.ts               # Server actions: CRUD municipalities, deleteAnalysis, signOut
        ├── login/page.tsx
        ├── register/page.tsx
        ├── auth/callback/route.ts   # PKCE callback
        ├── api/analysis/
        │   ├── start/route.ts       # POST: create analysis + auto-cleanup failed ones
        │   ├── run/[id]/route.ts    # POST: execute engine (maxDuration=300s, fire-and-forget)
        │   ├── status/[id]/route.ts # GET: poll progress
        │   ├── cancel/[id]/route.ts # POST: cancel running analysis
        │   ├── crawl-urls/route.ts  # POST: auto-crawl portal links + suggest URL mappings
        │   └── export/
        │       ├── pdf/[id]/route.ts    # GET: PDF report generation
        │       └── excel/[id]/route.ts  # GET: Excel export with color-coded sheets
        └── dashboard/
            ├── layout.tsx                # Sidebar (68px) + top nav + NotificationBell + user profile
            ├── page.tsx                  # Server: fetches stats, top munis, score history, fix cards
            ├── dashboard-client.tsx      # 6-widget grid
            ├── nav-client.tsx            # SidebarNav (5 icon links) + TopNavPills (3 pill tabs)
            ├── analyses/
            │   ├── page.tsx
            │   └── analyses-client.tsx   # "Nova Análise" button, live polling, search, filters
            └── municipalities/
                ├── page.tsx
                ├── new/page.tsx
                └── [id]/
                    ├── page.tsx
                    ├── municipality-detail-client.tsx
                    ├── analyses-list.tsx
                    ├── analysis-progress.tsx     # Real-time progress panel: config -> start -> poll -> results
                    ├── delete-button.tsx
                    ├── edit/
                    ├── urls/
                    │   ├── page.tsx
                    │   ├── url-dictionary-client.tsx  # Auto-crawl + manual mapping + review flow
                    │   └── actions.ts
                    ├── board/
                    │   ├── page.tsx
                    │   ├── kanban-board-client.tsx    # Drag-and-drop kanban
                    │   └── board-actions.ts
                    ├── messages/
                    │   ├── page.tsx
                    │   ├── messages-client.tsx        # Chat UI with Realtime + optimistic updates
                    │   └── actions.ts
                    └── analysis/[analysisId]/
                        ├── page.tsx
                        └── analysis-results-client.tsx  # Radar chart, criteria table, evidence drawer
```

## Implemented Features

### Dashboard
- **6-widget grid**: MUNICÍPIOS (col-3), ANÁLISES (col-3), TOP MUNICÍPIOS (col-6, row-span-2), PROGRESSO (col-6), VISÃO GERAL (col-6), ATIVIDADE RECENTE (col-6)
- Left sidebar (68px): Logo, Dashboard/Municípios/Análises/Kanban/Config icons
- Top nav: Painel/Monitoramento/Relatórios pills, search, user profile + notification bell + sign out
- Custom SVG charts (sparklines, dot matrix, Catmull-Rom spline progress) — no Recharts on main dashboard

### Notification System
- `NotificationBell` in header with Realtime subscription, unread badge (9+ cap)
- Up to 15 unread; mark single/all as read; click-to-navigate via `notification.link`
- Types: analysis_completed (green), analysis_failed (red), card_status_changed (blue), new_message (yellow)
- `useRealtimeSubscription` hook in `hooks/use-realtime.ts` — generic, reusable

### Messaging System
- Thread-based per municipality at `/dashboard/municipalities/[id]/messages`
- Realtime subscription, optimistic UI, auto-scroll, expandable textarea
- Notification broadcast to municipality members (excludes sender)

### URL Dictionary
- Manual + auto-crawl URL mapping per criterion per municipality
- Auto-crawl scrapes portal HTML, extracts links, matches to criteria with confidence levels (alta/media/baixa)
- Review flow: accept/reject suggestions, batch save

### Analysis Results View
- Radar chart, dimension score bars, filterable criteria table by status/classification
- Evidence drawer with verification scores breakdown
- PDF export (@react-pdf/renderer), Excel export (ExcelJS, color-coded sheets)

### Kanban Board
- Drag-and-drop: Pendente -> Em Andamento -> Corrigido -> Verificado
- Card modal with criterion details, evidence, comments
- Auto-created from analysis results for failed/partial/not-found criteria

## Key Architectural Decisions

1. **Dark mode only** — brand identity, no light theme toggle
2. **Oswald font** — condensed bold typeface matching reference design
3. **Custom SVG charts on dashboard** — no Recharts on main dashboard; Recharts on detail/analysis pages
4. **In-process analysis engine** — runs in Next.js API route (maxDuration=300s), no separate worker (Phase 1)
5. **Two-step analysis flow** — `/start` creates record fast, `/run/[id]` fire-and-forget, client polls `/status/[id]`
6. **Lightweight scraping** — `fetch` + HTML regex, no Playwright (Phase 1)
7. **AI only when needed** — Claude Haiku only for `requires_pdf` criteria or ambiguous results
8. **Service role for background writes** — admin client bypasses RLS for engine DB operations
9. **Supabase Realtime** — notifications, messages, analysis progress, kanban cards
10. **500ms rate limiting** — delay between URL fetches to avoid overwhelming portals
11. **30-day recency rule** — scraper marks data as outdated if >30 days old (PNTP compliance)
12. **Page caching** — fetched HTML stored in `cached_pages` for re-analysis
