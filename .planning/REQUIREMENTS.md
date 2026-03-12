# Requirements: Assesi PNTP

**Defined:** 2026-03-12
**Core Value:** A análise automatizada deve ser tão precisa quanto um avaliador humano do TCE/Atricon

## v1.1 Requirements

Requirements for milestone v1.1 — Engine Accuracy v3.1. Each maps to roadmap phases.

### Scraping

- [ ] **SCRP-01**: Firecrawl como scraper único com typed StructuredPageData (substituir non-enumerable properties)
- [ ] **SCRP-02**: Remover Apify + Playwright + Chromium do projeto (~15MB de dependências)
- [ ] **SCRP-03**: Firecrawl com waitFor dinâmico e actions para sites JS-heavy (SCPIWEB)
- [ ] **SCRP-04**: Geolocalização BR no Firecrawl para acesso a portais municipais
- [ ] **SCRP-05**: Split-fetch: batch para URLs normais, individual com actions para JS-heavy

### Análise IA

- [ ] **AIVF-01**: Expandir orientacao_verificacao de 1500 para 3000+ chars no prompt da IA
- [ ] **AIVF-02**: Remover cap de 100k tokens — IA roda em todos os critérios sem fallback pra regex
- [ ] **AIVF-03**: Auto-pass incondicional para gravacao_de_relatorio e downloadable_format (sem verificação)
- [ ] **AIVF-04**: Pareceres personalizados por critério (IA gera texto específico ao problema, não template genérico)

### Revisão Pós-Análise

- [ ] **REVW-01**: Interface de revisão onde admin/funcionário Assesi edita resultados após análise da IA
- [ ] **REVW-02**: Edição de URLs mapeadas por critério na interface de revisão
- [ ] **REVW-03**: Checkbox para marcar/desmarcar conformidade de cada critério manualmente
- [ ] **REVW-04**: Seleção e agrupamento de tópicos/dimensões na revisão (inspirado no Avalia Atricon)

### Tutoriais

- [ ] **TUTR-01**: Admin/funcionário Assesi cadastra links de vídeo YouTube por tipo de pendência
- [ ] **TUTR-02**: Gestor municipal vê link do tutorial relevante ao visualizar cada pendência

### Chatbot Assesinho

- [ ] **CHAT-01**: Chatbot RAG com conhecimento da cartilha PNTP 2025 (JSON completo)
- [ ] **CHAT-02**: Assesinho conhece funcionalidades do sistema Assesi e guia o gestor a resolver pendências
- [ ] **CHAT-03**: Custo baixo de tokens (Claude Haiku + busca por trechos relevantes, não contexto inteiro)
- [ ] **CHAT-04**: Admin pode alimentar base de conhecimento do Assesinho com novos conteúdos

### Screenshots

- [ ] **SCRN-01**: Preparar arquitetura: campo screenshot_url na tabela de resultados (sem implementar captura)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Screenshots Avançados

- **SCRN-02**: Captura automática de screenshots durante análise com retângulo vermelho nas pendências
- **SCRN-03**: Screenshots salvos no Supabase Storage e embutidos nos relatórios PDF

### Relatórios Avançados

- **REPT-01**: Comparativo entre análises (evolução temporal do município)
- **REPT-02**: Relatório consolidado multi-município para o TCE

### Assesinho Avançado

- **CHAT-05**: Assesinho sugere ações específicas baseado nos resultados da última análise do município
- **CHAT-06**: Histórico de conversas do gestor com o Assesinho

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile app | Web-first, mobile depois |
| Real-time chat entre gestores | Não é core — foco em auditoria |
| Multi-tenant (múltiplos TCEs simultâneos) | Foco em um TCE primeiro |
| Treinar modelo de IA customizado | RAG com Haiku é mais barato e preciso para este caso |
| OAuth / login social | Email/password suficiente para v1 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SCRP-01 | — | Pending |
| SCRP-02 | — | Pending |
| SCRP-03 | — | Pending |
| SCRP-04 | — | Pending |
| SCRP-05 | — | Pending |
| AIVF-01 | — | Pending |
| AIVF-02 | — | Pending |
| AIVF-03 | — | Pending |
| AIVF-04 | — | Pending |
| REVW-01 | — | Pending |
| REVW-02 | — | Pending |
| REVW-03 | — | Pending |
| REVW-04 | — | Pending |
| TUTR-01 | — | Pending |
| TUTR-02 | — | Pending |
| CHAT-01 | — | Pending |
| CHAT-02 | — | Pending |
| CHAT-03 | — | Pending |
| CHAT-04 | — | Pending |
| SCRN-01 | — | Pending |

**Coverage:**
- v1.1 requirements: 20 total
- Mapped to phases: 0
- Unmapped: 20 ⚠️

---
*Requirements defined: 2026-03-12*
*Last updated: 2026-03-12 after initial definition*
