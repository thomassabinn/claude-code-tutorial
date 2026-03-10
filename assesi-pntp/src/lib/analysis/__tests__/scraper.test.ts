import { describe, it, expect } from 'vitest'
import {
  checkAvailability,
  checkRecency,
  checkHistoricalSeries,
  checkDownloadableFormat,
  checkSearchFilter,
} from '../scraper'
import type { PageFetchResult } from '../types'

function makePage(html: string, status = 200): PageFetchResult {
  return { url: 'https://example.com/test', status, html, contentLength: html.length, fetchedAt: new Date().toISOString() }
}

describe('checkAvailability', () => {
  it('fails on HTTP error', () => {
    const result = checkAvailability(makePage('', 404), 'receita')
    expect(result.score).toBe(0)
  })

  it('fails on empty page', () => {
    const result = checkAvailability(makePage('short'), 'receita')
    expect(result.score).toBe(0)
  })

  it('fails on error page', () => {
    const result = checkAvailability(makePage('Página não encontrada'), 'receita')
    expect(result.score).toBe(0)
  })

  it('passes with relevant content and keywords', () => {
    const html = '<div>' + 'receita arrecadacao tributos valores pagamento '.repeat(50) + '</div>'
    const result = checkAvailability(makePage(html), 'Receita prevista e arrecadada por tributo')
    expect(result.score).toBe(1)
  })

  it('fails when content has no keyword matches', () => {
    const html = '<div>' + 'lorem ipsum dolor sit amet '.repeat(50) + '</div>'
    const result = checkAvailability(makePage(html), 'Receita prevista e arrecadada')
    expect(result.score).toBe(0)
  })
})

describe('checkRecency', () => {
  it('fails on unavailable page', () => {
    const result = checkRecency(makePage('', 500))
    expect(result.score).toBe(0)
  })

  it('passes with recent dates in content', () => {
    const today = new Date()
    const dateStr = today.toLocaleDateString('pt-BR') // DD/MM/YYYY
    const html = `<div>Última atualização: ${dateStr} dados receita</div>` + ' '.repeat(300)
    const result = checkRecency(makePage(html))
    expect(result.score).toBe(1)
  })

  it('fails with old dates', () => {
    const html = '<div>Última atualização: 01/01/2023 dados receita</div>' + ' '.repeat(300)
    const result = checkRecency(makePage(html))
    expect(result.score).toBe(0)
  })

  it('treats institutional info as current if content is present', () => {
    const html = '<div>' + 'estrutura organizacional competencias horario atendimento '.repeat(30) + '</div>'
    const result = checkRecency(makePage(html), '2.1')
    expect(result.score).toBe(1)
  })
})

describe('checkHistoricalSeries', () => {
  it('passes when 3+ years found', () => {
    const html = '<div>Dados de 2022, 2023, 2024 e 2025 disponíveis</div>'
    const result = checkHistoricalSeries(makePage(html))
    expect(result.score).toBe(1)
  })

  it('fails when less than 3 years', () => {
    const html = '<div>Dados de 2024 disponíveis</div>'
    const result = checkHistoricalSeries(makePage(html))
    expect(result.score).toBe(0)
  })
})

describe('checkDownloadableFormat', () => {
  it('detects PDF download links', () => {
    const html = '<a href="/docs/report.pdf">Download PDF</a>'
    const result = checkDownloadableFormat(makePage(html))
    expect(result.score).toBe(1)
  })

  it('detects CSV links', () => {
    const html = '<a href="/data/export.csv">Exportar CSV</a>'
    const result = checkDownloadableFormat(makePage(html))
    expect(result.score).toBe(1)
  })

  it('fails with no relevant links or buttons', () => {
    const html = '<div>Apenas texto simples sem funcionalidades extras</div>'
    const result = checkDownloadableFormat(makePage(html))
    expect(result.score).toBe(0)
  })
})

describe('checkSearchFilter', () => {
  it('detects search input', () => {
    const html = '<input type="search" placeholder="Buscar...">'
    const result = checkSearchFilter(makePage(html))
    expect(result.score).toBe(1)
  })

  it('detects date picker', () => {
    const html = '<input type="date" class="datepicker">'
    const result = checkSearchFilter(makePage(html))
    expect(result.score).toBe(1)
  })

  it('fails with no search elements', () => {
    const html = '<div>Static content only</div>'
    const result = checkSearchFilter(makePage(html))
    expect(result.score).toBe(0)
  })
})
