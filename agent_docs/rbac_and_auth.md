# Authentication & RBAC

## Roles

- **super_admin** -- Full platform access, manages all municipalities
- **analyst** -- Runs analyses, views results
- **municipal_manager** -- Manages their municipality's data and fixes

## Auth Flow

1. User registers at `/register` -> Supabase creates `auth.users` row
2. Trigger `on_auth_user_created` auto-creates `profiles` row (SECURITY DEFINER + SET search_path = public)
3. PKCE callback at `/auth/callback` exchanges code for session
4. Middleware at `src/middleware.ts` refreshes session on every request
5. Unauthenticated users redirected to `/login` (except `/`, `/login`, `/register`, `/auth`)

## RLS Policies (Current -- Simplified)

- **profiles:** `auth.uid() = id` (users see own profile only)
- **municipalities / municipality_members / analyses / url_dictionaries / pntp_criteria:** `auth.uid() IS NOT NULL` (any authenticated user)
- **Note:** Super admin access is handled via service role key on server-side, not via RLS policies (to avoid recursion issues)

## Known RLS Issues (Resolved)

1. ~~Infinite recursion on `profiles_select`~~ -- Fixed: removed self-referencing subquery
2. ~~Permission denied for `auth.users`~~ -- Fixed: removed `auth.users` reference from policies
