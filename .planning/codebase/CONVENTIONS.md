# Coding Conventions

**Analysis Date:** 2026-03-12

## Naming Patterns

**Files:**
- React components: `kebab-case.tsx` (e.g., `dashboard-client.tsx`, `analysis-progress.tsx`, `kanban-board-client.tsx`)
- Server actions: `actions.ts` co-located with the page that uses them
- API routes: `route.ts` in Next.js App Router convention (`src/app/api/...`)
- Library modules: `kebab-case.ts` (e.g., `ai-verifier.ts`, `browser-fetcher.ts`, `sort-utils.ts`)
- UI primitives (shadcn): `kebab-case.tsx` in `src/components/ui/` (e.g., `button.tsx`, `card.tsx`)
- Hooks: `use-kebab-case.ts` (e.g., `use-realtime.ts`)
- Test files: `src/lib/analysis/__tests__/module-name.test.ts` (dedicated `__tests__` directory)
- Suffix `-client.tsx` for client components that pair with a server page component

**Functions:**
- Use `camelCase` for all functions: `runAnalysis`, `calculateCriterionScore`, `fetchPageWithFallback`
- Exported functions use descriptive verb-noun: `createClient`, `updateSession`, `saveUrlMapping`
- React components use `PascalCase`: `MunicipalityDetailClient`, `ErrorBoundary`, `AnalysesList`
- Helper/factory functions in tests: `makeResult()`, `makePage()`

**Variables:**
- Use `camelCase` for local variables and parameters: `analysisId`, `totalTokensInput`, `criteriaScope`
- Constants use `UPPER_SNAKE_CASE`: `ENGINE_VERSION`, `DELAY_BETWEEN_FETCHES_MS`, `MAX_AI_TOKENS_PER_ANALYSIS`
- Configuration maps use `UPPER_SNAKE_CASE`: `CRITERION_PATHS`, `DIMENSION_INSTRUCTIONS`, `CRITERION_VERIFICATION_ITEMS`
- Brand color constants use single-letter shorthand: `const C = { green: '#34A853', ... }`

**Types:**
- Use `PascalCase` for interfaces and type aliases: `AnalysisConfig`, `PageFetchResult`, `SealLevel`
- Prefix with purpose, not `I`: `AnalysisConfig` not `IAnalysisConfig`
- Use `type` for unions and simple aliases, `interface` for object shapes
- Export types from dedicated `types.ts` files: `src/lib/analysis/types.ts`

## Code Style

**Formatting:**
- No dedicated Prettier config detected; relies on ESLint + editor defaults
- Single quotes for strings in `.ts`/`.tsx` files (predominant)
- Double quotes in some files (e.g., `layout.tsx`, `components.json`) -- mixed but single-quote preferred
- Semicolons: inconsistent -- some files use them (shadcn components), some omit (analysis engine). Prefer omitting in new code to match the majority of hand-written files.
- Trailing commas in multiline constructs

**Linting:**
- ESLint 9 with flat config: `eslint.config.mjs`
- Extends `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`
- No custom rules beyond Next.js defaults
- Run with: `npm run lint`

**TypeScript:**
- Strict mode enabled (`"strict": true` in `tsconfig.json`)
- Target: ES2017, Module: ESNext, Module Resolution: bundler
- Non-null assertions used for env vars: `process.env.NEXT_PUBLIC_SUPABASE_URL!`
- Path alias `@/*` maps to `./src/*`

## Import Organization

**Order:**
1. Node.js built-ins (`fs`, `path`, `crypto`)
2. External packages (`next`, `react`, `@supabase/...`, `lucide-react`)
3. Internal aliases (`@/lib/...`, `@/components/...`, `@/hooks/...`)
4. Relative imports (`./types`, `../scorer`)
5. Type-only imports use `import type { ... }` syntax

**Path Aliases:**
- `@/*` maps to `src/*` -- use for all cross-directory imports
- Relative imports (`./`, `../`) only within the same module directory (e.g., within `src/lib/analysis/`)

**Example (from `src/lib/analysis/engine.ts`):**
```typescript
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AnalysisConfig, ... } from './types'
import { fetchPageWithFallback, ... } from './scraper'
import { needsBrowserFetch } from './browser-fetcher'
import { createNotification } from '@/lib/notifications'
```

## Error Handling

**API Routes:**
- Wrap entire handler in try/catch
- Return structured JSON errors with appropriate HTTP status codes
- Use Zod for request body validation with `.safeParse()`
- Log errors with `console.error('[API] ...')` prefix
- User-facing error messages in pt-BR: `'Nao autorizado'`, `'Erro interno'`

```typescript
// Pattern from src/app/api/analysis/start/route.ts
export async function POST(req: NextRequest) {
  try {
    const parsed = StartAnalysisSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados invalidos', details: parsed.error.issues.map(i => i.message) }, { status: 400 })
    }
    // ... logic ...
  } catch (err) {
    console.error('[API] Unexpected error:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
```

**Server Actions (`'use server'`):**
- Return `{ error: string }` on failure, `{ id: string }` (or similar) on success
- Auth check at top: `if (!user) return { error: 'Nao autenticado' }`
- Manual validation (no Zod in server actions currently)

**Engine/Library Code:**
- Use `throw new Error(...)` for fatal errors
- Use `console.error('[Module] ...')` + continue for non-fatal errors
- Supabase errors checked with `if (error) console.error(...)` pattern
- Engine wraps entire pipeline in try/catch and updates analysis status to `'failed'` on error

**Client Components:**
- `ErrorBoundary` class component at `src/components/error-boundary.tsx` for React error boundaries
- Toast notifications via `sonner` for user-facing errors

## Logging

**Framework:** `console.log` / `console.error` / `console.warn` (primary), plus structured logger at `src/lib/logger.ts`

**Patterns:**
- Module-prefixed console logs: `[Engine v3.0.0]`, `[AI-Verifier]`, `[Crawler]`, `[API]`, `[Apify]`, `[Notifications]`
- Structured logger (`src/lib/logger.ts`) provides JSON output in production, human-readable in dev
- Correlation IDs per analysis run for tracing
- Debug logs include raw DB values: `[DEBUG] DB raw: overall_score=...`

**When to log:**
- Always log analysis pipeline steps (start, progress, completion, errors)
- Always log API route errors
- Log Supabase query errors inline
- Do NOT log sensitive data (tokens, user passwords)

## Comments

**When to Comment:**
- File-level block comments with `=====` dividers describe module purpose:
```typescript
// ============================================
// Analysis Engine — Main Orchestrator
// ============================================
// Coordinates the full analysis pipeline:
// 1. Load criteria + URL dictionary
// 2. Group URLs and fetch pages (with caching)
// ...
```
- Section headers with `──` em-dash dividers within modules:
```typescript
// ── Main Entry Point ─────────────────────────────────
// ── Per-Criterion Scoring ────────────────────────────
```
- Inline comments for non-obvious logic, especially scoring formulas and business rules
- No JSDoc/TSDoc usage -- rely on TypeScript types for documentation

## Function Design

**Size:** Functions range from small utilities (5-10 lines) to large orchestrators (200+ lines for `runAnalysis`). Prefer extracting helpers but the main engine function is intentionally monolithic for pipeline clarity.

**Parameters:**
- Use typed interfaces for complex parameter objects: `AnalysisConfig`, `CreateNotificationParams`
- Supabase client passed as first parameter to functions that need DB access
- Use default parameter values in Zod schemas for API validation

**Return Values:**
- Functions return typed results, never `any`
- Async functions return `Promise<T>` with explicit types
- Server actions return `{ error: string } | { id: string }` pattern
- Score functions return `number` (0-1 for criteria, 0-100 for dimensions)

## Module Design

**Exports:**
- Named exports exclusively -- no default exports except React page components
- Export types separately with `export type` or `export interface`
- Co-locate related exports: `export { Button, buttonVariants }` from component files

**Barrel Files:**
- No barrel files (`index.ts`) used -- import directly from specific modules
- This is intentional for tree-shaking and clarity

**Component Pattern (shadcn):**
- UI primitives use function declarations (not arrow functions): `function Button({ ... }) { ... }`
- Props extend native HTML element props: `React.ComponentProps<"div">`
- Use `cn()` utility from `@/lib/utils` for className merging
- Use `data-slot` attributes for styling hooks
- Variant-based styling with `class-variance-authority` (CVA)

**Server/Client Split:**
- Server Components (default) for pages: `src/app/dashboard/.../page.tsx`
- Client Components marked with `'use client'` directive, suffixed with `-client.tsx`
- Server Actions marked with `'use server'` in `actions.ts` files
- Data fetching in server components, passed as props to client components

## Language

**All UI text is in pt-BR (Brazilian Portuguese).** Error messages, labels, descriptions, and user-facing content must be in Portuguese. Code identifiers (variable names, function names) remain in English.

---

*Convention analysis: 2026-03-12*
