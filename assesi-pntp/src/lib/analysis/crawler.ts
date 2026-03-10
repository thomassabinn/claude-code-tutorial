// ============================================
// Analysis Engine — Portal Crawler & URL Discovery
// ============================================
// Crawls a transparency portal and extracts links,
// then matches them to PNTP criteria by keyword analysis.
// Used by both the crawl-urls API route and the analysis engine.

import { callClaude } from './ai-analyzer'

const CRAWL_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// ── Section Keywords ─────────────────────────────────
// Maps transparency portal section names to PNTP criteria code prefixes

export const SECTION_KEYWORDS: Record<string, { keywords: string[]; criteriaPatterns: string[] }> = {
  receita: {
    keywords: ['receita', 'arrecadação', 'arrecadacao', 'tributo', 'imposto', 'entrada'],
    criteriaPatterns: ['3.'],
  },
  despesa: {
    keywords: ['despesa', 'gasto', 'empenho', 'liquidação', 'liquidacao', 'pagamento', 'despesas'],
    criteriaPatterns: ['4.'],
  },
  licitacao: {
    keywords: ['licitação', 'licitacao', 'licitacoes', 'licitações', 'pregão', 'pregao', 'edital', 'certame', 'compras'],
    criteriaPatterns: ['8.'],
  },
  contrato: {
    keywords: ['contrato', 'contratos', 'convênio', 'convenio', 'aditivo'],
    criteriaPatterns: ['9.'],
  },
  pessoal: {
    keywords: ['servidor', 'servidores', 'pessoal', 'folha', 'remuneração', 'remuneracao', 'salário', 'salario', 'recursos humanos'],
    criteriaPatterns: ['6.'],
  },
  diaria: {
    keywords: ['diária', 'diaria', 'diárias', 'diarias', 'viagem', 'viagens', 'passagem', 'passagens'],
    criteriaPatterns: ['7.'],
  },
  obra: {
    keywords: ['obra', 'obras', 'construção', 'construcao', 'infraestrutura'],
    criteriaPatterns: ['10.'],
  },
  planejamento: {
    keywords: ['ppa', 'ldo', 'loa', 'planejamento', 'orçamento', 'orcamento', 'orçamentário', 'orcamentario', 'plano plurianual', 'lei orçamentária', 'lei orcamentaria', 'prestação de contas', 'prestacao de contas', 'relatório de gestão', 'relatorio de gestao', 'parecer', 'tribunal de contas', 'tce', 'rgf', 'rreo'],
    criteriaPatterns: ['11.'],
  },
  transferencia: {
    keywords: ['transferência', 'transferencia', 'transferências', 'transferencias', 'convênio recebido', 'convenio recebido', 'repasse'],
    criteriaPatterns: ['5.'],
  },
  institucional: {
    keywords: ['institucional', 'estrutura', 'organograma', 'competência', 'competencia', 'endereço', 'endereco', 'horário', 'horario', 'telefone', 'contato'],
    criteriaPatterns: ['2.'],
  },
  informacao_prioritaria: {
    keywords: ['transparência', 'transparencia', 'acesso à informação', 'acesso a informacao', 'lai', 'faq', 'perguntas frequentes', 'portal'],
    criteriaPatterns: ['1.'],
  },
  sic: {
    keywords: ['sic', 'e-sic', 'esic', 'ouvidoria', 'acesso à informação', 'acesso a informacao', 'pedido de informação', 'pedido de informacao'],
    criteriaPatterns: ['12.'],
  },
  acessibilidade: {
    keywords: ['acessibilidade', 'acessível', 'acessivel', 'libras', 'vlibras', 'alto contraste'],
    criteriaPatterns: ['13.'],
  },
  ouvidoria: {
    keywords: ['ouvidoria', 'carta de serviço', 'carta de servico', 'fale conosco'],
    criteriaPatterns: ['14.'],
  },
  lgpd: {
    keywords: ['lgpd', 'proteção de dados', 'protecao de dados', 'dados pessoais', 'privacidade', 'cookies', 'governo digital'],
    criteriaPatterns: ['15.'],
  },
  legislativo: {
    keywords: ['vereador', 'parlamentar', 'plenário', 'plenario', 'sessão', 'sessao', 'comissão', 'comissao', 'projeto de lei', 'mesa diretora', 'ata', 'votação', 'votacao'],
    criteriaPatterns: ['20.'],
  },
}

// ── Common portal paths by dimension ─────────────────
// Fallback paths to try when crawl doesn't find a match

export const DIMENSION_PATHS: Record<string, string[]> = {
  '1.': ['/transparencia', '/portal-da-transparencia', '/acessoainformacao', '/acesso-a-informacao'],
  '2.': ['/institucional', '/estrutura-organizacional', '/competencias', '/contato', '/normativosproprios'],
  '3.': ['/receita', '/receitas', '/arrecadacao'],
  '4.': ['/despesa', '/despesas', '/empenho', '/empenhos'],
  '5.': ['/convenios', '/convenios_recebidos', '/convenios_realizados', '/transferencias'],
  '6.': ['/servidores', '/pessoal', '/remuneracao', '/folha-de-pagamento', '/concurso', '/processoseletivo'],
  '7.': ['/diarias', '/diariaslista', '/diariasvalor'],
  '8.': ['/licitacoes', '/licitacao', '/pregao', '/dispensaeinexigibilidade', '/pca', '/inidoneas'],
  '9.': ['/contrato', '/contratos', '/fiscaldecontrato'],
  '10.': ['/obra', '/obras'],
  '11.': ['/prestacao-de-contas', '/loa', '/ldo', '/ppa', '/rgf', '/rreo', '/balanco', '/publicacoes'],
  '12.': ['/sic', '/e-sic', '/esic', '/acesso-a-informacao'],
  '13.': ['/acessibilidade'],
  '14.': ['/ouvidoria', '/fale-conosco', '/carta-de-servicos'],
  '15.': ['/lgpd', '/privacidade', '/dados-pessoais', '/governo-digital'],
  '20.': ['/vereadores', '/parlamentares', '/sessoes', '/plenario', '/comissoes', '/legislacao', '/sdp'],
}

// ── Link Extraction ──────────────────────────────────

export interface ExtractedLink {
  url: string
  text: string
  section?: string
}

export function extractLinks(html: string, baseUrl: string): ExtractedLink[] {
  const links: ExtractedLink[] = []
  const seen = new Set<string>()

  const anchorRegex = /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let match
  while ((match = anchorRegex.exec(html)) !== null) {
    let href = match[1].trim()
    const rawText = match[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

    if (!href || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) continue
    if (rawText.length < 2) continue

    try {
      const resolved = new URL(href, baseUrl).href
      href = resolved
    } catch {
      continue
    }

    if (!href.startsWith('http')) continue
    if (seen.has(href)) continue
    seen.add(href)

    links.push({ url: href, text: rawText })
  }

  return links
}

// ── Section Matching ─────────────────────────────────

export function matchLinksToSection(links: ExtractedLink[]): ExtractedLink[] {
  return links.map(link => {
    const textLower = (link.text + ' ' + link.url).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')

    for (const [section, config] of Object.entries(SECTION_KEYWORDS)) {
      for (const kw of config.keywords) {
        const kwNorm = kw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        if (textLower.includes(kwNorm)) {
          return { ...link, section }
        }
      }
    }
    return link
  })
}

// ── Suggestion Generation ────────────────────────────

export interface SuggestedMapping {
  criterionCode: string
  url: string
  linkText: string
  confidence: 'high' | 'medium' | 'low'
  section: string
}

export function suggestMappings(
  links: ExtractedLink[],
  criteria: Array<{ code: string; description: string; dimension: string }>
): SuggestedMapping[] {
  const suggestions: SuggestedMapping[] = []
  const usedCriteria = new Set<string>()

  // First pass: section-based matching
  for (const [section, config] of Object.entries(SECTION_KEYWORDS)) {
    const sectionLinks = links.filter(l => l.section === section)
    if (sectionLinks.length === 0) continue

    const sectionCriteria = criteria.filter(c =>
      config.criteriaPatterns.some(p => c.code.startsWith(p))
    )

    for (const criterion of sectionCriteria) {
      if (usedCriteria.has(criterion.code)) continue

      const descNorm = criterion.description.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      const descWords = descNorm.split(/\s+/).filter(w => w.length > 3)

      let bestLink: ExtractedLink | null = null
      let bestScore = 0

      for (const link of sectionLinks) {
        const linkTextNorm = (link.text + ' ' + link.url).toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')

        let score = 0
        for (const word of descWords) {
          if (linkTextNorm.includes(word)) score++
        }
        score += 2 // section match bonus

        if (score > bestScore) {
          bestScore = score
          bestLink = link
        }
      }

      if (bestLink && bestScore >= 3) {
        usedCriteria.add(criterion.code)
        suggestions.push({
          criterionCode: criterion.code,
          url: bestLink.url,
          linkText: bestLink.text.substring(0, 100),
          confidence: bestScore >= 6 ? 'high' : bestScore >= 4 ? 'medium' : 'low',
          section,
        })
      }
    }
  }

  // Second pass: general keyword matching for unmapped criteria (stricter without section bonus)
  for (const criterion of criteria) {
    if (usedCriteria.has(criterion.code)) continue

    const descNorm = criterion.description.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const descWords = descNorm.split(/\s+/).filter(w => w.length > 3)

    let bestLink: ExtractedLink | null = null
    let bestScore = 0

    for (const link of links) {
      const linkTextNorm = (link.text + ' ' + link.url).toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')

      let score = 0
      for (const word of descWords) {
        if (linkTextNorm.includes(word)) score++
      }

      if (score > bestScore) {
        bestScore = score
        bestLink = link
      }
    }

    if (bestLink && bestScore >= 3) {
      usedCriteria.add(criterion.code)
      suggestions.push({
        criterionCode: criterion.code,
        url: bestLink.url,
        linkText: bestLink.text.substring(0, 100),
        confidence: bestScore >= 6 ? 'high' : bestScore >= 4 ? 'medium' : 'low',
        section: bestLink.section || 'geral',
      })
    }
  }

  return suggestions
}

// ── Full Portal Crawl ────────────────────────────────
// Fetches the portal + nav subpages and extracts all links

export async function crawlPortal(portalUrl: string): Promise<{ links: ExtractedLink[]; error?: string }> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)

    const response = await fetch(portalUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': CRAWL_USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
      },
      redirect: 'follow',
    })
    clearTimeout(timeout)

    if (!response.ok) {
      return { links: [], error: `Portal retornou HTTP ${response.status}` }
    }

    const html = await response.text()
    const baseUrl = new URL(portalUrl).origin
    let links = extractLinks(html, baseUrl)

    // Crawl nav subpages
    const navLinks = links.filter(l =>
      /transpar[eê]ncia|portal|acesso|informac|consulta/i.test(l.text + l.url)
    ).slice(0, 5)

    for (const navLink of navLinks) {
      try {
        const subController = new AbortController()
        const subTimeout = setTimeout(() => subController.abort(), 10000)
        const subResponse = await fetch(navLink.url, {
          signal: subController.signal,
          headers: {
            'User-Agent': CRAWL_USER_AGENT,
            'Accept': 'text/html,*/*;q=0.8',
            'Accept-Language': 'pt-BR,pt;q=0.9',
          },
          redirect: 'follow',
        })
        clearTimeout(subTimeout)
        if (subResponse.ok) {
          const subHtml = await subResponse.text()
          const subLinks = extractLinks(subHtml, new URL(navLink.url).origin)
          const existingUrls = new Set(links.map(l => l.url))
          for (const sl of subLinks) {
            if (!existingUrls.has(sl.url)) {
              links.push(sl)
              existingUrls.add(sl.url)
            }
          }
        }
      } catch {
        // Skip failed subpage fetches
      }
    }

    // Classify links by section
    links = matchLinksToSection(links)

    return { links }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido'
    return { links: [], error: message.includes('abort') ? 'Timeout ao acessar o portal' : message }
  }
}

// ── Per-Criterion Fallback Paths ─────────────────────
// More specific than dimension-level paths. Common Brazilian portal patterns.

export const CRITERION_PATHS: Record<string, string[]> = {
  // Convênios e Transferências (5.x)
  '5.1': ['/convenios_recebidos', '/convenios', '/transferencias-recebidas'],
  '5.2': ['/convenios_realizados', '/transferencias-realizadas', '/transferencias-concedidas'],
  '5.3': ['/convenios_acordos', '/acordos', '/convenios'],

  // Recursos Humanos (6.x)
  '6.1': ['/servidores', '/pessoal', '/quadro-pessoal'],
  '6.2': ['/remuneracao', '/folha-de-pagamento', '/folha', '/contracheque', '/servidores_nominal'],
  '6.3': ['/estagiarios', '/servidores_nominal', '/servidores'],
  '6.4': ['/terceirizados', '/publicacoes', '/recursoshumanos'],
  '6.5': ['/concursos', '/concurso', '/editais-concurso', '/editais'],
  '6.6': ['/processoseletivo', '/processo-seletivo', '/nomeacoes', '/concursos'],

  // Diárias (7.x)
  '7.1': ['/diariaslista', '/diarias', '/passagens'],
  '7.2': ['/diariasvalor', '/diarias-valor', '/diarias'],

  // Licitações (8.x)
  '8.1': ['/licitacoes', '/licitacao', '/licitacaolista'],
  '8.2': ['/licitacoes', '/pregao', '/tomada-de-precos'],
  '8.3': ['/licitacoes', '/resultado-licitacao', '/documentos-licitacao'],
  '8.4': ['/dispensaeinexigibilidade', '/dispensa', '/inexigibilidade'],
  '8.5': ['/atodeadesao', '/atas-srp', '/atas_adesao', '/ata-registro-precos'],
  '8.6': ['/pca', '/plano-contratacoes', '/planocontratacao'],
  '8.7': ['/inidoneas', '/sancionados', '/impedidos', '/empresas-inidoneas'],
  '8.8': ['/regulamento-licitacoes', '/licitacoes'],

  // Contratos (9.x)
  '9.1': ['/contrato', '/contratos', '/contratoslista'],
  '9.2': ['/contratos', '/aditivos', '/termos-aditivos'],
  '9.3': ['/fiscaldecontrato', '/fiscal-contrato', '/fiscais'],
  '9.4': ['/ordem-cronologica', '/empenhos', '/contratos'],

  // Obras (10.x)
  '10.1': ['/obra', '/obras', '/obras-publicas'],

  // Planejamento (11.x)
  '11.1': ['/pcg', '/prestacao-de-contas', '/prestacaodecontas', '/balanco'],
  '11.2': ['/publicacoes', '/relatorio-gestao', '/relatorio-atividades'],
  '11.3': ['/publicacoes', '/parecer-tribunal', '/julgamento-contas'],
  '11.4': ['/ppa', '/plano-plurianual'],
  '11.5': ['/lrf', '/rgf', '/relatorio-gestao-fiscal'],
  '11.6': ['/publicacoes', '/rreo', '/relatorio-resumido'],
  '11.7': ['/publicacoes', '/plano-estrategico'],

  // SIC (12.x)
  '12.1': ['/sic', '/e-sic', '/esic', '/pedido-informacao'],
  '12.2': ['/sic/institucional', '/sic', '/acompanhar-pedido'],
  '12.3': ['/sic', '/e-sic', '/esic'],
  '12.5': ['/ouvidoriaformulario', '/sic', '/lai'],
  '12.6': ['/sic/prazos', '/sic', '/prazos-lai'],
  '12.7': ['/sic/relatorios_estatisticos', '/sic/relatorios', '/sic'],
  '12.8': ['/sic/relatorios_com_sigilo', '/sic/sigilo', '/sic'],
  '12.9': ['/sic/relatorios_sem_sigilo', '/sic/desclassificados', '/sic'],

  // Ouvidoria (14.x)
  '14.2': ['/ouvidoriaformulario', '/ouvidoria', '/fale-conosco'],
  '14.3': ['/cartaservicos', '/carta-de-servicos', '/ouvidoria'],

  // LGPD (15.x)
  '15.1': ['/lgpd', '/privacidade', '/encarregado-dados'],
  '15.4': ['/dados-abertos', '/lgpd', '/api'],

  // Atividades PL (20.x)
  '20.1': ['/parlamentares', '/vereadores', '/composicao'],
  '20.2': ['/normativosproprios', '/legislacao', '/leis-municipais', '/atos-normativos'],
  '20.5': ['/comissoes', '/comissao', '/pauta-comissoes'],
  '20.8': ['/publicacoes', '/contas-executivo', '/decreto'],
  '20.9': ['/sessoes', '/plenario', '/transmissao', '/audiencias'],
  '20.10': ['/sdp', '/verba-indenizatoria', '/cotas-parlamentares'],
  '20.11': ['/parlamentares', '/atividade-legislativa', '/producao-legislativa'],
}

// ── Portal Path Fallback ─────────────────────────────
// Tries criterion-specific paths first, then dimension-level paths

export function generateFallbackUrls(
  portalUrl: string,
  unmappedCriteria: Array<{ code: string }>
): Map<string, string> {
  const fallbacks = new Map<string, string>()
  const origin = new URL(portalUrl).origin

  for (const criterion of unmappedCriteria) {
    // Try criterion-specific paths first
    const criterionPaths = CRITERION_PATHS[criterion.code]
    if (criterionPaths && criterionPaths.length > 0) {
      fallbacks.set(criterion.code, origin + criterionPaths[0])
      continue
    }

    // Fall back to dimension-level paths
    const dimPrefix = criterion.code.split('.')[0] + '.'
    const paths = DIMENSION_PATHS[dimPrefix]
    if (paths && paths.length > 0) {
      fallbacks.set(criterion.code, origin + paths[0])
    }
  }

  return fallbacks
}

// ── Domain Validation ────────────────────────────────
// Municipalities use third-party systems (SCPIWEB, SICONF, e-Cidade, etc.)
// so we can't just filter by portal domain. Instead, we block known bad domains.

const BLOCKED_DOMAIN_PATTERNS = [
  /atricon\.org/i,
  /radardatransparencia/i,
  /wikipedia\.org/i,
  /google\.com/i,
]

const SOCIAL_MEDIA_PATTERNS = [
  /facebook\.com/i,
  /instagram\.com/i,
  /youtube\.com/i,
  /twitter\.com|x\.com/i,
  /tiktok\.com/i,
]

// Criteria that legitimately use social media URLs
const SOCIAL_MEDIA_CRITERIA = new Set(['2.8', '20.9'])

function isBlockedDomain(url: string, criterionCode: string): boolean {
  try {
    const hostname = new URL(url).hostname
    // Always block monitoring/evaluation sites
    if (BLOCKED_DOMAIN_PATTERNS.some(p => p.test(hostname))) return true
    // Block social media except for criteria that need it
    if (SOCIAL_MEDIA_PATTERNS.some(p => p.test(hostname)) && !SOCIAL_MEDIA_CRITERIA.has(criterionCode)) return true
    return false
  } catch {
    return false
  }
}

// ── AI-Powered URL Discovery ─────────────────────────
// Sends crawled links + criteria to Claude for intelligent mapping.
// Single API call, much more accurate than keyword matching.

export async function suggestMappingsWithAI(
  links: ExtractedLink[],
  criteria: Array<{ code: string; description: string; dimension: string }>
): Promise<SuggestedMapping[]> {
  if (links.length === 0 || criteria.length === 0) return []

  // Build compact link list (limit to 150 to stay within token budget)
  const linkSummary = links.slice(0, 150).map((l, i) =>
    `${i}: ${l.text.substring(0, 60)} → ${l.url}`
  ).join('\n')

  // Build criteria list
  const criteriaSummary = criteria.map(c =>
    `${c.code}: ${c.description.substring(0, 80)}`
  ).join('\n')

  const prompt =
    `Voce e um especialista em portais de transparencia municipal brasileiros (PNTP 2025).\n\n` +
    `Abaixo esta a lista de LINKS encontrados no portal:\n---\n${linkSummary}\n---\n\n` +
    `E a lista de CRITERIOS que precisam de URL:\n---\n${criteriaSummary}\n---\n\n` +
    `Para cada criterio, indique o NUMERO do link mais relevante (ou -1 se nenhum link e relevante).\n` +
    `IMPORTANTE:\n` +
    `- Links de sites EXTERNOS de monitoramento/avaliacao (atricon, radar da transparencia) NAO sao validos\n` +
    `- Links de sistemas financeiros terceirizados (IPs com porta, SICONF, e-Cidade, Betha) SAO validos\n` +
    `- Seja conservador: so mapeie se o link claramente corresponde ao criterio\n` +
    `- Licitacoes (8.x): cada criterio geralmente tem pagina PROPRIA. NAO mapeie todos para /licitacoes.\n` +
    `  8.4=dispensa/inexigibilidade, 8.5=ata de adesao/SRP, 8.6=PCA/plano de contratacoes, 8.7=inidoneas/sancionados\n` +
    `- Convenios (5.x): busque paginas especificas: convenios_recebidos (5.1), convenios_realizados (5.2), convenios_acordos (5.3)\n` +
    `- Diarias (7.x): 7.1=lista de diarias (diariaslista), 7.2=valores de diarias (diariasvalor)\n` +
    `- RH: 6.5=concursos/editais-concurso (NAO plano de cargos), 6.6=processo seletivo/nomeacoes (NAO servidores)\n` +
    `- Contratos: 9.3=fiscal de contrato (NAO a lista de contratos geral)\n` +
    `- Atividades PL: 20.2=normativos proprios/legislacao (NAO materias)\n\n` +
    `Responda APENAS em JSON valido, sem markdown:\n` +
    `{"mappings":[{"code":"1.1","linkIndex":0},{"code":"2.1","linkIndex":-1}]}`

  try {
    const result = await callClaude(prompt, 2000)

    const jsonMatch = result.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return []

    const parsed = JSON.parse(jsonMatch[0])
    if (!parsed.mappings || !Array.isArray(parsed.mappings)) return []

    const suggestions: SuggestedMapping[] = []
    for (const m of parsed.mappings) {
      if (m.linkIndex < 0 || m.linkIndex >= links.length) continue
      const link = links[m.linkIndex]

      // Validate domain — reject known bad domains
      if (isBlockedDomain(link.url, m.code)) {
        console.warn(`[Crawler] AI mapped ${m.code} to blocked domain: ${link.url} — rejecting`)
        continue
      }

      suggestions.push({
        criterionCode: m.code,
        url: link.url,
        linkText: link.text.substring(0, 100),
        confidence: 'high', // AI mappings are treated as high confidence
        section: link.section || 'ai',
      })
    }

    console.log(`[Crawler] AI URL discovery: ${suggestions.length} mappings from ${criteria.length} criteria`)
    return suggestions
  } catch (err) {
    console.error(`[Crawler] AI URL discovery failed:`, err instanceof Error ? err.message : err)
    return []
  }
}
