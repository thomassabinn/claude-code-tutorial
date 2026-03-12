# Requirements: Assesi PNTP

**Defined:** 2026-03-12
**Core Value:** A analise automatizada deve ser tao precisa quanto um avaliador humano do TCE/Atricon

## v1.1 Requirements

Requirements for milestone v1.1 -- Engine Accuracy v3.1. Each maps to roadmap phases.

### Scraping

- [x] **SCRP-01**: Firecrawl como scraper unico com typed StructuredPageData (substituir non-enumerable properties)
- [x] **SCRP-02**: Remover Apify + Playwright + Chromium do projeto (~15MB de dependencias)
- [x] **SCRP-03**: Firecrawl com waitFor dinamico e actions para sites JS-heavy (SCPIWEB)
- [x] **SCRP-04**: Geolocalizacao BR no Firecrawl para acesso a portais municipais
- [x] **SCRP-05**: Split-fetch: batch para URLs normais, individual com actions para JS-heavy

### Analise IA

- [x] **AIVF-01**: Expandir orientacao_verificacao de 1500 para 3000+ chars no prompt da IA
- [x] **AIVF-02**: Remover cap de 100k tokens -- IA roda em todos os criterios sem fallback pra regex
- [x] **AIVF-03**: Auto-pass incondicional para gravacao_de_relatorio e downloadable_format (sem verificacao)
- [x] **AIVF-04**: Pareceres personalizados por criterio (IA gera texto especifico ao problema, nao template generico)

### Revisao Pos-Analise

- [ ] **REVW-01**: Interface de revisao onde admin/funcionario Assesi edita resultados apos analise da IA
- [ ] **REVW-02**: Edicao de URLs mapeadas por criterio na interface de revisao
- [ ] **REVW-03**: Checkbox para marcar/desmarcar conformidade de cada criterio manualmente
- [ ] **REVW-04**: Selecao e agrupamento de topicos/dimensoes na revisao (inspirado no Avalia Atricon)

### Tutoriais

- [ ] **TUTR-01**: Admin/funcionario Assesi cadastra links de video YouTube por tipo de pendencia
- [ ] **TUTR-02**: Gestor municipal ve link do tutorial relevante ao visualizar cada pendencia

### Chatbot Assesinho

- [ ] **CHAT-01**: Chatbot RAG com conhecimento da cartilha PNTP 2025 (JSON completo)
- [ ] **CHAT-02**: Assesinho conhece funcionalidades do sistema Assesi e guia o gestor a resolver pendencias
- [ ] **CHAT-03**: Custo baixo de tokens (Claude Haiku + busca por trechos relevantes, nao contexto inteiro)
- [ ] **CHAT-04**: Admin pode alimentar base de conhecimento do Assesinho com novos conteudos

### Screenshots

- [ ] **SCRN-01**: Preparar arquitetura: campo screenshot_url na tabela de resultados (sem implementar captura)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Screenshots Avancados

- **SCRN-02**: Captura automatica de screenshots durante analise com retangulo vermelho nas pendencias
- **SCRN-03**: Screenshots salvos no Supabase Storage e embutidos nos relatorios PDF

### Relatorios Avancados

- **REPT-01**: Comparativo entre analises (evolucao temporal do municipio)
- **REPT-02**: Relatorio consolidado multi-municipio para o TCE

### Assesinho Avancado

- **CHAT-05**: Assesinho sugere acoes especificas baseado nos resultados da ultima analise do municipio
- **CHAT-06**: Historico de conversas do gestor com o Assesinho

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile app | Web-first, mobile depois |
| Real-time chat entre gestores | Nao e core -- foco em auditoria |
| Multi-tenant (multiplos TCEs simultaneos) | Foco em um TCE primeiro |
| Treinar modelo de IA customizado | RAG com Haiku e mais barato e preciso para este caso |
| OAuth / login social | Email/password suficiente para v1 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SCRP-01 | Phase 1 | Complete |
| SCRP-02 | Phase 2 | Complete |
| SCRP-03 | Phase 3 | Complete |
| SCRP-04 | Phase 3 | Complete |
| SCRP-05 | Phase 3 | Complete |
| AIVF-01 | Phase 4 | Complete |
| AIVF-02 | Phase 4 | Complete |
| AIVF-03 | Phase 4 | Complete |
| AIVF-04 | Phase 4 | Complete |
| REVW-01 | Phase 5 | Pending |
| REVW-02 | Phase 5 | Pending |
| REVW-03 | Phase 5 | Pending |
| REVW-04 | Phase 5 | Pending |
| TUTR-01 | Phase 6 | Pending |
| TUTR-02 | Phase 6 | Pending |
| CHAT-01 | Phase 6 | Pending |
| CHAT-02 | Phase 6 | Pending |
| CHAT-03 | Phase 6 | Pending |
| CHAT-04 | Phase 6 | Pending |
| SCRN-01 | Phase 5 | Pending |

**Coverage:**
- v1.1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0

---
*Requirements defined: 2026-03-12*
*Last updated: 2026-03-12 after roadmap creation*
