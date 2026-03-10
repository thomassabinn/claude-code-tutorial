# Design System

## General

- **Dark mode only** — No light theme toggle. Brand identity is dark.
- **UI Framework:** shadcn/ui + Tailwind CSS 4
- **Font:** **Oswald** (condensed bold, Google Fonts), applied in root `layout.tsx`
- **Icons:** Lucide React
- **Charts:** Custom SVG sparklines on dashboard; Recharts on analysis/detail pages

## Backgrounds

| Context | Hex |
|---------|-----|
| Page background | `#0D0D0D` |
| Card surfaces | `#1A1A1A` |
| Sidebar | `#161616` |
| Accent/hover | `#222222` |
| Tooltip | `#2B2B2B` |

## Brand Color Palette (4 colors only)

| Token | Hex | Usage |
|-------|-----|-------|
| `assesi-blue` | `#1A73E8` | Primary, links, Diamante seal, "Conforme" bars |
| `assesi-green` | `#34A853` | Success, compliance, "Parcial" bars |
| `assesi-yellow` | `#FBBC04` | Warnings, Ouro seal, Bronze seal |
| `assesi-red` / `assesi-orange` / `destructive` | `#EA4335` | Errors, "Não Conforme", failures |

> `assesi-orange` and `assesi-red` are the same hex (`#EA4335`).

## Seal Colors

| Selo | Color | Hex |
|------|-------|-----|
| Diamante | Blue | `#1A73E8` |
| Ouro | Yellow | `#FBBC04` |
| Prata | Silver | `#C0C0C0` |
| Bronze | Yellow | `#FBBC04` |
| Nenhum | Gray | `#555555` |

## CSS Utilities

- `.text-gradient-assesi` — Yellow->Red->Blue gradient text
- `.bg-gradient-assesi` — Blue->Green gradient
- `.glow-green`, `.glow-blue`, `.glow-yellow` — box shadow glow effects (derived from brand palette)
- `.bg-card-hover` — hover state for cards

## UI Conventions

- Card borders: `border-white/[0.03]` to `border-white/[0.08]`
- Card radius: `rounded-2xl` or `rounded-3xl`
- Labels: `uppercase tracking-wider`
- Logo: `public/logo-w.png` (white on transparent) displayed in sidebar
- Sidebar: 68px wide with icon-only navigation
- Muted text: `#8E8E8E`
