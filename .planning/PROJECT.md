# Assesi PNTP

## What This Is

Assesi Brasil é um SaaS web que audita portais de transparência municipais brasileiros contra os critérios do PNTP 2025 (Programa Nacional de Transparência Pública, Atricon). O sistema faz scraping dos portais, verifica cada critério via IA, gera scores/selos e produz relatórios de conformidade. Voltado para Tribunais de Contas, gestores municipais e equipe interna Assesi.

## Core Value

A análise automatizada deve ser tão precisa quanto um avaliador humano do TCE/Atricon — cada critério verificado rigorosamente conforme a Cartilha PNTP 2025.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

- ✓ Dashboard com listagem de municípios, análises, kanban de correções — v1.0
- ✓ Engine v3.0 — pipeline completo: crawl → fetch → AI verify → score → DB — v1.0
- ✓ Firecrawl + Apify + HTTP cascade fetcher — v1.0
- ✓ AI Verifier "Prompt Matador" com instruções por dimensão — v1.0
- ✓ Scorer PNTP com pesos padrão (disp 30%, atual 30%, série 20%, grav 10%, filtro 10%) — v1.0
- ✓ Exportação PDF + Excel dos relatórios — v1.0
- ✓ Cartilha PNTP 2025 completa integrada (176 critérios, 26 dimensões) — v1.0
- ✓ Auth Supabase PKCE + RLS — v1.0
- ✓ Kanban de correções por município — v1.0

### Active

<!-- Current scope: Engine Accuracy v3.1 -->

- [ ] Firecrawl como scraper único (remover Apify) — configuração otimizada para JS/SCPIWEB
- [ ] Análise IA nível TCE/Atricon seguindo cartilha PNTP 2025
- [ ] Pareceres personalizados por critério/problema específico
- [ ] Arquitetura preparada para screenshots com marcação de pendências
- [ ] Melhoria progressiva via feedback do usuário

### Out of Scope

- Mobile app — web-first, mobile depois
- Real-time chat — não é core do produto
- Multi-tenant (múltiplos TCEs) — foco em um TCE primeiro
- Screenshot com retângulo vermelho — preparar arquitetura agora, implementar no próximo milestone

## Context

- **Stack:** Next.js 16 + Supabase + Claude Haiku + Firecrawl + Tailwind/shadcn
- **Cartilha:** `cartilha_pntp_2025_completa.json` — 176 critérios, 26 dimensões, orientações de verificação, base legal
- **Eval baseline (v3.0):** Alto Alegre 57%, Bacuri 57.3%, Godofredo 41.7% — abaixo do target
- **5 root causes:** SCPIWEB fetch fail, auto-pass inflation, regex permissivo, regex restritivo, social media fetch
- **Firecrawl API key:** configurada, suporta `waitFor`, `actions`, screenshots, markdown nativo
- **SCPIWEB:** sites JS-heavy que precisam de wait time > 3s para renderizar

## Constraints

- **Scraper:** Firecrawl cloud (remover dependência Apify)
- **AI Model:** Claude Haiku (`claude-haiku-4-5-20251001`), temperature=0
- **Timeout:** Vercel maxDuration=300s (5 min) — análise completa deve caber
- **Cartilha:** `cartilha_pntp_2025_completa.json` é fonte autoritativa dos critérios
- **Idioma:** pt-BR em toda UI e relatórios

## Current Milestone: v1.1 Engine Accuracy v3.1

**Goal:** Tornar a análise automatizada tão precisa quanto um avaliador humano do TCE, usando Firecrawl como scraper único e seguindo a cartilha PNTP 2025 rigorosamente.

**Target features:**
- Firecrawl 100% configurado (JS rendering, SCPIWEB, wait times)
- Remoção completa do Apify
- Análise IA criteriosa seguindo cartilha
- Pareceres personalizados nos relatórios
- Arquitetura pronta para screenshots futuros

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Firecrawl como scraper único | Mais simples, markdown nativo, screenshots built-in, pricing previsível | — Pending |
| Remover Apify | Simplificar cascade, reduzir dependências, Firecrawl cobre os mesmos casos | — Pending |
| Cartilha JSON como fonte autoritativa | 176 critérios completos com orientações de verificação extraídos do PDF oficial | ✓ Good |
| Temperature=0 para IA | Consistência nos resultados entre execuções | ✓ Good |
| Partial credit scoring (não binário) | Mais justo para municípios com compliance parcial | ✓ Good |

---
*Last updated: 2026-03-12 after milestone v1.1 start*
