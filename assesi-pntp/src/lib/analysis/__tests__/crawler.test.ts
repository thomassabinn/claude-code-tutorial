import { describe, it, expect } from 'vitest'
import {
  extractLinks,
  matchLinksToSection,
  suggestMappings,
  generateFallbackUrls,
  CRITERION_PATHS,
  DIMENSION_PATHS,
} from '../crawler'

describe('extractLinks', () => {
  it('extracts href and text from anchor tags', () => {
    const html = '<a href="/receita">Receitas</a><a href="/despesa">Despesas</a>'
    const links = extractLinks(html, 'https://example.com')
    expect(links).toHaveLength(2)
    expect(links[0].url).toBe('https://example.com/receita')
    expect(links[0].text).toBe('Receitas')
  })

  it('resolves relative URLs against base', () => {
    const html = '<a href="/page">Page</a>'
    const links = extractLinks(html, 'https://portal.gov.br/transparency')
    expect(links[0].url).toBe('https://portal.gov.br/page')
  })

  it('skips javascript: and mailto: links', () => {
    const html = '<a href="javascript:void(0)">JS</a><a href="mailto:a@b.com">Email</a><a href="/real">Real</a>'
    const links = extractLinks(html, 'https://example.com')
    expect(links).toHaveLength(1)
    expect(links[0].text).toBe('Real')
  })

  it('deduplicates URLs', () => {
    const html = '<a href="/page">Link 1</a><a href="/page">Link 2</a>'
    const links = extractLinks(html, 'https://example.com')
    expect(links).toHaveLength(1)
  })

  it('skips short link text', () => {
    const html = '<a href="/a">X</a><a href="/b">Valid Link</a>'
    const links = extractLinks(html, 'https://example.com')
    expect(links).toHaveLength(1)
  })
})

describe('matchLinksToSection', () => {
  it('assigns sections based on keyword matching', () => {
    const links = [
      { url: 'https://example.com/receita', text: 'Receita Orçamentária' },
      { url: 'https://example.com/licitacao', text: 'Licitações Abertas' },
      { url: 'https://example.com/other', text: 'Outra Página' },
    ]
    const matched = matchLinksToSection(links)
    expect(matched[0].section).toBe('receita')
    expect(matched[1].section).toBe('licitacao')
    expect(matched[2].section).toBeUndefined()
  })
})

describe('suggestMappings', () => {
  it('maps criteria to links based on section and keywords', () => {
    const links = [
      { url: 'https://example.com/receita', text: 'Receita Prevista e Arrecadada', section: 'receita' },
      { url: 'https://example.com/licitacoes', text: 'Licitações e Contratos', section: 'licitacao' },
    ]
    const criteria = [
      { code: '3.1', description: 'Receita prevista orçamentária', dimension: 'Receita' },
      { code: '8.1', description: 'Licitações em andamento modalidade', dimension: 'Licitações' },
    ]
    const suggestions = suggestMappings(links, criteria)
    expect(suggestions.length).toBeGreaterThanOrEqual(1)
  })
})

describe('generateFallbackUrls', () => {
  it('generates criterion-specific fallback URLs', () => {
    const unmapped = [{ code: '5.1' }, { code: '7.1' }, { code: '99.99' }]
    const fallbacks = generateFallbackUrls('https://portal.gov.br', unmapped)
    expect(fallbacks.get('5.1')).toBe('https://portal.gov.br/convenios_recebidos')
    expect(fallbacks.get('7.1')).toBe('https://portal.gov.br/diariaslista')
    expect(fallbacks.has('99.99')).toBe(false)
  })

  it('falls back to dimension paths when no criterion path exists', () => {
    // Use a code that has no CRITERION_PATHS entry but has dimension entry
    const unmapped = [{ code: '1.5' }]
    const fallbacks = generateFallbackUrls('https://portal.gov.br', unmapped)
    expect(fallbacks.get('1.5')).toBe('https://portal.gov.br/transparencia')
  })
})

describe('CRITERION_PATHS coverage', () => {
  it('has paths for all major criterion codes from manual PMQ', () => {
    const criticalCodes = ['5.1', '5.2', '5.3', '6.5', '6.6', '7.1', '7.2', '9.3']
    for (const code of criticalCodes) {
      expect(CRITERION_PATHS[code], `Missing CRITERION_PATHS for ${code}`).toBeDefined()
      expect(CRITERION_PATHS[code].length).toBeGreaterThan(0)
    }
  })

  it('has dimension paths for all dimensions', () => {
    const dims = ['1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.', '9.', '10.', '11.', '12.', '13.', '14.', '15.', '20.']
    for (const dim of dims) {
      expect(DIMENSION_PATHS[dim], `Missing DIMENSION_PATHS for ${dim}`).toBeDefined()
    }
  })
})
