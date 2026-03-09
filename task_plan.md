# 📋 Task Plan — PNTP 2025 Transparency Evaluator (Assesi Brasil)

## Phase 0: Initialization ✅
- [x] Explore workspace and understand seed data
- [x] Create project memory files (`task_plan.md`, `findings.md`, `progress.md`, `claude.md`)
- [x] Ask Discovery Questions
- [x] Receive comprehensive answers with full project requirements

## Phase 1: Blueprint — Step 0: Stack Recommendation ✅
- [x] Research technologies (Next.js 15, Supabase, PGMQ, Playwright, PDF generation)
- [x] Write stack recommendation document
- [x] **User approved** stack recommendation

## Phase 1: Blueprint — Step 1: Analysis Engine Architecture ✅
- [x] Evaluate Options 1 (Full AI), 2 (Hybrid), 3 (URL Dictionary)
- [x] Recommend engine approach with cost estimate
- [x] Design URL dictionary data structure
- [x] Describe change-detection logic
- [x] **User approved** engine architecture
- [x] Firecrawl evaluation completed (not needed for MVP)

## Phase 1: Blueprint — Step 2: Database Schema ✅
- [x] Design full entity mapping (users, roles, municipalities, url_dictionaries, etc.)
- [x] Define RLS policies per table
- [x] **User approved** database schema

## Phase 1: Blueprint — Steps 3-7: Remaining Planning ✅
- [x] Step 3: Phased Roadmap (MVP, Phase 2, Phase 3)
- [x] Step 4: Analysis Engine Detailed Design
- [x] Step 5: RBAC & Auth Design
- [x] Step 6: Cost Model & Pricing
- [x] Step 7: Environment Setup (.env.example)

## Phase 1: Blueprint — Step 8: Clarifying Questions ✅
- [x] All questions answered — proceeding to implementation

---

## Phase 2: Implementation — Week 1 (Projeto Base + Auth + DB) ✅
- [x] Discover Supabase project via MCP
- [x] Scaffold Next.js 15 project with TypeScript + Tailwind
- [x] Install dependencies (supabase-js, ssr, recharts, react-pdf, exceljs)
- [x] Apply database migrations (15 tables + RLS + triggers + Realtime)
- [x] Seed PNTP criteria data (103 criteria verified)
- [x] Create .env.local with Supabase credentials
- [x] Create Supabase client/server/middleware utilities
- [x] Setup Auth flow (login / register / dashboard)
- [x] Fix profiles trigger permissions

## Phase 2: Implementation — Week 2 (CRUD Municípios + Dicionário)
- [/] Municipalities CRUD (list, create, edit, detail)
- [ ] Logout action
- [ ] URL Dictionary UI

## Phase 2: Link (Connectivity)
- [ ] Verify API connections
- [ ] Build handshake scripts

## Phase 3: Architect (3-Layer Build)
- [ ] Architecture SOPs
- [ ] Navigation layer
- [ ] Tools layer

## Phase 4: Stylize (UI & Refinement)
- [ ] Dashboard UI
- [ ] Report templates
- [ ] User feedback cycle

## Phase 5: Trigger (Deployment)
- [ ] Cloud deployment
- [ ] Automation triggers
- [ ] Final documentation
