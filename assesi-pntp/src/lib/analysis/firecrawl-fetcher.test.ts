import { describe, it, expect } from 'vitest'
import { isJsHeavyUrl, validateJsHeavyContent, BR_LOCATION } from './firecrawl-fetcher'

describe('isJsHeavyUrl', () => {
  // JS-heavy systems should return true
  it('classifies SCPIWEB URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://177.136.250.170:5656/scpiweb/transparencia')).toBe(true)
  })

  it('classifies Betha cloud URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://portal.betha.cloud/cidade/receita')).toBe(true)
  })

  it('classifies ecidade URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://ecidade.prefeitura.gov.br/despesa')).toBe(true)
  })

  it('classifies e-cidade URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://www.e-cidade.sp.gov.br/portal')).toBe(true)
  })

  it('classifies Fiorilli URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://fiorilli.municipio.gov.br/contabilidade')).toBe(true)
  })

  it('classifies IPM URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://ipm.municipio.gov.br/portal')).toBe(true)
  })

  it('classifies IP:port URLs as JS-heavy', () => {
    expect(isJsHeavyUrl('http://177.136.250.170:5656/')).toBe(true)
  })

  // Normal portal URLs should return false
  it('returns false for normal gov.br URLs', () => {
    expect(isJsHeavyUrl('https://www.bacuri.ma.gov.br/transparencia')).toBe(false)
  })

  it('returns false for transparencia.gov.br URLs', () => {
    expect(isJsHeavyUrl('https://transparencia.gov.br/receita')).toBe(false)
  })
})

describe('validateJsHeavyContent', () => {
  it('returns true when markdown contains table with data rows', () => {
    const markdown = `
# Receita Municipal

| Codigo | Descricao | Valor |
| --- | --- | --- |
| 1.1.1 | IPTU | R$ 150.000,00 |
| 1.1.2 | ISS | R$ 280.000,00 |
| 1.1.3 | ITBI | R$ 45.000,00 |
`.trim()
    expect(validateJsHeavyContent(markdown)).toBe(true)
  })

  it('returns true when markdown contains R$ currency values and >500 chars', () => {
    const longContent = 'Portal de Transparencia Municipal - '.repeat(20) +
      'Receita total: R$ 1.500.000,00 arrecadados no exercicio de 2025. ' +
      'Despesa total: R$ 1.200.000,00 empenhados. ' +
      'Valor liquidado: R$ 980.500,00. '
    expect(longContent.length).toBeGreaterThan(500)
    expect(validateJsHeavyContent(longContent)).toBe(true)
  })

  it('returns true when markdown contains BR dates (dd/mm/yyyy) and >500 chars', () => {
    const longContent = 'Portal de Transparencia Municipal - '.repeat(20) +
      'Publicado em 15/03/2025. Atualizado em 10/03/2025. ' +
      'Dados referentes ao periodo de 01/01/2025 a 28/02/2025. '
    expect(longContent.length).toBeGreaterThan(500)
    expect(validateJsHeavyContent(longContent)).toBe(true)
  })

  it('returns false for short empty boilerplate (<500 chars, no tables)', () => {
    const boilerplate = 'Portal de Transparencia. Menu principal. Inicio. Contato.'
    expect(boilerplate.length).toBeLessThan(500)
    expect(validateJsHeavyContent(boilerplate)).toBe(false)
  })
})

describe('BR_LOCATION', () => {
  it('exports BR geolocation config with country BR and pt-BR language', () => {
    expect(BR_LOCATION).toEqual({ country: 'BR', languages: ['pt-BR'] })
  })

  it('has correct structure for Firecrawl location config', () => {
    expect(BR_LOCATION.country).toBe('BR')
    expect(BR_LOCATION.languages).toContain('pt-BR')
    expect(BR_LOCATION.languages).toHaveLength(1)
  })
})
