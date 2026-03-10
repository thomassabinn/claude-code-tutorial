# src/app/ -- Next.js App Router

## Route Structure

- `layout.tsx` -- Root layout with Inter font and global providers
- `page.tsx` -- Landing/home page (public)
- `globals.css` -- Tailwind config + Assesi brand color tokens + CSS utilities
- `actions.ts` -- Server actions

## Auth Routes

- `login/` -- Login page
- `register/` -- Registration page
- `auth/callback/` -- PKCE callback, exchanges code for Supabase session

## API Routes (`api/`)

- `api/analysis/start/` -- POST: creates analysis record, returns ID
- `api/analysis/run/[id]/` -- POST: executes engine (fire-and-forget)
- `api/analysis/status/[id]/` -- GET: polling endpoint for progress

## Dashboard (`dashboard/`)

- `dashboard/page.tsx` -- Main dashboard with Recharts stat widgets
- `dashboard/municipalities/` -- Municipalities list
- `dashboard/municipalities/[id]/page.tsx` -- Municipality detail: stats, portal info, action cards
- `dashboard/municipalities/[id]/analysis-progress.tsx` -- Real-time analysis status panel
- `dashboard/municipalities/[id]/urls/` -- URL Dictionary (map portal links to criteria)
- `dashboard/municipalities/[id]/board/` -- Kanban Board (track criteria fixes)

## Conventions

- Auth-protected routes are guarded by `src/middleware.ts` (redirects to `/login`)
- Public routes: `/`, `/login`, `/register`, `/auth/*`
- All user-facing text in pt-BR
